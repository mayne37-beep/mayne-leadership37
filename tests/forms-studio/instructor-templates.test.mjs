import test from 'node:test';
import assert from 'node:assert/strict';
import {templates,makeTemplate} from '../../assets/forms-studio/templates.js';
import {validate,grade,publicForm} from '../../assets/forms-studio/model.js';
import {comparable,compare} from '../../assets/forms-studio/analytics.js';
test('priority templates are unique, valid, independently editable and session-free',()=>{
 assert.equal(new Set(templates.map(t=>t.id)).size,24);
 for(const t of templates){const first=makeTemplate(t.id),second=makeTemplate(t.id);assert.notEqual(first.id,second.id);assert.notEqual(first.questions[0].id,second.questions[0].id);assert.equal(validate(first).title,t.title);assert.deepEqual(first.sessions,[]);assert.deepEqual(first.liveSessions,[]);}
});
test('end of course survey separates course and instructor feedback and supports skipped items',()=>{
 const f=validate(makeTemplate('end-course'));
 assert.equal(f.kind,'survey');assert.equal(f.questions.length,25);
 assert.deepEqual(f.questions.filter(q=>q.section).map(q=>q.section),['Course design and content','Instructor effectiveness','Learning and application','Help us improve']);
 assert.equal(f.questions.filter(q=>q.type==='likert').length,18);
 const required=f.questions.filter(q=>q.required);assert.equal(required.length,2);const answers=Object.fromEntries(required.map(q=>[q.id,'Excellent']));assert.equal(Object.keys(grade(f,answers).answers).length,2);
 assert.ok(f.questions.some(q=>q.text.includes('instructor do differently')));
});
test('knowledge and confidence baseline/follow-up sessions compare only unchanged instrument versions',()=>{
 for(const id of ['pre-post-knowledge','pre-post-confidence']){
 const f=validate(makeTemplate(id));const baseline=Object.fromEntries(f.questions.map(q=>[q.id,q.options[0]]));const follow=Object.fromEntries(f.questions.map(q=>[q.id,f.kind==='quiz'?q.correct[0]:q.options.at(-1)]));const a={form:f,responses:[grade(f,baseline)]},b={form:{...f,title:'End of course'},responses:[grade(f,follow)]};assert.ok(comparable(a.form,b.form));assert.ok(compare(a,b).metrics.some(m=>m.delta>0));
 assert.equal(comparable(f,validate(makeTemplate(id))),false);
 if(f.kind==='quiz'){assert.equal(grade(f,follow).score,10);assert.equal(f.delivery.practice,false);assert.equal(Object.hasOwn(publicForm(f).questions[0],'correct'),false);}
 else{assert.equal(grade(f,baseline).profile.length,5);assert.ok(grade(f,follow).profile.every(x=>x.value===100));assert.equal(f.showResult,false);}
 }
});
test('observation instruments include an explicit not-observed option and developmental cautions',()=>{
 for(const id of ['observation','roleplay','fto-progress','presentation-review']){
 const f=validate(makeTemplate(id));assert.ok(f.description.includes('Not a validated or official personnel evaluation'));assert.ok(f.questions.filter(q=>q.type==='choice').every(q=>q.options.includes('Not observed / not applicable')));
 }
});
