import test from 'node:test';
import assert from 'node:assert/strict';
import {createReportService as kolb} from '../src/kolb-report/service.js';
import {createReportService as leadership} from '../src/leadership-styles-report/service.js';
import {createReportService as multi} from '../src/multi-assessment/service.js';
const id='12345678-1234-4123-8123-123456789abc',other='12345678-1234-4123-8123-123456789abd';
function setup(){const db=new Map();return {read:async k=>db.get(k)||null,list:async p=>[...db.keys()].filter(k=>k.startsWith(p)),write:async(k,event,etag)=>{const old=db.get(k);if(old?.etag!==etag)return false;db.set(k,{event,etag:String(Number(old?.etag||0)+1)});return true;}}}
for(const [name,factory,extra] of [['Kolb',kolb,{}],['Leadership styles',leadership,{}],['Followership',multi,{family:'followership',models:['kelley'],model:'kelley'}],['Individual studio',multi,{family:'studio',models:['mbti'],model:'mbti'}]]){
 test(name+' removes only selected class, disables reporting and registration, requires authorization',async()=>{
  const req=factory(setup()),p={id,name:'Old class',...extra};
  await req('register',p,true);await req('register',{...p,id:other,name:'Keep'},true);
  await assert.rejects(req('delete',p,false),{status:401});
  assert.equal((await req('delete',p,true)).deleted,true);
  assert.equal((await req('delete',p,true)).deleted,true);
  assert.deepEqual((await req('list',extra,true)).classes.map(c=>c.id),[other]);
  await assert.rejects(req('report',p,true),{status:410});
  await assert.rejects(req('register',p,true),{status:410});
  if(factory===multi)await assert.rejects(req('info',p,false),{status:410});
  assert.equal((await req('report',{...p,id:other},true)).count,0);
 });
}
