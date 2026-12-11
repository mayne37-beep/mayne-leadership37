import test from 'node:test';
import assert from 'node:assert/strict';
import {validate,grade,publicForm,csv} from '../../assets/forms-studio/model.js';
import {makeService} from '../../api/forms-studio.js';
const id=c=>c.repeat(32);
const base=(type,c,text,extra={})=>({id:id(c),type,text,required:true,options:[],correct:[],points:0,...extra});
const form={id:id('a'),kind:'assessment',title:'Reflection',description:'',thanks:'Thanks',showResult:true,categories:[{id:id('f'),name:'Mentorship',low:40,high:75,feedback:['Develop','Practice','Strength']}],questions:[
base('choice','b','Supervisor?',{options:['Yes','No']}),
base('likert','c','I coach',{scoring:[{category:id('f'),weight:2,reverse:false,values:[]}]}),
base('likert','d','I avoid coaching',{scoring:[{category:id('f'),weight:1,reverse:true,values:[]}]}),
base('slider','e','Extra',{logic:{mode:'all',rules:[{source:id('b'),op:'eq',value:'Yes'},{source:id('c'),op:'gte',value:4}]},scoring:[{category:id('f'),weight:1,reverse:false,values:[]}]})
]};
test('conditional weighted assessment, reverse scores, hidden forged answers',()=>{
 const f=validate(form),r=grade(f,{[id('b')]:'No',[id('c')]:5,[id('d')]:5,[id('e')]:10});
 assert.equal(r.profile[0].value,66.7);assert.equal(r.profile[0].coverage,100);assert.equal(r.profile[0].feedback,'Practice');assert.equal(Object.hasOwn(r.answers,id('e')),false);
 assert.throws(()=>grade(f,{[id('b')]:'Yes',[id('c')]:5,[id('d')]:1}));
 const a=grade(f,{[id('b')]:'Yes',[id('c')]:5,[id('d')]:1,[id('e')]:10});assert.equal(a.profile[0].value,100);
 const optional=structuredClone(f);optional.questions[3].required=false;const b=grade(optional,{[id('b')]:'Yes',[id('c')]:5,[id('d')]:1});assert.equal(b.profile[0].coverage,75);
 assert.match(csv(f,[{at:'now',...r}]),/Mentorship coverage/);
});
test('OR conditions, missing references, invalid weights, public answer protection',()=>{
 const f=structuredClone(form);f.questions[3].logic.mode='any';assert.throws(()=>grade(validate(f),{[id('b')]:'No',[id('c')]:5,[id('d')]:1}));
 const bad=structuredClone(form);bad.questions[0].logic={mode:'all',rules:[{source:id('e'),op:'eq',value:10}]};assert.throws(()=>validate(bad));
 const badWeight=structuredClone(form);badWeight.questions[1].scoring[0].weight=0;assert.throws(()=>validate(badWeight));
 const publicData=publicForm(validate(form));assert.equal(Object.hasOwn(publicData,'categories'),false);assert.equal(Object.hasOwn(publicData.questions[1],'scoring'),false);assert.equal(publicData.questions[3].logic.rules.length,2);
});
test('participant profile is opt-in; repeat submit returns original score',async()=>{
 const data=new Map();let seq=0;const store={read:async p=>structuredClone(data.get(p)||null),write:async(p,event,etag)=>{if(data.get(p)?.etag!==etag)return false;data.set(p,{event:structuredClone(event),etag:String(++seq)});return true}};
 const service=makeService(store),answers={[id('b')]:'No',[id('c')]:5,[id('d')]:1};
 const s=await service('publish',{name:'Class',form},'owner');
 const receipt=await service('submit',{id:s.id,submission:id('1'),answers},null);assert.equal(receipt.profile[0].value,100);
 const retry=await service('submit',{id:s.id,submission:id('1'),answers:{...answers,[id('c')]:1}},null);assert.deepEqual(retry,receipt);
 const privateSession=await service('publish',{name:'Private',form:{...form,showResult:false}},'owner');
 assert.deepEqual(await service('submit',{id:privateSession.id,submission:id('2'),answers},null),{ok:true});
});
