export const TYPES={choice:'Multiple choice',multi:'Multiple selection',dropdown:'Dropdown',short:'Short answer',long:'Long answer',rating:'Rating (1–5)',number:'Number',date:'Date',nps:'Net promoter score',truefalse:'True / false',ranking:'Ranking'};
export const CHOICE=new Set(['choice','multi','dropdown','truefalse','ranking']);
const ID=/^[a-f0-9]{32}$/;
const fail=m=>{throw new Error(m)};
const str=(v,n,required=false)=>{if(typeof v!=='string'||v.length>n||(required&&!v.trim()))fail('Invalid or missing text.');return v.trim()};
export const uid=()=>globalThis.crypto.randomUUID().replaceAll('-','');
export function question(type='choice'){return {id:uid(),type,text:'',required:true,options:type==='truefalse'?['True','False']:CHOICE.has(type)?['Option 1','Option 2']:[],correct:[],points:0};}
export function blank(kind='form'){return {id:uid(),kind,title:'Untitled '+kind,description:'',thanks:'Thank you for your response!',questions:[question(kind==='quiz'?'choice':'short')]};}
export function validate(f){
 if(!f||!ID.test(f.id)||!['form','survey','quiz'].includes(f.kind)||!Array.isArray(f.questions)||!f.questions.length||f.questions.length>100)fail('Choose a form type and add 1–100 questions.');
 const seen=new Set();
 const questions=f.questions.map(q=>{
 if(!q||!ID.test(q.id)||seen.has(q.id)||!Object.hasOwn(TYPES,q.type))fail('Invalid question.');seen.add(q.id);
 const options=CHOICE.has(q.type)?q.options:[];if(!Array.isArray(options)||options.length>20||(CHOICE.has(q.type)&&options.length<2))fail('Choice questions need 2–20 options.');
 const labels=options.map(x=>str(x,250,true));if(new Set(labels).size!==labels.length)fail('Answer choices must be unique.');
 if(q.type==='truefalse'&&(labels.length!==2||labels[0]!=='True'||labels[1]!=='False'))fail('True / false choices cannot change.');
 const scoreable=['choice','multi','dropdown','truefalse'].includes(q.type);
 const points=f.kind==='quiz'&&scoreable?q.points:0;
 if(!Number.isInteger(points)||points<0||points>100)fail('Points must be 0–100.');
 const correct=points?q.correct:[];if(!Array.isArray(correct)||new Set(correct).size!==correct.length||correct.some(x=>!labels.includes(x))||(points&&(!correct.length||(q.type!=='multi'&&correct.length!==1))))fail('Set a valid answer key for each scored question.');
 return {id:q.id,type:q.type,text:str(q.text,2000,true),required:q.required===true,options:labels,correct,points};
 });
 return {id:f.id,kind:f.kind,title:str(f.title,160,true),description:str(f.description,4000),thanks:str(f.thanks,1000,true),questions};
}
export function publicForm(f){return {...f,questions:f.questions.map(({correct,points,...q})=>q)}}
export function grade(f,raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))fail('Invalid answers.');
 const answers=Object.create(null);let score=0,total=0;
 for(const q of f.questions){let a=Object.hasOwn(raw,q.id)?raw[q.id]:null;total+=q.points;
 const empty=a===null||a===''||(Array.isArray(a)&&!a.length);
 if(empty){if(q.required)fail('Answer every required question.');continue;}
 if(q.type==='multi'||q.type==='ranking'){if(!Array.isArray(a)||a.some(x=>typeof x!=='string'||!q.options.includes(x))||new Set(a).size!==a.length||(q.type==='ranking'&&a.length!==q.options.length))fail('Invalid selection.');}
 else if(CHOICE.has(q.type)){if(typeof a!=='string'||!q.options.includes(a))fail('Invalid selection.');}
 else if(['rating','nps','number'].includes(q.type)){if(typeof a!=='number'||!Number.isFinite(a)||(q.type==='rating'&&(!Number.isInteger(a)||a<1||a>5))||(q.type==='nps'&&(!Number.isInteger(a)||a<0||a>10)))fail('Invalid number.');}
 else {a=str(a,q.type==='long'?4000:500,true);if(q.type==='date'&&(!/^\d{4}-\d{2}-\d{2}$/.test(a)||!Number.isFinite(Date.parse(a))||new Date(a).toISOString().slice(0,10)!==a))fail('Invalid date.');}
 answers[q.id]=a;
 if(q.points){const actual=Array.isArray(a)?a:[a];if(actual.length===q.correct.length&&actual.every(x=>q.correct.includes(x)))score+=q.points;}
 }
 return {answers,score,total};
}
export function csvCell(v){const s=String(v??'');return '"'+(/^[\s]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s)?"'"+s:s).replaceAll('"','""')+'"';}
export function csv(f,rows){return [['Submitted','Score','Maximum',...f.questions.map(q=>q.text)],...rows.map(r=>[r.at,r.score,r.total,...f.questions.map(q=>Array.isArray(r.answers[q.id])?r.answers[q.id].join(' | '):r.answers[q.id])])].map(r=>r.map(csvCell).join(',')).join('\r\n');}
