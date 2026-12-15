import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeService, validateConfig } from '../../api/interview-studio.js';

const origin='https://www.mayneleadership.com';
const config={questions:[{text:'Describe a time you helped your team.',category:'Leadership'}],panel:[1,2,4],config:{studentMode:false,positionTitle:'Analyst',secret:'never copied'},audio:[]};
function fixture(){
 let clock=1700000000000, serial=0;
 const rows=new Map();
 const store={read:async p=>rows.get(p),write:async(p,event,etag)=>{const r=rows.get(p);if(r&&r.etag!==etag)return false;rows.set(p,{event,etag:String(Number(r?.etag||0)+1)});return true}};
 const api=makeService(store,{now:()=>clock,id:()=>String(++serial).padStart(32,'0'),qr:async link=>link});
 return {api,advance:ms=>{clock+=ms}};
}
test('publish, anonymous viewing, protected mutations, and expiry',async()=>{
 const {api,advance}=fixture();
 const p={name:'Class practice',days:1,config};
 await assert.rejects(api('publish',p,false,origin),e=>e.status===401);
 const {id}=await api('publish',p,true,origin);
 const guest=await api('view',{id},false,origin);
 assert.equal(guest.config.config.studentMode,true);
 assert.equal(guest.config.config.secret,undefined);
 assert.deepEqual(guest.config.panel,[1,2,4]);
 assert.equal((await api('qr',{id},true,origin)).qr,origin+'/interview-join.html?session='+id);
 for(const action of ['close','qr'])await assert.rejects(api(action,{id},false,origin),e=>e.status===401);
 await assert.rejects(api('view',{id:'invalid'},false,origin),e=>e.status===404);
 advance(86400001);
 await assert.rejects(api('view',{id},false,origin),e=>e.status===410);
});
test('closing a session prevents future anonymous opens',async()=>{
 const {api}=fixture();
 const {id}=await api('publish',{name:'Class',days:7,config},true,origin);
 await api('close',{id},true,origin);
 await assert.rejects(api('view',{id},false,origin),e=>e.status===410);
});
test('reject invalid panels and questions; discard stale question audio',()=>{
 assert.throws(()=>validateConfig({...config,panel:[1,1,2]}),e=>e.status===400);
 assert.throws(()=>validateConfig({...config,questions:[]}),e=>e.status===400);
 const clip={person:1,text:'Old question',kind:'question',data:'data:audio/mpeg;base64,AAAA'};
 assert.deepEqual(validateConfig({...config,audio:[clip]}).audio,[]);
});
test('guest route is public but instructor route stays behind existing PIN',()=>{
 const middleware=readFileSync(new URL('../../middleware.js',import.meta.url),'utf8');
 assert.match(middleware,/['"]\/interview-join\.html['"]/);
 assert.match(middleware,/['"]\/api\/interview-studio['"]/);
 assert.doesNotMatch(middleware,/['"]\/interview-studio\.html['"]/);
 for(const page of ['interview-join.html','interview-studio.html'])assert.match(readFileSync(new URL('../../'+page,import.meta.url),'utf8'),/embeddedQuestionBank/);
});
