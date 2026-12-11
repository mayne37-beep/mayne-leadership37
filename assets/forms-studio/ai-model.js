import {TYPES,CHOICE,SCORE_SOURCES,question,category,blank,validate} from './model.js';
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
export function generatedDraft(raw,kind,count){
 if(!['form','survey','quiz','assessment'].includes(kind)||!raw||!Array.isArray(raw.questions)||raw.questions.length!==count)throw Error('AI returned the wrong number of questions. Try again.');
 const f=blank(kind);f.title=clean(raw.title,160)||'AI draft';f.description=clean(raw.description,4000);f.showResult=false;
 const names=kind==='assessment'&&Array.isArray(raw.categories)?raw.categories.map(c=>clean(c?.name,100)):[];
 if(names.some(n=>!n)||new Set(names).size!==names.length||names.length>20)throw Error('AI returned invalid scoring categories.');
 f.categories=names.map((name,i)=>{const c=raw.categories[i];return {...category(),name,low:40,high:75,feedback:Array.isArray(c.feedback)&&c.feedback.length===3?c.feedback.map(x=>clean(x,1000)):['Review development needs.','Continue deliberate practice.','Maintain this strength.']};});
 f.questions=raw.questions.map(r=>{
 if(!r||!Object.hasOwn(TYPES,r.type))throw Error('AI returned an unsupported question type.');
 const q=question(r.type);q.text=clean(r.text,2000);q.required=r.required!==false;
 if(CHOICE.has(q.type)&&q.type!=='truefalse')q.options=Array.isArray(r.options)?r.options.map(x=>clean(x,250)):[];
 if(kind==='quiz'&&['choice','multi','dropdown','truefalse'].includes(q.type)){q.points=1;q.correct=Array.isArray(r.correct)?r.correct.map(x=>clean(x,250)):[];}
 if(kind==='assessment'&&SCORE_SOURCES.has(q.type)){
 q.scoring=(Array.isArray(r.scoring)?r.scoring:[]).map(x=>{const c=f.categories.find(c=>c.name===x.category);if(!c)throw Error('AI returned an unknown competency.');return {category:c.id,weight:x.weight??1,reverse:x.reverse===true,values:CHOICE.has(q.type)?x.values:[]};});
 }
 q.explanation=clean(r.explanation,1500);return q;
 });
 const valid=validate(f);return {...valid,questions:valid.questions.map((q,i)=>({...q,explanation:f.questions[i].explanation})),aiReviewRequired:true,sessions:[]};
}
export function parseProvider(text){if(typeof text!=='string'||text.length>180000)throw Error('AI returned an invalid result.');try{return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))}catch{throw Error('AI returned invalid JSON. Try again.');}}
export function reviewDraft(raw,count){if(!raw||!Array.isArray(raw.issues)||raw.issues.length>100)throw Error('AI returned an invalid review.');return {summary:clean(raw.summary,4000),issues:raw.issues.map(i=>{if(!Number.isInteger(i.question)||i.question<0||i.question>count)throw Error('AI returned an invalid question reference.');return {question:i.question,issue:clean(i.issue,800),suggestion:clean(i.suggestion,1500)};})};}
export function rewriteDraft(raw,original){if(!raw||!Array.isArray(raw.questions)||raw.questions.length!==original.questions.length)throw Error('AI returned an incomplete rewrite.');return raw.questions.map((q,i)=>{const old=original.questions[i],text=clean(q.text,2000);if(!text)throw Error('AI returned an empty question.');return {id:old.id,text,explanation:clean(q.explanation,1500)};});}
export function summaryDraft(raw){if(!raw||typeof raw.summary!=='string'||!Array.isArray(raw.themes)||!Array.isArray(raw.recommendations))throw Error('AI returned an invalid summary.');return {summary:clean(raw.summary,4000),themes:raw.themes.slice(0,12).map(x=>clean(x,800)).filter(Boolean),recommendations:raw.recommendations.slice(0,12).map(x=>clean(x,800)).filter(Boolean),limitations:clean(raw.limitations,2000)};}
