create schema ml_reflection;
revoke all on schema ml_reflection from public, anon, authenticated;
create table ml_reflection.rooms (
 room text primary key, owner_hash text not null, config jsonb not null,
 round_no int not null default 0, locked boolean not null default false,
 display text not null default 'waiting', focus uuid, created timestamptz default now()
);
create index reflection_owner on ml_reflection.rooms(owner_hash,created);
create table ml_reflection.posts(
 id uuid primary key, room text references ml_reflection.rooms on delete cascade not null,
 round_no int not null, client text not null, author text not null, body text not null,
 status text not null, edited boolean not null default false, created timestamptz default clock_timestamp()
);
create index reflection_posts on ml_reflection.posts(room,round_no,created);
alter table ml_reflection.rooms enable row level security;
alter table ml_reflection.posts enable row level security;
revoke all on all tables in schema ml_reflection from public,anon,authenticated;
create function public.ml_reflection_rpc(p_key text,p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 s ml_reflection.rooms; p jsonb:=p_payload; c jsonb:=p->'config';
 r text:=p->>'room'; o text:=p->>'owner'; a text:=p_action; outp jsonb;
 n int; who text; post_id uuid; state text;
begin
 if p_key is null or length(p_key)<>64 or not exists(select 1 from ml_authoring.gateway_keys where key_hash=encode(sha256(convert_to(p_key,'UTF8')),'hex')) then raise insufficient_privilege; end if;
 if a not in ('join','submit') and (o is null or length(o)<>64) then raise insufficient_privilege; end if;
 if a='list' then
 select coalesce(jsonb_agg(jsonb_build_object('room',room,'title',config->>'title','created',created) order by created desc),'[]') into outp from ml_reflection.rooms where owner_hash=o;
 return outp;
 end if;
 if a='create' then
 insert into ml_reflection.rooms(room,owner_hash,config,display) values(r,o,c,case when c->>'mode'='live' then 'waterfall' else 'waiting' end);
 end if;
 if a in ('view','project','join') then
 select * into s from ml_reflection.rooms where room=r;
 else
 select * into s from ml_reflection.rooms where room=r for update;
 end if;
 if s.room is null or (a not in ('join','submit') and s.owner_hash is distinct from o) then raise no_data_found; end if;
 if a='join' then
 return jsonb_build_object('title',s.config->>'title','index',s.round_no,'question',s.config->'questions'->s.round_no,'named',s.config->'named','multiple',s.config->'multiple','mode',s.config->'mode','locked',s.locked);
 end if;
 if a='submit' then
 post_id:=(p->>'id')::uuid;
 if exists(select 1 from ml_reflection.posts where id=post_id and client=p->>'client' and room=r) then return '{"sent":true}'; end if;
 if s.locked or (p->>'index')::int is distinct from s.round_no then raise exception 'closed' using errcode='P0003'; end if;
 who:=case when (s.config->>'named')::boolean then trim(p->>'name') else '' end;
 if who is null or ((s.config->>'named')::boolean and length(who)=0) then raise exception 'name'; end if;
 select count(*) into n from ml_reflection.posts where room=r and round_no=s.round_no;
 if n>=500 or exists(select 1 from ml_reflection.posts where room=r and round_no=s.round_no and client=p->>'client' and (not (s.config->>'multiple')::boolean or created>clock_timestamp()-interval '3 seconds')) then raise exception 'limit' using errcode='P0004'; end if;
 insert into ml_reflection.posts(id,room,round_no,client,author,body,status) values(post_id,r,s.round_no,p->>'client',who,p->>'body',case when s.config->>'mode'='moderated' then 'pending' else 'approved' end);
 return '{"sent":true}';
 end if;
 if a='delete' then delete from ml_reflection.rooms where room=r;return '{}'; end if;
 if a='clear' then
 delete from ml_reflection.posts where room=r;
 update ml_reflection.rooms set locked=true,display='waiting',focus=null where room=r;
 elsif a='round' then
 n:=(p->>'index')::int;
 if n<0 or n>=jsonb_array_length(s.config->'questions') then raise exception 'round';end if;
 update ml_reflection.rooms set round_no=n,locked=false,focus=null,display=case when s.config->>'mode'='live' then 'waterfall' else 'waiting' end where room=r;
 elsif a='lock' then update ml_reflection.rooms set locked=(p->>'locked')::boolean where room=r;
 elsif a='display' then
 state:=p->>'display';
 if state='spotlight' then
 select id into post_id from ml_reflection.posts where room=r and round_no=s.round_no and id=(p->>'id')::uuid and status='approved';
 if post_id is null then raise exception 'approve first';end if;
 end if;
 update ml_reflection.rooms set display=state,focus=post_id where room=r;
 elsif a='post' then
 post_id:=(p->>'id')::uuid;
 if p->>'status'='delete' then delete from ml_reflection.posts where room=r and id=post_id;
 else update ml_reflection.posts set status=p->>'status',body=coalesce(p->>'body',body),edited=edited or p ? 'body' where room=r and id=post_id;
 end if;
 update ml_reflection.rooms set focus=null,display='waiting' where room=r and focus=post_id and p->>'status'<>'approved';
 elsif a='style' then update ml_reflection.rooms set config=jsonb_set(config,'{style}',p->'style') where room=r;
 end if;
 select * into s from ml_reflection.rooms where room=r;
 select coalesce(jsonb_agg(to_jsonb(x)-'client'-'room' order by x.created),'[]') into outp from ml_reflection.posts x where x.room=r and (a<>'project' or (x.round_no=s.round_no and x.status='approved' and (s.display in ('cloud','waterfall') or (s.display='spotlight' and x.id=s.focus))));
 return (to_jsonb(s)-'owner_hash')||jsonb_build_object('posts',outp);
end $$;
revoke all on function public.ml_reflection_rpc(text,text,jsonb) from public,authenticated,anon;
grant execute on function public.ml_reflection_rpc(text,text,jsonb) to anon;
