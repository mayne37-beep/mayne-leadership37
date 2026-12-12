import test from 'node:test';
import assert from 'node:assert/strict';
import {formsBlobStore} from '../../src/forms-studio/storage.js';
import {makeService} from '../../api/forms-studio.js';
import {makeProjectService} from '../../src/forms-studio/projects.js';
import {makeTemplate} from '../../assets/forms-studio/templates.js';
import {mockBlobSdk} from './blob-fixture.mjs';
const silent=()=>{};
const pause=async()=>{};
const setup=options=>{const fixture=mockBlobSdk(options);const store=formsBlobStore('fake-token','production',{sdk:fixture.sdk,pause,log:silent});return {...fixture,store,service:makeService(store,{pause})};};
const form={id:'a'.repeat(32),kind:'survey',title:'Evaluation',description:'',thanks:'Thanks',questions:[{id:'b'.repeat(32),type:'rating',text:'How useful was it?',required:true}]};
const payload=(id,n,value=5)=>({id,submission:String(n).padStart(32,'0'),answers:{[form.questions[0].id]:value}});
test('legacy published form submits and updates using a canonical ETag even when GET provides a weak ETag',async()=>{
 const {sdk,log,service}=setup();
 const id='c'.repeat(32),path='sign-up-studio/v1/production/forms-studio-v1/'+id+'.json';
 // Existing session on the same production path with an earlier response.
 const saved={id,owner:'owner',name:'Existing class',form:{...form,questions:[{...form.questions[0],options:[],points:0,correct:[],logic:{mode:'all',rules:[]},scoring:[]}]},status:'open',created:'2026-12-01T00:00:00Z',responses:[{id:'d'.repeat(32),at:'2026-12-01T00:00:00Z',answers:{[form.questions[0].id]:4},score:0,total:0}]};
 await sdk.put(path,JSON.stringify(saved),{allowOverwrite:false});
 await service('submit',payload(id,1),null);
 await service('submit',payload(id,1),null);
 const report=await service('report',{id},'owner');
 assert.equal(report.responses.length,2);
 assert.equal(report.responses[0].id,'d'.repeat(32));
 assert.equal(report.responses[1].answers[form.questions[0].id],5);
 const put=log.filter(x=>x.op==='put').at(-1);
 assert.equal(put.path,path);assert.equal(put.options.ifMatch,'"1"');assert.equal(put.options.access,'private');
 assert.ok(log.filter(x=>x.op==='get').every(x=>x.options.useCache===false&&x.options.headers['Accept-Encoding']==='identity'));
});
test('concurrent submissions preserve both responses and cannot overwrite without a matching version',async()=>{
 const {service,log}=setup();const {id}=await service('publish',{name:'Class',form},'owner');
 await Promise.all([service('submit',payload(id,1,3),null),service('submit',payload(id,2,4),null),service('submit',payload(id,3,5),null)]);
 assert.equal((await service('report',{id},'owner')).responses.length,3);
 assert.ok(log.filter(x=>x.op==='put').slice(1).every(x=>x.options.ifMatch&&!x.options.ifMatch.startsWith('W/')));
 await service('close',{id},'owner');
 await assert.rejects(service('submit',payload(id,4),null),{status:409});
 await service('reopen',{id},'owner');await service('submit',payload(id,4),null);
 assert.equal((await service('report',{id},'owner')).responses.length,4);
});
test('reread after version changes cannot attach a newer canonical tag to stale data',async()=>{
 const {store,sdk}=setup();await store.write('record.json',{value:1});
 const put=sdk.put,head=sdk.head;let calls=0;
 sdk.head=async(...args)=>{if(++calls===2){const m=await head(...args);await put(args[0],JSON.stringify({value:2}),{allowOverwrite:true,ifMatch:m.etag});}return head(...args);};
 const read=await store.read('record.json');assert.equal(read.event.value,2);
 assert.equal(await store.write('record.json',{value:3},read.etag),true);
 assert.equal((await store.read('record.json')).event.value,3);
});
test('committed write with a lost acknowledgement is idempotently recovered',async()=>{
 const {service,sdk}=setup();const {id}=await service('publish',{name:'Class',form},'owner');const put=sdk.put;let fail=true;sdk.put=async(...args)=>{const result=await put(...args);if(fail){fail=false;throw Error('Network timeout after commit');}return result;};
 const receipt=await service('submit',payload(id,5),null);assert.ok(receipt.ok);
 assert.equal((await service('report',{id},'owner')).responses.length,1);
});
test('cloud project and template updates retain existing namespaces and revision checks',async()=>{
 const {store}=setup();const service=makeProjectService(store),draft=makeTemplate('course');const p={id:draft.id,revision:0,draft};
 await service('project-save',p,'owner');
 await service('project-save',{...p,revision:1,draft:{...draft,title:'Edited'}},'owner');
 assert.equal((await service('project-get',{id:draft.id},'owner')).draft.title,'Edited');
 const t={id:'e'.repeat(32),revision:0,name:'Template',category:'Training',draft};
 await service('project-template-save',t,'owner');await service('project-template-save',{...t,revision:1,name:'Updated'},'owner');
 assert.equal((await service('project-template-get',{id:t.id},'owner')).name,'Updated');
});
test('repeated conditional failures return a truthful retry message without discarding responses or attempting an unsafe overwrite',async()=>{
 const {service,sdk,log}=setup();const {id}=await service('publish',{name:'Class',form},'owner');const put=sdk.put;sdk.put=async(...args)=>{log.push({op:'rejected',options:args[2]});throw Object.assign(Error('Version mismatch'),{name:'BlobPreconditionFailedError'});};
 await assert.rejects(service('submit',payload(id,1),null),e=>e.status===409&&e.message.includes('answers are still on this page'));
 assert.equal((await service('report',{id},'owner')).responses.length,0);
 assert.ok(log.filter(x=>x.op==='rejected').every(x=>x.options.ifMatch));
 sdk.put=put;await service('submit',payload(id,1),null);assert.equal((await service('report',{id},'owner')).responses.length,1);
});
