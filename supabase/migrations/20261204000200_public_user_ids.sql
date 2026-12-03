-- Public identifiers are for display and session selection, never authentication.
alter table public.students
  add column public_id integer generated always as identity (start with 10000 maxvalue 99999),
  add constraint students_public_id_key unique (public_id),
  add constraint students_public_id_range check (public_id between 10000 and 99999);

grant select (public_id) on public.students to authenticated;
