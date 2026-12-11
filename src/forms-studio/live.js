import {randomBytes} from 'node:crypto';
import {validate,publicForm,grade,CHOICE,SCALES} from '../../assets/forms-studio/model.js';
import {wordCounts} from '../../assets/forms-studio/analytics.js';
const CODE=/^[A-F0-9]{10}$/,TOKEN=/^[a-f0-9]{32}$/;
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const TYPES=new Set(['choice','multi','dropdown','truefalse','ranking','short','long','rating','likert','slider','nps','number']);
const state=(e,now)=>e.stage==='open'&&e.deadline&&now>=e.deadline?'locked':e.stage;
const score=(q,a)=>grade({kind:'quiz',questions:[{...q,required:true,logic:{mode:'all',rules:[]},scoring:[]}]},{[q.id]:a});
function results(e){const q=e.form.questions[e.index];if(!q)return null;const rows=e.players.flatMap(p=>Object.hasOwn(p.answers,q.id)?[p.answers[q.id]]:[]);const opts=CHOICE.has(q.type)?q.options:Object.hasOwn(SCALES,q.type)?Array.from({length:SCALES[q.type][1]-SCALES[q.type][0]+1},(_,i)=>i+SCALES[q.type][0]):[];return {count:rows.length,counts:opts.map(label=>({label,count:rows.filter(v=>Array.isArray(v)?q.type==='ranking'?v[0]===label:v.includes(label):v===label).length})),mean:q.type==='number'&&rows.length?rows.reduce((a,b)=>a+b,0)/rows.length:null,words:['short','long'].includes(q.type)?wordCounts(rows,30):[]};}
function board(e){return e.players.map(p=>({alias:p.alias,score:e.form.questions.reduce((sum,q)=>sum+(Object.hasOwn(p.answers,q.id)&&q.points?score(q,p.answers[q.id]).score:0),0)})).sort((a,b)=>b.score-a.score||a.alias.localeCompare(b.alias));}
function snapshot(e,now,{host=false,projector=false,token}={}){const stage=state(e,now),p=e.players.find(x=>x.token===token),q=e.form.questions[e.index],show=stage==='revealed',full=host||projector;
const aggregate=host||show?results(e):null;
const publicResults=aggregate?{count:aggregate.count,counts:aggregate.counts,mean:aggregate.mean,...(host||projector&&e.shareWords?{words:aggregate.words}:{})}:null;
return {code:e.code,title:e.form.title,stage,index:e.index,total:e.form.questions.length,joined:e.players.length,answered:q?e.players.filter(p=>Object.hasOwn(p.answers,q.id)).length:0,deadline:stage==='open'?e.deadline:null,remaining:stage==='paused'?e.remaining:null,question:q&&stage!=='lobby'&&stage!=='ended'?publicForm({...e.form,questions:[q]}).questions[0]:null,results:publicResults,correct:show&&q?.points?q.correct:[],explanation:show&&q?.points?q.explanation:'',competition:e.competition,leaderboard:e.competition&&(show||stage==='ended')?board(e).slice(0,20):[],...(p?{alias:p.alias,submitted:!!q&&Object.hasOwn(p.answers,q.id)}:{}),...(host?{timer:e.timer,shareWords:e.shareWords}:{}),serverNow:now};}
export function makeLiveService(store,{clock=()=>Date.now(),makeCode=()=>randomBytes(5).toString('hex').toUpperCase()}={}){
 return async(action,p,owner)=>{
 const admin=['live-create','live-host','live-control','live-export','live-projector'].includes(action);
 if(admin&&!owner)fail(401,'Instructor access required.');
 if(action==='live-create'){
 let form;try{form=validate(p.form)}catch(e){fail(400,e.message)}
 if(form.kind==='assessment'||form.questions.length>30||form.questions.some(q=>!TYPES.has(q.type)||q.logic.rules.length))fail(400,'Live mode supports up to 30 unbranched poll or quiz questions. Use standard sessions for assessments and branching.');
 if(!Number.isInteger(p.timer)||p.timer<0||p.timer>300)fail(400,'Choose a timer from 0–300 seconds.');
 for(let i=0;i<5;i++){const code=makeCode(),e={code,owner,form,stage:'lobby',index:-1,timer:p.timer,deadline:null,remaining:null,competition:p.competition===true&&form.kind==='quiz',shareWords:false,players:[],created:clock()};if(await store.write('live/'+code+'.json',e))return snapshot(e,clock(),{host:true});}
 fail(409,'Unable to create a session. Retry.');
 }
 if(!['live-host','live-control','live-export','live-projector','live-join','live-view','live-answer'].includes(action))fail(400,'Unknown live action.');
 if(typeof p.code!=='string'||!CODE.test(p.code))fail(404,'Live session unavailable.');
 const path='live/'+p.code+'.json';
 for(let i=0;i<8;i++){
 const current=await store.read(path);if(!current)fail(404,'Live session unavailable.');const {event:e,etag}=current,now=clock();
 if(admin&&e.owner!==owner)fail(404,'Live session unavailable.');
 if(now-e.created>24*60*60*1000&&!admin)fail(410,'This live session has expired.');
 const stage=state(e,now),player=e.players.find(x=>x.token===p.token);
 if(action==='live-host'||action==='live-projector')return snapshot(e,now,{host:action==='live-host',projector:action==='live-projector'});
 if(action==='live-export')return {title:e.form.title,questions:e.form.questions.map(q=>({id:q.id,text:q.text})),players:e.players.map(x=>({alias:x.alias,answers:x.answers})),leaderboard:board(e)};
 if(action==='live-view'){if(!player)fail(401,'Join this session first.');return snapshot(e,now,{token:p.token});}
 if(action==='live-join'){
 if(typeof p.token!=='string'||!TOKEN.test(p.token))fail(400,'Invalid participant credential.');
 if(player)return snapshot(e,now,{token:p.token});
 if(stage==='ended')fail(409,'Session ended.');
 if(e.players.length>=80)fail(409,'Live pilot is limited to 80 participants.');
 e.players.push({token:p.token,alias:'Participant '+(e.players.length+1),answers:{}});
 }else if(action==='live-answer'){
 if(!player)fail(401,'Join this session first.');
 const q=e.form.questions[e.index];if(!q||p.question!==q.id)fail(409,'The question changed.');
 if(Object.hasOwn(player.answers,q.id))return snapshot(e,now,{token:p.token});
 if(stage!=='open')fail(409,'Responses are not open.');
 let g;try{g=score(q,p.answer)}catch(err){fail(400,err.message);}
 const answer=g.answers[q.id];if(typeof answer==='string'&&answer.length>500)fail(400,'Keep live responses under 500 characters.');
 player.answers[q.id]=answer;
 }else{
 const cmd=p.command;
 if(p.index!==e.index||p.stage!==stage)fail(409,'Session changed. Refresh and retry.');
 if(cmd==='next'&&(stage==='lobby'||stage==='revealed'||stage==='locked')){if(e.index+1>=e.form.questions.length){e.stage='ended';e.deadline=null;}else{e.index++;e.stage='open';e.deadline=e.timer?now+e.timer*1000:null;e.remaining=null;e.shareWords=false;}}
 else if(cmd==='pause'&&stage==='open'){e.remaining=e.deadline?Math.max(0,e.deadline-now):null;e.deadline=null;e.stage='paused';}
 else if(cmd==='resume'&&stage==='paused'){e.deadline=e.remaining===null?null:now+e.remaining;e.remaining=null;e.stage='open';}
 else if(cmd==='lock'&&['open','paused'].includes(stage)){e.stage='locked';e.deadline=null;e.remaining=null;}
 else if(cmd==='reveal'&&stage==='locked'){e.stage='revealed';e.shareWords=p.shareWords===true;}
 else if(cmd==='hide'&&stage==='revealed'){e.stage='locked';e.shareWords=false;}
 else if(cmd==='end'&&stage!=='ended'){e.stage='ended';e.deadline=null;e.remaining=null;}
 else fail(409,'This control is not available in the current stage.');
 }
 if(JSON.stringify(e).length>2500000)fail(409,'Live session storage limit reached.');
 if(await store.write(path,e,etag))return snapshot(e,now,admin?{host:true}:{token:p.token});
 }
 fail(409,'Session is busy. Retry.');
 };
}
