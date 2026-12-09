import { responseCount, readResponses, saveResponse } from '../class-assessment-responses.js';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const modes=['CE','RO','AC','AE'],categories=['Accommodating','Diverging','Converging','Assimilating','Blended','Balanced'];
export class ReportError extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(status,message)=>{throw new ReportError(status,message)};
export function score(answers){
 if(!Array.isArray(answers)||answers.length!==16||!answers.every(a=>Array.isArray(a)&&a.length===4&&new Set(a).size===4&&a.every(k=>modes.includes(k))))return null;
 const scores=Object.fromEntries(modes.map(k=>[k,0]));for(const a of answers)a.forEach((k,i)=>scores[k]+=4-i);
 const x=scores.AE-scores.RO,y=scores.AC-scores.CE;
 const category=Math.abs(x)<=4&&Math.abs(y)<=4?'Balanced':Math.abs(x)<=4||Math.abs(y)<=4?'Blended':y>0?(x>0?'Converging':'Assimilating'):(x>0?'Accommodating':'Diverging');
 return {scores,x,y,category};
}
export function summarize(record){
 const responses=Object.values(record.responses).sort((a,b)=>a.submitted.localeCompare(b.submitted)),count=responses.length;
 const means=Object.fromEntries(modes.map(k=>[k,count?Math.round(responses.reduce((s,r)=>s+r.scores[k],0)/count*100)/100:null]));
 const distribution=Object.fromEntries(categories.map(k=>[k,responses.filter(r=>r.category===k).length]));
 return {classroom:record.classroom,count,means,distribution,responses};
}
export function createReportService(store,clock=()=>new Date().toISOString()){
 return async(action,p,authorized)=>{
  if(action!=='submit'&&!authorized)fail(401,'Instructor site PIN required.');
  if(action==='list'){
   const keys=await store.list('classes/'),classes=[];
   for(let i=0;i<keys.length;i+=10){for(const r of await Promise.all(keys.slice(i,i+10).map(k=>store.read(k))))if(r&&!r.event.deletedAt)classes.push({...r.event.classroom,count:await responseCount(store,r.event)});}
   return {classes:classes.sort((a,b)=>b.created-a.created)};
  }
  if(typeof p.id!=='string'||!uuid.test(p.id))fail(400,'Invalid class link.');
  const id=p.id.toLowerCase(),key='classes/'+id+'.json';
  if(action==='delete'){
   for(let attempt=0;attempt<5;attempt++){
    const existing=await store.read(key);
    if(existing?.event.deletedAt)return {deleted:true};
    if(!existing)fail(404,'Class not found.');
    if(await store.write(key,{...existing.event,deletedAt:clock()},existing.etag))return {deleted:true};
   }
   fail(503,'Class removal could not be confirmed. Try again.');
  }
  if(action==='register'){
   const name=typeof p.name==='string'?p.name.trim():'';
   if(!name||name.length>48||/[\x00-\x1f\x7f]/.test(name))fail(400,'Invalid class name.');
   const old=await store.read(key);if(old?.event.deletedAt)fail(410,'This class has been deleted.');if(old)return {classroom:old.event.classroom};
   const classroom={id,name,created:Date.parse(clock())};
   if(await store.write(key,{classroom,responses:{}}))return {classroom};
   const current=await store.read(key);if(current?.event.deletedAt)fail(410,'This class has been deleted.');if(!current)fail(503,'Registration not confirmed.');return {classroom:current.event.classroom};
  }
  if(action==='report'){const r=await store.read(key);if(r?.event.deletedAt)fail(410,'This class has been deleted.');if(!r)fail(404,'Class not found.');return summarize(await readResponses(store,r.event))}
  if(action!=='submit')fail(400,'Unknown action.');
  if(typeof p.participant!=='string'||!uuid.test(p.participant))fail(400,'Invalid participant ID.');
  const result=score(p.answers);if(!result)fail(400,'Complete all 16 rankings.');
  const participant=p.participant.toLowerCase();
  const response={participant,...result,submitted:clock(),version:'kolb-v6-rank16'};
  const current=await store.read(key);if(current?.event.deletedAt)fail(410,'This class has been deleted.');if(!current)fail(404,'This class is not registered.');
  const outcome=await saveResponse(store,current.event,response);
  if(outcome==='saved')return {saved:true};
  if(outcome==='full')fail(429,'Class reporting limit reached.');
  fail(503,'Submission is temporarily busy. Please retry.');
 };
}