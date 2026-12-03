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
