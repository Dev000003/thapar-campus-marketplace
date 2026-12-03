-- PGlite's demo transport fans out change notifications to the two actual members.
create function classroom_meta.notify_members() returns trigger
language plpgsql security definer set search_path='' as $$
declare member uuid;
begin
  for member in select student_id from public.conversation_members where conversation_id=new.conversation_id loop
    perform pg_notify('market_'||replace(member::text,'-',''),new.conversation_id::text);
  end loop;
  return new;
end $$;
create trigger classroom_message_delivery after insert on public.messages
for each row execute function classroom_meta.notify_members();
