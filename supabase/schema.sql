-- =============================================================================
-- Chembe's Cars — Supabase Database Schema, Triggers, Seed Data & RLS Policies
-- Run this entire script once in your Supabase Dashboard -> SQL Editor.
-- =============================================================================

-- 1. Extensions
create extension if not exists pgcrypto;

-- 2. Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 3. Tables
-- -----------------------------------------------------------------------------
-- 3a. App Settings (singleton row: id = 'default')
-- Controls storefront feature toggles, announcement banner, and USD rate.
create table if not exists public.app_settings (
  id text primary key default 'default' check (id = 'default'),
  user_id uuid references auth.users(id) on delete set null,
  currency_switcher boolean not null default true,
  compare_vehicles boolean not null default true,
  favorites_watchlist boolean not null default true,
  finance_calculator boolean not null default true,
  trade_in_estimator boolean not null default true,
  sell_your_car boolean not null default true,
  recently_viewed boolean not null default true,
  delivery_estimator boolean not null default true,
  driver_reviews boolean not null default true,
  test_drive_scheduler boolean not null default true,
  announcement_enabled boolean not null default false,
  announcement_text text not null default 'Special weekend viewing hours across Lusaka, Kitwe, and Ndola yards.',
  usd_exchange_rate numeric(10, 4) not null default 27.5 check (usd_exchange_rate > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3b. User Profiles (Admin User Database — NO plaintext passwords stored here;
-- authentication credentials live safely inside Supabase auth.users)
create table if not exists public.profiles (
  id text primary key,
  user_id uuid unique references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  phone text,
  role text not null default 'buyer' check (role in ('admin', 'buyer')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  last_login_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_user_id on public.profiles(user_id);
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_status on public.profiles(status);

-- 3c. Fleet Vehicles & User Seller Listings
create table if not exists public.vehicles (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  title text not null,
  short_title text not null,
  year integer not null check (year >= 1980 and year <= 2100),
  make text not null,
  model text not null,
  specs text not null,
  short_specs text not null,
  category text not null check (category in ('Pickup 4x4', 'SUV')),
  yard text not null check (yard in ('Lusaka', 'Kitwe', 'Ndola')),
  yard_address text not null,
  price_zmw bigint not null check (price_zmw >= 0),
  mileage_km integer not null default 0 check (mileage_km >= 0),
  fuel text not null,
  transmission text not null,
  drivetrain text not null,
  engine text not null,
  color text not null,
  seats integer not null default 5 check (seats between 1 and 20),
  image text not null,
  description text not null default '',
  inspection_highlights text[] not null default '{}',
  documents text[] not null default '{}',
  is_user_listing boolean not null default false,
  seller_phone text,
  status text not null default 'Available' check (status in ('Available', 'Reserved', 'Confirmed', 'Sold')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_vehicles_user_id on public.vehicles(user_id);
create index if not exists idx_vehicles_yard on public.vehicles(yard);
create index if not exists idx_vehicles_category on public.vehicles(category);
create index if not exists idx_vehicles_status on public.vehicles(status);

-- 3d. Delivery Rates (10 Zambian provinces)
create table if not exists public.delivery_rates (
  province text primary key,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  hub_city text not null,
  from_lusaka_zmw bigint not null default 0 check (from_lusaka_zmw >= 0),
  from_copperbelt_zmw bigint not null default 0 check (from_copperbelt_zmw >= 0),
  transit_days_from_lusaka text not null,
  transit_days_from_copperbelt text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3e. Reservations (Vehicle Holds / Orders)
create table if not exists public.reservations (
  reference text primary key,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  vehicle_ids text[] not null default '{}',
  vehicles jsonb not null default '[]'::jsonb,
  total_zmw bigint not null default 0 check (total_zmw >= 0),
  trade_in_credit_zmw bigint check (trade_in_credit_zmw is null or trade_in_credit_zmw >= 0),
  customer_name text not null,
  customer_email text not null,
  hold_until text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reservations_user_id on public.reservations(user_id);
create index if not exists idx_reservations_created_at on public.reservations(created_at desc);

-- 3f. Test-Drive Bookings
create table if not exists public.test_drives (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  vehicle_id text references public.vehicles(id) on delete set null,
  vehicle_title text not null,
  yard text not null check (yard in ('Lusaka', 'Kitwe', 'Ndola')),
  date text not null,
  time_slot text not null,
  name text not null,
  phone text not null,
  notes text,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'canceled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_test_drives_user_id on public.test_drives(user_id);
create index if not exists idx_test_drives_status on public.test_drives(status);

-- 3g. Customer Inquiries
create table if not exists public.inquiries (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  name text not null,
  phone text not null,
  message text not null,
  vehicle_id text references public.vehicles(id) on delete set null,
  yard text check (yard is null or yard in ('Lusaka', 'Kitwe', 'Ndola')),
  preferred_date text,
  preferred_time text,
  status text not null default 'new' check (status in ('new', 'contacted', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_inquiries_user_id on public.inquiries(user_id);
create index if not exists idx_inquiries_status on public.inquiries(status);

-- 3h. Driver Reviews (moderated via hidden boolean)
create table if not exists public.reviews (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  author text not null,
  city text not null,
  vehicle_purchased text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reviews_user_id on public.reviews(user_id);
create index if not exists idx_reviews_hidden on public.reviews(hidden);

-- 3i. Per-user Storefront Preferences (Watchlist, Recently Viewed, Compare, Bag)
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  favorite_ids text[] not null default '{}',
  recent_ids text[] not null default '{}',
  compare_ids text[] not null default '{}',
  reserved_ids text[] not null default '{}',
  currency text not null default 'ZMW' check (currency in ('ZMW', 'USD')),
  trade_in_credit_zmw bigint not null default 0 check (trade_in_credit_zmw >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Security Helpers & Triggers
-- -----------------------------------------------------------------------------
-- Admin helper (SECURITY DEFINER avoids recursive RLS lookup on profiles)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(lower(auth.jwt() ->> 'email') in ('chembemulila89@gmail.com', 'mulilachembe@yahoo.com'), false)
    or exists (
      select 1
      from public.profiles p
      where p.user_id = auth.uid()
        and p.role = 'admin'
        and p.status = 'active'
    );
$$;

-- Prevent non-admins from escalating their own role or unsuspending themselves
create or replace function public.guard_profile_privilege_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.role := old.role;
    new.status := old.status;
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_guard_privileges on public.profiles;
create trigger trg_profiles_guard_privileges
before update on public.profiles
for each row execute function public.guard_profile_privilege_columns();

-- Automatically create a profile row when a new Supabase Auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  default_name text;
  assigned_role text;
begin
  default_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    initcap(split_part(coalesce(new.email, 'buyer'), '@', 1))
  );
  assigned_role := case
    when lower(coalesce(new.email, '')) in ('chembemulila89@gmail.com', 'mulilachembe@yahoo.com') then 'admin'
    else 'buyer'
  end;

  insert into public.profiles (id, user_id, name, email, role, status, last_login_at)
  values (
    'USR-' || upper(substr(replace(new.id::text, '-', ''), 1, 8)),
    new.id,
    default_name,
    lower(new.email),
    assigned_role,
    'active',
    now()
  )
  on conflict (email) do update
    set user_id = excluded.user_id,
        last_login_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Apply updated_at triggers to all tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'app_settings',
    'profiles',
    'vehicles',
    'delivery_rates',
    'reservations',
    'test_drives',
    'inquiries',
    'reviews',
    'user_preferences'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      tbl, tbl
    );
  end loop;
end;
$$;

-- 5. Enable Row Level Security (RLS) on Every Table
-- -----------------------------------------------------------------------------
alter table public.app_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.delivery_rates enable row level security;
alter table public.reservations enable row level security;
alter table public.test_drives enable row level security;
alter table public.inquiries enable row level security;
alter table public.reviews enable row level security;
alter table public.user_preferences enable row level security;

-- 6. RLS Policies (strict auth.uid() ownership + admin access)
-- -----------------------------------------------------------------------------
-- app_settings
drop policy if exists "app_settings_public_read" on public.app_settings;
create policy "app_settings_public_read"
  on public.app_settings for select
  using (true);

drop policy if exists "app_settings_admin_write" on public.app_settings;
create policy "app_settings_admin_write"
  on public.app_settings for all
  using (public.is_admin())
  with check (public.is_admin());

-- profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "profiles_insert_own_or_admin" on public.profiles;
create policy "profiles_insert_own_or_admin"
  on public.profiles for insert
  with check ((auth.uid() = user_id and role = 'buyer' and status = 'active') or public.is_admin());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin"
  on public.profiles for delete
  using (public.is_admin());

-- vehicles (public catalog; users manage their own listings, admins manage all)
drop policy if exists "vehicles_public_read" on public.vehicles;
create policy "vehicles_public_read"
  on public.vehicles for select
  using (true);

drop policy if exists "vehicles_insert_own_or_admin" on public.vehicles;
create policy "vehicles_insert_own_or_admin"
  on public.vehicles for insert
  with check ((auth.uid() = user_id and is_user_listing = true) or public.is_admin());

drop policy if exists "vehicles_update_own_or_admin" on public.vehicles;
create policy "vehicles_update_own_or_admin"
  on public.vehicles for update
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "vehicles_delete_own_or_admin" on public.vehicles;
create policy "vehicles_delete_own_or_admin"
  on public.vehicles for delete
  using (auth.uid() = user_id or public.is_admin());

-- delivery_rates (public read; admin write)
drop policy if exists "delivery_rates_public_read" on public.delivery_rates;
create policy "delivery_rates_public_read"
  on public.delivery_rates for select
  using (true);

drop policy if exists "delivery_rates_admin_write" on public.delivery_rates;
create policy "delivery_rates_admin_write"
  on public.delivery_rates for all
  using (public.is_admin())
  with check (public.is_admin());

-- reservations (owned by auth.uid(), full access for admin)
drop policy if exists "reservations_select_own_or_admin" on public.reservations;
create policy "reservations_select_own_or_admin"
  on public.reservations for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "reservations_insert_own_or_admin" on public.reservations;
create policy "reservations_insert_own_or_admin"
  on public.reservations for insert
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "reservations_update_own_or_admin" on public.reservations;
create policy "reservations_update_own_or_admin"
  on public.reservations for update
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "reservations_delete_own_or_admin" on public.reservations;
create policy "reservations_delete_own_or_admin"
  on public.reservations for delete
  using (auth.uid() = user_id or public.is_admin());

-- test_drives (owned by auth.uid(), full access for admin)
drop policy if exists "test_drives_select_own_or_admin" on public.test_drives;
create policy "test_drives_select_own_or_admin"
  on public.test_drives for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "test_drives_insert_own_or_admin" on public.test_drives;
create policy "test_drives_insert_own_or_admin"
  on public.test_drives for insert
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "test_drives_update_own_or_admin" on public.test_drives;
create policy "test_drives_update_own_or_admin"
  on public.test_drives for update
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "test_drives_delete_own_or_admin" on public.test_drives;
create policy "test_drives_delete_own_or_admin"
  on public.test_drives for delete
  using (auth.uid() = user_id or public.is_admin());

-- inquiries (owned by auth.uid(), full access for admin)
drop policy if exists "inquiries_select_own_or_admin" on public.inquiries;
create policy "inquiries_select_own_or_admin"
  on public.inquiries for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "inquiries_insert_own_or_admin" on public.inquiries;
create policy "inquiries_insert_own_or_admin"
  on public.inquiries for insert
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "inquiries_update_own_or_admin" on public.inquiries;
create policy "inquiries_update_own_or_admin"
  on public.inquiries for update
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "inquiries_delete_own_or_admin" on public.inquiries;
create policy "inquiries_delete_own_or_admin"
  on public.inquiries for delete
  using (auth.uid() = user_id or public.is_admin());

-- reviews (visible reviews public; own & admin see hidden; owner/admin modify)
drop policy if exists "reviews_select_visible_own_or_admin" on public.reviews;
create policy "reviews_select_visible_own_or_admin"
  on public.reviews for select
  using (hidden = false or auth.uid() = user_id or public.is_admin());

drop policy if exists "reviews_insert_own_or_admin" on public.reviews;
create policy "reviews_insert_own_or_admin"
  on public.reviews for insert
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "reviews_update_own_or_admin" on public.reviews;
create policy "reviews_update_own_or_admin"
  on public.reviews for update
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

drop policy if exists "reviews_delete_own_or_admin" on public.reviews;
create policy "reviews_delete_own_or_admin"
  on public.reviews for delete
  using (auth.uid() = user_id or public.is_admin());

-- user_preferences (strictly owned by auth.uid())
drop policy if exists "user_preferences_own_all" on public.user_preferences;
create policy "user_preferences_own_all"
  on public.user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 7. Seed Initial Storefront Data (idempotent)
-- -----------------------------------------------------------------------------
insert into public.app_settings (
  id,
  currency_switcher,
  compare_vehicles,
  favorites_watchlist,
  finance_calculator,
  trade_in_estimator,
  sell_your_car,
  recently_viewed,
  delivery_estimator,
  driver_reviews,
  test_drive_scheduler,
  announcement_enabled,
  announcement_text,
  usd_exchange_rate
)
values (
  'default',
  true, true, true, true, true, true, true, true, true, true,
  false,
  'Special weekend viewing hours across Lusaka, Kitwe, and Ndola yards.',
  27.5
)
on conflict (id) do nothing;

insert into public.profiles (id, name, email, phone, role, status)
values
  (
    'USR-001',
    'Chembe Mulila',
    'chembemulila89@gmail.com',
    '+260 767486515',
    'admin',
    'active'
  ),
  (
    'USR-002',
    'Chembe Mulila',
    'mulilachembe@yahoo.com',
    '+260 767486515',
    'admin',
    'active'
  )
on conflict (email) do update
  set role = 'admin',
      status = 'active';

insert into public.delivery_rates (
  province, hub_city, from_lusaka_zmw, from_copperbelt_zmw, transit_days_from_lusaka, transit_days_from_copperbelt
)
values
  ('Lusaka', 'Lusaka', 0, 6500, 'Same day', '1–2 days'),
  ('Copperbelt', 'Kitwe / Ndola', 6500, 0, '1–2 days', 'Same day'),
  ('Central', 'Kabwe', 4200, 5200, '1 day', '1 day'),
  ('Southern', 'Livingstone', 8900, 13500, '1–2 days', '2–3 days'),
  ('Eastern', 'Chipata', 10500, 14800, '2 days', '3 days'),
  ('North-Western', 'Solwezi', 11200, 6200, '2–3 days', '1 day'),
  ('Northern', 'Kasama', 14200, 12900, '3 days', '2–3 days'),
  ('Luapula', 'Mansa', 13400, 7900, '2–3 days', '1–2 days'),
  ('Muchinga', 'Chinsali', 12800, 11500, '2–3 days', '2–3 days'),
  ('Western', 'Mongu', 12500, 16200, '2–3 days', '3–4 days')
on conflict (province) do nothing;

insert into public.vehicles (
  id, title, short_title, year, make, model, specs, short_specs, category,
  yard, yard_address, price_zmw, mileage_km, fuel, transmission, drivetrain,
  engine, color, seats, image, description, inspection_highlights, documents,
  is_user_listing, status
)
values
  (
    'ZM-101', '2022 Toyota Hilux GD-6', '2022 Toyota Hilux GD-6', 2022, 'Toyota', 'Hilux GD-6',
    '2.8L Turbo Diesel · Automatic · 4WD', '2.8L Diesel · Auto · 4WD', 'Pickup 4x4',
    'Lusaka', 'Plot 4820, Great East Road, Lusaka', 795000, 48200, 'Turbo Diesel',
    '6-Speed Automatic', '4WD High/Low Range', '2.8L 1GD-FTV', 'Glacier White', 5,
    'https://lh3.googleusercontent.com/aida/ALJJyrAKZRnRIwG2l62q8zWwRJz9LZqlqJxHrFxDQyQx3r5x9t1JIwhRvH77dQ_jQ7MpMoHwMiqACscgcThpF93Mu6PU-2dOItNJ6-jpbujZNAmaK6qLGOb1LLjN0rggnWC5zIiqr5PUs2C6zfiXkEEfCs4T08QJEZXreASUEmsy_jFzi9r-Nbpk5qMFLqYaCZm8LePnabtVEZzyGZ_acfPP9R2QiIGH7UXOxC8Mcw75C6UM_Zw',
    'Built for both Great East Road commuting and up-country highway runs. Fully inspected GD-6 Raider double cab with rear diff lock, tow bar, and clean service history.',
    array[
      '140-point chassis, suspension & 4WD transfer case passed',
      'Fresh engine oil, diesel filter & coolant flush completed',
      'All-terrain tires with 75%+ tread depth remaining',
      'Cold A/C, reverse camera & Apple CarPlay verified'
    ],
    array[
      'ZRA Customs Duty Paid Clearance',
      'RTSA White Book Title Ready',
      'INTERPOL & Chassis Verification Report'
    ],
    false, 'Available'
  ),
  (
    'ZM-102', '2021 Toyota Land Cruiser Prado TX-L', '2021 Toyota Land Cruiser Prado', 2021, 'Toyota', 'Land Cruiser Prado TX-L',
    '2.8L Diesel · 7-Seater · Sunroof', '2.8L Diesel · 7-Seater', 'SUV',
    'Lusaka', 'Plot 4820, Great East Road, Lusaka', 1180000, 39400, 'Turbo Diesel',
    '6-Speed Automatic', 'Full-Time 4WD', '2.8L D-4D', 'Pearl White', 7,
    'https://lh3.googleusercontent.com/aida/ALJJyrB7V3uFCddIzDAT2iVeXXP1kO79F-nB-IHdbjtc3zKDuDRsZQ52BLjzuDqi1nUp77SuSN9BmGcVKkp_kZJO5alwSqKdEqyCT4j-c09C3wyecpF2ftbr1xzd1B2oAknrdP5xArKmz9_IEL36HxBIPAadJERtpElpmUeLi650bu6oIiErpHTPQJ-CmxFiTW6i0SjmHyRG8PG1SQ1mjEtblTCTqnL6e6eqT_d2-1jjwvWeleCW',
    'Executive 7-seater Prado TX-L tailored for family comfort and diplomatic or corporate travel across Zambia. Features leather trim, electric sunroof, and dual-zone climate control.',
    array[
      'Full cooling system & intercooler pressure test passed',
      'KDSS suspension & brake pads inspected at 85%',
      'Three-row leather cabin professionally detailed',
      'Spare wheel & full tool kit present'
    ],
    array[
      'ZRA Customs Duty Paid Clearance',
      'RTSA White Book Title Ready',
      '24-Hour Transfer Package Included'
    ],
    false, 'Available'
  ),
  (
    'ZM-103', '2020 Toyota Harrier Hybrid', '2020 Toyota Harrier Hybrid', 2020, 'Toyota', 'Harrier Hybrid',
    '2.5L Hybrid · CVT · Leather Interior', '2.5L Hybrid · CVT', 'SUV',
    'Kitwe', 'Plot 1204, Independence Avenue, Kitwe', 485000, 52100, 'Petrol Hybrid',
    'e-CVT Automatic', 'E-Four AWD', '2.5L Dynamic Force Hybrid', 'Graphite Metallic', 5,
    'https://lh3.googleusercontent.com/aida/ALJJyrCifrAjhMXdTi1aO009S4WV7xSsUJguVf1O8MJFSKIpGuXcn6sfjUPIdW0Voc77O2PgrbrgDtmV0b9Z_ke0tu9KEd-vHsVeNkqODNiq7My8wSA5H9e4dqHOqHIoxJhYYmP4I8vsAhrTZXi187YAfBlZ2mFsAvTs2FtuQNYE0UhaVP1lS8DVhoYNyddHFSmQUIzRXznb_ymFpQVYUBqj33CFM-8bIWpK18YwWdx6IVPCmlqwa4I',
    'Refined city SUV with impressive fuel economy for Kitwe and Copperbelt daily driving. Verified hybrid battery health report, leather interior, and panoramic safety suite.',
    array[
      'Hybrid battery pack diagnostics verified at 94% health',
      'Regenerative braking & inverter cooling checked',
      'Power tailgate, lane assist & parking sensors tested',
      'Zero structural repairs confirmed on chassis scan'
    ],
    array[
      'ZRA Customs Duty Paid Clearance',
      'RTSA White Book Title Ready',
      'Hybrid Battery Diagnostic Certificate'
    ],
    false, 'Available'
  ),
  (
    'ZM-104', '2022 Ford Ranger Wildtrak 4x4', '2022 Ford Ranger Wildtrak', 2022, 'Ford', 'Ranger Wildtrak 4x4',
    '2.0L Bi-Turbo · 10-Speed Auto · 4x4', '2.0L Bi-Turbo · 4x4', 'Pickup 4x4',
    'Ndola', 'Plot 885, Broadway Road, Ndola', 840000, 34800, 'Bi-Turbo Diesel',
    '10-Speed Automatic', '4x4 Shift-on-the-Fly', '2.0L Bi-Turbo EcoBlue', 'Carbonized Grey', 5,
    'https://lh3.googleusercontent.com/aida/ALJJyrA15NOhgV_SH8X6Ip2LKYieB4DSDt-7TtGLqDlaYcrXkRQDnFj-oq6y63C01lH-YQKhck9E0JvEfBcqO8PbSd3GJvtCOLLQvZAAvPGQrCER1KFEfS1NEn4UfmNF-hlp71fwtyrQdvk9i_v4uKSp9tBkzaYnNJbKqXSagPM_VG2WqSv7ugfCuJM9pX5LuIfkIrMI01G7cYQEdXB6MsooK5XCFoIt5iCocT6fewMGjVGHJiAxZQ',
    'Mine-site ready and highway poised. This Wildtrak combines 2.0L Bi-Turbo torque with a smooth 10-speed gearbox, roller shutter bed cover, and signature orange-stitched interior.',
    array[
      'Bi-turbo boost pressure & 10-speed transmission scanned',
      'Underbody skid plates & front suspension checked',
      'Factory roller shutter & bed liner intact',
      'Adaptive cruise control & 360° sensors operational'
    ],
    array[
      'ZRA Customs Duty Paid Clearance',
      'RTSA White Book Title Ready',
      'Complete Service History Logbook'
    ],
    false, 'Available'
  )
on conflict (id) do nothing;

insert into public.reviews (id, author, city, vehicle_purchased, rating, comment, hidden, created_at)
values
  (
    'REV-1', 'Chanda Mwansa', 'Lusaka', 'Toyota Hilux GD-6', 5,
    'Reserved online Friday evening and picked up on Great East Road Saturday morning. White book and ZRA clearance were completely ready.',
    false, '2026-10-14T00:00:00.000Z'
  ),
  (
    'REV-2', 'Mutale Kapembwa', 'Kitwe', 'Toyota Harrier Hybrid', 5,
    'The hybrid battery health report gave me peace of mind before paying a ngwee. Transparent pricing and zero back-and-forth.',
    false, '2026-11-02T00:00:00.000Z'
  ),
  (
    'REV-3', 'Bwalya Tembo', 'Livingstone', 'Ford Ranger Wildtrak', 4,
    'Video walkaround from the Ndola yard matched the truck accurately. Car arrived in Livingstone on carrier right inside two days.',
    false, '2026-11-28T00:00:00.000Z'
  )
on conflict (id) do nothing;

-- =============================================================================
-- 8. Upgrade Extensions (Profile details, Multi-photo gallery, Mobile Money
--    deposit tracking, Saved searches, Price alerts, Vehicle notes, Vehicle
--    photo read policy)
-- =============================================================================
alter table public.profiles add column if not exists city text;
alter table public.profiles add column if not exists avatar_path text;
alter table public.profiles add column if not exists preferred_yard text
  check (preferred_yard is null or preferred_yard in ('Lusaka', 'Kitwe', 'Ndola'));

alter table public.vehicles add column if not exists gallery_images text[] not null default '{}';

alter table public.reservations add column if not exists deposit_method text
  check (deposit_method is null or deposit_method in ('none', 'lenco', 'airtel', 'mtn', 'zamtel'));
alter table public.reservations add column if not exists deposit_phone text;
alter table public.reservations add column if not exists deposit_reference text;
alter table public.reservations add column if not exists deposit_amount_zmw bigint
  check (deposit_amount_zmw is null or deposit_amount_zmw >= 0);
alter table public.reservations add column if not exists deposit_status text not null default 'none'
  check (deposit_status in ('none', 'pending', 'confirmed'));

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

drop policy if exists "app_files_public_read_vehicles" on storage.objects;
create policy "app_files_public_read_vehicles"
  on storage.objects for select
  using (
    bucket_id = 'app-files'
    and (storage.foldername(name))[2] = 'vehicles'
  );

-- Sell Your Car Requests Inbox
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

drop policy if exists "sell_requests_public_insert" on public.sell_requests;
create policy "sell_requests_public_insert"
  on public.sell_requests for insert
  with check (status = 'pending');

drop policy if exists "sell_requests_select_own_or_admin" on public.sell_requests;
create policy "sell_requests_select_own_or_admin"
  on public.sell_requests for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "sell_requests_update_admin" on public.sell_requests;
create policy "sell_requests_update_admin"
  on public.sell_requests for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "sell_requests_delete_own_or_admin" on public.sell_requests;
create policy "sell_requests_delete_own_or_admin"
  on public.sell_requests for delete
  using ((auth.uid() = user_id and status = 'pending') or public.is_admin());

-- Transactional Email Idempotency Log & Optional Buyer Email Columns
create table if not exists public.email_notifications (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  email_type text not null check (email_type in ('order_confirmed', 'status_update', 'activity')),
  source_table text not null,
  source_id text not null,
  recipient_email text not null,
  subject text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  resend_id text,
  error_message text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists idx_email_notifications_source
  on public.email_notifications(source_table, source_id);
create index if not exists idx_email_notifications_created_at
  on public.email_notifications(created_at desc);

alter table public.email_notifications enable row level security;

drop policy if exists "email_notifications_select_admin" on public.email_notifications;
create policy "email_notifications_select_admin"
  on public.email_notifications for select
  using (public.is_admin());

alter table public.test_drives add column if not exists customer_email text;
alter table public.inquiries add column if not exists customer_email text;

