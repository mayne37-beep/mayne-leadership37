import {authorized} from './lesson-studio.js';
import {randomBytes,createHash} from 'node:crypto';
const SUPABASE='https://vteamreihsunsllwcphw.supabase.co';
const PUBLISHABLE='sb_publishable_dFlcGsz0Fu1TifebqIu4fQ_6aLjG7ud';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
const clean=(x,n)=>typeof x==='string'?x.trim().slice(0,n):'';
const integer=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const style=x=>({scenes:Array.isArray(x?.scenes)?[...new Set(x.scenes.filter(v=>integer(v,0,15)))]:[],track:integer(x?.track,0,5)?x.track:-1,volume:integer(x?.volume,0,100)?x.volume:20,speed:integer(x?.speed,8,32)?x.speed:17,density:integer(x?.density,1,3)?x.density:2,seconds:integer(x?.seconds,5,40)?x.seconds:10,dim:integer(x?.dim,0,80)?x.dim:30,qr:x?.qr!==false,recycle:x?.recycle!==false,custom:!!x?.custom});
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 const fail=(code,error)=>res.status(code).json({error});
 if(req.method!=='POST'||!/^application\/json/i.test(req.headers['content-type']||''))return fail(405,'Use JSON POST.');
 let origin;try{origin=new URL(req.headers.origin)}catch{}
 if(origin?.protocol!=='https:'||origin.host!==(req.headers['x-forwarded-host']||req.headers.host))return fail(403,'Invalid origin.');
 const b=req.body||{},action=b.action;
 if(JSON.stringify(b).length>12000)return fail(413,'Shorten your activity.');
 const p={};
 if(!['join','submit'].includes(action)){
  if(!authorized(req.headers.cookie,process.env.LEADERSHIP_ACCESS_SECRET,process.env.LEADERSHIP_ACCESS_PIN_VERIFIER))return fail(401,'Sign in again with the instructor PIN.');
  if(typeof b.key!=='string'||!/^[0-9a-f]{64}$/.test(b.key))return fail(403,'Use the browser that created this activity.');
  p.owner=createHash('sha256').update(b.key).digest('hex')
 }
 if(!['create','list'].includes(action)){
  if(typeof b.room!=='string'||!(/^[a-f0-9]{24}$/).test(b.room))return fail(400,'Invalid room link.');
  p.room=b.room
 }
 switch(action){
 case 'create':{
  const c=b.config||{};
  if(!Array.isArray(c.questions)||!integer(c.questions.length,1,12)||!c.questions.every(x=>clean(x,320))||!clean(c.title,90)||!['live','moderated','cinematic'].includes(c.mode))return fail(400,'Add a title and 1–12 prompts.');
  p.room=randomBytes(12).toString('hex');p.config={title:clean(c.title,90),questions:c.questions.map(x=>clean(x,320)),named:c.named===true,multiple:c.multiple===true,mode:c.mode,closing:clean(c.closing,300),style:style(c.style)};break}
 case 'submit':
  if(!uuid(b.id)||!uuid(b.client)||!clean(b.body,360)||!integer(b.index,0,11))return fail(400,'Please check your response.');
  Object.assign(p,{id:b.id,client:b.client,body:clean(b.body,360),name:clean(b.name,48),index:b.index});break;
 case 'post':
  if(!uuid(b.id)||!['approved','hidden','delete','pending'].includes(b.status))return fail(400,'Invalid response.');
  p.id=b.id;p.status=b.status;if(b.body!==undefined){p.body=clean(b.body,360);if(!p.body)return fail(400,'Enter a response.')}break;
 case 'display':
  if(!['waiting','waterfall','cloud','black','closing','spotlight','pause'].includes(b.display)||(b.display==='spotlight'&&!uuid(b.id)))return fail(400,'Invalid display.');
  p.display=b.display;if(b.display==='spotlight')p.id=b.id;break;
 case 'style':p.style=style(b.style);break;
 case 'round':if(!integer(b.index,0,11))return fail(400,'Invalid round.');p.index=b.index;break;
 case 'lock':p.locked=b.locked===true;break;
 case 'list':case 'join':case 'view':case 'project':case 'clear':case 'delete':break;
 default:return fail(400,'Unknown request.')
 }
 if(!process.env.LESSON_STUDIO_GATEWAY_KEY)return fail(503,'Classroom service not configured.');
 try{
 const r=await fetch(SUPABASE+'/rest/v1/rpc/ml_reflection_rpc',{method:'POST',headers:{apikey:PUBLISHABLE,'Content-Type':'application/json'},body:JSON.stringify({p_key:process.env.LESSON_STUDIO_GATEWAY_KEY,p_action:action,p_payload:p}),signal:AbortSignal.timeout(9000)});
 const data=await r.json();
 if(!r.ok){
 if(data.code==='P0002')return fail(404,'This session is unavailable. Check your link.');
 if(data.code==='P0003')return fail(409,'The question changed or closed. Please check the current prompt.');
 if(data.code==='P0004')return fail(429,'Response limit reached. If multiple entries are allowed, wait a few seconds.');
 return fail(400,'Unable to complete this action. Check the session and try again.')
 }
 return res.status(200).json(data)
 }catch{return fail(503,'Connection interrupted. Please retry.')}
}
