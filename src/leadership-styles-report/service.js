import { responseCount, readResponses, saveResponse } from '../class-assessment-responses.js';
import { normalizeClass, scoreAssessment } from '../../assets/leadership-styles/content.js';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export class ReportError extends Error { constructor(status,message){super(message);this.status=status;} }
const fail=(status,message)=>{throw new ReportError(status,message);};
const styleIds=['transformational','transactional','servant','laissezFaire'];
export function summarize(record){
 const responses=Object.values(record.responses).sort((a,b)=>a.submitted.localeCompare(b.submitted));
 const count=responses.length;
 const means=Object.fromEntries(styleIds.map(id=>[id,count?Math.round(responses.reduce((sum,r)=>sum+r.scores[id],0)/count*100)/100:null]));
 const provisional=responses.filter(r=>r.provisional).length;
 const leaders=Object.fromEntries(styleIds.map(id=>[id,0]));
 let tied=0;
 for(const r of responses){
   if(r.provisional)continue;
   const max=Math.max(...Object.values(r.scores));
   const top=styleIds.filter(id=>r.scores[id]===max);
   if(top.length===1)leaders[top[0]]++;else tied++;
 }
 return {classroom:record.classroom,count,means,provisional,leaders,tied,responses};
}
export function createReportService(store,clock=()=>new Date().toISOString()){
 return async function request(action,p,authorized){
  if(action!=='submit'&&!authorized)fail(401,'Instructor site PIN required.');
  if(action==='list'){
   const keys=await store.list('classes/');
   const result=[],deletedIds=[];
   for(let i=0;i<keys.length;i+=10){
     const batch=await Promise.all(keys.slice(i,i+10).map(k=>store.read(k)));
     for(const item of batch)if(item?.event.deletedAt)deletedIds.push(item.event.classroom.id);else if(item)result.push({...item.event.classroom,count:await responseCount(store,item.event)});
   }
   return {classes:result.sort((a,b)=>b.created-a.created),deletedIds};
  }
  if(!uuid.test(p.id||''))fail(400,'Invalid class link.');
  const key='classes/'+p.id.toLowerCase()+'.json';
  if(action==='delete'){
   for(let attempt=0;attempt<5;attempt++){
    const existing=await store.read(key);
    if(existing?.event.deletedAt)return {deleted:true};
    if(!existing){const classroom=normalizeClass(p.id,p.name);if(!classroom)fail(404,'Class not found.');if(await store.write(key,{classroom:{...classroom,created:Date.parse(clock())},deletedAt:clock()}))return {deleted:true};continue;}
    if(await store.write(key,{...existing.event,deletedAt:clock()},existing.etag))return {deleted:true};
   }
   fail(503,'Class removal could not be confirmed. Try again.');
  }
  if(action==='register'){
   const classroom=normalizeClass(p.id,p.name);
   if(!classroom)fail(400,'Invalid class name or ID.');
   const old=await store.read(key);if(old?.event.deletedAt)fail(410,'This class has been deleted.');
   if(old)return {classroom:old.event.classroom};
   const record={classroom:{...classroom,created:Date.parse(clock())},responses:{}};
   if(await store.write(key,record))return {classroom:record.classroom};
   const current=await store.read(key);
   if(current?.event.deletedAt)fail(410,'This class has been deleted.');
   if(!current)fail(503,'Class registration could not be saved. Try again.');
   return {classroom:current.event.classroom};
  }
  if(action==='report'){
   const record=await store.read(key);
   if(record?.event.deletedAt)fail(410,'This class has been deleted.');
   if(!record)fail(404,'Class reporting is not registered yet.');
   return summarize(await readResponses(store,record.event));
  }
  if(action!=='submit')fail(400,'Unknown action.');
  if(!uuid.test(p.participant||''))fail(400,'Invalid participant ID.');
  if(!Array.isArray(p.answers)||p.answers.length!==40)fail(400,'Complete all 40 questions.');
  const result=scoreAssessment(p.answers,{order:p.order,elapsed:p.elapsed});
  if(!result)fail(400,'Invalid assessment answers.');
  const participant=p.participant.toLowerCase();
  const response={participant,submitted:clock(),scores:Object.fromEntries(result.scores.map(({id,score})=>[id,score])),provisional:result.provisional,caution:result.flags.length>0,version:'combined-v4'};
  const current=await store.read(key);
  if(current?.event.deletedAt)fail(410,'This class has been deleted.');
  if(!current)fail(404,'This class has not been enabled for reporting. Your personal results are still available.');
  const outcome=await saveResponse(store,current.event,response);
  if(outcome==='saved')return {saved:true};
  if(outcome==='full')fail(429,'This class has reached its reporting limit.');
  fail(503,'Submission is temporarily busy. Please retry.');
 };
}
