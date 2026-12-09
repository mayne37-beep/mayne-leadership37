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
   for(let i=0;i<keys.length;i+=10){for(const r of await Promise.all(keys.slice(i,i+10).map(k=>store.read(k))))if(r)classes.push({...r.event.classroom,count:Object.keys(r.event.responses).length});}
   return {classes:classes.sort((a,b)=>b.created-a.created)};
  }
  if(typeof p.id!=='string'||!uuid.test(p.id))fail(400,'Invalid class link.');
  const id=p.id.toLowerCase(),key='classes/'+id+'.json';
  if(action==='register'){
   const name=typeof p.name==='string'?p.name.trim():'';
   if(!name||name.length>48||/[\x00-\x1f\x7f]/.test(name))fail(400,'Invalid class name.');
   const old=await store.read(key);if(old)return {classroom:old.event.classroom};
   const classroom={id,name,created:Date.parse(clock())};
   if(await store.write(key,{classroom,responses:{}}))return {classroom};
   const current=await store.read(key);if(!current)fail(503,'Registration not confirmed.');return {classroom:current.event.classroom};
  }
  if(action==='report'){const r=await store.read(key);if(!r)fail(404,'Class not found.');return summarize(r.event)}
  if(action!=='submit')fail(400,'Unknown action.');
  if(typeof p.participant!=='string'||!uuid.test(p.participant))fail(400,'Invalid participant ID.');
  const result=score(p.answers);if(!result)fail(400,'Complete all 16 rankings.');
  const participant=p.participant.toLowerCase();
  const response={participant,...result,submitted:clock(),version:'kolb-v6-rank16'};
  for(let i=0;i<10;i++){
   const current=await store.read(key);if(!current)fail(404,'This class is not registered.');
   const record=current.event;if(!record.responses[participant]&&Object.keys(record.responses).length>=500)fail(429,'Class reporting limit reached.');
   if(await store.write(key,{...record,responses:{...record.responses,[participant]:response}},current.etag))return {saved:true};
  }
  fail(503,'Many simultaneous submissions. Please retry.');
 };
}