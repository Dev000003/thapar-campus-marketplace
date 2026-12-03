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
