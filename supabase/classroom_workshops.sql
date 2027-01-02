create table crs_private.workshops(sid uuid primary key references crs_private.sessions on delete cascade,run uuid default gen_random_uuid(),kind text not null, config jsonb not null, step int default 0, locked boolean default false,history jsonb default '[]');
create table crs_private.work_items(id uuid primary key default gen_random_uuid(),sid uuid references crs_private.workshops on delete cascade,uid uuid,step int,team int,value jsonb,lane int,color int,approved boolean default false,created timestamptz default now());
create index workshop_idx on crs_private.work_items(sid,step,uid);
alter table crs_private.workshops enable row level security;
alter table crs_private.work_items enable row level security;
revoke all on crs_private.workshops,crs_private.work_items from public,anon,authenticated;


create function crs_private.workshop_view(v crs_private.sessions,w crs_private.workshops,p_user uuid,p_data jsonb,grp int) returns jsonb language plpgsql set search_path='' as $$
declare teacher boolean:=p_user is null; p_session uuid:=v.id;t int;
 bag jsonb:='[]'; mine jsonb; tally jsonb:='[]'; state jsonb;
begin
 if w.kind='leaders' and teacher then
  t:=(w.config->>'teams')::int;
  select coalesce(jsonb_agg(to_jsonb(z) order by z.points desc,z.team),'[]') into tally from (
   select 1+mod(s.seat-1,t) team,count(*) attempts,count(*) filter(where r.answer->'choice_ids'->>0=f.answer_key) points,count(distinct r.slide_id) rounds
   from crs_private.pulse_settings f join crs_private.responses r on r.session_id=f.sid and r.slide_id=f.q and r.epoch=f.ep
   join crs_private.pulse_seats s on s.sid=f.sid and s.uid=r.participant_id
   join lateral jsonb_array_elements(v.deck) d on d->>'id'=f.q and d->>'type'='poll'
   where f.sid=p_session and f.teams=t and f.answer_key is not null and f.ep=coalesce((v.epochs->>f.q)::int,1)
   and not coalesce((d->>'multiple')::boolean,false) and exists(select from jsonb_array_elements(d->'choices') ch where ch->>'id'=f.answer_key)
   group by 1) z;
 elsif w.kind in ('teams','board','ripple') then
  select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'body',i.value->>'body','lane',i.lane,'team',i.team,'color',i.color,'approved',i.approved,'mine',i.uid=p_user) order by i.created),'[]') into bag
  from crs_private.work_items i where i.sid=p_session and (teacher or i.uid=p_user or (grp>0 and i.team=grp) or (grp=0 and i.approved));
 elsif teacher then
  select coalesce(jsonb_agg(jsonb_build_object('step',i.step,'value',i.value)),'[]') into bag from crs_private.work_items i where i.sid=p_session;
 else
  select value into mine from crs_private.work_items where sid=p_session and step=w.step and uid=p_user;
 end if;
 state:=jsonb_build_object('active',true,'run',w.run,'kind',w.kind,'step',w.step,'locked',w.locked or v.status='paused','paused',v.status='paused','history',w.history,'items',bag,'mine',mine,'team',grp,'scores',tally);
 if p_data->>'known' is distinct from w.run::text then state:=state||jsonb_build_object('config',w.config);end if;
 return state;
end $$;

revoke all on function crs_private.workshop_view(v crs_private.sessions,w crs_private.workshops,p_user uuid,p_data jsonb,grp int) from public,anon,authenticated;

create function crs_private.workshop_submit(v crs_private.sessions,w crs_private.workshops,p_user uuid,p_data jsonb,grp int) returns void language plpgsql set search_path='' as $$
declare p_session uuid:=v.id;act text:=p_data->>'action';a jsonb:=p_data->'value';n int;
begin
  if v.status<>'open' or w.locked or act<>'submit' or a is null or a='null'::jsonb then raise exception 'Activity closed';end if;
  if w.kind in ('board','teams','ripple') then
   if length(trim(coalesce(a->>'body',''))) not between 1 and 180 or (select count(*) from crs_private.work_items where sid=p_session and uid=p_user)>=8 then raise exception 'Use up to eight notes';end if;
   insert into crs_private.work_items(sid,uid,step,team,value,lane,color) values(p_session,p_user,w.step,grp,jsonb_build_object('body',trim(a->>'body')),least(jsonb_array_length(w.config->'lanes')-1,greatest(0,(a->>'lane')::int)),least(4,greatest(0,(a->>'color')::int)));
  else
   if w.kind='priority' then
    n:=jsonb_array_length(w.config->'options');
    if jsonb_typeof(a)<>'array' or jsonb_array_length(a)<>n or (select count(distinct el) from jsonb_array_elements(a) el where el::text ~ '^[0-7]$' and el::text::int<n)<>n then raise exception 'Rank every option';end if;
   else
    n:=case when w.kind='images' then jsonb_array_length(w.config->'options') when w.kind in ('compare','sentiment') then 5 when w.kind in ('sim','branch') then 3 else 0 end;
    if a::text !~ '^[0-7]$' or a::text::int>=n then raise exception 'Choose an option';end if;
   end if;
   update crs_private.work_items set value=a where sid=p_session and step=w.step and uid=p_user;
   if not found then
   insert into crs_private.work_items(sid,uid,step,value) values(p_session,p_user,w.step,a);end if;
  end if;

end $$;
revoke all on function crs_private.workshop_submit(v crs_private.sessions,w crs_private.workshops,p_user uuid,p_data jsonb,grp int) from public,anon,authenticated;

create function crs_private.workshop_manage(w crs_private.workshops,p_session uuid,p_data jsonb) returns crs_private.workshops language plpgsql set search_path='' as $$
declare act text:=p_data->>'action';a jsonb:=p_data->'value';n int;
begin
if act='lock' then update crs_private.workshops set locked=not locked where sid=p_session returning * into w;
   elsif act='next' and w.locked and w.step<(case w.kind when 'sim' then 6 when 'branch' then 2 when 'compare' then 1 else 0 end) then
    if not exists(select from crs_private.work_items where sid=p_session and step=w.step) then raise exception 'Collect a response first';end if;
    if w.kind<>'compare' then
     select count(*) into n from crs_private.work_items where sid=p_session and step=w.step and value=a->'pick';
     if n=0 or exists(select from crs_private.work_items where sid=p_session and step=w.step group by value having count(*)>n) then raise exception 'Select a winning choice';end if;
    end if;
    update crs_private.workshops set step=step+1,history=history||jsonb_build_array(a),locked=coalesce((a->>'done')::boolean,false) where sid=p_session returning * into w;
   elsif act='moderate' then
    update crs_private.work_items set lane=least(4,greatest(0,coalesce((p_data->>'lane')::integer,lane))),color=least(4,greatest(0,coalesce((p_data->>'color')::integer,color))),approved=coalesce((p_data->>'approved')::boolean,approved) where sid=p_session and id=(p_data->>'id')::uuid;
   else raise exception 'Action unavailable';end if;

return w;
end $$;
revoke all on function crs_private.workshop_manage(w crs_private.workshops,p_session uuid,p_data jsonb) from public,anon,authenticated;

create function public.crs_workshop(p_session uuid,p_token text,p_user uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v crs_private.sessions; w crs_private.workshops; teacher boolean:=p_user is null;
 act text:=coalesce(p_data->>'action','read'); k text:=p_data->>'kind'; c jsonb:=p_data->'config';
 seat_no bigint; grp int:=0; n int; a jsonb:=p_data->'value'; t int;
 bag jsonb:='[]'; mine jsonb; tally jsonb:='[]'; state jsonb;
begin
 if p_data is null or length(p_data::text)>(case when teacher then 950000 else 2400 end) then raise exception 'Check input size';end if;
 if act='read' then select * into v from crs_private.sessions where id=p_session;
 else select * into v from crs_private.sessions where id=p_session for update;end if;
 if v.id is null or v.status not in ('open','paused') or v.expires_at<=now() then raise exception 'Session unavailable';end if;
 if teacher then
  if v.host_hash is distinct from crs_private.token_hash(p_token) then raise exception 'Instructor access required';end if;
 else
  if v.code is distinct from (p_data->>'code') then raise exception 'Check session';end if;
  select seat into seat_no from crs_private.pulse_seats where sid=p_session and uid=p_user and proof=crs_private.token_hash(p_token);
  if seat_no is null then raise exception 'Join first';end if;
 end if;
 select * into w from crs_private.workshops where sid=p_session;
 if act='launch' and teacher then
  if w.sid is not null or k not in ('board','teams','images','priority','sentiment','ripple','compare','sim','branch','leaders') or jsonb_typeof(c) is distinct from 'object' then raise exception 'Invalid workshop';end if;
  if k in ('teams','leaders') and coalesce((c->>'teams')::int,0) not between 2 and 6 then raise exception 'Choose 2 to 6 teams';end if;
  if k in ('images','priority') and coalesce(jsonb_array_length(c->'options'),0) not between 2 and 8 then raise exception 'Choose 2 to 8 options';end if;
  insert into crs_private.workshops(sid,kind,config,locked) values(p_session,k,c,k='leaders') returning * into w;
 elsif w.sid is null then return '{"active":false}';
 elsif act<>'read' then
  if w.run::text is distinct from p_data->>'run' or w.step is distinct from (p_data->>'step')::int then raise exception 'Activity changed';end if;
  if teacher then
   if act='end' then delete from crs_private.workshops where sid=p_session;return '{"active":false}';end if;
w:=crs_private.workshop_manage(w,p_session,p_data);
  end if;
 end if;
 if not teacher and w.kind='teams' then grp:=1+mod(seat_no-1,(w.config->>'teams')::int);end if;
 if not teacher and act<>'read' then
perform crs_private.workshop_submit(v,w,p_user,p_data,grp);
end if;
return crs_private.workshop_view(v,w,p_user,p_data,grp);
end $$;
revoke all on function public.crs_workshop(uuid,text,uuid,jsonb) from public;
grant execute on function public.crs_workshop(uuid,text,uuid,jsonb) to anon,authenticated;


select cron.schedule('classroom-workshop-cleanup','24 * * * *',$clean$
delete from crs_private.workshops w using crs_private.sessions s where w.sid=s.id and (s.expires_at<now() or s.status='ended');
$clean$);
