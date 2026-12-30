-- =============================================================================
-- Chembe's Cars — Transactional Email Idempotency Log & Recipient Email Columns
-- Run this once in Supabase Dashboard -> SQL Editor (safe to re-run).
-- =============================================================================

-- 1. Persistent idempotency & audit log for transactional emails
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

-- Only admins may inspect email logs from the client.
-- All inserts/updates happen exclusively server-side via the service role key.
drop policy if exists "email_notifications_select_admin" on public.email_notifications;
create policy "email_notifications_select_admin"
  on public.email_notifications for select
  using (public.is_admin());

-- 2. Optional email columns on test_drives and inquiries so buyers can receive
-- confirmation and status-update emails reliably from server-side webhooks.
alter table public.test_drives add column if not exists customer_email text;
alter table public.inquiries add column if not exists customer_email text;
