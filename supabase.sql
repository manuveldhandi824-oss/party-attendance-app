-- Run this entire script in Supabase Dashboard > SQL Editor.
-- Then create an admin user in Authentication > Users and assign its profile role below.

create table if not exists public.parties (
  id text primary key,
  title text not null default 'GRAND PARTY NIGHT',
  chief_guest text not null default 'Chief Guest Name',
  event_date timestamptz,
  venue text not null default 'Venue location to be announced',
  message text default 'An evening of celebration, music and memories',
  map_url text,
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'employee' check (role in ('admin','employee'))
);

create table if not exists public.attendance (
  id bigint generated always as identity primary key,
  party_id text not null references public.parties(id) on delete cascade,
  employee_name text not null check (length(trim(employee_name)) between 1 and 100),
  employee_id text not null check (length(trim(employee_id)) between 1 and 40),
  response text not null check (response in ('YES','NO')),
  created_at timestamptz not null default now(),
  unique (party_id, employee_id)
);

create table if not exists public.party_counts (
  party_id text primary key references public.parties(id) on delete cascade,
  yes_count integer not null default 0,
  no_count integer not null default 0
);

insert into public.parties(id) values ('main-party') on conflict do nothing;
insert into public.party_counts(party_id) values ('main-party') on conflict do nothing;

create or replace function public.is_party_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.add_attendance_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.party_counts(party_id,yes_count,no_count)
  values (new.party_id, case when new.response='YES' then 1 else 0 end,
                    case when new.response='NO' then 1 else 0 end)
  on conflict (party_id) do update set
    yes_count = public.party_counts.yes_count + excluded.yes_count,
    no_count = public.party_counts.no_count + excluded.no_count;
  return new;
end;
$$;

drop trigger if exists attendance_count_trigger on public.attendance;
create trigger attendance_count_trigger
after insert on public.attendance
for each row execute function public.add_attendance_count();

alter table public.parties enable row level security;
alter table public.profiles enable row level security;
alter table public.attendance enable row level security;
alter table public.party_counts enable row level security;

-- Everyone can see the invitation and aggregate counts.
drop policy if exists "Public can read party" on public.parties;
create policy "Public can read party" on public.parties for select to anon, authenticated using (true);
drop policy if exists "Admins manage party" on public.parties;
create policy "Admins manage party" on public.parties for all to authenticated using (public.is_party_admin()) with check (public.is_party_admin());

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select to authenticated using (id=auth.uid());
drop policy if exists "Admins read profiles" on public.profiles;
create policy "Admins read profiles" on public.profiles for select to authenticated using (public.is_party_admin());

-- Employees can submit once. No public update or delete policy is intentionally provided.
drop policy if exists "Public submit attendance" on public.attendance;
create policy "Public submit attendance" on public.attendance for insert to anon, authenticated with check (
  length(trim(employee_name)) between 1 and 100
  and length(trim(employee_id)) between 1 and 40
  and response in ('YES','NO')
);
drop policy if exists "Admins read attendance" on public.attendance;
create policy "Admins read attendance" on public.attendance for select to authenticated using (public.is_party_admin());

drop policy if exists "Public read counts" on public.party_counts;
create policy "Public read counts" on public.party_counts for select to anon, authenticated using (true);

-- Photo storage bucket. Public read + public uploads; admin can also upload.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('party-photos','party-photos',true,5242880,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public=true,file_size_limit=5242880,
  allowed_mime_types=array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Public view party photos" on storage.objects;
create policy "Public view party photos" on storage.objects for select to anon,authenticated using (bucket_id='party-photos');
drop policy if exists "Public upload party photos" on storage.objects;
create policy "Public upload party photos" on storage.objects for insert to anon,authenticated with check (bucket_id='party-photos');
drop policy if exists "Admin delete party photos" on storage.objects;
create policy "Admin delete party photos" on storage.objects for delete to authenticated using (bucket_id='party-photos' and public.is_party_admin());

-- Enable Realtime for the aggregate counter table.
do $$
begin
  alter publication supabase_realtime add table public.party_counts;
exception when duplicate_object then null;
when undefined_object then null;
end $$;

-- ADMIN SETUP:
-- 1. Create the admin account in Authentication > Users > Add user.
-- 2. Copy that user's UUID and run:
-- insert into public.profiles(id, role)
-- values ('PASTE-AUTH-USER-UUID-HERE', 'admin')
-- on conflict (id) do update set role='admin';
