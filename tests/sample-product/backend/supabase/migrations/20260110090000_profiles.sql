create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null,
  phone_number text,
  nic text,
  date_of_birth date,
  blood_group text,
  allergies text,
  latitude double precision,
  longitude double precision
);

alter table public.profiles enable row level security;

create policy "Patients read their profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy "Patients create their profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

create policy "Patients update their profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create table public.push_tokens (
  user_id uuid primary key references auth.users on delete cascade,
  push_token text not null
);

alter table public.push_tokens enable row level security;

create policy "Patients manage their push token" on public.push_tokens
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
