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
