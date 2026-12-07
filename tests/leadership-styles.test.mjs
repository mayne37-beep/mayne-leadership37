import test from 'node:test';
import assert from 'node:assert/strict';
import { statements, scenarios, questions, scoreAssessment, optionOrder } from '../assets/leadership-styles/content.js';
const ids=["transformational","transactional","servant","laissezFaire"];
test('40 questions, balanced key, uniform responses flagged without false maxima',()=>{
 assert.equal(questions.length,40); assert.equal(scenarios.length,16);
 for(const id of ids){const q=statements.filter(s=>s[0]===id);assert.equal(q.length,6);assert.equal(q.filter(s=>s[2]).length,2);}
 for(let rating=1;rating<=5;rating++){const r=scoreAssessment([...Array(24).fill(rating),...Array.from({length:16},(_,i)=>i%4+1)]); assert.ok(r.flags.length);assert.ok(r.scores.every(s=>s.average===r.scores[0].average&&s.count===4&&s.average<5));}
});
test('each style can legitimately lead and scores remain separate',()=>{for(const id of ids){const a=statements.map(([style,,reverse])=>style===id?(reverse?1:5):(reverse?5:1));const r=scoreAssessment([...a,...Array(16).fill(ids.indexOf(id)+1)]);assert.equal(r.scores[0].id,id);assert.equal(r.scores[0].average,5);assert.equal(r.scores[0].count,16);}});
test('invalid choices and response-quality cautions',()=>{assert.equal(scoreAssessment([...Array(24).fill(3),...Array(16).fill(5)]),null);assert.equal(scoreAssessment([]),null);const order=[3,1,4,2];const a=[...Array(24).fill(5),...Array.from({length:16},(_,i)=>optionOrder(i,order)[0])];const r=scoreAssessment(a,{order,elapsed:500});assert.equal(r.flags.length,4);assert.ok(r.scores.every(s=>s.count===4));});
