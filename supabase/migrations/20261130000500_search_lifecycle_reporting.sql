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
