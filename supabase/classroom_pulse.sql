create table crs_private.pulse_settings(
 sid uuid references crs_private.sessions(id) on delete cascade, q text, ep integer,
 enabled boolean not null default true, board boolean not null default false,
 answer_key text, teams int not null default 0 check(teams between 0 and 6),
 reset_at timestamptz not null default '-infinity', primary key(sid,q,ep)
);
create table crs_private.pulse_seats(
 sid uuid references crs_private.sessions(id) on delete cascade, uid uuid, proof text not null,
 seat bigint not null, primary key(sid,uid)
);
create table crs_private.pulse_status(
 sid uuid, uid uuid, q text, ep integer, seen timestamptz, typing boolean, signal text, signaled timestamptz,
 primary key(sid,q,ep,uid),foreign key(sid,uid) references crs_private.pulse_seats(sid,uid) on delete cascade
);
create table crs_private.pulse_questions(
 sid uuid, uid uuid, q text, ep integer, body text not null, approved boolean default false,
 id uuid primary key default gen_random_uuid(), created timestamptz default now(),
 foreign key(sid,uid) references crs_private.pulse_seats(sid,uid) on delete cascade
);
create index pulse_queue on crs_private.pulse_questions(sid,q,ep);
create table crs_private.pulse_votes(
 question uuid references crs_private.pulse_questions(id) on delete cascade, voter uuid,primary key(question,voter)
);
alter table crs_private.pulse_settings enable row level security;
alter table crs_private.pulse_seats enable row level security;
alter table crs_private.pulse_status enable row level security;
alter table crs_private.pulse_questions enable row level security;
alter table crs_private.pulse_votes enable row level security;
revoke all on crs_private.pulse_settings,crs_private.pulse_seats,crs_private.pulse_status,crs_private.pulse_questions,crs_private.pulse_votes from public,anon,authenticated;

create function public.crs_pulse(p_session uuid,p_slide text,p_epoch int,p_token text,p_user uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v crs_private.sessions;
 cfg crs_private.pulse_settings;
 spec jsonb; teacher boolean:=p_user is null;
 act text:=coalesce(p_data->>'action','read'); sig text:=p_data->>'signal';
 handle bigint; feed jsonb:='[]'; stats jsonb; scores jsonb:='[]'; correct text;
 n int; poll_ok boolean; result jsonb; selected uuid;
begin
 select * into v from crs_private.sessions where id=p_session;
 if not found or v.expires_at<=now() or v.status not in ('open','paused') or length(p_data::text)>1200 then raise exception 'Session unavailable';end if;
 select value into spec from jsonb_array_elements(v.deck) where value->>'id'=p_slide;
 if spec is null or coalesce((v.epochs->>p_slide)::int,1) is distinct from p_epoch then raise exception 'Refresh this question';end if;
 if teacher then
  if v.host_hash is distinct from crs_private.token_hash(p_token) then raise exception 'Instructor access required';end if;
 else
  if v.code is distinct from (p_data->>'code') or (v.pacing is distinct from 'self' and v.active_slide is distinct from p_slide) then raise exception 'Refresh session';end if;
  if exists(select from crs_private.participants where session_id=p_session and id=p_user and token_hash<>crs_private.token_hash(p_token)) then raise exception 'Check student access';end if;
  select seat into handle from crs_private.pulse_seats where sid=p_session and uid=p_user and proof=crs_private.token_hash(p_token);
  if handle is null then
   perform 1 from crs_private.sessions where id=p_session for update;
   if (select count(*) from crs_private.pulse_seats where sid=p_session)>=1000 then raise exception 'Room full';end if;
   insert into crs_private.pulse_seats(sid,uid,proof,seat) values(p_session,p_user,crs_private.token_hash(p_token),(select count(*)+1 from crs_private.pulse_seats where sid=p_session)) on conflict do nothing;
   select seat into handle from crs_private.pulse_seats where sid=p_session and uid=p_user and proof=crs_private.token_hash(p_token);
   if handle is null then raise exception 'Check browser identity';end if;
  end if;
 end if;
 if teacher and act in ('configure','reset') then
  insert into crs_private.pulse_settings(sid,q,ep) values(p_session,p_slide,p_epoch) on conflict do nothing;
  if act='configure' then
   correct:=nullif(p_data->>'key','');
   n:=coalesce((p_data->>'teams')::int,0);
   if correct is not null and (spec->>'type'<>'poll' or coalesce((spec->>'multiple')::boolean,false) or not exists(select from jsonb_array_elements(spec->'choices') c where c->>'id'=correct)) then raise exception 'Use a single choice poll';end if;
   update crs_private.pulse_settings set enabled=(p_data->>'enabled')::boolean,board=(p_data->>'board')::boolean,answer_key=correct,teams=case when correct is null then 0 else n end where sid=p_session and q=p_slide and ep=p_epoch;
  else
   update crs_private.pulse_settings set reset_at=now() where sid=p_session and q=p_slide and ep=p_epoch;
  end if;
 end if;
 select * into cfg from crs_private.pulse_settings where sid=p_session and q=p_slide and ep=p_epoch;
 if not found then cfg.enabled:=true;cfg.board:=false;cfg.teams:=0;cfg.reset_at:='-infinity';end if;
 poll_ok:=spec->>'type'='poll' and not coalesce((spec->>'multiple')::boolean,false) and exists(select from jsonb_array_elements(spec->'choices') c where c->>'id'=cfg.answer_key);
 if not coalesce(poll_ok,false) then cfg.answer_key:=null;cfg.teams:=0;end if;
 if not teacher then
  if act='signal' and (not cfg.enabled or sig is null or sig not in ('ready','clarify','slow','agree','clear')) then raise exception 'Feedback unavailable';end if;
  insert into crs_private.pulse_status(sid,uid,q,ep,seen,typing,signal,signaled)
  values(p_session,p_user,p_slide,p_epoch,now(),coalesce((p_data->>'typing')::boolean,false),case when act='signal' then sig end,now())
  on conflict(sid,q,ep,uid) do update set seen=now(),typing=excluded.typing,
   signal=case when act='signal' then sig else pulse_status.signal end,
   signaled=case when act='signal' then now() else pulse_status.signaled end;
 end if;
 if act='ask' and not teacher and cfg.board then
  if length(trim(coalesce(p_data->>'body',''))) not between 1 and 240 or (select count(*) from crs_private.pulse_questions where sid=p_session and q=p_slide and ep=p_epoch and uid=p_user)>=3 then raise exception 'Use up to three short questions per slide';end if;
  insert into crs_private.pulse_questions(sid,uid,q,ep,body) values(p_session,p_user,p_slide,p_epoch,trim(p_data->>'body'));
 elsif act in ('approve','remove','vote') then
  select id into selected from crs_private.pulse_questions where id=(p_data->>'id')::uuid and sid=p_session and q=p_slide and ep=p_epoch and (teacher or approved);
  if selected is null then raise exception 'Refresh questions';end if;
  if teacher and act='approve' then update crs_private.pulse_questions set approved=true where id=selected;
  elsif teacher and act='remove' then delete from crs_private.pulse_questions where id=selected;
  elsif not teacher and cfg.board and act='vote' then
   if (p_data->>'on')::boolean then insert into crs_private.pulse_votes values(selected,p_user) on conflict do nothing;
   else delete from crs_private.pulse_votes where question=selected and voter=p_user;end if;
  end if;
 end if;
 if teacher or cfg.board then
  select coalesce(jsonb_agg(to_jsonb(f) order by f.approved,f.votes desc,f.created),'[]') into feed from
  (select a.id,a.body,a.approved,a.created,count(b.voter) votes,coalesce(bool_or(b.voter=p_user),false) voted
   from crs_private.pulse_questions a left join crs_private.pulse_votes b on b.question=a.id
   where a.sid=p_session and a.q=p_slide and a.ep=p_epoch and (teacher or a.approved) group by a.id) f;
 end if;
 result:=jsonb_build_object('enabled',cfg.enabled,'board',cfg.board,'questions',feed,'teams',cfg.teams,'quiz',cfg.answer_key is not null);
 if not teacher then
  return result||jsonb_build_object('team',1+mod(handle-1,nullif(cfg.teams,0)),'signal',(select signal from crs_private.pulse_status where sid=p_session and q=p_slide and ep=p_epoch and uid=p_user and signaled>cfg.reset_at));
 end if;
 select jsonb_build_object('online',count(*) filter(where seen>now()-interval '18 seconds'),'typing',count(*) filter(where typing and seen>now()-interval '9 seconds'),
 'ready',count(*) filter(where signal='ready' and signaled>cfg.reset_at),'clarify',count(*) filter(where signal='clarify' and signaled>cfg.reset_at),
 'slow',count(*) filter(where signal='slow' and signaled>cfg.reset_at),'agree',count(*) filter(where signal='agree' and signaled>cfg.reset_at))
 into stats from crs_private.pulse_status where sid=p_session and q=p_slide and ep=p_epoch;
 if cfg.answer_key is not null then
  select coalesce(jsonb_agg(to_jsonb(z) order by z.correct desc,z.team),'[]') into scores from
   (select coalesce(1+mod(t.seat-1,nullif(cfg.teams,0)),0) team,count(*) attempts,count(*) filter(where r.answer->'choice_ids'->>0=cfg.answer_key) correct
   from crs_private.responses r left join crs_private.pulse_seats t on t.sid=r.session_id and t.uid=r.participant_id
   where r.session_id=p_session and r.slide_id=p_slide and r.epoch=p_epoch and r.kind='poll' group by 1) z;
 end if;
 return result||stats||jsonb_build_object('key',cfg.answer_key,'scores',scores,
 'answered',(select count(distinct participant_id) from crs_private.responses where session_id=p_session and slide_id=p_slide and epoch=p_epoch),
 'joined',(select count(*) from (select uid from crs_private.pulse_status where sid=p_session and q=p_slide and ep=p_epoch union select participant_id from crs_private.responses where session_id=p_session and slide_id=p_slide and epoch=p_epoch) z));
end $$;
revoke all on function public.crs_pulse(uuid,text,int,text,uuid,jsonb) from public;
grant execute on function public.crs_pulse(uuid,text,int,text,uuid,jsonb) to anon,authenticated;

select cron.schedule('classroom-pulse-cleanup','19 * * * *',$clean$
delete from crs_private.pulse_seats p using crs_private.sessions s where s.id=p.sid and (s.expires_at<now() or s.status='ended');
delete from crs_private.pulse_settings p using crs_private.sessions s where s.id=p.sid and (s.expires_at<now() or s.status='ended');
$clean$);
