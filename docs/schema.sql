-- Generated from ordered migrations. Run only on an empty Supabase project.
-- FILE: 20261130000100_marketplace.sql
-- Eight application tables. Supabase owns auth.users and storage.objects.
create schema if not exists marketplace_private;
revoke all on schema marketplace_private from public;
grant usage on schema marketplace_private to authenticated;

create table public.hostels (
  code text primary key check (code ~ '^[A-Z0-9-]{1,12}$'),
  name text not null unique,
  residence_group text not null check (residence_group in ('Boys', 'Girls')),
  former_name text not null
);
create table public.categories (
  slug text primary key check (slug ~ '^[a-z-]+$'),
  name text not null unique,
  position smallint not null unique check (position > 0)
);
create table public.students (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 2 and 80),
  college_id text not null unique check (college_id ~ '^[A-Z0-9][A-Z0-9-]{2,29}$'),
  hostel_code text not null references public.hostels(code),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  check (is_demo or auth_user_id is not null)
);
create index students_hostel_idx on public.students(hostel_code);

create function marketplace_private.student_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.students s join auth.users u on u.id = s.auth_user_id
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null
    and (s.is_demo or lower(split_part(u.email,'@',2)) = 'thapar.edu')
$$;

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null default marketplace_private.student_id() references public.students(id) on delete cascade,
  category_slug text not null references public.categories(slug),
  title text not null check (length(trim(title)) between 3 and 90),
  description text not null check (length(trim(description)) between 8 and 2500),
  condition text not null check (condition in ('Like new','Good','Fair')),
  kind text not null check (kind in ('sale','exchange')),
  price_inr integer,
  exchange_for text,
  status text not null default 'available' check (status in ('available','reserved','closed')),
  cover_path text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  check ((kind = 'sale' and price_inr is not null and price_inr between 1 and 10000000 and exchange_for is null)
      or (kind = 'exchange' and price_inr is null and exchange_for is not null and length(trim(exchange_for)) between 2 and 140)),
  check (cover_path is null or
    (is_demo and cover_path ~ '^demo/[a-z0-9-]+[.]webp$') or
    (split_part(cover_path,'/',1) = seller_id::text and split_part(cover_path,'/',2) = id::text
     and cover_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}[.](jpg|png|webp)$'))
);
create index listings_seller_idx on public.listings(seller_id, created_at desc);
create index listings_category_idx on public.listings(category_slug, status, created_at desc);
create index listings_feed_idx on public.listings(status,created_at desc);
create index listings_price_idx on public.listings(price_inr) where kind = 'sale';

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null default marketplace_private.student_id() references public.students(id) on delete cascade,
  category_slug text not null references public.categories(slug),
  title text not null check (length(trim(title)) between 3 and 90),
  description text not null check (length(trim(description)) between 8 and 2500),
  budget_inr integer check (budget_inr between 1 and 10000000),
  status text not null default 'open' check (status in ('open','fulfilled')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index requests_owner_idx on public.requests(requester_id);
create index requests_category_idx on public.requests(category_slug);
create index requests_feed_idx on public.requests(status, created_at desc);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings(id) on delete cascade,
  request_id uuid references public.requests(id) on delete cascade,
  started_by uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(listing_id,request_id) = 1)
);
create unique index conversations_listing_uq on public.conversations(listing_id,started_by) where listing_id is not null;
create unique index conversations_request_uq on public.conversations(request_id,started_by) where request_id is not null;
create index conversations_starter_idx on public.conversations(started_by);
create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  primary key(conversation_id,student_id)
);
create index members_student_idx on public.conversation_members(student_id,conversation_id);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  sender_id uuid not null default marketplace_private.student_id(),
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key(conversation_id,sender_id) references public.conversation_members(conversation_id,student_id) on delete cascade
);
create index messages_thread_idx on public.messages(conversation_id,created_at,id);
create index messages_sender_idx on public.messages(sender_id);

-- FILE: 20261130000200_access_and_chat.sql
-- Only Auth's admin API can set raw_app_meta_data; regular signup data is untrusted.
create function marketplace_private.register_student() returns trigger
language plpgsql security definer set search_path = '' as $$
declare demo_id uuid;
begin
  demo_id := (new.raw_app_meta_data->>'market_demo_id')::uuid;
  if demo_id is not null then
    if lower(split_part(new.email,'@',2)) <> 'campus.example.invalid' then
      raise exception 'A demo identity must use the reserved demo domain.';
    end if;
    update public.students set auth_user_id = new.id
      where id = demo_id and is_demo and (auth_user_id is null or auth_user_id = new.id);
    if not found then raise exception 'Demo profile missing or already linked.'; end if;
  else
    if new.email is null or lower(split_part(new.email,'@',2)) <> 'thapar.edu' then
      raise exception 'Use an institutional @thapar.edu email.';
    end if;
    insert into public.students(auth_user_id,full_name,college_id,hostel_code)
      values (new.id, trim(new.raw_user_meta_data->>'full_name'),
        upper(trim(new.raw_user_meta_data->>'college_id')),new.raw_user_meta_data->>'hostel_code');
  end if;
  return new;
end $$;
create trigger campus_registration after insert on auth.users
for each row execute function marketplace_private.register_student();
create function marketplace_private.check_email_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.email is distinct from old.email and
     (new.email is null or lower(split_part(new.email,'@',2)) is distinct from lower(split_part(old.email,'@',2))) then
    raise exception 'Email changes must stay on the original campus or demo domain.';
  end if;
  return new;
end $$;
create trigger campus_email_change before update of email on auth.users
for each row execute function marketplace_private.check_email_change();

create function marketplace_private.label_demo_post() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner_id uuid;
begin
  if tg_table_name = 'listings' then owner_id := new.seller_id; else owner_id := new.requester_id; end if;
  select is_demo into new.is_demo from public.students where id=owner_id;
  return new;
end $$;
create trigger label_listing before insert on public.listings for each row execute function marketplace_private.label_demo_post();
create trigger label_request before insert on public.requests for each row execute function marketplace_private.label_demo_post();

create function marketplace_private.is_member(thread_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.conversation_members
                where conversation_id=thread_id and student_id=(select marketplace_private.student_id()))
$$;
create function public.my_account()
returns table(id uuid, full_name text, hostel_code text, is_demo boolean, college_id text, email text)
language sql stable security definer set search_path = '' as $$
  select s.id,s.full_name,s.hostel_code,s.is_demo,s.college_id,u.email::text
  from public.students s join auth.users u on u.id=s.auth_user_id
  where s.id=(select marketplace_private.student_id())
$$;

create function public.start_conversation(p_listing uuid default null,p_request uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := marketplace_private.student_id(); owner_id uuid; thread_id uuid;
begin
  if actor is null or num_nonnulls(p_listing,p_request) <> 1 then
    raise exception 'Select one listing or request and sign in.';
  end if;
  if p_listing is not null then
    select seller_id into owner_id from public.listings where id=p_listing and status='available' for share;
  else
    select requester_id into owner_id from public.requests where id=p_request and status='open' for share;
  end if;
  if owner_id is null or owner_id=actor then raise exception 'This post cannot receive a new enquiry.'; end if;
  if p_listing is not null then
    insert into public.conversations(listing_id,started_by) values(p_listing,actor)
    on conflict (listing_id,started_by) where listing_id is not null do update set listing_id=excluded.listing_id
    returning id into thread_id;
  else
    insert into public.conversations(request_id,started_by) values(p_request,actor)
    on conflict (request_id,started_by) where request_id is not null do update set request_id=excluded.request_id
    returning id into thread_id;
  end if;
  insert into public.conversation_members values(thread_id,actor),(thread_id,owner_id) on conflict do nothing;
  return thread_id;
end $$;

-- Supabase projects can have different default grants. Define this app's API explicitly.
do $$ declare relation text;
begin
  foreach relation in array array['hostels','categories','students','listings','requests','conversations','conversation_members','messages'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from public,anon,authenticated',relation);
    execute format('grant all on public.%I to service_role',relation);
  end loop;
end $$;
revoke all on all functions in schema marketplace_private from public, anon, authenticated;
grant execute on function marketplace_private.student_id(), marketplace_private.is_member(uuid) to authenticated;
revoke all on function public.my_account(), public.start_conversation(uuid,uuid) from public,anon;
grant execute on function public.my_account(), public.start_conversation(uuid,uuid) to authenticated;

grant select on public.hostels, public.categories to anon,authenticated;
create policy read_hostels on public.hostels for select to anon,authenticated using (true);
create policy read_categories on public.categories for select to anon,authenticated using (true);
grant select(id,full_name,hostel_code,is_demo) on public.students to authenticated;
grant update(full_name,hostel_code) on public.students to authenticated;
create policy campus_directory on public.students for select to authenticated using ((select marketplace_private.student_id()) is not null);
create policy edit_self on public.students for update to authenticated using (id=(select marketplace_private.student_id())) with check (id=(select marketplace_private.student_id()));

grant select on public.listings,public.requests to authenticated;
grant insert(id,category_slug,title,description,condition,kind,price_inr,exchange_for,cover_path),
      update(category_slug,title,description,condition,kind,price_inr,exchange_for,cover_path,status) on public.listings to authenticated;
grant insert(id,category_slug,title,description,budget_inr),
      update(category_slug,title,description,budget_inr,status) on public.requests to authenticated;
create policy campus_listings on public.listings for select to authenticated using ((select marketplace_private.student_id()) is not null);
create policy sell_as_self on public.listings for insert to authenticated with check (seller_id=(select marketplace_private.student_id()));
create policy edit_own_listing on public.listings for update to authenticated using (seller_id=(select marketplace_private.student_id())) with check (seller_id=(select marketplace_private.student_id()));
create policy campus_requests on public.requests for select to authenticated using ((select marketplace_private.student_id()) is not null);
create policy post_as_self on public.requests for insert to authenticated with check (requester_id=(select marketplace_private.student_id()));
create policy edit_own_request on public.requests for update to authenticated using (requester_id=(select marketplace_private.student_id())) with check (requester_id=(select marketplace_private.student_id()));

grant select on public.conversations,public.conversation_members,public.messages to authenticated;
grant insert(id,conversation_id,body) on public.messages to authenticated;
create policy member_threads on public.conversations for select to authenticated using (marketplace_private.is_member(id));
create policy member_rosters on public.conversation_members for select to authenticated using (marketplace_private.is_member(conversation_id));
create policy member_history on public.messages for select to authenticated using (marketplace_private.is_member(conversation_id));
create policy member_send on public.messages for insert to authenticated with check
  (sender_id=(select marketplace_private.student_id()) and marketplace_private.is_member(conversation_id));

-- FILE: 20261130000300_reference_data.sql
-- Stable reference data is available even without the classroom fixtures.
insert into public.hostels (code, name, residence_group, former_name) values
  ('A', 'Agira Hall', 'Boys', 'Hostel A'),
  ('B', 'Amritam Hall', 'Boys', 'Hostel B'),
  ('C', 'Prithvi Hall', 'Boys', 'Hostel C'),
  ('D', 'Neeram Hall', 'Boys', 'Hostel D'),
  ('H', 'Vyan Hall', 'Boys', 'Hostel H'),
  ('J', 'Tejas Hall', 'Boys', 'Hostel J'),
  ('K', 'Ambaram Hall', 'Boys', 'Hostel K'),
  ('L', 'Viyat Hall', 'Boys', 'Hostel L'),
  ('M', 'Anantam Hall', 'Boys', 'Hostel M'),
  ('O', 'Vyom Hall', 'Boys', 'Hostel O'),
  ('E', 'Vasudha Hall · Block E', 'Girls', 'Hostel E'),
  ('G', 'Vasudha Hall · Block G', 'Girls', 'Hostel G'),
  ('I', 'Ira Hall', 'Girls', 'Hostel I'),
  ('N', 'Ananta Hall', 'Girls', 'Hostel N'),
  ('PG', 'Dhriti Hall', 'Girls', 'Hostel PG'),
  ('Q', 'Vahni Hall', 'Girls', 'Hostel Q'),
  ('PG-2', 'Pavani Hall', 'Girls', 'PG-2')
on conflict (code) do nothing;

insert into public.categories (slug, name, position) values
  ('books', 'Books', 1),
  ('electronics', 'Electronics', 2),
  ('furniture', 'Furniture', 3),
  ('cycles', 'Cycles', 4),
  ('lab', 'Lab equipment', 5),
  ('hostel', 'Hostel essentials', 6),
  ('sports', 'Sports', 7),
  ('clothing', 'Clothing', 8)
on conflict (slug) do nothing;

-- FILE: 20261130000400_storage_realtime.sql
-- This private bucket indexes gallery photos by seller ID / listing ID / file UUID.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('listing-photos','listing-photos',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create policy campus_photo_read on storage.objects for select to authenticated using
  (bucket_id='listing-photos' and (select marketplace_private.student_id()) is not null);
create policy student_photo_upload on storage.objects for insert to authenticated with check
  (bucket_id='listing-photos' and (storage.foldername(name))[1]=(select marketplace_private.student_id())::text
   and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}[.](jpg|png|webp)$');
create policy student_photo_cleanup on storage.objects for delete to authenticated using
  (bucket_id='listing-photos' and (storage.foldername(name))[1]=(select marketplace_private.student_id())::text);
do $$ begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- FILE: 20261130000500_search_lifecycle_reporting.sql
-- A deleted post leaves its private discussion intact for both participants.
alter table public.conversations add column archived_title text;
alter table public.conversations drop constraint conversations_check;
alter table public.conversations add constraint conversation_context check (num_nonnulls(listing_id,request_id,archived_title)=1);
create function marketplace_private.archive_thread_context() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='listings' then
    update public.conversations set archived_title=old.title,listing_id=null where listing_id=old.id;
  else
    update public.conversations set archived_title=old.title,request_id=null where request_id=old.id;
  end if;
  return old;
end $$;
create trigger archive_listing before delete on public.listings for each row execute function marketplace_private.archive_thread_context();
create trigger archive_request before delete on public.requests for each row execute function marketplace_private.archive_thread_context();
grant delete on public.listings to authenticated;
create policy delete_own_listing on public.listings for delete to authenticated using(seller_id=(select marketplace_private.student_id()));

alter table public.listings drop constraint listings_status_check;
update public.listings set status=case kind when 'sale' then 'sold' else 'exchanged' end where status='closed';
alter table public.listings add constraint listing_state check
  (status in ('available','reserved') or (status='sold' and kind='sale') or (status='exchanged' and kind='exchange'));
alter table public.listings add column completed_at timestamptz;
alter table public.listings add column updated_at timestamptz not null default now();
alter table public.requests add column updated_at timestamptz not null default now();
alter table public.students add column updated_at timestamptz not null default now();
create function marketplace_private.touch_row() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=clock_timestamp(); return new; end $$;
create trigger listing_timestamp before update on public.listings for each row execute function marketplace_private.touch_row();
create trigger request_timestamp before update on public.requests for each row execute function marketplace_private.touch_row();
create trigger profile_timestamp before update on public.students for each row execute function marketplace_private.touch_row();
create function marketplace_private.completion_time() returns trigger language plpgsql set search_path='' as $$
begin
  if new.status in ('sold','exchanged') then new.completed_at=coalesce(new.completed_at,clock_timestamp());
  else new.completed_at=null; end if;
  return new;
end $$;
create trigger completion_timestamp before insert or update of status on public.listings for each row execute function marketplace_private.completion_time();
revoke update(status) on public.listings from authenticated;
create function public.set_listing_status(p_id uuid,p_expected text,p_next text) returns text
language plpgsql security definer set search_path='' as $$
declare current_state text;
begin
  select status into current_state from public.listings where id=p_id and seller_id=(select marketplace_private.student_id()) for update;
  if not found then raise exception 'Only the owner can change this listing.'; end if;
  if current_state is distinct from p_expected then raise exception 'Another update changed this listing. Refresh and try again.'; end if;
  update public.listings set status=p_next where id=p_id;
  return p_next;
end $$;

create index listing_search_idx on public.listings using gin(to_tsvector('english',title||' '||description));
create function public.search_listings(p_query text default '',p_category text default null,p_hostel text default null,
  p_min integer default null,p_max integer default null,p_kind text default null,p_sort text default 'newest')
returns setof public.listings language sql stable security invoker set search_path='' as $$
 select l.* from public.listings l join public.students s on s.id=l.seller_id
 join public.categories c on c.slug=l.category_slug
 where l.status in ('available','reserved') and (p_category is null or l.category_slug=p_category)
   and (p_hostel is null or s.hostel_code=p_hostel) and (p_kind is null or l.kind=p_kind)
   and (p_min is null or l.price_inr>=p_min) and (p_max is null or l.price_inr<=p_max)
   and (trim(coalesce(p_query,''))='' or to_tsvector('english',l.title||' '||l.description) @@ plainto_tsquery('english',p_query)
     or strpos(lower(l.title),lower(trim(p_query)))>0 or strpos(lower(c.name),lower(trim(p_query)))>0)
 order by case when p_sort='price_asc' then l.price_inr end asc nulls last,
          case when p_sort='price_desc' then l.price_inr end desc nulls last,
          case when p_sort='oldest' then l.created_at end asc,l.created_at desc,l.id
$$;

create function public.matching_listings(p_request uuid) returns setof public.listings
language sql stable security invoker set search_path='' as $$
 with wanted as (
   select r.*, array(select t from unnest(tsvector_to_array(to_tsvector('english',r.title))) t
     where length(t)>1 and t !~ '^[0-9]+$' and t not in ('need','look','want','seek','use','under','befor','intern','borrow','request','campus','spare')) as terms
   from public.requests r where r.id=p_request and r.status='open'
 )
 select l.* from wanted r join public.listings l on l.category_slug=r.category_slug
 cross join lateral (select count(*) as hits from unnest(r.terms) word
   where word=any(tsvector_to_array(to_tsvector('english',l.title||' '||l.description)))) score
 where l.status='available' and l.seller_id<>r.requester_id
   and (r.budget_inr is null or l.price_inr<=r.budget_inr)
   and (cardinality(r.terms)=0 or score.hits>0)
 order by score.hits desc,l.price_inr nulls last,l.created_at desc,l.id limit 8
$$;

create view public.hostel_listing_stats with(security_invoker=true) as
 select h.code,h.name,count(l.id)::integer as listings from public.hostels h
 left join public.students s on s.hostel_code=h.code left join public.listings l on l.seller_id=s.id
 group by h.code,h.name;
create view public.category_listing_stats with(security_invoker=true) as
 select c.slug,c.name,count(l.id)::integer as listings,round(avg(l.price_inr))::integer as average_inr
 from public.categories c left join public.listings l on l.category_slug=c.slug group by c.slug,c.name;
create view public.marketplace_stats with(security_invoker=true) as
 select count(*)::integer as listings,count(*) filter(where status='available')::integer as available,
 count(*) filter(where status='sold')::integer as sold,count(*) filter(where status='exchanged')::integer as exchanged,
 round(avg(price_inr) filter(where kind='sale'))::integer as average_inr from public.listings;
revoke all on public.hostel_listing_stats,public.category_listing_stats,public.marketplace_stats from public,anon,authenticated;
grant select on public.hostel_listing_stats,public.category_listing_stats,public.marketplace_stats to authenticated,service_role;
revoke all on function public.set_listing_status(uuid,text,text),public.search_listings(text,text,text,integer,integer,text,text),public.matching_listings(uuid) from public,anon;
grant execute on function public.set_listing_status(uuid,text,text),public.search_listings(text,text,text,integer,integer,text,text),public.matching_listings(uuid) to authenticated;
revoke all on function marketplace_private.archive_thread_context(),marketplace_private.touch_row(),marketplace_private.completion_time() from public,anon,authenticated;

-- FILE: 20261130000600_edit_consistency.sql
alter table public.listings add column revision integer not null default 1;
alter table public.requests add column revision integer not null default 1;
create function marketplace_private.next_revision() returns trigger language plpgsql set search_path='' as $$
begin new.revision=old.revision+1; return new; end $$;
revoke all on function marketplace_private.next_revision() from public,anon,authenticated;
create trigger listing_revision before update on public.listings for each row execute function marketplace_private.next_revision();
create trigger request_revision before update on public.requests for each row execute function marketplace_private.next_revision();

-- Each replacement gallery gets a new folder. Publishing the new cover switches the
-- whole gallery in one row update; the previous photo set can then be removed safely.
do $$ declare cname text;
begin
 select conname into cname from pg_constraint where conrelid='public.listings'::regclass
   and contype='c' and pg_get_constraintdef(oid) like '%cover_path%';
 if cname is not null then execute format('alter table public.listings drop constraint %I',cname); end if;
end $$;
alter table public.listings add constraint listing_cover_path check (
  cover_path is null or (is_demo and cover_path ~ '^demo/[a-z0-9-]+[.]webp$') or
  (split_part(cover_path,'/',1)=seller_id::text and split_part(cover_path,'/',2)=id::text
   and cover_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/([0-9a-f-]{36}/)?[0-9a-f-]{36}[.](jpg|png|webp)$'));
alter policy student_photo_upload on storage.objects with check (
  bucket_id='listing-photos' and (storage.foldername(name))[1]=(select marketplace_private.student_id())::text
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}[.](jpg|png|webp)$');
alter policy campus_photo_read on storage.objects using (
  bucket_id='listing-photos' and (select marketplace_private.student_id()) is not null and (
    (storage.foldername(name))[1]=(select marketplace_private.student_id())::text or
    exists(select 1 from public.listings l where l.id::text=(storage.foldername(name))[2]
        and storage.foldername(l.cover_path)=storage.foldername(name))));

-- FILE: 20261201000100_campus_identity.sql
-- Only Auth's admin API can set raw_app_meta_data; regular signup data is untrusted.
create or replace function marketplace_private.register_student() returns trigger
language plpgsql security definer set search_path = '' as $$
declare demo_id uuid;
begin
  demo_id := (new.raw_app_meta_data->>'market_demo_id')::uuid;
  if demo_id is not null then
    if lower(split_part(new.email,'@',2)) not in ('campus.example.invalid','thapar.edu') then
      raise exception 'A demo identity must use the reserved demo domain.';
    end if;
    update public.students set auth_user_id = new.id
      where id = demo_id and is_demo and (auth_user_id is null or auth_user_id = new.id);
    if not found then raise exception 'Demo profile missing or already linked.'; end if;
  else
    if new.email is null or lower(split_part(new.email,'@',2)) <> 'thapar.edu' then
      raise exception 'Use an institutional @thapar.edu email.';
    end if;
    if new.raw_app_meta_data->>'provider'='google' then return new; end if;
    insert into public.students(auth_user_id,full_name,college_id,hostel_code)
      values (new.id, trim(new.raw_user_meta_data->>'full_name'),
        upper(trim(new.raw_user_meta_data->>'college_id')),new.raw_user_meta_data->>'hostel_code');
  end if;
  return new;
end $$;

create function public.enter_campus(p_name text,p_email text,p_hostel text) returns uuid
language plpgsql security definer set search_path='' as $$
declare principal uuid:=auth.uid(); student public.students%rowtype; verified_email text;
begin
 select lower(email) into verified_email from auth.users where id=principal and email_confirmed_at is not null and lower(split_part(email,'@',2))='thapar.edu';
 if verified_email is null or verified_email<>lower(trim(p_email)) then raise exception 'Verify the matching institutional email first.'; end if;
 insert into public.students(auth_user_id,full_name,college_id,hostel_code)
 values(principal,trim(p_name),'USR-'||upper(left(replace(principal::text,'-',''),20)),p_hostel) on conflict(auth_user_id) do nothing;
 select * into student from public.students where auth_user_id=principal;
 if lower(student.full_name)<>lower(trim(p_name)) or student.hostel_code<>p_hostel then raise exception 'Use the profile details registered to this institutional account.'; end if;
 return student.id;
end $$;
revoke all on function public.enter_campus(text,text,text) from public,anon;
grant execute on function public.enter_campus(text,text,text) to authenticated;

-- FILE: 20261201000200_email_profile_sample_names.sql
-- Upgrade existing installations to the email-only campus profile form.
create or replace function marketplace_private.register_student() returns trigger
language plpgsql security definer set search_path = '' as $$
declare demo_id uuid;
begin
  demo_id := (new.raw_app_meta_data->>'market_demo_id')::uuid;
  if demo_id is not null then
    if lower(split_part(new.email,'@',2)) not in ('campus.example.invalid','thapar.edu') then
      raise exception 'A demo identity must use the reserved demo domain.';
    end if;
    update public.students set auth_user_id = new.id
      where id = demo_id and is_demo and (auth_user_id is null or auth_user_id = new.id);
    if not found then raise exception 'Demo profile missing or already linked.'; end if;
  else
    if new.email is null or lower(split_part(new.email,'@',2)) <> 'thapar.edu' then
      raise exception 'Use an institutional @thapar.edu email.';
    end if;
    if new.raw_app_meta_data->>'provider'='google' then return new; end if;
    insert into public.students(auth_user_id,full_name,college_id,hostel_code)
      values (new.id, trim(new.raw_user_meta_data->>'full_name'),
        upper(trim(new.raw_user_meta_data->>'college_id')),new.raw_user_meta_data->>'hostel_code');
  end if;
  return new;
end $$;


drop function if exists public.enter_campus(text,text,text);
create function public.enter_campus(p_name text,p_email text,p_hostel text) returns uuid
language plpgsql security definer set search_path='' as $$
declare principal uuid:=auth.uid(); student public.students%rowtype; verified_email text;
begin
 select lower(email) into verified_email from auth.users where id=principal and email_confirmed_at is not null and lower(split_part(email,'@',2))='thapar.edu';
 if verified_email is null or verified_email<>lower(trim(p_email)) then raise exception 'Verify the matching institutional email first.'; end if;
 insert into public.students(auth_user_id,full_name,college_id,hostel_code)
 values(principal,trim(p_name),'USR-'||upper(left(replace(principal::text,'-',''),20)),p_hostel) on conflict(auth_user_id) do nothing;
 select * into student from public.students where auth_user_id=principal;
 if lower(student.full_name)<>lower(trim(p_name)) or student.hostel_code<>p_hostel then raise exception 'Use the profile details registered to this institutional account.'; end if;
 return student.id;
end $$;
revoke all on function public.enter_campus(text,text,text) from public,anon;
grant execute on function public.enter_campus(text,text,text) to authenticated;

update public.students set full_name='Jasmine Kaur' where id='00000000-0000-4000-8000-010000000001' and is_demo;
update public.students set full_name='Geet' where id='00000000-0000-4000-8000-010000000002' and is_demo;
update public.students set full_name='Dhananjay Chauhan' where id='00000000-0000-4000-8000-010000000003' and is_demo;
update public.students set full_name='Devang Pandey' where id='00000000-0000-4000-8000-010000000004' and is_demo;
update public.students set full_name='Jyotirmay' where id='00000000-0000-4000-8000-010000000005' and is_demo;
update public.students set full_name='Diksha' where id='00000000-0000-4000-8000-010000000006' and is_demo;
update public.students set full_name='Anjali' where id='00000000-0000-4000-8000-010000000007' and is_demo;
update public.students set full_name='Divyank Rajput' where id='00000000-0000-4000-8000-010000000008' and is_demo;
update public.students set full_name='Jasleen Kaur' where id='00000000-0000-4000-8000-010000000009' and is_demo;
update public.students set full_name='Ishneet Kaur' where id='00000000-0000-4000-8000-010000000010' and is_demo;
update public.students set full_name='Aryan Pandey' where id='00000000-0000-4000-8000-010000000011' and is_demo;
update public.students set full_name='Abhinav Tripathi' where id='00000000-0000-4000-8000-010000000012' and is_demo;
update public.students set full_name='Jasmine Kaur' where id='00000000-0000-4000-8000-010000000013' and is_demo;
update public.students set full_name='Geet' where id='00000000-0000-4000-8000-010000000014' and is_demo;
update public.students set full_name='Dhananjay Chauhan' where id='00000000-0000-4000-8000-010000000015' and is_demo;
update public.students set full_name='Devang Pandey' where id='00000000-0000-4000-8000-010000000016' and is_demo;
update public.students set full_name='Jyotirmay' where id='00000000-0000-4000-8000-010000000017' and is_demo;
update public.students set full_name='Diksha' where id='00000000-0000-4000-8000-010000000018' and is_demo;
update public.students set full_name='Anjali' where id='00000000-0000-4000-8000-010000000019' and is_demo;
update public.students set full_name='Divyank Rajput' where id='00000000-0000-4000-8000-010000000020' and is_demo;

-- FILE: 20261204000100_hosted_demo_login.sql
-- Anonymous Auth sessions own their individual demo profiles.
-- The typed email is private profile data and carries no ownership rights.
alter table public.students add column demo_email text check (
  demo_email is null or (is_demo and char_length(demo_email) <= 254
    and demo_email ~ '^[^@[:space:]]+@thapar[.]edu$')
);

drop trigger campus_registration on auth.users;
create trigger campus_registration after insert on auth.users for each row
when (coalesce((to_jsonb(new)->>'is_anonymous')::boolean, false) = false)
execute function marketplace_private.register_student();

create or replace function marketplace_private.student_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.students s join auth.users u on u.id = s.auth_user_id
  where u.id = (select auth.uid()) and case
    when coalesce((to_jsonb(u)->>'is_anonymous')::boolean,false)
      then s.is_demo and s.demo_email is not null
    else u.email_confirmed_at is not null
      and (s.is_demo or lower(split_part(u.email,'@',2)) = 'thapar.edu')
    end
$$;

create or replace function public.my_account()
returns table(id uuid, full_name text, hostel_code text, is_demo boolean, college_id text, email text)
language sql stable security definer set search_path = '' as $$
  select s.id,s.full_name,s.hostel_code,s.is_demo,s.college_id,coalesce(s.demo_email,u.email::text)
  from public.students s join auth.users u on u.id=s.auth_user_id
  where s.id=(select marketplace_private.student_id())
$$;

create function public.enter_campus_demo(p_name text,p_email text,p_hostel text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  principal uuid := auth.uid();
  address text := lower(trim(p_email));
  profile_id uuid;
begin
  if not exists (select 1 from auth.users u where id=principal
    and coalesce((to_jsonb(u)->>'is_anonymous')::boolean,false)) then
    raise exception 'Start a demo session first.';
  end if;
  if address is null or char_length(address)>254 or address !~ '^[^@[:space:]]+@thapar[.]edu$' then
    raise exception 'Enter an @thapar.edu email.';
  end if;
  insert into public.students(auth_user_id,full_name,college_id,hostel_code,is_demo,demo_email)
    values(principal,trim(p_name),'DEMO-'||upper(left(replace(principal::text,'-',''),24)),p_hostel,true,address)
    on conflict(auth_user_id) do nothing;
  select id into profile_id from public.students where auth_user_id=principal and is_demo
    and demo_email=address and full_name=trim(p_name) and hostel_code=p_hostel;
  if profile_id is null then
    raise exception 'This browser already has a demo profile. Edit it in your dashboard or sign out to start a new demo.';
  end if;
  return profile_id;
end $$;

revoke all on function public.enter_campus_demo(text,text,text) from public,anon;
grant execute on function public.enter_campus_demo(text,text,text) to authenticated;

-- FILE: 20261204000200_public_user_ids.sql
-- Public identifiers are for display and session selection, never authentication.
alter table public.students
  add column public_id integer generated always as identity (start with 10000 maxvalue 99999),
  add constraint students_public_id_key unique (public_id),
  add constraint students_public_id_range check (public_id between 10000 and 99999);

grant select (public_id) on public.students to authenticated;

-- FILE: 20261204000300_private_demo_recovery.sql
-- The five-digit identifier is private. The database stores only a hash
-- of the separate, randomly generated recovery code.
alter table public.students add column recovery_code_hash bytea;

create function public.my_campus_user_id() returns integer
language sql stable security definer set search_path = '' as $$
  select public_id from public.students where id = (select marketplace_private.student_id())
$$;

create function public.set_demo_recovery_code(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_code is null or p_code !~ '^[0-9a-f]{32}$' then
    raise exception 'Invalid recovery code.';
  end if;
  update public.students set recovery_code_hash = sha256(convert_to(p_code,'UTF8'))
    where auth_user_id = (select auth.uid()) and id = (select marketplace_private.student_id())
      and is_demo and demo_email is not null;
  if not found then raise exception 'Sign in to your demo profile first.'; end if;
end $$;

create function public.recover_demo_profile(p_user_id integer,p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  principal uuid := auth.uid();
begin
  if p_code is null or p_code !~ '^[0-9a-f]{32}$' or
    not exists(select 1 from auth.users u where id=principal
      and coalesce((to_jsonb(u)->>'is_anonymous')::boolean,false)) or
    exists(select 1 from public.students where auth_user_id=principal) then
    raise exception 'The User ID or recovery code could not be verified.';
  end if;
  update public.students set auth_user_id=principal
    where public_id=p_user_id and is_demo and demo_email is not null
      and recovery_code_hash=sha256(convert_to(p_code,'UTF8'));
  if not found then raise exception 'The User ID or recovery code could not be verified.'; end if;
end $$;

revoke all on function public.my_campus_user_id(), public.set_demo_recovery_code(text),
  public.recover_demo_profile(integer,text) from public,anon;
grant execute on function public.my_campus_user_id(), public.set_demo_recovery_code(text),
  public.recover_demo_profile(integer,text) to authenticated;

-- FILE: 20261204000400_hide_user_id_from_directory.sql
revoke select (public_id) on public.students from authenticated;
