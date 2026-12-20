-- =============================================================================
-- Chembe's Cars — Upgrade Migration (Profile, Gallery, Alerts, Notes, Searches,
-- Deposit Info & Public Read Policy for Vehicle Photos in app-files)
-- Run this once in Supabase Dashboard -> SQL Editor (safe to re-run).
-- =============================================================================

-- 1. Extend profiles with user profile details & avatar path
alter table public.profiles add column if not exists city text;
alter table public.profiles add column if not exists avatar_path text;
alter table public.profiles add column if not exists preferred_yard text
  check (preferred_yard is null or preferred_yard in ('Lusaka', 'Kitwe', 'Ndola'));

-- 2. Extend vehicles with multi-photo gallery paths
alter table public.vehicles add column if not exists gallery_images text[] not null default '{}';

-- 3. Extend reservations with Mobile Money deposit tracking
alter table public.reservations add column if not exists deposit_method text
  check (deposit_method is null or deposit_method in ('none', 'lenco', 'airtel', 'mtn', 'zamtel'));
alter table public.reservations add column if not exists deposit_phone text;
alter table public.reservations add column if not exists deposit_reference text;
alter table public.reservations add column if not exists deposit_amount_zmw bigint
  check (deposit_amount_zmw is null or deposit_amount_zmw >= 0);
alter table public.reservations add column if not exists deposit_status text not null default 'none'
  check (deposit_status in ('none', 'pending', 'confirmed'));

-- 4. Extend user_preferences with full user settings & financing snapshot
alter table public.user_preferences add column if not exists preferred_yard text not null default 'Lusaka'
  check (preferred_yard in ('Lusaka', 'Kitwe', 'Ndola'));
alter table public.user_preferences add column if not exists preferred_province text not null default 'Lusaka';
alter table public.user_preferences add column if not exists price_drop_emails boolean not null default true;
alter table public.user_preferences add column if not exists test_drive_sms boolean not null default true;
alter table public.user_preferences add column if not exists new_arrivals_newsletter boolean not null default false;
alter table public.user_preferences add column if not exists monthly_budget_zmw bigint not null default 18000
  check (monthly_budget_zmw >= 1000);
alter table public.user_preferences add column if not exists down_payment_pct integer not null default 25
  check (down_payment_pct between 0 and 80);
alter table public.user_preferences add column if not exists loan_term_months integer not null default 48
  check (loan_term_months between 12 and 72);

-- 5. New user-owned tables: saved_searches, price_alerts, vehicle_notes
create table if not exists public.saved_searches (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  label text not null,
  query text not null default '',
  category text not null default 'all',
  yard text not null default 'all',
  fuel text not null default 'all',
  max_price_zmw bigint not null default 2000000,
  sort_by text not null default 'featured',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_searches_user_id on public.saved_searches(user_id);

create table if not exists public.price_alerts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  vehicle_id text not null references public.vehicles(id) on delete cascade,
  vehicle_title text not null,
  target_price_zmw bigint not null check (target_price_zmw > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, vehicle_id)
);

create index if not exists idx_price_alerts_user_id on public.price_alerts(user_id);

create table if not exists public.vehicle_notes (
  id text primary key default ('NOTE-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  vehicle_id text not null references public.vehicles(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, vehicle_id)
);

create index if not exists idx_vehicle_notes_user_id on public.vehicle_notes(user_id);

-- updated_at triggers
do $$
declare
  tbl text;
begin
  foreach tbl in array array['saved_searches', 'price_alerts', 'vehicle_notes'] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      tbl, tbl
    );
  end loop;
end;
$$;

-- RLS policies strictly scoped to auth.uid()
alter table public.saved_searches enable row level security;
alter table public.price_alerts enable row level security;
alter table public.vehicle_notes enable row level security;

drop policy if exists "saved_searches_own_all" on public.saved_searches;
create policy "saved_searches_own_all"
  on public.saved_searches for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "price_alerts_own_all" on public.price_alerts;
create policy "price_alerts_own_all"
  on public.price_alerts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "vehicle_notes_own_all" on public.vehicle_notes;
create policy "vehicle_notes_own_all"
  on public.vehicle_notes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. Storage Policy: allow shoppers to view vehicle photos inside app-files
-- while keeping user avatars & other folders strictly private to auth.uid().
-- Folder convention: <user_id>/vehicles/<vehicle_id>/<uuid>.<ext>
drop policy if exists "app_files_public_read_vehicles" on storage.objects;
create policy "app_files_public_read_vehicles"
  on storage.objects for select
  using (
    bucket_id = 'app-files'
    and (storage.foldername(name))[2] = 'vehicles'
  );
