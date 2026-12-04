-- Install classroom management routines and keep checkpoint history valid during cascades.
begin;

create schema if not exists l101_private;
revoke all on schema l101_private from public, anon, authenticated;
grant usage on schema l101_private to authenticated;

create or replace function l101_private.manage_class(
  p_class_id uuid,
  p_action text,
  p_confirmation text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  owned_class_id uuid;
begin
  if actor is null or not exists (
    select 1 from public.l101_live_instructors where user_id = actor
  ) then
    raise exception 'Instructor authorization required.' using errcode = '42501';
  end if;

  if p_action is null or p_action not in ('clear', 'delete') then
    raise exception 'Unknown class action.' using errcode = '22023';
  end if;

  if upper(btrim(p_confirmation)) is distinct from upper(p_action) then
    raise exception 'Type % to confirm this action.', upper(p_action) using errcode = '22023';
  end if;

  select classroom.id into owned_class_id
  from public.l101_live_classes as classroom
  where classroom.id = p_class_id and classroom.instructor_id = actor
  for update;

  if not found then
    raise exception 'Classroom not found or you do not own it.' using errcode = '42501';
  end if;

  if p_action = 'delete' then
    delete from public.l101_live_classes where id = owned_class_id;
  else
    -- Participant-owned records cascade with the roster. Class-wide records may lack a participant.
    delete from public.l101_live_participants where class_id = owned_class_id;
    delete from public.l101_live_injects where class_id = owned_class_id;
    delete from public.l101_live_messages where class_id = owned_class_id;
    delete from public.l101_live_notifications where class_id = owned_class_id;
  end if;
end;
$function$;

revoke all on function l101_private.manage_class(uuid, text, text) from public, anon, authenticated;
grant execute on function l101_private.manage_class(uuid, text, text) to authenticated;

create or replace function public.l101_manage_class(
  p_class_id uuid,
  p_action text,
  p_confirmation text
)
returns void
language sql
security invoker
set search_path = ''
as $function$
  select l101_private.manage_class(p_class_id, p_action, p_confirmation);
$function$;

revoke all on function public.l101_manage_class(uuid, text, text) from public, anon, authenticated;
grant execute on function public.l101_manage_class(uuid, text, text) to authenticated;

create or replace function public.l101_record_response_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  row_data public.l101_live_responses%rowtype;
  kind text;
begin
  if tg_op = 'DELETE' then
    -- A reopened checkpoint still has a participant. A cascading classroom removal does not.
    if not exists (
      select 1 from public.l101_live_participants where id = old.participant_id
    ) then
      return old;
    end if;
    row_data := old;
    kind := 'reopened';
  elsif tg_op = 'INSERT' then
    row_data := new;
    kind := 'submitted';
  elsif new.rating is distinct from old.rating then
    row_data := new;
    kind := 'evaluated';
  else
    row_data := new;
    kind := 'replaced';
  end if;

  insert into public.l101_live_response_history(
    participant_id, observation_index, response_id, event_kind,
    submitted_text, option_index, rating, observer_comment
  )
  values (
    row_data.participant_id, row_data.observation_index, row_data.id, kind,
    row_data.submitted_text, row_data.option_index, row_data.rating, row_data.observer_comment
  );

  return coalesce(new, old);
end;
$function$;

commit;
