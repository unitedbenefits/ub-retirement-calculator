-- Roth/Traditional split share for calculator submissions.
-- Idempotent: safe to run more than once on an existing project.
alter table public.submissions
  add column if not exists tsp_traditional_percent numeric;

comment on column public.submissions.tsp_traditional_percent is
  'Percent of the employee TSP contribution that is Traditional when tsp_tax_type is split (0-100). Null otherwise.';
