create table patient_records (
  id bigint generated always as identity primary key,
  patient_ref uuid not null,
  full_name text not null,
  nic text,
  phone_number text,
  date_of_birth date,
  diagnosis text,
  notes text,
  copied_at timestamptz not null default now()
);

create index patient_records_ref on patient_records (patient_ref);
