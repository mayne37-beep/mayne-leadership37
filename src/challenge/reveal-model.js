// Presentation only: consume the server's released answer key, never infer it.
export const CHOICE_TYPES=new Set(['choice','truefalse','image','poll']);
export function revealDetails(q,settings={}){
 const allowed=settings.reveal!==false;
 const ids=allowed&&q?.type!=='poll'&&Array.isArray(q?.correct)?q.correct:[];
 const hasKey=ids.length>0;
 const choices=CHOICE_TYPES.has(q?.type)?(q.choices||[]).map((c,i)=>({...c,letter:String.fromCharCode(65+i),status:hasKey?(ids.includes(c.id)?'correct':'incorrect'):'neutral'})):[];
 let answer='';
 if(hasKey){const labels=ids.map(id=>q.choices?.find(c=>c.id===id)?.label).filter(Boolean);answer=labels.join(q.type==='order'?' → ':' · ');}
 if(allowed&&q?.type==='text'&&q.acceptable?.length)answer=q.acceptable.join(' / ');
 if(allowed&&q?.type==='number'&&q.number!==undefined&&q.number!==null)answer=String(q.number)+(q.tolerance?' (±'+q.tolerance+')':'');
 return {choices,answer,hasKey,explanation:allowed&&settings.explanations!==false?q?.explanation||'':'',allowed};
}
export function responseCounts(q,responses=[]){const counts=Object.create(null);const valid=new Set((q?.choices||[]).map(c=>c.id));for(const r of responses||[]){for(const id of new Set(Array.isArray(r.answer)?r.answer:[r.answer]))if(valid.has(id))counts[id]=(counts[id]||0)+1;}return counts;}
export function personalFeedback(submission){if(!submission)return {kind:'neutral',icon:'—',title:'No answer recorded'};if(submission.pending)return {kind:'neutral',icon:'⌛',title:'Awaiting instructor review'};const credit=submission.credit;if(credit==null||!Number.isFinite(credit))return {kind:'neutral',icon:'✓',title:'Response recorded'};if(credit===1)return {kind:'correct',icon:'✓',title:'Correct!'};if(credit>0)return {kind:'partial',icon:'◐',title:'Partially correct'};return {kind:'incorrect',icon:'×',title:'Not quite — keep learning'};}
