import {CHOICE,SCALES,visible,csvCell,questionPoints} from './model.js';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
export const round=x=>Math.round(x*10)/10;
export const mean=xs=>xs.length?round(xs.reduce((a,b)=>a+b,0)/xs.length):null;
export const percentage=(n,d)=>d?round(100*n/d):null;
export const quizPercent=r=>finite(r.score)&&finite(r.total)&&r.total>0?100*r.score/r.total:null;
export function filterRows(rows,filters={}){
 const {from='',to='',min='',max='',query='',sort='newest'}=filters;
 const term=query.trim().toLocaleLowerCase();
 return rows.filter(r=>{
 const day=String(r.at).slice(0,10),score=quizPercent(r);
 if(from&&day<from||to&&day>to)return false;
 if(min!==''&&(!finite(score)||score<Number(min))||max!==''&&(!finite(score)||score>Number(max)))return false;
 if(term&&!Object.values(r.answers||{}).some(v=>String(Array.isArray(v)?v.join(' '):v).toLocaleLowerCase().includes(term)))return false;
 return true;
 }).sort((a,b)=>sort==='oldest'?String(a.at).localeCompare(String(b.at)):sort==='score'?((quizPercent(b)??-1)-(quizPercent(a)??-1))||String(b.at).localeCompare(String(a.at)):String(b.at).localeCompare(String(a.at)));
}
export function answered(q,r){return Object.hasOwn(r.answers||{},q.id);}
export function applicable(q,r){return visible(q,r.answers||{});}
export function correct(q,r){const a=r.answers?.[q.id],v=Array.isArray(a)?a:[a];return answered(q,r)&&v.length===q.correct.length&&v.every(x=>q.correct.includes(x));}
export function itemStats(form,rows){
 return form.questions.map(q=>{
 const eligible=rows.filter(r=>applicable(q,r)),answers=eligible.filter(r=>answered(q,r)),values=answers.map(r=>r.answers[q.id]);
 const opts=CHOICE.has(q.type)?q.options:Object.hasOwn(SCALES,q.type)?Array.from({length:SCALES[q.type][1]-SCALES[q.type][0]+1},(_,i)=>i+SCALES[q.type][0]):[];
 const counts=q.type==='matrix'?q.rows.flatMap((label,i)=>q.columns.map(column=>{const n=values.filter(v=>Array.isArray(v)&&v[i]===column).length;return {option:label+' · '+column,n,pct:percentage(n,values.length)};})):opts.map(option=>{const n=values.filter(v=>Array.isArray(v)?q.type==='ranking'?v[0]===option:v.includes(option):v===option).length;return {option,n,pct:percentage(n,values.length)};});
 let discrimination=null;
 if(q.points>0){
 // Upper/lower group comparison uses REST-of-test scores to avoid part-whole inflation.
 const ordered=eligible.filter(r=>finite(r.total)&&r.total>q.points).map(r=>({r,rest:(r.score-questionPoints(q,r.answers[q.id]))/(r.total-q.points)})).sort((a,b)=>a.rest-b.rest);
 const k=Math.floor(ordered.length*.27);
 if(k>=3&&ordered[k-1].rest<ordered[ordered.length-k].rest){
 const lo=ordered.slice(0,k).filter(x=>correct(q,x.r)).length/k,hi=ordered.slice(-k).filter(x=>correct(q,x.r)).length/k;discrimination=round((hi-lo)*100);
 }
 }
 return {id:q.id,text:q.text,type:q.type,eligible:eligible.length,answered:answers.length,skipped:eligible.length-answers.length,hidden:rows.length-eligible.length,counts,average:mean(values.filter(finite)),correctPct:q.points>0?percentage(eligible.filter(r=>correct(q,r)).length,eligible.length):null,discrimination};
 });
}
export function summary(form,rows){
 const scores=rows.map(quizPercent).filter(finite);
 const categories=(form.categories||[]).map(c=>{const values=rows.map(r=>r.profile?.find(x=>x.id===c.id)).filter(x=>finite(x?.value));return {id:c.id,name:c.name,value:mean(values.map(x=>x.value)),coverage:mean(values.map(x=>x.coverage).filter(finite)),n:values.length};});
 const distribution=Array.from({length:5},(_,i)=>({label:i===4?'80–100%':(20*i)+'–<'+(20*(i+1))+'%',count:scores.filter(x=>Math.min(4,Math.floor(x/20))===i).length}));
 return {count:rows.length,average:mean(scores),min:scores.length?round(Math.min(...scores)):null,max:scores.length?round(Math.max(...scores)):null,scored:scores.length,distribution,categories,items:itemStats(form,rows)};
}
const STOP=new Set('a an and are as at be been but by can could did do does for from had has have how i if in is it its me my not of on or our so that the their them there they this to too up us was we were what when where which who will with would you your very more also than then just about some any'.split(' '));
export function wordCounts(values,limit=40){
 const counts=new Map();
 for(const v of values){if(typeof v!=='string')continue;
 // Drop email addresses, URLs, and digit-bearing tokens. This does not anonymize text.
 const clean=v.toLocaleLowerCase().replace(/\S+@\S+|https?:\/\/\S+|www\.\S+|\S*\d\S*/gu,' ');
 for(const token of clean.match(/\p{L}{3,}/gu)||[])if(!STOP.has(token))counts.set(token,(counts.get(token)||0)+1);
 }
 return [...counts].map(([word,count])=>({word,count})).sort((a,b)=>b.count-a.count||a.word.localeCompare(b.word)).slice(0,limit);
}
export function comparable(a,b){
 // Conservative same-instrument check: exclude presentation-only title and feedback; retain wording, options, logic and scoring.
 const shape=f=>JSON.stringify({kind:f.kind,questions:f.questions.map(q=>({id:q.id,type:q.type,text:q.text,required:q.required,options:q.options,correct:q.correct,points:q.points,partialCredit:q.partialCredit===true,rows:q.rows??[],columns:q.columns??[],images:q.images??[],logic:q.logic??{mode:'all',rules:[]},scoring:q.scoring??[]})),categories:(f.categories||[]).map(c=>({id:c.id,name:c.name,low:c.low,high:c.high}))});
 return shape(a)===shape(b);
}
export function compare(a,b){
 if(!comparable(a.form,b.form))throw Error('These sessions use different instrument definitions. Compare only identical published versions.');
 const left=summary(a.form,a.responses),right=summary(b.form,b.responses);
 const metric=(name,pre,post,nPre,nPost)=>({name,pre,post,delta:pre===null||post===null?null:round(post-pre),nPre,nPost});
 const metrics=[];
 if(a.form.kind==='quiz')metrics.push(metric('Overall quiz score (%)',left.average,right.average,left.scored,right.scored));
 for(let i=0;i<left.categories.length;i++){const x=left.categories[i],y=right.categories[i];metrics.push(metric(x.name,x.value,y.value,x.n,y.n));}
 for(let i=0;i<left.items.length;i++){const x=left.items[i],y=right.items[i],q=a.form.questions[i];if(q.points>0)metrics.push(metric(q.text,x.correctPct,y.correctPct,x.eligible,y.eligible));else if(Object.hasOwn(SCALES,q.type)||q.type==='number')metrics.push(metric(q.text,x.average,y.average,x.answered,y.answered));else for(let j=0;j<x.counts.length;j++){const c=x.counts[j],d=y.counts[j];metrics.push(metric(q.text+' · '+c.option+' (%)',c.pct,d.pct,x.answered,y.answered));}}
 return {left,right,metrics};
}
export function comparisonCsv(result){return [['Metric','Baseline','Follow-up','Change','Baseline n','Follow-up n'],...result.metrics.map(x=>[x.name,x.pre,x.post,x.delta,x.nPre,x.nPost])].map(r=>r.map(csvCell).join(',')).join('\r\n');}
