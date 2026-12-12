import test from 'node:test';
import assert from 'node:assert/strict';
import {validate,grade,publicForm,questionPoints,shuffled} from '../../assets/forms-studio/model.js';
import {makeService} from '../../api/forms-studio.js';
import {draftData} from '../../src/forms-studio/projects.js';
import {itemStats} from '../../assets/forms-studio/analytics.js';
const id=c=>c.repeat(32);
const q={id:id('b'),type:'multi',text:'Select two',required:true,options:['A','B','C'],correct:['A','B'],points:10,partialCredit:true,explanation:'A and B are correct.'};
const form={id:id('a'),kind:'quiz',title:'Delivery quiz',description:'',thanks:'Thanks',questions:[q]};
function fixture(){let now=1000,seq=0;const map=new Map();const store={read:async p=>structuredClone(map.get(p)||null),write:async(p,event,etag)=>{if(map.get(p)?.etag!==etag)return false;map.set(p,{event:structuredClone(event),etag:String(++seq)});return true}};return {s:makeService(store,{clock:()=>now}),advance:ms=>now+=ms};}
test('partial credit rewards correct choices and penalizes incorrect choices; exact match default',()=>{
 const f=validate(form);assert.equal(grade(f,{[q.id]:['A']}).score,5);assert.equal(grade(f,{[q.id]:['A','C']}).score,0);assert.equal(grade(f,{[q.id]:['A','B']}).score,10);assert.equal(grade(f,{[q.id]:['A','B','C']}).score,5);
 assert.equal(grade(validate({...form,questions:[{...q,partialCredit:false}]}),{[q.id]:['A']}).score,0);assert.equal(Object.hasOwn(publicForm(f).questions[0],'partialCredit'),false);
});
test('matrix response validation and row-level analytics',()=>{
 const f=validate({...form,kind:'survey',questions:[{...q,type:'matrix',rows:['First','Second'],columns:['Agree','Disagree']}]});
 const a=grade(f,{[q.id]:['Agree','Disagree']});assert.deepEqual(a.answers[q.id],['Agree','Disagree']);assert.throws(()=>grade(f,{[q.id]:['Agree']}));assert.throws(()=>grade(f,{[q.id]:['Agree','Unknown']}));
 const stats=itemStats(f,[a]);assert.equal(stats[0].counts[0].n,1);assert.equal(stats[0].counts[3].n,1);
});
test('image choices and typed acknowledgments validate without active content',()=>{
 const image='data:image/jpeg;base64,AAAA';const f=validate({...form,questions:[{...q,type:'image',correct:['A'],images:[image,image,image]}]});
 assert.equal(grade(f,{[q.id]:'A'}).score,10);assert.throws(()=>validate({...form,questions:[{...q,type:'image',correct:['A'],images:['https://example.com/a.jpg',image,image]}]}));
 const ack=validate({...form,kind:'form',questions:[{...q,type:'signature'}]});assert.equal(grade(ack,{[q.id]:'Example Person'}).answers[q.id],'Example Person');assert.throws(()=>grade(ack,{[q.id]:'x'.repeat(101)}));
});
test('randomization is compatible with labels and blocked for sections or branching',()=>{
 assert.deepEqual(shuffled(['A','B','C'],()=>0),['B','C','A']);assert.throws(()=>validate({...form,delivery:{shuffleQuestions:true},questions:[{...q,section:'Section 1'}]}));assert.throws(()=>validate({...form,delivery:{timerMinutes:181}}));assert.throws(()=>validate({...form,delivery:{banner:'data:image/svg+xml;base64,AAAA'}}));
 const f=validate({...form,delivery:{theme:'forest',shuffleOptions:true,timerMinutes:15}});assert.equal(draftData({...f,sessions:[],liveSessions:[]}).delivery.timerMinutes,15);
});
test('timed start is stable, required and enforced server-side',async()=>{
 const {s,advance}=fixture(),{id:session}=await s('publish',{name:'Timed',form:{...form,delivery:{timerMinutes:1}}},'owner');
 const p={id:session,submission:id('c'),answers:{[q.id]:['A','B']}};
 await assert.rejects(s('submit',p,null),{status:409});
 const first=await s('start',p,null);assert.equal(first.deadline,61000);advance(10000);assert.equal((await s('start',p,null)).deadline,61000);advance(50000);await assert.rejects(s('submit',p,null),{status:409});assert.equal(Object.hasOwn(await s('report',{id:session},'owner'),'attempts'),false);
});
test('practice answers released only after submission and approval if enabled',async()=>{
 const {s}=fixture(),{id:session}=await s('publish',{name:'Practice',form:{...form,delivery:{practice:true}},workflow:{approval:true}},'owner');
 const v=await s('view',{id:session},null);assert.equal(Object.hasOwn(v.form.questions[0],'correct'),false);
 const p={id:session,submission:id('c'),answers:{[q.id]:['A']}},r=await s('submit',p,null);assert.equal(Object.hasOwn(r,'practice'),false);
 await s('approve',{id:session,submission:id('c'),decision:'approved'},'owner');const receipt=await s('receipt',p,null);assert.equal(receipt.practice.score,5);assert.deepEqual(receipt.practice.items[0].correct,['A','B']);assert.equal(receipt.practice.items[0].explanation,q.explanation);
});
