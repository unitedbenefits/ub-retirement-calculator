-- Link calculator submissions to Clerk users.
-- Idempotent: safe to run more than once on databases created from schema.sql.
--
-- clerk_user_id           — the signed-in user who saved the report
-- advisor_clerk_user_id   — set when that user is an advisor or admin
--
-- Apply in the Supabase SQL editor, or with the Supabase CLI:
--   supabase db query --linked -f supabase/migrations/20261218010000_add_submission_clerk_user_ids.sql

alter table public.submissions
  add column if not exists clerk_user_id text;

alter table public.submissions
  add column if not exists advisor_clerk_user_id text;

create index if not exists submissions_clerk_user_id_idx
  on public.submissions (clerk_user_id)
  where clerk_user_id is not null;

create index if not exists submissions_advisor_clerk_user_id_idx
  on public.submissions (advisor_clerk_user_id)
  where advisor_clerk_user_id is not null;
