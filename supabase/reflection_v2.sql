alter table ml_reflection.rooms add column controls jsonb not null default '{}', add column notes text default '', add column paired text, add column expires timestamptz;
alter table ml_reflection.posts add column favorite boolean default false, add column audience integer default 0, add column flagged boolean default false;
create table ml_reflection.presence(room text references ml_reflection.rooms on delete cascade, client text, seen timestamptz, typing boolean, primary key(room,client));
alter table ml_reflection.presence enable row level security;
revoke all on ml_reflection.presence from public,anon,authenticated;
create or replace function public.ml_reflection_rpc(p_key text,p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 s ml_reflection.rooms; p jsonb:=p_payload; c jsonb:=p->'config';
 r text:=p->>'room'; o text:=p->>'owner'; a text:=p_action; outp jsonb;
 n int; who text; post_id uuid; state text;
begin
 if p_key is null or length(p_key)<>64 or not exists(select 1 from ml_authoring.gateway_keys where key_hash=encode(sha256(convert_to(p_key,'UTF8')),'hex')) then raise insufficient_privilege; end if;
 if a not in ('join','submit') and (o is null or length(o)<>64) then raise insufficient_privilege; end if;
 if a='list' then
 select coalesce(jsonb_agg(jsonb_build_object('room',room,'title',config->>'title','created',created) order by created desc),'[]') into outp from ml_reflection.rooms where (owner_hash=o or paired=o) and (expires is null or expires>now());
 return outp;
 end if;
 if a='create' then
 insert into ml_reflection.rooms(room,owner_hash,config,expires,display) values(r,o,c,now()+nullif((c->>'days')::int,0)*interval '1 day',case when c->>'mode'='live' then 'waterfall' else 'waiting' end);
 end if;
 if a in ('view','project','join') then
 select * into s from ml_reflection.rooms where room=r;
 else
 select * into s from ml_reflection.rooms where room=r for update;
 end if;
 if s.room is null or s.expires<=now() or (a not in ('join','submit') and s.owner_hash is distinct from o and s.paired is distinct from o) then raise no_data_found; end if;
 if a='join' then
 if p ? 'client' then
 insert into ml_reflection.presence values(r,p->>'client',now(),(p->>'typing')::boolean)
 on conflict(room,client) do update set seen=now(),typing=excluded.typing;
 end if;
 return jsonb_build_object('title',s.config->>'title','index',s.round_no,'question',s.config->'questions'->s.round_no,'named',s.config->'named','multiple',s.config->'multiple','mode',s.config->'mode','locked',s.locked,'ripple',s.config->'ripple','screen',s.config->'screen','timer',s.controls->'timer');
 end if;
 if a='submit' then
 post_id:=(p->>'id')::uuid;
 if exists(select 1 from ml_reflection.posts where id=post_id and client=p->>'client' and room=r) then return '{"sent":true}'; end if;
 if s.locked or (p->>'index')::int is distinct from s.round_no then raise exception 'closed' using errcode='P0003'; end if;
 who:=case when (s.config->>'named')::boolean then trim(p->>'name') else '' end;
 if who is null or ((s.config->>'named')::boolean and length(who)=0) then raise exception 'name'; end if;
 select count(*) into n from ml_reflection.posts where room=r and round_no=s.round_no;
 if n>=500 or exists(select 1 from ml_reflection.posts where room=r and round_no=s.round_no and client=p->>'client' and (not (s.config->>'multiple')::boolean or created>clock_timestamp()-interval '3 seconds')) then raise exception 'limit' using errcode='P0004'; end if;
 insert into ml_reflection.posts(id,room,round_no,client,author,body,audience,flagged,status) values(post_id,r,s.round_no,p->>'client',who,p->>'body',coalesce((p->>'audience')::int,0),coalesce((s.config->>'screen')::boolean and (p->>'flag')::boolean,false),case when s.config->>'mode'='moderated' or ((s.config->>'screen')::boolean and (p->>'flag')::boolean) then 'pending' else 'approved' end);
 return '{"sent":true}';
 end if;
 if a in ('pair','delete','clear','expiry') and o<>s.owner_hash then raise insufficient_privilege;end if;
 if a='delete' then delete from ml_reflection.rooms where room=r;return '{}'; end if;
 if a='pair' then update ml_reflection.rooms set paired=p->>'paired' where room=r;
 elsif a='expiry' then update ml_reflection.rooms set expires=now()+nullif((p->>'days')::int,0)*interval '1 day' where room=r;
 elsif a='favorite' then update ml_reflection.posts set favorite=not favorite where room=r and id=(p->>'id')::uuid;
 elsif a='notes' then update ml_reflection.rooms set notes=p->>'notes' where room=r;
 elsif a='controls' then update ml_reflection.rooms set controls=controls||(p->'controls') where room=r;
 elsif a='clear' then
 delete from ml_reflection.presence where room=r;
 delete from ml_reflection.posts where room=r;
 update ml_reflection.rooms set notes='',controls='{}',locked=true,display='waiting',focus=null where room=r;
 elsif a='round' then
 n:=(p->>'index')::int;
 if n<0 or n>=jsonb_array_length(s.config->'questions') then raise exception 'round';end if;
 update ml_reflection.rooms set controls=controls-'timer'-'theme'-'freeze',round_no=n,locked=false,focus=null,display=case when s.config->>'mode'='live' then 'waterfall' else 'waiting' end where room=r;
 elsif a='lock' then update ml_reflection.rooms set display=case when coalesce(controls->>'theme','')<>'' then 'waiting' else display end, controls=controls-'theme',locked=(p->>'locked')::boolean where room=r;
 elsif a='display' then
 state:=p->>'display';
 if coalesce(p->'controls'->>'theme','')<>'' and not s.locked then raise exception 'lock first'; end if;
 if state='split' and ((p->'controls'->>'compare')::int=s.round_no or (p->'controls'->>'compare')::int>=jsonb_array_length(s.config->'questions')) then raise exception 'invalid comparison';end if;
 if state='spotlight' then
 select id into post_id from ml_reflection.posts where room=r and round_no=s.round_no and id=(p->>'id')::uuid and status='approved';
 if post_id is null then raise exception 'approve first';end if;
 end if;
 update ml_reflection.rooms set controls=(controls-'theme'-'freeze')||coalesce(p->'controls','{}'),display=state,focus=post_id where room=r;
 elsif a='post' then
 post_id:=(p->>'id')::uuid;
 if p->>'status'='delete' then delete from ml_reflection.posts where room=r and id=post_id;
 else update ml_reflection.posts set status=p->>'status',body=coalesce(p->>'body',body),edited=edited or p ? 'body' where room=r and id=post_id;
 end if;
 update ml_reflection.rooms set focus=null,display='waiting',controls=controls-'theme' where room=r and ((focus=post_id and p->>'status'<>'approved') or coalesce(controls->>'theme','')<>'');
 elsif a='style' then update ml_reflection.rooms set config=jsonb_set(config,'{style}',p->'style') where room=r;
 end if;
 select * into s from ml_reflection.rooms where room=r;
 if a='project' then
 select coalesce(jsonb_agg(to_jsonb(x)-'client'-'room'-'favorite'-'flagged' order by x.created),'[]') into outp from ml_reflection.posts x where x.room=r and x.status='approved' and
 ((x.round_no=s.round_no and (s.display in ('cloud','waterfall','wall','single','float','mosaic','ripple') or (s.display='spotlight' and x.id=s.focus))) or
 (s.display='split' and x.round_no in (s.round_no,(s.controls->>'compare')::int)));
 return (to_jsonb(s)-'owner_hash'-'paired'-'notes')||jsonb_build_object('posts',outp);
 end if;
 select coalesce(jsonb_agg(to_jsonb(x)-'client'-'room' order by x.created),'[]') into outp from (select t.*,dense_rank() over(partition by round_no order by client) as participant from ml_reflection.posts t where t.room=r) x;
 return (to_jsonb(s)-'owner_hash'-'paired')||jsonb_build_object('posts',outp,'primary',s.owner_hash=o,'connected',(select count(*) from ml_reflection.presence where room=r and seen>now()-interval '15 seconds'),'typing',(select count(*) from ml_reflection.presence where room=r and seen>now()-interval '7 seconds' and typing));
end $$;
revoke all on function public.ml_reflection_rpc(text,text,jsonb) from public,authenticated,anon;
grant execute on function public.ml_reflection_rpc(text,text,jsonb) to anon;

create extension if not exists pg_cron;
select cron.schedule('reflection-expiry','*/5 * * * *',$job$
delete from ml_reflection.presence where seen<now()-interval '2 minutes';
delete from ml_reflection.rooms where expires<=now();
$job$);
