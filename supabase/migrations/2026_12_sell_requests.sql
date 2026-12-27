-- =============================================================================
-- Chembe's Cars — Sell Your Car Requests Inbox Migration
-- Run this once in Supabase Dashboard -> SQL Editor (safe to re-run).
-- =============================================================================

create table if not exists public.sell_requests (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  seller_name text not null,
  seller_email text,
  seller_phone text not null,
  make text not null,
  model text not null,
  year integer not null check (year >= 1980 and year <= 2100),
  category text not null check (category in ('Pickup 4x4', 'SUV')),
  yard text not null check (yard in ('Lusaka', 'Kitwe', 'Ndola')),
  mileage_km integer not null default 0 check (mileage_km >= 0),
  asking_price_zmw bigint not null check (asking_price_zmw > 0),
  fuel text not null default 'Turbo Diesel',
  description text not null default '',
  photo_paths text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'contacted', 'approved', 'declined')),
  admin_notes text,
  published_vehicle_id text references public.vehicles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sell_requests_user_id on public.sell_requests(user_id);
create index if not exists idx_sell_requests_status on public.sell_requests(status);
create index if not exists idx_sell_requests_created_at on public.sell_requests(created_at desc);

drop trigger if exists trg_sell_requests_updated_at on public.sell_requests;
create trigger trg_sell_requests_updated_at
  before update on public.sell_requests
  for each row execute function public.set_updated_at();

alter table public.sell_requests enable row level security;

-- Anyone (signed-in or guest) can submit a Sell Your Car request
drop policy if exists "sell_requests_public_insert" on public.sell_requests;
create policy "sell_requests_public_insert"
  on public.sell_requests for insert
  with check (status = 'pending');

-- Sellers can view their own requests; admins can view all
drop policy if exists "sell_requests_select_own_or_admin" on public.sell_requests;
create policy "sell_requests_select_own_or_admin"
  on public.sell_requests for select
  using (auth.uid() = user_id or public.is_admin());

-- Only admins can update status/notes or approve requests
drop policy if exists "sell_requests_update_admin" on public.sell_requests;
create policy "sell_requests_update_admin"
  on public.sell_requests for update
  using (public.is_admin())
  with check (public.is_admin());

-- Owners can withdraw pending requests; admins can delete any
drop policy if exists "sell_requests_delete_own_or_admin" on public.sell_requests;
create policy "sell_requests_delete_own_or_admin"
  on public.sell_requests for delete
  using ((auth.uid() = user_id and status = 'pending') or public.is_admin());
