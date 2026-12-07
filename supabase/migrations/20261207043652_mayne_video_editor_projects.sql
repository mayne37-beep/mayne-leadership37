create table public.mayne_video_projects (
  user_id uuid not null references auth.users (id) on delete cascade,
  id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  snapshot jsonb not null,
  revision uuid not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (coalesce(snapshot ->> 'format' = 'mayne-video-editor' and snapshot -> 'version' = '1'::jsonb, false)),
  check (octet_length(snapshot::text) <= 32 * 1024 * 1024)
);

create index mayne_video_projects_recency on public.mayne_video_projects (user_id, updated_at desc);
alter table public.mayne_video_projects enable row level security;
revoke all on public.mayne_video_projects from public, anon, authenticated;
grant select on public.mayne_video_projects to authenticated;
grant insert (user_id, id, name, snapshot, revision) on public.mayne_video_projects to authenticated;
grant update (name, snapshot, revision) on public.mayne_video_projects to authenticated;

create policy mayne_video_projects_owner on public.mayne_video_projects
  for all to authenticated
  using (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and exists (select 1 from public.ml360_admins where user_id = (select auth.uid()))
  )
  with check (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and exists (select 1 from public.ml360_admins where user_id = (select auth.uid()))
  );

create function public.mayne_video_projects_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end;
$$;
revoke all on function public.mayne_video_projects_touch() from public, anon, authenticated;
create trigger mayne_video_projects_touch before update on public.mayne_video_projects
  for each row execute function public.mayne_video_projects_touch();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mayne-video-projects', 'mayne-video-projects', false, 5242880, array['application/octet-stream']);

create policy mayne_video_media_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'mayne-video-projects'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and exists (select 1 from public.ml360_admins where user_id = (select auth.uid()))
  );

create policy mayne_video_media_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'mayne-video-projects'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and cardinality(storage.foldername(name)) = 3
    and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and exists (select 1 from public.ml360_admins where user_id = (select auth.uid()))
  );
