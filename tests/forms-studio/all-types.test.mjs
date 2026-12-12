import test from 'node:test';
import assert from 'node:assert/strict';
import {TYPES,blank,question,validate,grade,publicForm} from '../../assets/forms-studio/model.js';
const examples={
 choice:'Option 1',multi:['Option 1'],dropdown:'Option 1',short:'Text',long:'Long text',rating:4,number:12.5,date:'2026-12-11',nps:9,truefalse:'True',ranking:['Option 2','Option 1'],likert:3,slider:6,email:'student@example.test',time:'13:30',url:'https://example.test/',matrix:['Agree','Neutral'],image:'Option 1',signature:'Test Participant'
};
test('all 19 question types validate, accept valid answers, reject invalid required answers, and expose no answer keys',()=>{
 assert.equal(Object.keys(TYPES).length,19);
 for(const type of Object.keys(TYPES)){
  const f=blank('form'),q={...question(type),text:'Question for '+type};
  if(type==='image')q.images=q.options.map(()=>'/assets/test.jpg');
  f.questions=[q];const v=validate(f),result=grade(v,{[q.id]:examples[type]});
  assert.deepEqual(result.answers[q.id],examples[type],type);
  assert.throws(()=>grade(v,{}),type+' required');
  assert.equal(Object.hasOwn(publicForm(v).questions[0],'correct'),false,type);
 }
});
test('invalid date, time, number and unsafe URL are rejected',()=>{
 for(const [type,value] of [['date','2026-02-30'],['time','25:00'],['number',Infinity],['email','bad email'],['url','javascript:alert(1)'],['url','https://user:password@example.test/']]){
 const f=blank('form'),q={...question(type),text:'Question'};f.questions=[q];assert.throws(()=>grade(validate(f),{[q.id]:value}),type);
 }
});
