-- Migration: Allow 'Sold' status on public.vehicles alongside Available, Reserved, and Confirmed
-- Safe to run multiple times in Supabase SQL Editor.

do $$
declare
  constraint_name text;
begin
  -- Drop any existing CHECK constraint on public.vehicles that references the status column
  for constraint_name in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'vehicles'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%status%'
  loop
    execute format('alter table public.vehicles drop constraint if exists %I', constraint_name);
  end loop;

  alter table public.vehicles
    add constraint vehicles_status_check
    check (status in ('Available', 'Reserved', 'Confirmed', 'Sold'));
end $$;
