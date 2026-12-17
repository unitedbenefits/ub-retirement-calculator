-- Quick wins: Client Notes stays in `description`.
-- Divorced marital status, referral source, union "other" name,
-- and dollar TSP allocations including Lifecycle funds.
-- Safe to re-run.

alter table public.submissions add column if not exists referral_source text not null default '';
alter table public.submissions add column if not exists referral_event text not null default '';
alter table public.submissions add column if not exists union_other text not null default '';
alter table public.submissions add column if not exists tsp_allocation_amounts jsonb not null default '{}'::jsonb;

alter table public.submissions drop constraint if exists submissions_marital_status_check;
alter table public.submissions
  add constraint submissions_marital_status_check
  check (marital_status is null or marital_status in ('single', 'married', 'divorced'));

alter table public.submissions drop constraint if exists submissions_referral_source_check;
alter table public.submissions
  add constraint submissions_referral_source_check
  check (referral_source in ('', 'Email', 'In-person referral', 'Social media', 'Co-worker', 'Event'));
