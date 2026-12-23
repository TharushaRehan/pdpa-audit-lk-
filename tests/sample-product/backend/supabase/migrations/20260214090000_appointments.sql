create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references auth.users on delete set null,
  patient_name text not null,
  symptoms text not null,
  priority text not null default 'normal',
  status text not null default 'requested',
  deleted_at timestamptz
);

grant select, insert, update on public.appointments to authenticated;

create table public.opening_hours (
  day text primary key,
  opens time,
  closes time
);

alter table public.opening_hours enable row level security;

create policy "Anyone reads opening hours" on public.opening_hours
  for select to anon, authenticated using (true);

grant select on public.opening_hours to anon, authenticated;
