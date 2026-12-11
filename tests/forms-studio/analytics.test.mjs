import test from 'node:test';
import assert from 'node:assert/strict';
import {validate,grade} from '../../assets/forms-studio/model.js';
import {filterRows,summary,compare,wordCounts,comparable,comparisonCsv} from '../../assets/forms-studio/analytics.js';
import {makeService} from '../../api/forms-studio.js';
const id=c=>c.repeat(32);
const form=validate({id:id('a'),kind:'quiz',title:'Quiz',description:'',thanks:'Thanks',questions:[
{id:id('b'),type:'choice',text:'Question 1',options:['Yes','No'],correct:['Yes'],points:5,required:true},
{id:id('c'),type:'choice',text:'Question 2',options:['A','B'],correct:['A'],points:5,required:false,logic:{mode:'all',rules:[{source:id('b'),op:'eq',value:'Yes'}]}}
]});
const response=(c,day,answers)=>({id:id(c),at:'2026-12-'+day+'T12:00:00Z',...grade(form,answers)});
const rows=[response('d','01',{[id('b')]:'Yes',[id('c')]:'A'}),response('e','02',{[id('b')]:'Yes'}),response('f','03',{[id('b')]:'No',[id('c')]:'A'})];
test('analytics distinguishes hidden, skipped, and correct responses',()=>{
 const s=summary(form,rows);assert.equal(s.count,3);assert.equal(s.average,50);assert.equal(s.items[1].eligible,2);assert.equal(s.items[1].hidden,1);assert.equal(s.items[1].skipped,1);assert.equal(s.items[1].correctPct,50);assert.equal(s.items[1].discrimination,null);
 assert.equal(s.distribution.reduce((n,x)=>n+x.count,0),3);assert.equal(summary(form,[]).average,null);
});
test('filter, search, inclusive UTC date and score boundaries',()=>{
 assert.deepEqual(filterRows(rows,{from:'2026-12-02',to:'2026-12-03'}).map(x=>x.id),[id('f'),id('e')]);
 assert.equal(filterRows(rows,{min:'50',max:'50'}).length,1);assert.equal(filterRows(rows,{query:'YES'}).length,2);
 assert.equal(filterRows(rows,{sort:'score'})[0].id,id('d'));
});
test('comparison rejects changed scoring or question text; handles empty groups',()=>{
 const a={form,responses:[rows[1]]},b={form:{...form,title:'Post'},responses:[rows[0]]};
 const r=compare(a,b);assert.equal(r.metrics[0].delta,50);assert.equal(r.metrics[0].nPre,1);assert.match(comparisonCsv(r),/Baseline/);
 assert.equal(compare(a,{form,responses:[]}).metrics[0].delta,null);
 const changed=structuredClone(form);changed.questions[0].text='New wording';assert.equal(comparable(form,changed),false);assert.throws(()=>compare(a,{form:changed,responses:[]}));
});
test('word counts omit stop words, emails, URLs and numbers',()=>{
 const w=wordCounts(['The coaching coaching helps 123 jane@example.com https://example.com','Coaching and feedback']);
 assert.deepEqual(w[0],{word:'coaching',count:3});assert.equal(w.some(x=>['example','jane','the','123'].includes(x.word)),false);
});
test('workbook access and selected row validation precede generation',async()=>{
 const data=new Map();let seq=0;const store={read:async p=>structuredClone(data.get(p)||null),write:async(p,event,etag)=>{if(data.get(p)?.etag!==etag)return false;data.set(p,{event:structuredClone(event),etag:String(++seq)});return true}};
 const service=makeService(store);const s=await service('publish',{name:'Class',form},'owner');
 await assert.rejects(service('xlsx',{id:s.id,ids:[]},null),{status:401});
 await assert.rejects(service('xlsx',{id:s.id,ids:[]},'other'),{status:404});
 await assert.rejects(service('xlsx',{id:s.id,ids:[id('e')]},'owner'),{status:400});
 await assert.rejects(service('xlsx',{id:s.id,ids:[id('e'),id('e')]},'owner'),{status:400});
});
