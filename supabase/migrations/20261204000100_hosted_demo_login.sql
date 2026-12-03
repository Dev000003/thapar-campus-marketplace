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
