import {createHash,randomUUID} from 'node:crypto';
import {authorized} from './lesson-studio.js';
import {formsBlobStore} from '../src/forms-studio/storage.js';
import {makeProjectService} from '../src/forms-studio/projects.js';
import {makeLiveService} from '../src/forms-studio/live.js';
import {validateWorkflow,availability,publicWorkflow,createWorkflowRecord,decideWorkflow,receiptFor} from '../assets/forms-studio/workflow.js';
import {validate,publicForm,grade} from '../assets/forms-studio/model.js';
const ID=/^[a-f0-9]{32}$/,KEY=/^[a-f0-9]{64}$/;
const uid=()=>randomUUID().replaceAll('-','');
const hash=k=>createHash('sha256').update(k).digest('hex');
const err=(status,message)=>Object.assign(new Error(message),{status});
export function makeService(store,{clock=()=>Date.now(),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 return async function(action,p,owner){
 if(!['publish','view','start','submit','receipt','report','xlsx','close','reopen','approve','schedule','archive','unarchive','trash','recover'].includes(action))throw err(400,'Unknown action.');
 if(!['view','start','submit','receipt'].includes(action)&&!owner)throw err(401,'Instructor access required.');
 if(action==='publish'){
 let form,workflow;try{form=validate(p.form);workflow=validateWorkflow(p.workflow,form)}catch(e){throw err(400,e.message)}
 if(typeof p.name!=='string'||!p.name.trim()||p.name.length>160)throw err(400,'Enter a session name.');
 const id=uid(),event={id,owner,name:p.name.trim(),form,workflow,status:'open',created:new Date(clock()).toISOString(),responses:[]};
 if(!await store.write(id+'.json',event))throw err(409,'Please retry publishing.');
 return {id,name:event.name,status:event.status,availability:availability(event,clock()),workflow:publicWorkflow(workflow)};
 }
 if(typeof p.id!=='string'||!ID.test(p.id))throw err(404,'Form unavailable.');
 const path=p.id+'.json';
 for(let i=0;i<6;i++){
 if(i>0)await pause(40*i+Math.floor(Math.random()*40));
 const current=await store.read(path);if(!current||!current.event)throw err(404,'Form unavailable.');
 const {event,etag}=current;
 if(action==='view')return {form:publicForm(event.form),name:event.name,status:availability(event,clock()),workflow:publicWorkflow(event.workflow)};
 if(action==='receipt'){if(event.status==='trashed')throw err(404,'Receipt unavailable.');if(typeof p.submission!=='string'||!ID.test(p.submission))throw err(404,'Receipt unavailable.');const r=event.responses.find(x=>x.id===p.submission);if(!r)throw err(404,'Receipt unavailable.');return receiptFor(event,r);}
 if(action==='start'){
 if(availability(event,clock())!=='open')throw err(409,'This form is not accepting responses.');
 if(typeof p.submission!=='string'||!ID.test(p.submission))throw err(400,'Invalid attempt ID.');
 const minutes=event.form.delivery?.timerMinutes||0;if(!minutes)return {deadline:null};
 const attempts=event.attempts??=[];const existing=attempts.find(x=>x.id===p.submission);if(existing)return {deadline:existing.deadline,serverNow:clock()};
 if(attempts.length>=750)throw err(409,'This timed session has reached its attempt limit.');
 const deadline=Math.min(clock()+minutes*60000,event.workflow?.closesAt?Date.parse(event.workflow.closesAt):Infinity);
 attempts.push({id:p.submission,deadline});if(await store.write(path,event,etag))return {deadline,serverNow:clock()};continue;
 }
 if(action==='submit'){
 if(event.status==='trashed')throw err(404,'Form unavailable.');
 if(typeof p.submission!=='string'||!ID.test(p.submission))throw err(400,'Invalid submission ID.');
 const existing=event.responses.find(r=>r.id===p.submission);
 const receipt=r=>receiptFor(event,r);
 if(existing)return receipt(existing);
 if(availability(event,clock())!=='open')throw err(409,'This form is not accepting responses.');
 if(event.form.delivery?.timerMinutes){const attempt=event.attempts?.find(x=>x.id===p.submission);if(!attempt||clock()>=attempt.deadline)throw err(409,'The assessment time limit has expired or the attempt has not started.');}
 if(event.responses.length>=500)throw err(409,'This pilot session reached its response limit.');
 let result;try{result=grade(event.form,p.answers)}catch(e){throw err(400,e.message)}
 let workflow;try{workflow=createWorkflowRecord(event.workflow,result,p.displayName,clock(),uid)}catch(e){throw err(400,e.message)}
 const record={id:p.submission,at:new Date(clock()).toISOString(),...result,...(workflow?{workflow}:{})};event.responses.push(record);
 if(JSON.stringify(event).length>3000000)throw err(409,'Session storage limit reached.');
 if(await store.write(path,event,etag))return receipt(record);
 continue;
 }
 if(event.owner!==owner)throw err(404,'Form unavailable.');
 if(action==='report'){const {owner:_,attempts:privateAttempts,...safe}=event;return {...safe,availability:availability(event,clock())};}
 if(action==='approve'){const r=event.responses.find(x=>x.id===p.submission);if(!r)throw err(404,'Submission unavailable.');try{decideWorkflow(r,p.decision,p.note,clock())}catch(e){throw err(409,e.message)}if(await store.write(path,event,etag))return {ok:true,status:r.workflow.status};continue;}
 if(action==='schedule'){try{event.workflow=validateWorkflow({...event.workflow,opensAt:p.opensAt,closesAt:p.closesAt},event.form)}catch(e){throw err(400,e.message)}if(await store.write(path,event,etag))return {id:event.id,name:event.name,status:event.status,availability:availability(event,clock()),archived:event.archived===true,workflow:publicWorkflow(event.workflow)};continue;}
 if(action==='xlsx'){if(!Array.isArray(p.ids)||p.ids.length>500||new Set(p.ids).size!==p.ids.length||p.ids.some(id=>typeof id!=='string'||!ID.test(id)))throw err(400,'Invalid response selection.');const byId=new Map(event.responses.map(r=>[r.id,r]));if(p.ids.some(id=>!byId.has(id)))throw err(400,'Response selection changed. Refresh the report.');const {workbookData}=await import('../src/forms-studio/workbook.js');const data=await workbookData(event,p.ids.map(id=>byId.get(id)));if(data.length>4000000)throw err(413,'Workbook too large. Filter the report or use CSV.');return {data};}
 if(['archive','unarchive','trash','recover'].includes(action)){if(action==='archive')event.archived=true;if(action==='unarchive')event.archived=false;if(action==='trash'&&event.status!=='trashed'){event.previousStatus=event.status;event.status='trashed';event.archived=true;}if(action==='recover'&&event.status==='trashed'){event.status='closed';event.archived=false;delete event.previousStatus;}}else{if(event.status==='trashed')throw err(409,'Restore this session before reopening.');event.status=action==='close'?'closed':'open';}
 if(await store.write(path,event,etag))return {id:event.id,name:event.name,status:event.status,availability:availability(event,clock()),archived:event.archived===true,workflow:publicWorkflow(event.workflow)};
 }
 throw err(409,action==='submit'?'Your response has not been confirmed yet. Your answers are still on this page; select Submit again to retry safely.':'The session could not be updated. Please retry.');
 };
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
 const send=(s,o)=>res.status(s).json(o);
 if(req.method!=='POST'){res.setHeader('Allow','POST');return send(405,{error:'Use POST.'});}
 const host=req.headers['x-forwarded-host']||req.headers.host;
 if(!host||req.headers.origin!=='https://'+host)return send(403,{error:'Request origin rejected.'});
 if(!/^application\/json\b/i.test(req.headers['content-type']||''))return send(415,{error:'JSON required.'});
 const {action,payload}=req.body||{};
 if(!payload||typeof payload!=='object'||Array.isArray(payload)||JSON.stringify(payload).length>150000)return send(400,{error:'Invalid request.'});
 const secret=process.env.LEADERSHIP_ACCESS_SECRET,token=process.env.BLOB_READ_WRITE_TOKEN;
 if(!secret||!token)return send(503,{error:'Private storage unavailable.'});
 const key=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'')?.[1];
 const owner=key&&KEY.test(key)&&authorized(req.headers.cookie,secret,process.env.LEADERSHIP_ACCESS_PIN_VERIFIER)?hash(key):null;
 // Keep the existing private Forms Studio namespace, with verified version reads.
 const storage=formsBlobStore(token,process.env.VERCEL_ENV==='production'?'production':'preview');
 try{return send(200,await (typeof action==='string'&&action.startsWith('project-')?makeProjectService(storage):typeof action==='string'&&action.startsWith('live-')?makeLiveService(storage):makeService(storage))(action,payload,owner));}
 catch(e){if(e.status)return send(e.status,{error:e.message});console.error('Forms storage failed',e?.name);return send(503,{error:'Storage unavailable. Try again.'});}
}
