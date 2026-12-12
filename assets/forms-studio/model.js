export const TYPES={choice:'Multiple choice',multi:'Multiple selection',dropdown:'Dropdown',short:'Short answer',long:'Long answer',rating:'Rating (1–5)',number:'Number',date:'Date',nps:'Net promoter score',truefalse:'True / false',ranking:'Ranking',likert:'Agreement scale (1–5)',slider:'Slider (0–10)',email:'Email address',time:'Time',url:'Website address',matrix:'Matrix / Likert grid',image:'Image choice',signature:'Typed acknowledgment'};
export const CHOICE=new Set(['choice','multi','dropdown','truefalse','ranking','image']);
export const SCALES={rating:[1,5],likert:[1,5],nps:[0,10],slider:[0,10]};
export const RULE_SOURCES=new Set(['choice','multi','dropdown','truefalse','image','rating','likert','slider','nps','number']);
export const SCORE_SOURCES=new Set(['choice','dropdown','truefalse','image',...Object.keys(SCALES)]);
const ID=/^[a-f0-9]{32}$/;
const fail=m=>{throw new Error(m)};
const str=(v,n,required=false)=>{if(typeof v!=='string'||v.length>n||(required&&!v.trim()))fail('Invalid or missing text.');return v.trim()};
const empty=a=>a==null||(typeof a==='string'&&!a.trim())||(Array.isArray(a)&&!a.length);
export const uid=()=>globalThis.crypto.randomUUID().replaceAll('-','');
export function category(){return {id:uid(),name:'New competency',low:40,high:75,feedback:['Development opportunity','Developing strength','Established strength']};}
export function question(type='choice'){return {id:uid(),type,text:'',required:true,options:type==='truefalse'?['True','False']:CHOICE.has(type)?['Option 1','Option 2']:[],correct:[],points:0,logic:{mode:'all',rules:[]},scoring:[],section:'',rows:type==='matrix'?['Statement 1','Statement 2']:[],columns:type==='matrix'?['Strongly disagree','Disagree','Neutral','Agree','Strongly agree']:[],images:type==='image'?['','']:[],partialCredit:false};}
export function blank(kind='form'){return {id:uid(),kind,title:'Untitled '+kind,description:'',thanks:'Thank you for your response!',questions:[question(kind==='quiz'?'choice':kind==='assessment'?'likert':'short')],categories:[],showResult:false};}
export function ruleOps(q){return q.type==='multi'?['contains','notContains']:CHOICE.has(q.type)?['eq','neq']:['eq','neq','gte','lte'];}
export function visible(q,answers){
 const rules=q.logic?.rules||[];if(!rules.length)return true;
 const match=r=>{const a=answers[r.source];if(empty(a))return false;switch(r.op){case'eq':return a===r.value;case'neq':return a!==r.value;case'contains':return Array.isArray(a)&&a.includes(r.value);case'notContains':return Array.isArray(a)&&!a.includes(r.value);case'gte':return typeof a==='number'&&a>=r.value;case'lte':return typeof a==='number'&&a<=r.value;default:return false;}};
 return q.logic.mode==='any'?rules.some(match):rules.every(match);
}
export const THEMES=['navy','forest','slate','plum'];
export function safeImage(v){return typeof v==='string'&&v.length<=24000&&(/^\/assets\/[a-zA-Z0-9_./-]+\.(?:png|jpe?g|webp)$/i.test(v)&&!v.includes('..')||/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v));}
export function deliverySettings(f){const d=f.delivery??{};if(!d||typeof d!=='object'||Array.isArray(d))fail('Invalid delivery settings.');const theme=d.theme??'navy';if(!THEMES.includes(theme))fail('Invalid theme.');const banner=d.banner??'';if(banner&&!safeImage(banner))fail('Use a supported banner image.');const shuffleQuestions=d.shuffleQuestions===true,shuffleOptions=d.shuffleOptions===true;
 if(shuffleQuestions&&f.questions.some(q=>q.section||q.logic?.rules?.length))fail('Question randomization cannot be combined with sections or branching.');
 const timerMinutes=d.timerMinutes??0;if(!Number.isInteger(timerMinutes)||timerMinutes<0||timerMinutes>180)fail('Set a time limit between 0 and 180 minutes.');
 return {theme,banner,shuffleQuestions,shuffleOptions,timerMinutes,practice:f.kind==='quiz'&&d.practice===true};
}
export function shuffled(items,random=Math.random){const out=items.slice();for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
export function questionPoints(q,a){if(!q.points)return 0;const actual=Array.isArray(a)?a:[a],correct=q.correct||[];if(actual.length===correct.length&&actual.every(x=>correct.includes(x)))return q.points;
 if(q.type==='multi'&&q.partialCredit&&correct.length){const right=actual.filter(x=>correct.includes(x)).length,wrong=actual.length-right;return Math.round(q.points*Math.max(0,(right-wrong)/correct.length)*100)/100;}return 0;
}
export function validate(f){
 if(!f||!ID.test(f.id)||!['form','survey','quiz','assessment'].includes(f.kind)||!Array.isArray(f.questions)||!f.questions.length||f.questions.length>100)fail('Choose a form type and add 1–100 questions.');
 const categoryIds=new Set();const rawCategories=f.kind==='assessment'?(f.categories||[]):[];
 if(!Array.isArray(rawCategories)||rawCategories.length>20||(f.kind==='assessment'&&!rawCategories.length))fail('Add 1–20 scoring categories to an assessment.');
 const categories=rawCategories.map(c=>{if(!c||!ID.test(c.id)||categoryIds.has(c.id)||!Number.isFinite(c.low)||!Number.isFinite(c.high)||c.low<0||c.high>100||c.low>=c.high||!Array.isArray(c.feedback)||c.feedback.length!==3)fail('Each category needs valid thresholds and three feedback messages.');categoryIds.add(c.id);return {id:c.id,name:str(c.name,100,true),low:c.low,high:c.high,feedback:c.feedback.map(x=>str(x,1000,true))};});
 const previous=new Map();
 const questions=f.questions.map(q=>{
 if(!q||!ID.test(q.id)||previous.has(q.id)||!Object.hasOwn(TYPES,q.type))fail('Invalid question.');
 const options=CHOICE.has(q.type)?q.options:[];if(!Array.isArray(options)||options.length>20||(CHOICE.has(q.type)&&options.length<2))fail('Choice questions need 2–20 options.');
 const labels=options.map(x=>str(x,250,true));if(new Set(labels).size!==labels.length)fail('Answer choices must be unique.');
 if(q.type==='truefalse'&&(labels.length!==2||labels[0]!=='True'||labels[1]!=='False'))fail('True / false choices cannot change.');
 const scoreable=['choice','multi','dropdown','truefalse','image'].includes(q.type);
 const points=f.kind==='quiz'&&scoreable?(q.points??0):0;
 if(!Number.isInteger(points)||points<0||points>100)fail('Points must be 0–100.');
 const correct=points?q.correct:[];if(!Array.isArray(correct)||new Set(correct).size!==correct.length||correct.some(x=>!labels.includes(x))||(points&&(!correct.length||(q.type!=='multi'&&correct.length!==1))))fail('Set a valid answer key for each scored question.');
 const rawLogic=q.logic??{mode:'all',rules:[]};
 if(!['all','any'].includes(rawLogic.mode)||!Array.isArray(rawLogic.rules)||rawLogic.rules.length>10)fail('Use up to ten conditions per question.');
 const logic={mode:rawLogic.mode,rules:rawLogic.rules.map(r=>{const src=previous.get(r?.source);if(!src||!RULE_SOURCES.has(src.type)||!ruleOps(src).includes(r.op))fail('Conditions must reference a compatible earlier question. Check the Logic tab.');if(CHOICE.has(src.type)){if(!src.options.includes(r.value))fail('Condition refers to a missing answer choice.');}else{const range=SCALES[src.type];if(typeof r.value!=='number'||!Number.isFinite(r.value)||(range&&(r.value<range[0]||r.value>range[1])))fail('Enter a valid numeric condition.');}return {source:r.source,op:r.op,value:r.value};})};
 const rawScoring=f.kind==='assessment'?(q.scoring||[]):[];
 if(!Array.isArray(rawScoring)||rawScoring.length>20||(rawScoring.length&&!SCORE_SOURCES.has(q.type)))fail('Use single-choice or scale questions for assessment scoring.');
 const assigned=new Set();const scoring=rawScoring.map(s=>{if(!categoryIds.has(s?.category)||assigned.has(s.category)||!Number.isFinite(s.weight)||s.weight<=0||s.weight>100)fail('Each scoring rule needs a unique category and weight above 0, up to 100.');assigned.add(s.category);const values=CHOICE.has(q.type)?s.values:[];if(!Array.isArray(values)||(CHOICE.has(q.type)&&(values.length!==labels.length||values.some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0||v>100))))fail('Assign each choice a score between 0 and 100.');return {category:s.category,weight:s.weight,reverse:s.reverse===true,values};});
 const section=str(q.section??'',100),rows=q.type==='matrix'?q.rows:[],columns=q.type==='matrix'?q.columns:[];if(!Array.isArray(rows)||!Array.isArray(columns)||q.type==='matrix'&&(rows.length<1||rows.length>10||columns.length<2||columns.length>7))fail('Matrix questions require 1–10 rows and 2–7 columns.');const rowLabels=rows.map(x=>str(x,200,true)),columnLabels=columns.map(x=>str(x,100,true));if(new Set(rowLabels).size!==rowLabels.length||new Set(columnLabels).size!==columnLabels.length)fail('Matrix labels must be unique.');const images=q.type==='image'?q.images:[];if(!Array.isArray(images)||q.type==='image'&&(images.length!==labels.length||images.some(x=>!safeImage(x))))fail('Provide a supported image for every image choice.');
 const out={section,rows:rowLabels,columns:columnLabels,images,partialCredit:points>0&&q.type==='multi'&&q.partialCredit===true,id:q.id,type:q.type,text:str(q.text,2000,true),required:q.required===true,options:labels,correct,points,logic,scoring,explanation:f.kind==='quiz'?str(q.explanation??'',1500):''};previous.set(q.id,out);return out;
 });
 if(categories.some(c=>!questions.some(q=>q.scoring.some(s=>s.category===c.id))))fail('Every assessment category needs at least one scored question.');
 return {id:f.id,kind:f.kind,title:str(f.title,160,true),description:str(f.description,4000),thanks:str(f.thanks,1000,true),questions,categories,delivery:deliverySettings({...f,questions}),showResult:f.kind==='assessment'&&f.showResult===true};
}
export function publicForm(f){const {categories,showResult,...safe}=f;return {...safe,questions:f.questions.map(({correct,points,scoring,explanation,partialCredit,...q})=>q)}}
export function grade(f,raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))fail('Invalid answers.');
 const answers=Object.create(null);let score=0,total=0;
 const groups=new Map((f.categories||[]).map(c=>[c.id,{c,sum:0,weight:0,possible:0}]));
 for(const q of f.questions){if(!visible(q,answers))continue;let a=Object.hasOwn(raw,q.id)?raw[q.id]:null;total+=q.points??0;
 for(const s of q.scoring||[])groups.get(s.category).possible+=s.weight;
 if(empty(a)){if(q.required)fail('Answer every required question.');continue;}
 if(q.type==='matrix'){if(!Array.isArray(a)||a.length!==q.rows.length||a.some(v=>!q.columns.includes(v)))fail('Choose one answer for every matrix row.');}
 else if(q.type==='multi'||q.type==='ranking'){if(!Array.isArray(a)||a.some(x=>typeof x!=='string'||!q.options.includes(x))||new Set(a).size!==a.length||(q.type==='ranking'&&a.length!==q.options.length))fail('Invalid selection.');}
 else if(CHOICE.has(q.type)){if(typeof a!=='string'||!q.options.includes(a))fail('Invalid selection.');}
 else if(Object.hasOwn(SCALES,q.type)||q.type==='number'){const range=SCALES[q.type];if(typeof a!=='number'||!Number.isFinite(a)||(range&&(!Number.isInteger(a)||a<range[0]||a>range[1])))fail('Invalid number.');}
 else {a=str(a,q.type==='long'?4000:q.type==='signature'?100:500,true);if(q.type==='date'&&(!/^\d{4}-\d{2}-\d{2}$/.test(a)||!Number.isFinite(Date.parse(a))||new Date(a).toISOString().slice(0,10)!==a))fail('Invalid date.');if(q.type==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a))fail('Enter a valid email address.');if(q.type==='time'&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(a))fail('Enter a valid time.');if(q.type==='url'){let u;try{u=new URL(a)}catch{fail('Enter a valid website URL.')}if(!['https:','http:'].includes(u.protocol)||u.username||u.password)fail('Enter an HTTP or HTTPS website URL.');}}
 answers[q.id]=a;
 if(q.points)score+=questionPoints(q,a);
 for(const s of q.scoring||[]){const g=groups.get(s.category),range=SCALES[q.type];let v=range?100*(a-range[0])/(range[1]-range[0]):s.values[q.options.indexOf(a)];if(s.reverse)v=100-v;g.sum+=v*s.weight;g.weight+=s.weight;}
 }
 const profile=[...groups.values()].map(({c,sum,weight,possible})=>{const value=weight?Math.round(sum/weight*10)/10:null;return {id:c.id,name:c.name,value,coverage:possible?Math.round(weight/possible*100):null,feedback:value===null?'Not enough applicable answers to score.':c.feedback[value<c.low?0:value<c.high?1:2]};});
 return {answers,score:Math.round(score*100)/100,total,...(f.kind==='assessment'?{profile}:{})};
}
export function csvCell(v){const s=String(v??'');return '"'+(/^[\s]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s)?"'"+s:s).replaceAll('"','""')+'"';}
export function csv(f,rows){const cats=f.categories||[];return [['Submitted','Score','Maximum',...cats.flatMap(c=>[c.name+' (%)',c.name+' coverage (%)']),...f.questions.map(q=>q.text)],...rows.map(r=>[r.at,r.score,r.total,...cats.flatMap(c=>{const x=r.profile?.find(v=>v.id===c.id);return [x?.value,x?.coverage]}),...f.questions.map(q=>Array.isArray(r.answers[q.id])?r.answers[q.id].join(' | '):r.answers[q.id])])].map(r=>r.map(csvCell).join(',')).join('\r\n');}
