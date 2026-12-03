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
