import {definitions,families} from '../../assets/multi-assessment/catalog.js';
import {score} from './scoring.js';
import {saveResponse} from '../class-assessment-responses.js';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export class ReportError extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(status,message)=>{throw new ReportError(status,message)},validId=id=>typeof id==='string'&&uuid.test(id),validFamily=f=>typeof f==='string'&&Object.hasOwn(families,f);
export function createReportService(store,clock=()=>new Date().toISOString()){
 return async(action,p,authorized)=>{
  if(!['info','submit'].includes(action)&&!authorized)fail(401,'Instructor site PIN required.');
  if(action==='list'){
   if(!validFamily(p.family))fail(400,'Invalid assessment family.');
   const keys=await store.list('classes/'),classes=[];
   for(let i=0;i<keys.length;i+=15)for(const r of await Promise.all(keys.slice(i,i+15).map(k=>store.read(k))))if(r&&!r.event.deletedAt&&r.event.classroom.family===p.family)classes.push(r.event.classroom);
   return {classes:classes.sort((a,b)=>b.created-a.created)};
  }
  if(!validId(p.id))fail(400,'Invalid class link.');
  const id=p.id.toLowerCase(),key='classes/'+id+'.json';
  if(action==='delete'){
   for(let attempt=0;attempt<5;attempt++){
    const existing=await store.read(key);
    if(existing?.event.deletedAt)return {deleted:true};
    if(!existing||existing.event.classroom.family!==p.family)fail(404,'Class not found.');
    if(await store.write(key,{...existing.event,deletedAt:clock()},existing.etag))return {deleted:true};
   }
   fail(503,'Class removal could not be confirmed. Try again.');
  }
  if(action==='register'){
   const name=typeof p.name==='string'?p.name.trim():'',family=p.family;
   if(!name||name.length>48||/[\x00-\x1f\x7f]/.test(name)||!validFamily(family)||!Array.isArray(p.models)||!p.models.length||new Set(p.models).size!==p.models.length||!p.models.every(m=>families[family].includes(m)))fail(400,'Select a class name and at least one assessment.');
   const old=await store.read(key);if(old?.event.deletedAt)fail(410,'This class has been deleted.');if(old)return {classroom:old.event.classroom};
   const classroom={id,name,family,models:families[family].filter(m=>p.models.includes(m)),created:Date.parse(clock())};
   if(await store.write(key,{classroom}))return {classroom};
   const current=await store.read(key);if(current?.event.deletedAt)fail(410,'This class has been deleted.');if(!current)fail(503,'Class creation not confirmed.');return {classroom:current.event.classroom};
  }
  const record=await store.read(key);if(record?.event.deletedAt)fail(410,'This class has been deleted.');if(!record)fail(404,'Class not registered.');
  const classroom=record.event.classroom;
  if(action==='info')return {classroom:{id,name:classroom.name,family:classroom.family,models:classroom.models}};
  const model=p.model;if(!classroom.models.includes(model))fail(400,'Assessment not assigned to this class.');
  if(action==='submit'){
   if(!validId(p.participant))fail(400,'Invalid participant ID.');
   const result=score(model,p.answers);if(!result)fail(400,'Complete all questions with valid responses.');
   const response={participant:p.participant.toLowerCase(),...result,submitted:clock(),version:'multi-assessment-v1'};
   const outcome=await saveResponse(store,{classroom:{id:id+'/'+model},responses:{}},response);
   if(outcome==='saved')return {saved:true};if(outcome==='full')fail(429,'Class assessment reporting limit reached.');fail(503,'Submission busy. Please retry.');
  }
  if(action!=='report')fail(400,'Unknown request.');
  const prefix='responses/'+id+'/',paths=Object.fromEntries(classroom.models.map(m=>[m,[]]));
  for(const path of await store.list(prefix)){if(!path.startsWith(prefix))continue;const [m,file,extra]=path.slice(prefix.length).split('/');if(!extra&&Object.hasOwn(paths,m)&&file?.endsWith('.json')&&validId(file.slice(0,-5)))paths[m].push({path,participant:file.slice(0,-5)})}
  const counts=Object.fromEntries(classroom.models.map(m=>[m,paths[m].length])),people=new Map();
  for(const m of classroom.models)for(const row of paths[m])people.set(row.participant,(people.get(row.participant)||0)+1);
  const responses=[];
  for(let i=0;i<paths[model].length;i+=25){const batch=paths[model].slice(i,i+25),data=await Promise.all(batch.map(r=>store.read(r.path)));for(let j=0;j<data.length;j++){const r=data[j]?.event;if(!r||r.participant!==batch[j].participant||!r.scores)fail(503,'A submitted response is temporarily unreadable; try again.');responses.push(r)}}
  responses.sort((a,b)=>a.submitted.localeCompare(b.submitted)||a.participant.localeCompare(b.participant));
  const means={},sampleCounts={},distribution={};for(const k of Object.keys(definitions[model].labels)){const v=responses.map(r=>r.scores[k]).filter(Number.isFinite);sampleCounts[k]=v.length;means[k]=v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length*100)/100:null}
  for(const r of responses)distribution[r.category]=(distribution[r.category]||0)+1;
  return {classroom,model,counts,started:people.size,complete:[...people.values()].filter(n=>n===classroom.models.length).length,count:responses.length,means,sampleCounts,distribution,responses};
 };
}