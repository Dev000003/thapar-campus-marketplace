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
