import test from 'node:test';
import assert from 'node:assert/strict';
import {visualSummary} from '../assets/leadership-styles/report-visuals.js';
const ids=['transformational','transactional','servant','laissezFaire'];
test('visuals use fixed 1–5 scale and all-response denominator',()=>{
 const model=visualSummary({count:10,means:Object.fromEntries(ids.map((id,i)=>[id,[1,3,5,2][i]])),leaders:{transformational:2,transactional:1,servant:3,laissezFaire:1},tied:1,provisional:2});
 assert.deepEqual(model.averages.map(x=>x.width),[0,50,100,25]);
 assert.deepEqual(model.categories.map(x=>x.percent),[20,10,30,10,10,20]);
 assert.equal(model.categories.reduce((a,b)=>a+b.count,0),10);
});
test('empty report does not generate NaN or imply zero scores',()=>{
 const model=visualSummary({count:0,means:Object.fromEntries(ids.map(id=>[id,null])),leaders:{},tied:0,provisional:0});
 assert.ok(model.averages.every(x=>x.width===0&&x.score===null));assert.ok(model.categories.every(x=>x.percent===0));
});