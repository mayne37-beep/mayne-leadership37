import test from 'node:test';
import assert from 'node:assert/strict';
import {createReportService as leadership} from '../src/leadership-styles-report/service.js';
import {createReportService as kolb} from '../src/kolb-report/service.js';
import {submitWithRetry} from '../assets/class-assessment-retry.js';
const id='12345678-1234-4123-8123-123456789abc',participant=i=>'87654321-4321-4321-8321-'+i.toString(16).padStart(12,'0');
function setup(){const data=new Map();let conflicts=0;return {data,get conflicts(){return conflicts},store:{read:async k=>data.get(k)||null,list:async prefix=>[...data.keys()].filter(k=>k.startsWith(prefix)),write:async(k,event,etag)=>{const old=data.get(k);if(old?.etag!==etag){conflicts++;return false}data.set(k,{event,etag:String(Number(old?.etag||0)+1)});return true;}}}}
const kinds=[['leadership',leadership,[...Array(30).fill(3),...Array(10).fill(2)]],['kolb',kolb,Array.from({length:16},()=>['CE','AE','RO','AC'])]];
for(const [name,service,answers] of kinds){
 for(const size of [30,50,100])test(name+' '+size+' simultaneous submissions, plus four existing',async()=>{
  const db=setup(),req=service(db.store);
  await req('register',{id,name:'Class A'},true);
  for(let i=0;i<4;i++)await req('submit',{id,participant:participant(i),answers},false);
  assert.equal((await req('report',{id},true)).count,4);
  const submitted=await Promise.all(Array.from({length:size},(_,i)=>req('submit',{id,participant:participant(i+4),answers},false)));
  assert.ok(submitted.every(r=>r.saved));assert.equal((await req('report',{id},true)).count,size+4);assert.equal((await req('list',{},true)).classes[0].count,size+4);assert.equal(db.conflicts,0);
 });
 test(name+' merges legacy data, deduplicates, retains PIN protection',async()=>{
  const db=setup(),req=service(db.store,()=>new Date('2026-12-08T18:00:00Z').toISOString());await req('register',{id,name:'Legacy'},true);
  await req('submit',{id,participant:participant(1),answers},false);
  const saved=db.data.get('responses/'+id+'/'+participant(1)+'.json').event,legacy=db.data.get('classes/'+id+'.json');
  legacy.event.responses={[participant(1)]:{...saved,submitted:'2026-12-07T00:00:00.000Z'},[participant(2)]:{...saved,participant:participant(2),submitted:'2026-12-07T00:00:00.000Z'}};
  await req('submit',{id,participant:participant(1),answers},false);
  const r=await req('report',{id},true);assert.equal(r.count,2);assert.equal(r.responses.find(x=>x.participant===participant(1)).submitted,'2026-12-08T18:00:00.000Z');
  assert.equal((await req('list',{},true)).classes[0].count,2);
  await assert.rejects(req('report',{id},false),{status:401});assert.ok(!JSON.stringify([...db.data.values()]).includes('"answers"'));
 });
}
test('automatic retry confirms only a server receipt',async()=>{let n=0;const r=await submitWithRetry(async()=>{n++;if(n<3)throw Error('offline');return {saved:true}},{wait:async()=>{},random:()=>0});assert.equal(n,3);assert.ok(r.saved);});
test('automatic retry refuses false receipt and stops at permanent errors',async()=>{let n=0;await assert.rejects(submitWithRetry(async()=>{n++;return {saved:false}},{wait:async()=>{},random:()=>0}));assert.equal(n,6);n=0;await assert.rejects(submitWithRetry(async()=>{n++;throw Object.assign(Error('Invalid'),{status:400})},{wait:async()=>{},random:()=>0}));assert.equal(n,1);});
