import {RULE_SOURCES,CHOICE,SCALES,ruleOps,visible,questionPoints} from './model.js';
const fail=m=>{throw Error(m)};
const text=(v,max,label)=>{if(typeof v!=='string'||v.length>max)fail('Invalid '+label+'.');return v.trim();};
export function defaultWorkflow(){return {opensAt:null,closesAt:null,approval:false,certificate:'none',certificateTitle:'Certificate of Completion',issuer:'Mayne Leadership',threshold:80,showScore:false,completeMessage:'',passMessage:'You met the completion standard.',retryMessage:'Review the material and practice again.',followUp:'',remediation:'',followUpRule:null};}
function date(v){if(v==null||v==='')return null;if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||!v.endsWith('Z'))fail('Use a valid UTC schedule.');return new Date(v).toISOString();}
function link(v){const s=text(v??'',1000,'follow-up link');if(!s)return '';if(/^\/forms-respond\.html\?id=[a-f0-9]{32}$/.test(s))return s;let u;try{u=new URL(s)}catch{fail('Follow-up links must be HTTPS URLs or Forms Studio response links.');}if(u.protocol!=='https:'||u.username||u.password)fail('Follow-up links must use HTTPS without embedded credentials.');return u.href;}
function validateFollowUpRule(rule,form){
 if(rule==null)return null;
 const q=form.questions.find(q=>q.id===rule.source);
 if(!q||!RULE_SOURCES.has(q.type)||!ruleOps(q).includes(rule.op))fail('Choose a valid question and condition for the conditional follow-up.');
 if(CHOICE.has(q.type)){if(!q.options.includes(rule.value))fail('Choose an existing answer for the conditional follow-up.');}
 else{const range=SCALES[q.type];if(typeof rule.value!=='number'||!Number.isFinite(rule.value)||(range&&(rule.value<range[0]||rule.value>range[1])))fail('Enter a valid numeric follow-up condition.');}
 const url=link(rule.url);if(!url)fail('Enter the conditional follow-up link.');
 return {source:q.id,op:rule.op,value:rule.value,url};
}
export function validateWorkflow(raw,form){
 if(raw==null)return null;if(typeof raw!=='object'||Array.isArray(raw))fail('Invalid workflow.');
 const w={...defaultWorkflow(),...raw},opensAt=date(w.opensAt),closesAt=date(w.closesAt);
 if(opensAt&&closesAt&&opensAt>=closesAt)fail('Closing time must be after opening time.');
 if(!['none','completion','passing'].includes(w.certificate))fail('Choose a certificate option.');
 const scored=form.kind==='quiz'&&form.questions.some(q=>q.points>0);
 if((w.certificate==='passing'||w.showScore===true||w.remediation)&&!scored)fail('Score feedback, passing certificates and remediation require a scored quiz.');
 if(typeof w.threshold!=='number'||!Number.isFinite(w.threshold)||w.threshold<0||w.threshold>100)fail('Pass threshold must be 0–100%.');
 const certificateTitle=text(w.certificateTitle,120,'certificate title'),issuer=text(w.issuer,120,'issuer');
 if(w.certificate!=='none'&&(!certificateTitle||!issuer))fail('Enter a certificate title and issuer.');
 return {opensAt,closesAt,approval:w.approval===true,certificate:w.certificate,certificateTitle,issuer,threshold:w.threshold,showScore:w.showScore===true,completeMessage:text(w.completeMessage,1500,'completion message'),passMessage:text(w.passMessage,1500,'passing message'),retryMessage:text(w.retryMessage,1500,'remediation message'),followUp:link(w.followUp),remediation:link(w.remediation),followUpRule:validateFollowUpRule(w.followUpRule,form)};
}
export function availability(event,now=Date.now()){
 if(event.status!=='open')return 'closed';const w=event.workflow;
 if(w?.closesAt&&now>=Date.parse(w.closesAt))return 'expired';
 if(w?.opensAt&&now<Date.parse(w.opensAt))return 'scheduled';
 return 'open';
}
export function publicWorkflow(w){return w?{opensAt:w.opensAt,closesAt:w.closesAt,approval:w.approval,certificate:w.certificate!=='none'}:null;}
export function createWorkflowRecord(w,result,name,now,makeId){
 if(!w)return undefined;const cert=w.certificate!=='none';
 const displayName=cert?text(name??'',100,'certificate display name'):'';
 if(cert&&!displayName)fail('Enter the name to print on your certificate.');
 const percent=result.total>0?result.score/result.total*100:null;
 const passed=percent!==null&&percent>=w.threshold;
 const eligible=cert&&(w.certificate==='completion'||passed);
 return {status:w.approval?'pending':'approved',displayName,percent,passed,certificate:eligible?{id:makeId(),issuedAt:w.approval?null:new Date(now).toISOString()}:null,decisionAt:w.approval?null:new Date(now).toISOString(),note:''};
}
export function decideWorkflow(r,decision,note,now){
 if(!r.workflow||r.workflow.status!=='pending')fail('Only pending submissions can be reviewed.');
 if(!['approved','rejected'].includes(decision))fail('Invalid approval decision.');
 r.workflow.status=decision;r.workflow.note=text(note??'',1000,'review note');r.workflow.decisionAt=new Date(now).toISOString();
 if(decision==='approved'&&r.workflow.certificate)r.workflow.certificate.issuedAt=r.workflow.decisionAt;
 return r;
}
export function receiptFor(event,r){
 const w=event.workflow,record=r.workflow;
 if(!w||!record)return {ok:true,...(event.form.showResult&&r.profile?{profile:r.profile}:{}),...practiceReceipt(event,r)};
 const out={ok:true,workflow:{status:record.status,note:record.note}};
 if(record.status!=='approved')return out;
 if(event.form.showResult&&r.profile)out.profile=r.profile;Object.assign(out,practiceReceipt(event,r));
 const isScored=record.percent!==null,scoreFeedback=isScored&&(w.showScore||w.certificate==='passing'||!!w.remediation);
 out.workflow.message=(scoreFeedback?(record.passed?w.passMessage:w.retryMessage):w.completeMessage)||event.form.thanks;
 if(w.showScore&&isScored)out.workflow.score=Math.round(record.percent*10)/10;
 if(scoreFeedback)out.workflow.passed=record.passed;
 const rule=w.followUpRule;const matched=rule&&visible({logic:{mode:'all',rules:[rule]}},r.answers);const follow=scoreFeedback&&!record.passed&&w.remediation?w.remediation:matched?rule.url:w.followUp;
 if(follow)out.workflow.followUp=follow;
 if(record.certificate?.issuedAt)out.workflow.certificate={...record.certificate,name:record.displayName,title:w.certificateTitle,course:event.form.title,issuer:w.issuer};
 return out;
}

function practiceReceipt(event,r){if(event.form.kind!=='quiz'||!event.form.delivery?.practice)return {};return {practice:{score:r.score,total:r.total,items:event.form.questions.filter(q=>q.points>0&&visible(q,r.answers)).map(q=>({question:q.text,answer:r.answers[q.id]??null,correct:q.correct,points:questionPoints(q,r.answers[q.id]),maximum:q.points,explanation:q.explanation||''}))}};}
