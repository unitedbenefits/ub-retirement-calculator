-- Private Leave & Earnings Statement uploads.
-- Safe to re-run. The bucket stays private (public = false). No policy is
-- created for anon or authenticated users; the API uploads with the
-- service-role key, which bypasses storage RLS.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'les-uploads',
  'les-uploads',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp']
)
on conflict (id) do nothing;

-- A conflict skips the insert, so reaffirm the bucket cannot be public
-- and keeps the 10MB / mime limits from this migration.
update storage.buckets
set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp']
where id = 'les-uploads';

alter table public.submissions add column if not exists les_file_path text;
alter table public.submissions add column if not exists les_file_name text;
alter table public.submissions add column if not exists les_file_mime text;
alter table public.submissions add column if not exists les_file_size bigint;

comment on column public.submissions.les_file_path is
  'Object path in the private les-uploads bucket. Null when no file was stored.';
comment on column public.submissions.les_file_name is
  'Original LES filename, sanitized. Null when no file was stored.';
comment on column public.submissions.les_file_mime is
  'MIME type of the stored LES file.';
comment on column public.submissions.les_file_size is
  'Size of the stored LES file, in bytes.';
