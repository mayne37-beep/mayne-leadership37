-- Private cloud file repository for individual Mayne Leadership instructors.
-- Apply in the site's existing Supabase project before enabling the page.
-- Shared site PINs do not grant access; access requires a verified individual
-- account that is already listed in ml360_admins (same instructor gate as Video Studio).

create table public.mayne_repository_files (
  id uuid primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (char_length(btrim(file_name)) between 1 and 255),
  folder_name text not null default 'General'
    check (char_length(btrim(folder_name)) between 1 and 60),
  size_bytes bigint not null check (size_bytes >= 0),
  mime_type text not null default 'application/octet-stream',
  created_at timestamptz not null default now(),
  constraint mayne_repository_path_owner check (
    split_part(storage_path, '/', 1) = owner_id::text
    and split_part(storage_path, '/', 2) = id::text
  )
);

create index mayne_repository_owner_created
  on public.mayne_repository_files (owner_id, created_at desc);

alter table public.mayne_repository_files enable row level security;
revoke all on public.mayne_repository_files from public, anon, authenticated;
grant select, insert, delete on public.mayne_repository_files to authenticated;

create policy mayne_repository_read on public.mayne_repository_files
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and exists (select 1 from public.ml360_admins where user_id = (select auth.uid()))
  );

create policy mayne_repository_insert on public.mayne_repository_files
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and exists (select 1 from public.ml360_admins where user_id = (select auth.uid()))
  );

create policy mayne_repository_delete on public.mayne_repository_files
  for delete to authenticated
  using (
    owner_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and exists (select 1 from public.ml360_admins where user_id = (select auth.uid()))
  );

-- No public URL: signed-in downloads must pass Storage's RLS policies.
-- null file_size_limit/allowed_mime_types defer to the project-wide limits.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mayne-file-repository', 'mayne-file-repository', false, null, null);

create policy mayne_repository_objects_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'mayne-file-repository'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and exists (select 1 from public.ml360_admins where user_id = (select auth.uid()))
  );

create policy mayne_repository_objects_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'mayne-file-repository'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and cardinality(storage.foldername(name)) = 2
    and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and exists (select 1 from public.ml360_admins where user_id = (select auth.uid()))
  );

create policy mayne_repository_objects_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'mayne-file-repository'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and exists (select 1 from public.ml360_admins where user_id = (select auth.uid()))
  );
