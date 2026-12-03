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
