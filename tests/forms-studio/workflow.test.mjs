import test from 'node:test';
import assert from 'node:assert/strict';
import {makeService} from '../../api/forms-studio.js';
import {defaultWorkflow,validateWorkflow} from '../../assets/forms-studio/workflow.js';
import {validate} from '../../assets/forms-studio/model.js';
const id=c=>c.repeat(32);
const q={id:id('b'),type:'choice',text:'Choose A',required:true,options:['A','B'],correct:['A'],points:10};
const form={id:id('a'),kind:'quiz',title:'Leadership knowledge check',description:'',thanks:'Thank you',questions:[q]};
const fixture=()=>{let now=Date.parse('2026-12-11T12:00:00Z'),seq=0;const data=new Map();const store={read:async p=>structuredClone(data.get(p)||null),write:async(p,event,etag)=>{if(data.get(p)?.etag!==etag)return false;data.set(p,{event:structuredClone(event),etag:String(++seq)});return true}};return {s:makeService(store,{clock:()=>now}),advance:ms=>now+=ms};};
test('scheduled opening and closing are enforced including manual override',async()=>{
 const {s,advance}=fixture();const workflow={...defaultWorkflow(),opensAt:'2026-12-11T13:00:00Z',closesAt:'2026-12-11T14:00:00Z'};
 const p=await s('publish',{form,name:'Class',workflow},'owner'),session=p.id,guest=(action,extra={})=>s(action,{id:session,...extra},null);
 assert.equal((await guest('view')).status,'scheduled');await assert.rejects(guest('submit',{submission:id('c'),answers:{[q.id]:'A'}}),{status:409});
 advance(3600000);assert.equal((await guest('view')).status,'open');await s('close',{id:session},'owner');assert.equal((await guest('view')).status,'closed');await s('reopen',{id:session},'owner');assert.equal((await guest('view')).status,'open');
 advance(3600000);assert.equal((await guest('view')).status,'expired');await assert.rejects(guest('submit',{submission:id('c'),answers:{[q.id]:'A'}}),{status:409});
 await assert.rejects(s('schedule',{id:session,opensAt:null,closesAt:null},'other'),{status:404});await s('schedule',{id:session,opensAt:null,closesAt:null},'owner');assert.equal((await guest('view')).status,'open');
});
test('approval holds score and certificate; approved receipt is stable and private',async()=>{
 const {s}=fixture(),workflow={...defaultWorkflow(),approval:true,certificate:'passing',showScore:true,threshold:80,followUp:'/forms-respond.html?id='+id('f')};
 const {id:session}=await s('publish',{form,name:'Class',workflow},'owner');const payload={id:session,submission:id('c'),answers:{[q.id]:'A'},displayName:'Sample Student'};
 const r=await s('submit',payload,null);assert.deepEqual(r,{ok:true,workflow:{status:'pending',note:''}});
 await assert.rejects(s('receipt',{id:session,submission:id('d')},null),{status:404});await assert.rejects(s('approve',{id:session,submission:id('c'),decision:'approved'},null),{status:401});await assert.rejects(s('approve',{id:session,submission:id('c'),decision:'approved'},'other'),{status:404});
 await s('approve',{id:session,submission:id('c'),decision:'approved',note:'Reviewed'},'owner');
 const a=await s('receipt',{id:session,submission:id('c')},null);assert.equal(a.workflow.score,100);assert.equal(a.workflow.certificate.name,'Sample Student');assert.equal(a.workflow.followUp,workflow.followUp);assert.equal(a.workflow.note,'Reviewed');
 assert.deepEqual(await s('submit',{...payload,answers:{[q.id]:'B'}},null),a);await assert.rejects(s('approve',{id:session,submission:id('c'),decision:'rejected'},'owner'),{status:409});
});
test('below-threshold remediation and rejected approvals do not issue passing certificate',async()=>{
 const {s}=fixture(),workflow={...defaultWorkflow(),certificate:'passing',showScore:true,remediation:'/forms-respond.html?id='+id('f')};
 const {id:session}=await s('publish',{form,name:'Class',workflow},'owner');const r=await s('submit',{id:session,submission:id('c'),answers:{[q.id]:'B'},displayName:'Student'},null);
 assert.equal(r.workflow.passed,false);assert.equal(r.workflow.score,0);assert.equal(r.workflow.followUp,workflow.remediation);assert.equal(Object.hasOwn(r.workflow,'certificate'),false);
 const {id:second}=await s('publish',{form,name:'Class',workflow:{...workflow,approval:true}},'owner');await s('submit',{id:second,submission:id('d'),answers:{[q.id]:'A'},displayName:'Student'},null);await s('approve',{id:second,submission:id('d'),decision:'rejected',note:'Please contact instructor'},'owner');
 const rejected=await s('receipt',{id:second,submission:id('d')},null);assert.deepEqual(rejected,{ok:true,workflow:{status:'rejected',note:'Please contact instructor'}});
});
test('workflow rejects invalid windows, thresholds, score settings and unsafe links',()=>{
 const f=validate(form),w=defaultWorkflow();assert.throws(()=>validateWorkflow({...w,opensAt:'2026-12-12T00:00:00Z',closesAt:'2026-12-11T00:00:00Z'},f));assert.throws(()=>validateWorkflow({...w,threshold:101},f));assert.throws(()=>validateWorkflow({...w,followUp:'javascript:alert(1)'},f));assert.throws(()=>validateWorkflow({...w,certificate:'passing'},{...f,kind:'survey'}));
});
test('assessment profiles are held until instructor approval',async()=>{
 const {s}=fixture(),cat=id('e'),assessment={...form,kind:'assessment',showResult:true,categories:[{id:cat,name:'Communication',low:40,high:75,feedback:['Develop','Practice','Strength']}],questions:[{...q,type:'likert',options:[],correct:[],points:0,scoring:[{category:cat,weight:1,reverse:false,values:[]}]}]};
 const {id:session}=await s('publish',{form:assessment,name:'Class',workflow:{...defaultWorkflow(),approval:true}},'owner');
 const r=await s('submit',{id:session,submission:id('c'),answers:{[q.id]:5}},null);assert.equal(Object.hasOwn(r,'profile'),false);
 await s('approve',{id:session,submission:id('c'),decision:'approved'},'owner');assert.equal((await s('receipt',{id:session,submission:id('c')},null)).profile[0].value,100);
});

test('answer-based follow-up uses validated answers and remediation takes precedence',async()=>{
 const {s}=fixture(),general='/forms-respond.html?id='+id('e'),conditional='/forms-respond.html?id='+id('f'),remediation='/forms-respond.html?id='+id('9');
 const w={...defaultWorkflow(),followUp:general,followUpRule:{source:q.id,op:'eq',value:'B',url:conditional}};
 const {id:session}=await s('publish',{form,name:'Class',workflow:w},'owner');
 assert.equal((await s('submit',{id:session,submission:id('c'),answers:{[q.id]:'B'}},null)).workflow.followUp,conditional);
 assert.equal((await s('submit',{id:session,submission:id('d'),answers:{[q.id]:'A'}},null)).workflow.followUp,general);
 const {id:second}=await s('publish',{form,name:'Class',workflow:{...w,remediation}},'owner');
 assert.equal((await s('submit',{id:second,submission:id('c'),answers:{[q.id]:'B'}},null)).workflow.followUp,remediation);
 assert.throws(()=>validateWorkflow({...w,followUpRule:{...w.followUpRule,value:'missing'}},validate(form)));
});
