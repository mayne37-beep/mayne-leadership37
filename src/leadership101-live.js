import { createClient } from '@supabase/supabase-js';
import QRCode from 'qrcode';
import {isScenarioSpeaker as hasStudentSpeaker, openingScenarioSpeaker, scenarioPeople, scenarioPortrait} from './leadership101-cast.js';
window.lead101QR=QRCode;
window.supabase={createClient};

(function(){
'use strict';
var API_URL="https://vteamreihsunsllwcphw.supabase.co",PUB_KEY="sb_publishable_dFlcGsz0Fu1TifebqIu4fQ_6aLjG7ud",db=null;
var lastInstructorHash='';var page='student',studentToken=localStorage.getItem('l101_live_token')||'',studentData=null,scenarioIndex=0,dialogueCharacter=-1,studentReportOpen=false,joinBusy=false,injectBusy=false,storyMode='story',instructorUser=null,classes=[],scenarios=[],participants=[],responses=[],injects=[],storyRuns=[],selectedClass='',timer=null,editingScenario='';
var notificationDraftGrades={},notificationDraftNotes={},notificationDraftRubrics={},notificationMessageRows={},notificationMessageDrafts={};
var notificationRows=[],notificationResponseRows={},notificationsReady=false,notificationsOpen=false,notificationsFilter='attention',notificationBusy=false,notificationPolling=false;
var notificationsChannel=null,notificationsChannelOwner='';
var notifiedIds=new Set(),soundEnabled=localStorage.getItem('l101_notify_sound')==='yes',desktopEnabled=localStorage.getItem('l101_notify_desktop')==='yes';
var app=document.getElementById('app');
let instructorView='overview',instructorReview='',classSearch='',classStatus='all',instructorRequest=0,requestedClass='';
let instructorClassBusy=false;
const instructorReviewDrafts=new Map();
const ratingValues=['positive','neutral','negative'];
var pendingStudentRender=false,studentDraftInputs={},previousConnectionState='';
const studentPacing={responseIn:700,thinking:1200,replyIn:800};
const studentStoryPrompts=new Map();
let studentTurn=null,studentSaving=null,studentRefreshRequest=0,studentRefreshApplied=0;
const learnerPortraits=['Short natural curls','Salt-and-pepper hair and beard','Straight dark hair and glasses','Short wavy dark hair','Dark hair, beard, and glasses','Short silver-blonde hair','Bald with a short beard','Brown hair tied back'];
let learnerPortrait=Number(localStorage.getItem('l101_live_portrait'))||0;
if(!learnerPortraits[learnerPortrait])learnerPortrait=0;
function studentDraftKey(){return 'l101_unsent_'+(studentToken||'not-joined')}
function loadStudentDrafts(){try{studentDraftInputs=JSON.parse(sessionStorage.getItem(studentDraftKey())||'{}')||{}}catch(e){studentDraftInputs={}}}
function persistStudentDrafts(){try{sessionStorage.setItem(studentDraftKey(),JSON.stringify(studentDraftInputs))}catch(e){}}
function clearAllStudentDrafts(){try{sessionStorage.removeItem(studentDraftKey())}catch(e){}studentDraftInputs={}}
loadStudentDrafts();
function setStudioConnection(state,message){
 var box=document.getElementById('l101-connection'),label=document.getElementById('l101-connection-text'),button=document.getElementById('l101-refresh-now');
 if(!box||!label)return;
 previousConnectionState=state;box.hidden=state==='online';box.dataset.state=state;
 label.textContent=message||(state==='updates'?'Instructor updates are ready. Finish writing, then apply them.':'The online connection was interrupted. Your previously submitted work remains saved.');
 if(button)button.textContent=state==='updates'?'Apply updates':'Retry connection';
}
function restoreStudentDrafts(){
 Object.keys(studentDraftInputs).forEach(function(id){var input=document.getElementById(id);if(input)input.value=studentDraftInputs[id]});
}
function clearStudentDraft(id){delete studentDraftInputs[id];persistStudentDrafts()}

function h(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function val(id){var x=document.getElementById(id);return x?x.value:''}
function flash(msg,err){var x=document.getElementById('feedback');x.textContent=msg;x.style.background=err?'#993346':'#123f69';x.style.display='block';clearTimeout(flash.t);flash.t=setTimeout(function(){x.style.display='none'},4500)}
function busy(msg){app.innerHTML='<div class="panel"><h2>'+h(msg||'Loading…')+'</h2></div>'}
function error(e){flash(e&&e.message?e.message:String(e),true)}
function qs(s){return new URLSearchParams(location.search).get(s)||''}
function progress(data){return (data.responses||[]).filter(function(x){return !!x.rating}).length}
function scenarioMoment(data,n){return data.scenario.moments[n]||null}
function sessionReport(data){
 var moments=data.scenario.moments||[],rows=(data.responses||[]).slice().sort(function(a,b){return a.observation_index-b.observation_index}).map(function(r){
  var m=moments[r.observation_index]||{},con=r.consequence||{},rec=(data.recovery_plans||[]).find(function(x){return x.observation_index===r.observation_index}),rubric=r.rubric||{};
  return '<section class="l101-report-item"><h2>'+h((r.observation_index+1)+'. '+(m.title||'Leadership decision'))+'</h2>'
  +'<p><b>Situation:</b> '+h(m.behavior||'')+'</p><p><b>Decision:</b> '+h(m.question||'')+'</p>'
  +'<p><b>Student response:</b> '+h(r.submitted_text)+'</p><p><b>Observer evaluation:</b> '+h(r.rating||'Awaiting review')+'</p>'
  +'<p><b>Instructor comments:</b> '+h(r.observer_comment||'—')+'</p>'
  +(Object.keys(rubric).length?'<p><b>Competencies:</b> '+Object.entries(rubric).map(function(e){return h(e[0])+': '+h(e[1])}).join(' · ')+'</p>':'')
  +(con.reaction?'<p><b>Character reaction:</b> '+h(con.reaction)+'</p>':'')
  +(con.lesson?'<p><b>Coaching insight:</b> '+h(con.lesson)+'</p>':'')
  +(rec?'<p><b>Recovery plan:</b> '+h(rec.plan)+'</p>':'')
  +'</section>';
 }).join('');
 var conversations=data.dialogue||[],characters=data.scenario.characters||[];
 var dialogueHtml=conversations.length?'<section><h2>Character conversations</h2>'+conversations.map(function(turn){
  var ch=characters[turn.character_index]||{};return '<p><b>'+h(ch.name||'Character')+':</b> '+h(turn.chosen_text)+'<br><b>Reaction:</b> '+h(turn.reply_text)+'<br><b>Coaching:</b> '+h(turn.coaching_tip||'—')+'</p>';
 }).join('')+'</section>':'';
 var history=data.response_history||[],story=data.story||{},storyHistory=story.history||[],storyRun=story.run||story;
 var storyHtml=storyHistory.length?'<section><h2>Branching leadership journey</h2><p><b>Story outcome:</b> '+h(story.node&&story.finished?story.node.title:storyRun.current_node||'In progress')+'</p>'+storyHistory.map(function(ev,i){return '<p><b>'+(i+1)+'. '+(ev.is_inject?'Instructor inject':'Leadership decision')+':</b> '+h(ev.choice||'')+'<br><b>Consequence:</b> '+h(ev.reaction||'')+(ev.coaching?'<br><b>Coaching insight:</b> '+h(ev.coaching):'')+'</p>'}).join('')+'</section>':'';
 return '<div><h1>Leadership 101 — Student Leadership Report</h1><p><b>Participant:</b> '+h(data.participant.name)+'</p>'
 +'<p><b>Class:</b> '+h(data.class.title)+'</p><p><b>Scenario:</b> '+h(data.scenario.title)+'</p>'
 +'<p><b>Evaluated checkpoints:</b> '+progress(data)+' / '+moments.length+'</p>'
 +'<p><b>Recorded decision events:</b> '+history.length+'</p><hr>'+storyHtml+rows+dialogueHtml
 +'<section><h2>Personal Reflection</h2><p>'+h(data.participant.reflection||'No reflection recorded')+'</p></section>'
 +(history.length?'<section><h2>Attempt history</h2>'+history.map(function(ev){
   return '<p><b>Observation '+(ev.observation_index+1)+' · '+h(ev.event)+':</b> '+h(ev.submitted_text||'—')+' ('+h(ev.rating||'Pending')+')</p>';
 }).join('')+'</section>':'')
 +'<p class="small">Mayne Leadership · Leadership role-play learning record. Indicators are educational, not clinical or employment assessments.</p></div>';
}
function setPrint(data){document.getElementById('print-report').innerHTML=sessionReport(data)}
function download(filename,data){var blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=filename;a.click();setTimeout(function(){URL.revokeObjectURL(u)},1500)}
function setMode(mode){if(mode!==page)studentTurn=null;page=mode;document.body.dataset.studioView=mode;setStudioConnection('online');if(mode!=='instructor'){closeNotificationPanel();stopNotificationSubscription()}updateNotificationBell();document.getElementById('tab-student').classList.toggle('selected',mode==='student');document.getElementById('tab-student').setAttribute('aria-selected',String(mode==='student'));document.getElementById('tab-instructor').classList.toggle('selected',mode==='instructor');document.getElementById('tab-instructor').setAttribute('aria-selected',String(mode==='instructor'));document.getElementById('hero-title').textContent=mode==='student'?'Lead through the moment.':'Instructor Command Center';document.getElementById('hero-subtitle').textContent=mode==='student'?'Join a classroom, observe behavior, and practice leadership.':'Create sessions, evaluate student responses, and introduce live challenges.';if(mode==='student'){studentRender()}else{instructorLoad()}}
async function init(){if(!window.supabase||!window.supabase.createClient){app.innerHTML='<div class="error">The online connection library did not load. Please check internet access or try again.</div>';return}db=window.supabase.createClient(API_URL,PUB_KEY,{auth:{persistSession:true,autoRefreshToken:true}});setupNotificationUI();app.addEventListener('input',function(ev){var target=ev.target;if(page==='student'&&target&&['student-written','student-help-note','student-recovery-plan','student-reflection'].includes(target.id)){studentDraftInputs[target.id]=target.value;persistStudentDrafts()}});document.getElementById('tab-student').onclick=function(){setMode('student')};document.getElementById('tab-instructor').onclick=function(){setMode('instructor')};
document.querySelector('.tabs[role="tablist"]').addEventListener('keydown',function(ev){if(!['ArrowRight','ArrowLeft','Home','End'].includes(ev.key))return;ev.preventDefault();var next=ev.key==='Home'?'student':ev.key==='End'?'instructor':page==='student'?'instructor':'student';setMode(next);document.getElementById('tab-'+next).focus()});if(qs('code')){setMode('student');joinScreen()}else if(studentToken){await studentRefresh()}else joinScreen();var retryButton=document.getElementById('l101-refresh-now');if(retryButton)retryButton.onclick=async function(){if(page==='student'&&studentToken){await studentRefresh(false)}else if(page==='instructor'&&instructorUser){await loadInstructorNotifications(false);await instructorRefresh(false)}};
setInterval(async function(){if(notificationPolling||(document.hidden&&page==='student'))return;notificationPolling=true;try{if(page==='student'&&studentToken)await studentRefresh(true);if(page==='instructor'&&instructorUser){await loadInstructorNotifications(true);await instructorRefresh(true)}}finally{notificationPolling=false}},4500)}
function joinScreen(){
 app.innerHTML=`<section class="student-welcome" aria-labelledby="student-welcome-title">
  <div class="student-welcome-copy">
   <p class="student-eyebrow">Leadership 101 · Student Studio</p>
   <h1 id="student-welcome-title">Practice the conversation.<br>Lead through the moment.</h1>
   <p>Read the situation, decide how to respond, and see how your choices affect the team.</p>
  </div>
  <div class="student-hero-portraits" aria-hidden="true"><span></span><span></span><span></span></div>
 </section>
 <div class="student-join-grid">
  <form class="panel student-form" id="student-join-form" aria-labelledby="student-join-title">
   <h2 class="student-display" id="student-join-title">Join your classroom</h2>
   <p class="muted">Enter the code from your instructor and your name to start.</p>
   <label>Class code<input id="join-code" placeholder="Example: 1A2B3C4" value="${h(qs('code'))}" autocomplete="off"></label>
   <label>Your name<input id="join-name" placeholder="First and last name" autocomplete="name"></label>
   <div class="row"><button type="submit" class="btn primary" id="join-go">Enter classroom</button>${studentPortraitPicker()}</div>
   <p class="student-draft-tip">On a shared computer, use <strong>Leave this device</strong> when you finish.</p>
  </form>
  <section class="panel" aria-labelledby="student-expect-title">
   <h2 class="student-display" id="student-expect-title">During the exercise</h2>
   <ul class="student-expect-list">
    <li>Read the assigned case and respond to the team member.</li>
    <li>See practice feedback on prepared choices. Your instructor reviews responses you write.</li>
    <li>Reflect on your decisions and save your leadership report.</li>
   </ul>
  </section>
 </div>`;
 document.getElementById('student-join-form').onsubmit=function(event){event.preventDefault();join()};
 bindStudentPortraitPicker();
}
async function join(){if(joinBusy)return;var code=val('join-code').trim(),name=val('join-name').trim();if(!code||name.length<2){flash('Enter your class code and name.',true);return}joinBusy=true;try{busy('Joining classroom…');var result=await db.rpc('l101_join',{p_code:code,p_name:name});if(result.error)throw result.error;clearAllStudentDrafts();studentToken=result.data.token;localStorage.setItem('l101_live_token',studentToken);loadStudentDrafts();scenarioIndex=0;dialogueCharacter=-1;studentReportOpen=false;storyMode='story';studentData=null;studentStoryPrompts.clear();pendingStudentRender=false;await studentRefresh()}catch(e){joinScreen();var codeInput=document.getElementById('join-code'),nameInput=document.getElementById('join-name');if(codeInput)codeInput.value=code;if(nameInput)nameInput.value=name;error(e)}finally{joinBusy=false}}
function studentUpdateSignature(data){
 return JSON.stringify([data?.responses,data?.injects,data?.messages,data?.dialogue,
  data?.recovery_plans,data?.story,data?.class?.scenario_id,data?.class?.assignment_pending]);
}

async function studentRefresh(quiet){
 const token=studentToken,request=++studentRefreshRequest;
 if(!token||page!=='student')return false;
 try{
  const [state,messages,story]=await Promise.all([
   db.rpc('l101_state',{p_token:token}),
   db.rpc('l101_student_messages',{p_token:token}),
   db.rpc('l101_story_state',{p_token:token})
  ]);
  if(studentToken!==token||page!=='student')return false;
  if(request<studentRefreshApplied)return true;
  for(const result of [state,messages,story])if(result.error)throw result.error;
  studentRefreshApplied=request;
  const prior=studentData;
  const d=state.data;
  d.messages=messages.data||[];
  d.story=story.data||{available:false};
  const assigned=prior?.scenario?.id!==d.scenario?.id||prior?.class?.scenario_id!==d.class?.scenario_id;
  studentData=d;
  if(assigned||d.class?.assignment_pending){
   studentTurn=null;
   studentStoryPrompts.clear();
   dialogueCharacter=-1;
  }
  const graded=new Set((d.responses||[]).filter(r=>r.rating).map(r=>r.observation_index));
  const moments=d.scenario?.moments||[];
  const incomplete=moments.findIndex((_,i)=>!graded.has(i));
  const next=incomplete===-1?moments.length:incomplete;
  if(!prior||assigned||scenarioIndex>next)scenarioIndex=next;
  if(!quiet||studentUpdateSignature(prior)!==studentUpdateSignature(d)||pendingStudentRender){
   if(quiet&&isTyping()){
    pendingStudentRender=true;
    setStudioConnection('updates');
   }else{
    pendingStudentRender=false;
    if(studentReportOpen)studentReport();
    else if(studentTurnIsCurrent(studentTurn))updateStudentSupport();
    else studentRender();
    setStudioConnection('online');
   }
  }else setStudioConnection('online');
  const oldMessages=prior?.messages||[],oldIds=new Set(oldMessages.map(m=>m.id));
  if(quiet&&oldMessages.length&&d.messages.some(m=>m.sender_kind==='instructor'&&!oldIds.has(m.id))){
   flash('💬 Your instructor replied. Open Instructor Messages to read it.');
  }
  return true;
 }catch(e){
  if(studentToken!==token||page!=='student'||request<studentRefreshApplied)return false;
  setStudioConnection('offline');
  if(!quiet)error(e);
  if(/Invalid participant/.test(String(e.message))){
   clearAllStudentDrafts();
   studentToken='';studentData=null;studentTurn=null;studentStoryPrompts.clear();
   localStorage.removeItem('l101_live_token');setStudioConnection('online');joinScreen();
  }
  return false;
 }
}

function portraitPosition(cell,columns){
 return `--portrait-x:${(cell%columns)*100/(columns-1)}%;--portrait-y:${cell<columns?0:100}%`;
}

function scenarioCastPortrait(speaker,classes='',scenarioId=studentData?.scenario?.id){
 if(!hasStudentSpeaker(speaker))return '';
 const portrait=scenarioPortrait(scenarioId,speaker);
 const initials=String(speaker).trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
 const crop=portrait?.columns
  ? `background-size:${portrait.columns*100}% ${portrait.rows*100}%;background-position:${portrait.column*100/(portrait.columns-1)}% ${portrait.row*100/(portrait.rows-1)}%`
  : 'background-size:cover;background-position:center 34%';
 return `<span class="l101-cast-portrait ${classes}${portrait?'':' l101-cast-initials'}" data-scenario-character="${h(speaker)}" aria-hidden="true"${portrait?` style="background-image:url('${portrait.file}');${crop}"`:''}>${portrait?'':h(initials)}</span>`;
}

function labLearnerPortrait(classes='',cell=learnerPortrait,live=true){
 return `<span class="student-portrait student-learner ${classes}" ${live?'data-student-portrait':''} style="${portraitPosition(cell,4)}" aria-hidden="true"></span>`;
}

function studentPortraitPicker(){
 return `<details class="student-portrait-picker" data-student-detail="portrait">
  <summary>Choose your portrait</summary>
  <div class="student-avatar-options" role="group" aria-label="Your conversation portrait">
   ${learnerPortraits.map((description,i)=>`<button type="button" data-student-avatar="${i}" aria-label="${h(description)}" aria-pressed="${i===learnerPortrait}">
    ${labLearnerPortrait('',i,false)}
   </button>`).join('')}
  </div>
 </details>`;
}

function setLearnerPortrait(index){
 if(!learnerPortraits[index])return;
 learnerPortrait=index;
 localStorage.setItem('l101_live_portrait',String(index));
 app.querySelectorAll('[data-student-portrait]').forEach(portrait=>portrait.setAttribute('style',portraitPosition(index,4)));
 app.querySelectorAll('[data-student-avatar]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.studentAvatar)===index)));
}

function bindStudentPortraitPicker(){
 app.querySelectorAll('[data-student-avatar]').forEach(button=>{button.onclick=()=>{
  setLearnerPortrait(Number(button.dataset.studentAvatar));
  const picker=button.closest('details');
  picker.open=false;
  picker.querySelector('summary').focus({preventScroll:true});
 }});
}

function studentMessage(label,text,{speaker='',outgoing=false,reveal=''}={}){
 const portrait=outgoing?labLearnerPortrait('student-message-face'):scenarioCastPortrait(speaker,'student-message-face');
 const name=outgoing?studentData?.participant?.name||'You':label;
 return `<article class="student-message${outgoing?' outgoing':''}${portrait?'':' student-narration'}${reveal?' student-reveal-'+reveal:''}">
  ${portrait}<div class="student-bubble${outgoing?' outgoing':''}">
   <strong class="student-bubble-label">${h(name)}${outgoing&&name!=='You'?'<span> · You</span>':''}</strong>
   <p>${h(text)}</p>
  </div>
 </article>`;
}

function studentTranscript(key,content){
 return `<div class="student-transcript" data-student-thread="${h(key)}" role="log" aria-label="Conversation transcript" tabindex="0">${content}</div>`;
}

function studentExchangeHeading(title){
 return `<div class="student-exchange-heading">
  <div><p class="student-eyebrow">Conversation</p><h2 class="student-display">${h(title)}</h2></div>
  ${labLearnerPortrait('student-conversation-avatar')}
 </div>`;
}

function scrollStudentTranscript(log,smooth=false){
 if(smooth&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&log.scrollTo){
  log.scrollTo({top:log.scrollHeight,behavior:'smooth'});
 }else log.scrollTop=log.scrollHeight;
}

function studentTurnIsCurrent(turn){
 return turn&&turn===studentTurn&&turn.token===studentToken&&turn.log.isConnected&&page==='student';
}

async function playStudentResponse(button,{text,speaker='',save,readReply}){
 if(studentSaving?.token===studentToken||studentTurnIsCurrent(studentTurn))return;
 const exchange=button.closest('.student-exchange');
 const log=exchange.querySelector('.student-transcript');
 const controls=exchange.querySelector('.student-response-controls');
 const turn={token:studentToken,log};
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const pause=ms=>reduced?Promise.resolve():new Promise(resolve=>setTimeout(resolve,ms));
 const current=()=>studentTurnIsCurrent(turn);
 const finish=()=>{
  if(!current())return;
  studentTurn=null;
  studentRender();
  const latest=Array.from(app.querySelectorAll('[data-student-thread]')).find(thread=>thread.dataset.studentThread===log.dataset.studentThread);
  if(document.activeElement===document.body&&latest)latest.focus({preventScroll:true});
 };
 const respond=document.createElement('div');
 respond.className='student-playback';
 respond.innerHTML='<p role="status">Saving your response…</p>';
 controls.hidden=true;
 controls.after(respond);
 studentTurn=studentSaving=turn;
 log.insertAdjacentHTML('beforeend',studentMessage('You',text,{outgoing:true,reveal:'outgoing'}));
 scrollStudentTranscript(log,true);

 const request=(async()=>{
  try{
   const result=await save(turn.token);
   if(result.error)throw result.error;
   return {refreshed:await studentRefresh(false)};
  }catch(error){
   return {error};
  }finally{
   if(studentSaving===turn)studentSaving=null;
  }
 })();
 const pacing=(async()=>{
  await pause(studentPacing.responseIn);
  if(!current()||!readReply||reduced)return;
  const label=hasStudentSpeaker(speaker)?speaker+' is responding':'The scenario is responding';
  log.insertAdjacentHTML('beforeend',`<div class="student-message student-thinking">
   ${scenarioCastPortrait(speaker,'student-message-face')}
   <div class="student-bubble"><p>${h(label)}<span class="student-dots" aria-hidden="true"><i></i><i></i><i></i></span></p></div>
  </div>`);
  respond.querySelector('p').textContent='Waiting for the response…';
  scrollStudentTranscript(log,true);
  await pause(studentPacing.thinking);
 })();
 const [result]=await Promise.all([request,pacing]);
 if(!current())return;
 log.querySelector('.student-thinking')?.remove();
 if(result.error){
  error(result.error);
  studentTurn=null;
  await studentRefresh(false);
  if(log.isConnected)studentRender();
  return;
 }
 if(!result.refreshed){
  respond.innerHTML='<p role="status">Your response was saved. Reconnect to continue.</p><button class="btn ghost" type="button">Refresh conversation</button>';
  const retry=respond.querySelector('button');
  retry.onclick=async()=>{
   retry.disabled=true;
   if(await studentRefresh(false))finish();
   else retry.disabled=false;
  };
  return;
 }
 const reply=readReply?.(studentData);
 if(reply?.text){
  log.insertAdjacentHTML('beforeend',studentMessage(reply.label||speaker||'Reaction',reply.text,{speaker,reveal:'reply'}));
  respond.querySelector('p').textContent='Response received.';
  scrollStudentTranscript(log,true);
  await pause(studentPacing.replyIn);
  if(!current())return;
 }
 if(reply?.coaching){
  respond.insertAdjacentHTML('afterbegin',`<p class="student-coaching"><b>Leadership insight</b> ${h(reply.coaching)}</p>`);
 }
 if(!reply?.nextLabel){finish();return;}
 respond.querySelector('[role="status"]').remove();
 respond.insertAdjacentHTML('beforeend',`<button type="button" class="btn gold student-continue">${h(reply.nextLabel)}</button>`);
 const next=respond.querySelector('button');
 next.onclick=finish;
 if(document.activeElement===document.body)next.focus({preventScroll:true});
}

function studentChoice(index,text,kind){
 const story=kind==='story';
 const action=story?'data-story-choice':kind==='dialogue'?'data-l101-talkchoice':'data-choice';
 return `<button type="button" class="${story?'l101-story-choice':'choice'}" ${action}="${index}">
  <span class="student-choice-key" aria-hidden="true">${String.fromCharCode(65+index)}</span><span>${h(text)}</span>
 </button>`;
}

function characterDialogueMarkup(d){
 const characters=d.scenario.characters||[];
 if(!characters.length)return '';
 const active=dialogueCharacter,rows=d.dialogue||[];
 const buttons=characters.map((ch,i)=>{
  const complete=rows.some(turn=>turn.character_index===i&&turn.next_turn===-1);
  return `<button type="button" class="l101-actor-btn ${active===i?'on':''}" data-l101-character="${i}" aria-pressed="${active===i}">${h(ch.name)}${complete?' ✓':''}</button>`;
 }).join('');
 let conversation='';
 if(active>=0&&characters[active]){
  const ch=characters[active],steps=rows.filter(step=>step.character_index===active);
  const turn=steps.length?steps.at(-1).next_turn:0;
  let previousTurn=0;
  const log=steps.map(step=>{
   const opening=ch.turns?.[step.turn_index??previousTurn]?.prompt;
   previousTurn=step.next_turn;
   return (opening?studentMessage(ch.name,opening,{speaker:ch.name}):'')
    +studentMessage('You',step.chosen_text,{outgoing:true})
    +studentMessage(ch.name,step.reply_text,{speaker:ch.name})
    +(step.coaching_tip?`<p class="student-coaching"><b>Coaching insight</b> ${h(step.coaching_tip)}</p>`:'');
  }).join('');
  const current=ch.turns?.[turn];
  let prompt='';
  if(turn===-1){
   const trust=steps.reduce((sum,step)=>sum+Number(step.delta||0),0);
   prompt=`<p class="l101-ended"><b>Conversation completed.</b> Relationship indicator: ${trust>0?'Improved':trust<0?'Under strain':'Unchanged'}.</p>`;
  }else if(current){
   prompt=`<h3>How will you respond?</h3>
    <div class="student-choices">${(current.options||[]).map((o,i)=>studentChoice(i,o.text,'dialogue')).join('')}</div>`;
  }
  const key=`character:${active}`;
  conversation=`<div class="student-scene-frame student-character-frame" aria-label="Conversation with ${h(ch.name)}" data-student-scene="${h(key+':'+steps.length)}">
   ${studentScenePortrait({speaker:ch.name,scenarioId:d.scenario.id,setting:ch.role||'Team member'})}
   <div class="student-exchange">
    ${studentExchangeHeading(ch.name)}
    ${studentTranscript(key,log+(current?`<div data-student-opening>${studentMessage(ch.name,current.prompt,{speaker:ch.name})}</div>`:''))}
    <div class="l101-story-prompt student-response-controls">${prompt}</div>
   </div>
  </div>`;
 }
 return `<section class="l101-dialogue-panel"><h3>Interactive character conversations</h3>
  <p class="student-draft-tip">Choose a character to practice a conversation and see how they respond.</p>
  <div class="l101-actors" role="group" aria-label="Characters to speak with">${buttons}</div>${conversation}
 </section>`;
}
function dialogueChoose(button){
 const character=dialogueCharacter,option=Number(button.dataset.l101Talkchoice);
 const person=studentData.scenario.characters[character];
 const steps=(studentData.dialogue||[]).filter(r=>r.character_index===character);
 const turn=steps.at(-1)?.next_turn??0;
 const choice=person?.turns?.[turn]?.options?.[option];
 if(!choice)return;
 return playStudentResponse(button,{
  text:choice.text,speaker:person.name,
  save:token=>db.rpc('l101_choose_dialogue',{p_token:token,p_character_index:character,p_turn_index:turn,p_option_index:option}),
  readReply:d=>{
   const answer=(d.dialogue||[]).filter(r=>r.character_index===character)[steps.length];
   return {text:answer?.reply_text,coaching:answer?.coaching_tip,nextLabel:answer?.next_turn>=0?'Continue conversation':''};
  }
 });
}
function recoveryForm(d,index){
 var saved=(d.recovery_plans||[]).find(function(r){return r.observation_index===index}),moment=d.scenario.moments[index]||{};
 return '<div class="l101-recovery"><h3>Recovery opportunity</h3><p>'+h(moment.recoveryPrompt||'How would you repair this situation, and what will you do to verify progress?')+'</p><label>Your follow-up plan<textarea id="student-recovery-plan" maxlength="4000" placeholder="Describe a specific change, who you would speak to, and how you will verify improvement.">'+h(saved&&saved.plan||'')+'</textarea></label><div class="row" style="margin-top:10px"><button type="button" class="btn ghost" id="student-save-recovery">Save recovery plan</button>'+(saved?'<span class="small ok">Saved</span>':'')+'</div></div>';
}
async function saveRecoveryPlan(){
 try{
  var text=val('student-recovery-plan').trim();if(text.length<3){flash('Write a specific recovery plan.',true);return}
  var r=await db.rpc('l101_save_recovery',{p_token:studentToken,p_index:scenarioIndex,p_plan:text});if(r.error)throw r.error;
  clearStudentDraft('student-recovery-plan');flash('Recovery plan saved online.');await studentRefresh(false);
 }catch(e){error(e)}
}


// Photo-cast asset manifest: characters keep consistent identities across the journey.
// URLs are activated only after an image successfully loads. Broken/missing images
// fall back to the named scenario portrait and the original workplace backgrounds.
var L101_DEADLINE_ASSETS='/assets/leadership-101/deadline-team/';
var L101_DEADLINE_SCENES={
 opening:'standup', 'private-discussion':'coaching','unresolved-delay':'standup',
 'public-shutdown':'standup','repair-conversation':'coaching','shared-plan':'planning',
 'ambiguous-ownership':'planning','strained-trust':'coaching','critical-decision':'briefing',
 'coordinated-response':'planning','difficult-escalation':'briefing','fallout-recovery':'standup',
 'ending-strong':'planning','ending-fragile':'coaching','ending-damaged':'briefing'
};
var L101_DEADLINE_CAST={
 malik:{name:'Malik Thompson',skin:'#865642',hair:'#252a34',outfit:'#a6c9e7',hairstyle:'Short',presentation:'Masculine',clothing:'Business casual',beard:'Short beard'},
 hannah:{name:'Hannah Lee',skin:'#f3d5b8',hair:'#302923',outfit:'#ad8dc5',hairstyle:'Bun',presentation:'Feminine',clothing:'Blouse',beard:'None'},
 nora:{name:'Nora Patel',skin:'#ac7557',hair:'#252a34',outfit:'#6b705e',hairstyle:'Long',presentation:'Feminine',clothing:'Blazer',beard:'None'},
 cameron:{name:'Cameron Brooks',skin:'#e9b991',hair:'#8d9296',outfit:'#3e4857',hairstyle:'Short',presentation:'Masculine',clothing:'Blazer',beard:'None'}
};
var L101_CONFLICT_ASSETS='/assets/leadership-101/conflict-crossroads/';
var L101_CONFLICT_SCENES={
 opening:'conflict','private-discussion':'coaching','unresolved-delay':'conflict',
 'public-shutdown':'conflict','repair-conversation':'coaching','shared-plan':'planning',
 'ambiguous-ownership':'planning','strained-trust':'conflict','critical-decision':'briefing',
 'coordinated-response':'planning','difficult-escalation':'briefing','fallout-recovery':'conflict',
 'ending-strong':'planning','ending-fragile':'coaching','ending-damaged':'conflict'
};
var L101_CONFLICT_CAST={
 sofia:{name:'Sofia Martinez',skin:'#d5a079',hair:'#302923',outfit:'#4d6a96',hairstyle:'Bob',presentation:'Feminine',clothing:'Blazer',beard:'None'},
 daniel:{name:'Daniel Park',skin:'#e9b991',hair:'#252a34',outfit:'#3e4857',hairstyle:'Short',presentation:'Masculine',clothing:'Blazer',beard:'None'},
 rae:{name:'Rae Johnson',skin:'#865642',hair:'#302923',outfit:'#427c89',hairstyle:'Curly',presentation:'Feminine',clothing:'Blazer',beard:'None'},
 morgan:{name:'Morgan Ellis',skin:'#f3d5b8',hair:'#b18a66',outfit:'#3e4857',hairstyle:'Bob',presentation:'Feminine',clothing:'Blazer',beard:'None'}
};
var L101_PHOTO_CONFIGS={
 'l101-02':{root:L101_DEADLINE_ASSETS,scenes:L101_DEADLINE_SCENES,cast:L101_DEADLINE_CAST},
 'l101-03':{root:L101_CONFLICT_ASSETS,scenes:L101_CONFLICT_SCENES,cast:L101_CONFLICT_CAST}
};

function l101PhotoEmotion(tone){
 return ({tense:'frustrated',worried:'concerned',uncertain:'concerned',defensive:'defensive',
 firm:'defensive',urgent:'frustrated',exhausted:'disappointed',hopeful:'hopeful',
 focused:'thoughtful',reflective:'thoughtful',guarded:'defensive'})[tone]||'neutral';
}
function hydrateL101StoryPhotos(){
 app.querySelectorAll('img[data-l101-photo]').forEach(function(photo){
  var ready=function(){photo.classList.add('l101-photo-ready')};
  if(photo.complete&&photo.naturalWidth){ready();return}
  photo.addEventListener('load',ready,{once:true});
  photo.addEventListener('error',function(){photo.remove()},{once:true});
 });
 var stage=app.querySelector('[data-l101-photo-scene]');
 if(!stage)return;
 var url=stage.getAttribute('data-l101-photo-scene');
 if(!Object.values(L101_PHOTO_CONFIGS).some(function(cfg){return url.startsWith(cfg.root+'scenes/')})||!/\.webp$/.test(url))return;
 var picture=new Image();
 picture.onload=function(){
  if(!stage.isConnected)return;
  stage.style.backgroundImage='linear-gradient(150deg,#142d4140,#142d4188),url("'+url+'")';
  stage.classList.add('l101-stage-photo-loaded');
 };
 picture.src=url;
}

function storyPortrait(speaker,tone,scenarioId){
 const name=String(speaker).trim().toLowerCase(),key=name.split(' ')[0],cfg=L101_PHOTO_CONFIGS[scenarioId];
 let mood=l101PhotoEmotion(tone);
 if(scenarioId==='l101-03'&&mood==='disappointed')mood='skeptical';
 const matched=cfg&&Object.hasOwn(cfg.cast,key)&&cfg.cast[key].name.toLowerCase()===name;
 const path=matched?cfg.root+'portraits/'+key+'-'+mood+'.webp':'';
 const photo=path?`<img class="l101-photo-expression" data-l101-photo src="${path}" alt="${h(speaker)}" decoding="async">`:'';
 return `<div class="l101-story-avatar${photo?' l101-avatar-photoreal':''}">
  ${scenarioCastPortrait(speaker,'student-scene-face',scenarioId)}${photo}
 </div>`;
}

function storyOpening(node,inject,ended){
 const speaker=node.speaker||'Narrator';
 return {
  speaker,
  label:ended?'Outcome':inject?'Instructor update':hasStudentSpeaker(speaker)?speaker:'Scene',
  text:node.text
 };
}
function storyExperienceMarkup(d){
 var st=d.story||{},n=st.node||{},history=st.history||[],ended=!!st.finished,choices=n.choices||[];
 var scene=String(n.scene||'meeting').replace(/[^a-z0-9-]/g,''),backgrounds={
 meeting:'/assets/leadership-101/ethics/executive-review.jpg',
 office:'/assets/leadership-101/ethics/people-trust-suite.jpg',
 hallway:'/assets/leadership-escape/fractured-team.webp',
 corridor:'/assets/leadership-escape/fractured-team.webp',
 planning:'/assets/leadership-escape/style-switch.webp',
 conflict:'/assets/leadership-escape/managing-conflict.webp',
 crisis:'/assets/leadership-escape/fractured-team.webp',
 executive:'/assets/leadership-101/ethics/executive-review.jpg'
 };
 // Phase 5: reuse topic-specific site artwork across opening/conflict, conversation and planning scenes.
 var scenarioArtwork={
 "l101-02": [
  "/assets/leadership-101/obstacles/bottleneck-office.avif",
  "/assets/leadership-101/ethics/people-trust-suite.jpg",
  "/assets/leadership-escape/style-switch.webp"
 ],
 "l101-03": [
  "/assets/leadership-escape/managing-conflict.webp",
  "/assets/leadership-escape/four-styles.webp",
  "/assets/leadership-escape/style-switch.webp"
 ],
 "l101-04": [
  "/assets/leadership-escape/fractured-team.webp",
  "/assets/leadership-101/ethics/people-trust-suite.jpg",
  "/assets/leadership-escape/style-switch.webp"
 ],
 "l101-05": [
  "/assets/leadership-101/ethics/executive-review.jpg",
  "/assets/leadership-101/ethics/people-trust-suite.jpg",
  "/assets/leadership-escape/style-switch.webp"
 ],
 "l101-06": [
  "/assets/leadership-101/ethics/records-office.jpg",
  "/assets/leadership-101/ethics/people-trust-suite.jpg",
  "/assets/leadership-101/ethics/executive-review.jpg"
 ],
 "l101-07": [
  "/assets/leadership-escape/style-switch.webp",
  "/assets/leadership-101/ethics/people-trust-suite.jpg",
  "/assets/leadership-escape/four-styles.webp"
 ],
 "l101-08": [
  "/assets/leadership-101/destructive/pressure-office.avif",
  "/assets/leadership-101/destructive/silence-suite.avif",
  "/assets/leadership-101/destructive/accountability-review.avif"
 ],
 "l101-09": [
  "/assets/leadership-101/obstacles/friction-zone.avif",
  "/assets/leadership-101/obstacles/bottleneck-office.avif",
  "/assets/leadership-101/obstacles/breakthrough-chamber.avif"
 ]
};
 var scenarioId=String(d.scenario&&d.scenario.id||''),sceneId=String(st.node_id||'').replace(/[^a-z0-9-]/g,''),photoConfig=L101_PHOTO_CONFIGS[scenarioId],photoScene=photoConfig?photoConfig.scenes[sceneId]:null;
 var themedImages=scenarioArtwork[scenarioId],sceneImageIndex=/^(office|hallway|corridor)$/.test(scene)?1:/^(planning|executive|meeting)$/.test(scene)?2:0;
 var bg=themedImages?themedImages[sceneImageIndex]:backgrounds[scene]||backgrounds.meeting,trust=Number(st.trust||0),pressure=Number(st.pressure||0);
 var trustLabel=trust>=6?'Growing confidence':trust>=0?'Cautious confidence':'Trust under strain';
 var pressureLabel=pressure>=7?'High operational pressure':pressure>=2?'Pressure increasing':'Pressure manageable';
 const speaker=n.speaker||'Narrator';
 const portrait=studentScenePortrait({
  speaker,tone:n.tone,scenarioId,setting:`Act ${n.act||1} · ${n.setting||'Leadership situation'}`,background:bg,
  photo:photoScene?photoConfig.root+'scenes/'+photoScene+'.webp':''
 });
 const opening=storyOpening(n,st.is_inject,ended);
 studentStoryPrompts.set(history.length,opening);
 const transcript=history.map((event,index)=>{
  const origin=studentStoryPrompts.get(index);
  const actor=origin?.speaker||'';
  return (origin?.text?studentMessage(origin.label,origin.text,{speaker:actor}):'')
   +studentMessage('You',event.choice,{outgoing:true})
   +(event.reaction?studentMessage(hasStudentSpeaker(actor)?actor+' · Reaction':'Scenario reaction',event.reaction,{speaker:actor}):'');
 }).join('');
 const prompt=ended?`<div class="l101-story-prompt student-response-controls"><h3>Reflect on your leadership journey</h3>
  <p>${h(n.reflection||'Which decision would you revisit, and why?')}</p>
  <button type="button" class="btn gold" id="story-report-button">Open your leadership report</button>
 </div>`:`<div class="l101-story-prompt student-response-controls">
  <h3>${h(n.prompt||'What will you do next?')}</h3>
  <div class="l101-story-choices student-choices">${choices.map((o,i)=>studentChoice(i,o.text,'story')).join('')}</div>
 </div>`;
 const review=history.length?`<details class="l101-story-history" data-student-detail="journey">
  <summary>Review your journey (${history.length} ${history.length===1?'decision':'decisions'})</summary>
  <div class="l101-story-history-items">${history.map((event,i)=>`<div class="l101-story-event">
   <div class="small muted">${i+1}. ${event.is_inject?'Instructor challenge':'Story decision'}</div>
   <b>${h(event.choice)}</b><p><b>Consequence:</b> ${h(event.reaction)}</p>
   ${event.coaching?`<p><b>Leadership insight:</b> ${h(event.coaching)}</p>`:''}
  </div>`).join('')}</div>
 </details>`:'';
 const sceneKey=[scenarioId,'story',st.node_id,st.inject_id,history.length,ended].join(':');
 const storyProgress=ended?100:Math.max(7,Math.min(88,Math.round(((Number(n.act||1)-1)/3)*100+8)));
 return `<section class="l101-story-shell" aria-label="Interactive story journey">
  <div class="student-story-status">
   <div class="student-progress"><span class="student-progress-label">${ended?'Story complete':'Story progress'}</span>
    <div class="track" role="progressbar" aria-label="Story progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${storyProgress}"><i style="width:${storyProgress}%"></i></div>
   </div>
   <div class="l101-meters"><span>${h(trustLabel)}</span><span>${h(pressureLabel)}</span></div>
  </div>
  <div class="student-scene-frame" data-student-scene="${h(sceneKey)}">${portrait}
   <div class="student-exchange">
    ${st.is_inject?'<p class="student-eyebrow">Live instructor challenge</p>':ended?'<p class="student-eyebrow">Your story ending</p>':''}
    ${studentExchangeHeading(n.title||st.title)}
    ${studentTranscript('story:'+scenarioId,transcript+`<div data-student-opening>${studentMessage(opening.label,opening.text,{speaker})}</div>`)}
    ${prompt}
   </div>
  </div>${review}
 </section>`;
}

function studentScenePortrait({speaker,tone,scenarioId,setting,background='',photo=''}){
 const hasSpeaker=hasStudentSpeaker(speaker);
 return `<div class="l101-stage student-scene-portrait${hasSpeaker?' has-character':''}" data-student-speaker="${h(speaker||'Narrator')}"${photo?` data-l101-photo-scene="${h(photo)}"`:''}${background?` style="background-image:linear-gradient(150deg,#142d4140,#142d4188),url('${h(background)}')"`:''}>
  ${hasSpeaker?storyPortrait(speaker,tone,scenarioId):''}
  <p class="student-scene-meta">${h(setting)}</p>
  <div class="student-speaker"><span>${hasSpeaker?'Speaking with':'Narration'}</span><strong>${h(speaker||'Narrator')}</strong></div>
 </div>`;
}

function checkpointMarkup(d,m,r,total){
 if(!m)return `<section class="panel">
  <p class="student-eyebrow">Scenario complete</p><h2 class="student-display">Review your decisions</h2>
  <p class="muted">Reflect on what you learned and save your report.</p>
  <button type="button" class="btn gold" id="student-report-finish">View my report</button>
 </section>`;
 const speaker=m.trainee||'Team member';
 const key=`checkpoint:${d.scenario.id}:${scenarioIndex}`;
 const portrait=studentScenePortrait({speaker,tone:m.tone,scenarioId:d.scenario.id,setting:`Observation ${scenarioIndex+1} of ${total}`});
 const transcript=`<div data-student-opening>${studentMessage('Observed behavior',m.behavior,{speaker})}</div>
  ${r?studentMessage('You',r.submitted_text,{outgoing:true}):''}
  ${r?.rating?studentMessage(speaker+' · Reaction',checkpointReaction(r),{speaker}):''}`;
 let response='';
 if(!r){
  response=`<div class="l101-story-prompt"><h3>${h(m.question)}</h3>
   <div class="student-choices">${(m.options||[]).map((o,i)=>studentChoice(i,o.action,'checkpoint')).join('')}</div>
   <div class="student-write"><label>Or write your own leadership response
    <textarea id="student-written" placeholder="What would you actually say or do? Your observer will evaluate this response."></textarea></label>
    <button type="button" class="btn gold" id="student-submit-written">Submit original response</button>
   </div>
  </div>`;
 }else if(!r.rating){
  response=`<div class="pending student-evaluation" role="status"><b>Awaiting observer feedback</b>
   <p>Your instructor will review your response. Feedback appears here when it is ready.</p>
  </div>`;
 }else{
  const consequence=r.consequence||{};
  response=`${consequence.signal?`<p class="student-coaching"><b>What changed</b> ${h(consequence.signal)}</p>`:''}
   ${consequence.lesson?`<p class="student-coaching"><b>Leadership insight</b> ${h(consequence.lesson)}</p>`:''}
   <div class="response student-evaluation"><b>Observer evaluation: ${h(r.rating.toUpperCase())}</b>
    <p>${h(r.observer_comment||'Practice feedback from prepared choice')}</p>
   </div>
   ${r.rubric&&Object.keys(r.rubric).length?`<div class="l101-rubric-results"><b>Leadership competencies</b>
    <p>${Object.entries(r.rubric).map(([name,value])=>h(name)+': '+h(value)).join(' · ')}</p></div>`:''}
   ${r.rating!=='positive'?recoveryForm(d,scenarioIndex):''}
   <div class="row student-write"><button type="button" class="btn gold" id="student-next">${scenarioIndex===total-1?'Finish Scenario':'Next Observation'}</button></div>`;
 }
 return `<section class="student-scene-frame" data-student-scene="${h(key)}">${portrait}
  <div class="student-exchange">
   ${studentExchangeHeading(m.title||'Leadership decision')}
   ${m.context?`<p class="student-context">${h(m.context)}</p>`:''}
   ${studentTranscript(key,transcript)}
   <div class="student-response-controls">
    ${r?`<p class="student-context student-write">${h(m.question)}</p>`:''}
    ${response}
   </div>
  </div>
 </section>`;
}

function checkpointReaction(response){
 return response.consequence?.reaction||(response.rating==='positive'?'The team member is becoming more receptive.':
  response.rating==='neutral'?'The team member is still uncertain.':'The problem remains unresolved and requires follow-up.');
}

function storyChoose(button){
 const st=studentData?.story,option=Number(button.dataset.storyChoice);
 const choice=st?.available&&st.node?.choices?.[option];
 if(!choice)return;
 const speaker=st.node.speaker,step=(st.history||[]).length;
 return playStudentResponse(button,{
  text:choice.text,speaker,
  save:token=>db.rpc('l101_story_choose',{p_token:token,p_node:st.node_id,p_choice:option,p_inject:st.is_inject?st.inject_id:null}),
  readReply:d=>{
   const event=d.story?.history?.[step];
   return {
    label:hasStudentSpeaker(speaker)?speaker+' · Reaction':'Scenario reaction',
    text:event?.reaction,coaching:event?.coaching,
    nextLabel:d.story?.finished?'See your story ending':'Continue conversation'
   };
  }
 });
}

function studentMessages(d){
 const messages=d.messages||[];
 return `<section class="panel" aria-labelledby="student-messages-title">
  <h2 id="student-messages-title">Instructor Messages</h2>
  <div class="l101-chat-history" id="student-chat-history" role="log" aria-label="Messages with instructor" tabindex="0">
   ${messages.length?messages.map(msg=>`<div class="l101-chat-message ${msg.sender_kind==='student'?'student':'instructor'}">
    <div class="l101-chat-by">${msg.sender_kind==='student'?'You':'Instructor'}${Number.isInteger(msg.observation_index)?' · Observation '+(msg.observation_index+1):''}</div>
    <p>${h(msg.content)}</p><div class="small muted">${h(notificationTime(msg.created_at))}</div>
   </div>`).join(''):'<p class="muted small">Ask a question or request help from your instructor.</p>'}
  </div>
  <label class="student-write">Your message<textarea id="student-help-note" rows="3" maxlength="1500" placeholder="Write your question or reply…"></textarea></label>
  <button type="button" class="btn ghost student-write" id="student-help-request">Send message to instructor</button>
 </section>`;
}

function studentSupport(d,graded,total){
 const name=d.participant.name||'Student';
 const characters=d.scenario.characters||[];
 const injects=(d.injects||[]).map(i=>`<div class="notice"><b>${h(i.title)}</b><p>${h(i.description)}</p></div>`).join('');
 return `<aside class="student-support" aria-label="Classroom support">
  <section class="panel" aria-label="Your classroom progress">
   <div class="student-participant">${labLearnerPortrait('student-participant-portrait')}
    <div class="student-participant-name"><strong>${h(name)}</strong><p>${h(d.class.title)}</p></div>
   </div>
   <div class="student-progress">
    <span class="student-progress-label">${graded} of ${total} checkpoints evaluated</span>
    <div class="track" aria-hidden="true"><i style="width:${Math.round(100*graded/Math.max(1,total))}%"></i></div>
   </div>
   <button type="button" class="btn ghost" id="student-leave">Leave this device</button>
  </section>
  ${studentMessages(d)}
  <section class="panel" aria-label="Live scenario updates"><h2>Live scenario updates</h2>
   ${injects||'<p class="small muted">No new challenges have been released yet.</p>'}
  </section>
  ${characters.length?`<details class="panel" data-student-detail="characters"><summary><strong>Characters (${characters.length})</strong></summary>
   ${characters.map(c=>`<div class="student-cast-member student-write">${scenarioCastPortrait(c.name,'student-message-face')}
    <div><b>${h(c.name)}</b><div class="small muted">${h(c.role)}</div><p class="small">${h(c.publicInfo||'')}</p></div>
   </div>`).join('')}
  </details>`:''}
 </aside>`;
}

function bindStudentSessionActions(){
 document.getElementById('student-help-request').onclick=sendStudentHelpRequest;
 document.getElementById('student-leave').onclick=function(){
  clearAllStudentDrafts();
  studentToken='';studentData=null;studentTurn=null;studentStoryPrompts.clear();studentReportOpen=false;dialogueCharacter=-1;storyMode='story';
  localStorage.removeItem('l101_live_token');joinScreen();
 };
}

function nearThreadEnd(thread){return thread.scrollHeight-thread.scrollTop-thread.clientHeight<24}

function renderStudentMarkup(markup,support=null){
 const root=support||app;
 const focused=root.contains(document.activeElement)?document.activeElement:null;
 const selection=focused&&typeof focused.selectionStart==='number'?[focused.selectionStart,focused.selectionEnd]:null;
 const openDetails=new Set(Array.from(root.querySelectorAll('[data-student-detail][open]'),el=>el.dataset.studentDetail));
 const priorThreads=new Map(Array.from(root.querySelectorAll('[data-student-thread],#student-chat-history'),thread=>[
  thread.dataset.studentThread||thread.id,
  {top:thread.scrollTop,nearEnd:nearThreadEnd(thread),scene:thread.closest('[data-student-scene]')?.dataset.studentScene,
   speaker:thread.closest('[data-student-scene]')?.querySelector('[data-student-speaker]')?.dataset.studentSpeaker}
 ]));
 if(support)support.outerHTML=markup;
 else app.innerHTML=markup;
 const rendered=support?app.querySelector('.student-support'):app;
 rendered.querySelectorAll('[data-student-detail]').forEach(el=>{el.open=openDetails.has(el.dataset.studentDetail)});
 rendered.querySelectorAll('[data-student-thread],#student-chat-history').forEach(thread=>{
  const prior=priorThreads.get(thread.dataset.studentThread||thread.id);
  const scene=thread.closest('[data-student-scene]');
  const advanced=scene&&scene.dataset.studentScene!==prior?.scene;
  if(advanced){
   scene.classList.add('student-opening');
   thread.querySelector('[data-student-opening]')?.classList.add('student-reveal-prompt');
   const portrait=scene.querySelector('[data-student-speaker]');
   if(portrait?.dataset.studentSpeaker!==prior?.speaker)portrait?.querySelector('.l101-story-avatar')?.classList.add('student-face-enter');
  }
  if(advanced&&prior){
   thread.scrollTop=prior.top;
   requestAnimationFrame(()=>{if(thread.isConnected)scrollStudentTranscript(thread,true)});
  }else if(!prior||prior.nearEnd)scrollStudentTranscript(thread);
  else thread.scrollTop=prior.top;
 });
 return ()=>{
  const replacement=focused?.id&&document.getElementById(focused.id);
  if(!replacement||replacement.disabled)return;
  replacement.focus({preventScroll:true});
  if(selection)replacement.setSelectionRange(...selection);
 };
}

function updateStudentSupport(){
 const support=app.querySelector('.student-support');
 if(!support)return;
 const d=studentData;
 const restoreFocus=renderStudentMarkup(studentSupport(d,progress(d),(d.scenario.moments||[]).length),support);
 bindStudentSessionActions();
 restoreStudentDrafts();
 restoreFocus();
}

function studentRender(){
 if(!studentToken){joinScreen();return}
 if(!studentData){busy('Loading class…');return}
 const d=studentData;
 if(d.class?.assignment_pending){
  renderStudentMarkup(`<div class="student-waiting-grid"><section class="panel">
   <p class="student-eyebrow">${h(d.class.title)}</p><h1>Welcome, ${h(d.participant?.name||'leader')}</h1>
   <div class="l101-waiting-scene" role="status"><strong>Your instructor is preparing your scenario.</strong>
    <p>Keep this screen open. The case will appear after your instructor assigns it.</p></div>
   <button type="button" class="btn ghost" id="student-leave">Leave this device</button></section>
   ${studentMessages(d)}
  </div>`);
  bindStudentSessionActions();restoreStudentDrafts();return;
 }
 const total=(d.scenario.moments||[]).length,graded=progress(d);
 const hasStory=!!d.story?.available,storyActive=hasStory&&storyMode==='story';
 if(scenarioIndex>=total)scenarioIndex=total;
 const m=scenarioMoment(d,scenarioIndex),r=(d.responses||[]).find(x=>x.observation_index===scenarioIndex);
 const modes=hasStory?`<div class="l101-mode-switch" role="group" aria-label="Scenario activity">
  <button type="button" data-l101-mode="story" aria-pressed="${storyActive}" class="${storyActive?'active':''}">Interactive Story Journey</button>
  <button type="button" data-l101-mode="checkpoints" aria-pressed="${!storyActive}" class="${!storyActive?'active':''}">Original Decision Checkpoints</button>
 </div>`:'';
 const restoreFocus=renderStudentMarkup(`<div class="student-shell"><div class="student-heading">
  <div><p class="student-eyebrow">${h(d.class.title||'Leadership 101')}</p>
   <h1>${h(d.scenario.title)}</h1><p>${h(d.scenario.subtitle||d.scenario.description)}</p></div>
  <div class="row">${studentPortraitPicker()}<button type="button" class="btn ghost" id="student-ask-top">Message Instructor</button>
   <button type="button" class="btn ghost" id="student-report">My Leadership Report</button></div>
 </div><div class="student-layout">
  <section class="student-main" aria-label="Your assigned scenario">
   <div class="student-scenario-tools${hasStory?' has-modes':''}">
    <details class="l101-brief" data-student-detail="brief"><summary>Scenario briefing &amp; leadership mission</summary>
     <p>${h(d.scenario.briefing||d.scenario.description||'')}</p>
     <p><b>Your mission</b> ${h(d.scenario.mission||'Practice leadership behaviors through the situation.')}</p>
     ${storyActive&&d.story.synopsis?`<p>${h(d.story.synopsis)}</p>`:''}
    </details>${modes}
   </div>
   ${storyActive?storyExperienceMarkup(d):checkpointMarkup(d,m,r,total)+characterDialogueMarkup(d)}
  </section>
  ${studentSupport(d,graded,total)}
 </div></div>`);
 hydrateL101StoryPhotos();
 bindStudentPortraitPicker();
 app.querySelectorAll('[data-story-choice]').forEach(b=>{b.onclick=()=>storyChoose(b)});
 app.querySelectorAll('[data-l101-mode]').forEach(b=>{b.onclick=()=>{studentTurn=null;storyMode=b.dataset.l101Mode;studentRender();app.querySelector('[data-l101-mode="'+storyMode+'"]').focus()}});
 app.querySelectorAll('[data-choice]').forEach(b=>{b.onclick=()=>submit(b,scenarioIndex,null,Number(b.dataset.choice))});
 const submitBtn=document.getElementById('student-submit-written');
 if(submitBtn)submitBtn.onclick=()=>submit(submitBtn,scenarioIndex,val('student-written'),null);
 const next=document.getElementById('student-next');
 if(next)next.onclick=()=>{scenarioIndex++;studentRender()};
 for(const id of ['student-report','student-report-finish','story-report-button']){
  const report=document.getElementById(id);if(report)report.onclick=studentReport;
 }
 app.querySelectorAll('[data-l101-character]').forEach(b=>{b.onclick=()=>{studentTurn=null;dialogueCharacter=Number(b.dataset.l101Character);studentRender();app.querySelector('[data-l101-character="'+dialogueCharacter+'"]').focus()}});
 app.querySelectorAll('[data-l101-talkchoice]').forEach(b=>{b.onclick=()=>dialogueChoose(b)});
 const recovery=document.getElementById('student-save-recovery');
 if(recovery)recovery.onclick=saveRecoveryPlan;
 document.getElementById('student-ask-top').onclick=()=>{
  const note=document.getElementById('student-help-note');
  if(!note)return;
  note.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
  note.focus({preventScroll:true});
 };
 bindStudentSessionActions();restoreStudentDrafts();restoreFocus();
}
function submit(button,index,text,choice){
 const moment=scenarioMoment(studentData,index);
 const written=choice==null;
 if(written&&!text?.trim()){
  flash('Write your leadership response before submitting.',true);
  document.getElementById('student-written')?.focus();
  return;
 }
 const selected=written?text:moment?.options?.[choice]?.action;
 if(!selected)return;
 const speaker=moment.trainee||'Team member';
 return playStudentResponse(button,{
  text:selected,speaker,
  save:async token=>{
   const result=await db.rpc('l101_submit',{p_token:token,p_index:index,p_text:text||'',p_option:choice});
   if(!result.error&&token===studentToken)clearStudentDraft('student-written');
   return result;
  },
  readReply:written?null:d=>{
   const response=(d.responses||[]).find(r=>r.observation_index===index);
   return {text:response?.rating?checkpointReaction(response):''};
  }
 });
}
async function sendStudentHelpRequest(){var btn=document.getElementById('student-help-request');try{var message=val('student-help-note').trim();if(!message){flash('Type a message before sending.',true);return}if(btn)btn.disabled=true;var step=studentData&&!studentData.class.assignment_pending&&scenarioIndex<(studentData.scenario.moments||[]).length?scenarioIndex:null;var r=await db.rpc('l101_send_message',{p_token:studentToken,p_message:message,p_index:step});if(r.error)throw r.error;clearStudentDraft('student-help-note');flash('Message sent. Your instructor can reply in this thread.');await studentRefresh(false)}catch(e){error(e)}finally{if(btn)btn.disabled=false}}
function studentReport(){var d=studentData;if(!d)return;studentTurn=null;studentReportOpen=true;app.innerHTML='<div class="student-report-layout"><div class="panel no-print"><div class="spread"><h2 class="student-display">My Leadership Report</h2><div class="row"><button class="btn gold" id="print-student">Print / Save PDF</button><button class="btn" id="json-student">Export JSON</button><button class="btn ghost" id="back-student">Back to scenario</button></div></div><p>Participant: <b>'+h(d.participant.name)+'</b></p><label>Final reflection<textarea id="student-reflection" placeholder="What did you learn? What would you do differently next time?">'+h(d.participant.reflection||'')+'</textarea></label><div class="row" style="margin-top:12px"><button class="btn primary" id="save-reflection">Save Reflection</button></div></div><div class="panel">'+sessionReport(d)+'</div></div>';
document.getElementById('print-student').onclick=function(){setPrint(d);window.print()};
document.getElementById('json-student').onclick=function(){download('Leadership101-'+d.participant.name.trim().replace(/\W+/g,'-')+'.json',d)};
document.getElementById('back-student').onclick=function(){studentReportOpen=false;studentRender()};
document.getElementById('save-reflection').onclick=async function(){try{var t=val('student-reflection');var r=await db.rpc('l101_reflect',{p_token:studentToken,p_text:t});if(r.error)throw r.error;studentData.participant.reflection=t;clearStudentDraft('student-reflection');flash('Reflection saved online');studentReport()}catch(e){error(e)}};
restoreStudentDrafts();}
async function instructorLoad(){
 busy('Checking instructor access…');
 try{
  const auth=await db.auth.getUser(),user=auth.data?.user;
  if(page!=='instructor')return;
  if(auth.error||!user){instructorLogin();return;}
  const access=await db.from('l101_live_instructors').select('user_id').eq('user_id',user.id).maybeSingle();
  if(page!=='instructor')return;
  if(access.error)throw access.error;
  if(!access.data){instructorLogin('This account is not authorized as an instructor.');return;}
  instructorUser=user;
  startNotificationSubscription();
  await instructorRefresh();
  await loadInstructorNotifications(false);
 }catch(e){if(page==='instructor'){error(e);instructorLogin()}}
}

function instructorLogin(message){
 instructorUser=null;
 updateNotificationBell();
 app.innerHTML=`<form class="instructor-panel instructor-login" id="instructor-login">
  <h1>Instructor sign in</h1>
  <p>${h(message||'Use your approved Mayne Leadership instructor account.')}</p>
  <label>Email<input type="email" id="login-email" autocomplete="username" required></label>
  <label>Password<input type="password" id="login-password" autocomplete="current-password" required></label>
  <button type="submit" class="btn primary" id="login-go">Sign in</button>
 </form>`;
 document.getElementById('instructor-login').onsubmit=async event=>{
  event.preventDefault();
  const button=document.getElementById('login-go');
  if(button.disabled)return;
  button.disabled=true;
  try{
   const result=await db.auth.signInWithPassword({email:val('login-email'),password:val('login-password')});
   if(result.error)throw result.error;
   if(page==='instructor')await instructorLoad();
  }catch(e){error(e)}finally{if(button.isConnected)button.disabled=false}
 };
}

function startNotificationSubscription(){
 if(!db||!instructorUser||page!=='instructor')return;
 var uid=instructorUser.id;
 if(notificationsChannel&&notificationsChannelOwner===uid)return;
 stopNotificationSubscription();
 try{
  notificationsChannelOwner=uid;
  notificationsChannel=db.channel('l101-instructor-alerts-'+uid).on('postgres_changes',{
    event:'*',schema:'public',table:'l101_live_notifications',filter:'instructor_id=eq.'+uid
  },function(){loadInstructorNotifications(true)}).subscribe();
 }catch(e){notificationsChannel=null;notificationsChannelOwner=''}
}
function stopNotificationSubscription(){
 if(notificationsChannel&&db)db.removeChannel(notificationsChannel);
 notificationsChannel=null;notificationsChannelOwner='';
}

function isTyping(){var el=document.activeElement;return !!(el&&/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))}
function setupNotificationUI(){
 var bell=document.getElementById('nc-bell'),shade=document.getElementById('nc-shade');
 if(bell)bell.onclick=function(){if(notificationsOpen)closeNotificationPanel();else openNotificationPanel()};
 if(shade)shade.onclick=closeNotificationPanel;
 document.addEventListener('keydown',function(event){
 if(!notificationsOpen)return;
 if(event.key==='Escape'){event.preventDefault();closeNotificationPanel();return}
 if(event.key!=='Tab')return;
 var drawer=document.getElementById('nc-drawer');
 if(!drawer)return;
 var focusable=Array.from(drawer.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href]')).filter(function(x){return x.getClientRects().length});
 if(!focusable.length)return;
 var first=focusable[0],last=focusable[focusable.length-1];
 if(event.shiftKey&&(document.activeElement===first||!drawer.contains(document.activeElement))){event.preventDefault();last.focus()}
 else if(!event.shiftKey&&(document.activeElement===last||!drawer.contains(document.activeElement))){event.preventDefault();first.focus()}
});
 updateNotificationBell();
}
function attentionCount(){var active=notificationRows.filter(function(n){return !n.resolved_at&&(n.kind==='needs_review'||n.kind==='help_request')});return active.filter(function(n){return n.kind==='needs_review'}).length+new Set(active.filter(function(n){return n.kind==='help_request'}).map(function(n){return n.participant_id})).size}
function unreadActivityCount(){return notificationRows.filter(function(n){return !n.read_at&&(n.kind==='scenario_complete'||n.kind==='story_complete')}).length}
function updateNotificationBell(){
 var visible=page==='instructor'&&!!instructorUser,bar=document.getElementById('nc-toolbar'),bell=document.getElementById('nc-bell'),count=document.getElementById('nc-count');
 if(bar)bar.classList.toggle('hidden',!visible);
 var waiting=attentionCount(),unread=unreadActivityCount();
 if(count)count.textContent=waiting+unread?String(Math.min(99,waiting+unread))+(waiting+unread>99?'+':''):'';
 if(bell){bell.setAttribute('aria-label','Instructor alerts: '+waiting+' require attention, '+unread+' new completion updates');bell.setAttribute('aria-expanded',String(notificationsOpen))}
}
function notificationPeople(n){return {student:n.participant&&n.participant.display_name||'Student',className:n.class&&n.class.title||'Classroom',scenario:scenarioTitleById(n.participant&&n.participant.assigned_scenario_id||n.class&&n.class.scenario_id)}}
function scenarioTitleById(id){var entry=scenarios.find(function(s){return s.id===id});return entry?entry.title:''}
function notificationSummary(n){var meta=notificationPeople(n);return meta.student+' · '+meta.className+(meta.scenario?' · '+meta.scenario:'')}
function notificationTime(value){return value?new Date(value).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):''}
async function loadInstructorNotifications(quiet){
 if(!db||!instructorUser||page!=='instructor'||notificationBusy)return;
 notificationBusy=true;
 try{
  var r=await db.from('l101_live_notifications').select('id,instructor_id,kind,title,detail,created_at,read_at,resolved_at,class_id,participant_id,response_id,class:l101_live_classes(title,code,scenario_id,scenario_snapshot,scenario_version),participant:l101_live_participants(display_name,assigned_scenario_id,assigned_scenario_snapshot)').eq('instructor_id',instructorUser.id).order('created_at',{ascending:false}).limit(200);
  if(r.error)throw r.error;
  var next=r.data||[],ids=next.filter(function(n){return n.kind==='needs_review'&&!n.resolved_at&&n.response_id}).map(function(n){return n.response_id}),lookup={},messagesByParticipant={};
  if(ids.length){
   var rr=await db.from('l101_live_responses').select('id,submitted_text,observation_index,rating,observer_comment').in('id',ids.slice(0,200));
   if(rr.error)throw rr.error;
   (rr.data||[]).forEach(function(x){lookup[x.id]=x});
  }
  var conversationParticipants=Array.from(new Set(next.filter(function(n){return n.kind==='help_request'}).map(function(n){return n.participant_id}))).slice(0,200);
  if(conversationParticipants.length){
   var mr=await db.from('l101_live_messages').select('id,participant_id,observation_index,sender_kind,content,created_at').in('participant_id',conversationParticipants).order('created_at',{ascending:true}).limit(1000);
   if(mr.error)throw mr.error;
   (mr.data||[]).forEach(function(m){(messagesByParticipant[m.participant_id]||(messagesByParticipant[m.participant_id]=[])).push(m)});
  }

  var fresh=next.filter(function(n){return !n.read_at&&!n.resolved_at||n.kind==='scenario_complete'&&!n.read_at}).filter(function(n){return !notifiedIds.has(n.id)});
  var shouldNotify=notificationsReady;
  next.forEach(function(n){notifiedIds.add(n.id)});
  notificationRows=next;notificationResponseRows=lookup;notificationMessageRows=messagesByParticipant;notificationsReady=true;
  if(shouldNotify&&fresh.length&&page==='instructor')fresh.slice().reverse().slice(-3).forEach(showIncomingNotification);
  updateNotificationBell();
  if(notificationsOpen&&!isTyping())renderNotificationPanel();
  var inboxCount=document.getElementById('instructor-inbox-count');
  if(inboxCount)inboxCount.textContent=attentionCount();
 }catch(e){if(!quiet)error(e)}finally{notificationBusy=false}
}
function notificationChime(){
 if(!soundEnabled)return;
 try{var Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;var ctx=new Audio(),o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(740,ctx.currentTime);o.frequency.setValueAtTime(910,ctx.currentTime+.12);g.gain.setValueAtTime(.055,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.3);o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.32);o.onended=function(){ctx.close()}}catch(e){}
}
function showIncomingNotification(n){
 var meta=notificationPeople(n);
 notificationChime();
 if(desktopEnabled&&'Notification' in window&&Notification.permission==='granted'&&document.visibilityState!=='visible'){
   try{var msg=new Notification(n.title,{body:notificationSummary(n),tag:n.id});msg.onclick=function(){window.focus();openNotificationPanel()}}catch(e){}
 }
 var area=document.getElementById('nc-toaststack');if(!area)return;
 var div=document.createElement('div');div.className='nc-toast';var title=document.createElement('strong');title.textContent=n.kind==='needs_review'?'Written response needs your rating':n.title;var detail=document.createElement('small');var pending=notificationResponseRows[n.response_id];var moment=pending?notificationMoment(n,pending.observation_index):null;detail.textContent=meta.student+' · '+meta.className+(moment?' · '+(moment.title||'Observation '+(pending.observation_index+1)):'');var buttons=document.createElement('div');buttons.className='nc-actions';var review=document.createElement('button');review.textContent=n.kind==='needs_review'?'Review & rate':'Open alert';review.onclick=function(){div.remove();openNotificationPanel('attention',n.id)};var close=document.createElement('button');close.className='nc-dismiss';close.textContent='Dismiss pop-up';close.onclick=function(){div.remove()};buttons.append(review,close);div.append(title,detail,buttons);area.prepend(div);
 while(area.children.length>3)area.lastElementChild.remove();
 setTimeout(function(){if(div.isConnected)div.remove()},14000);
}
function openNotificationPanel(filter,id){
 if(typeof filter==='string')notificationsFilter=filter;
 notificationsOpen=true;
 document.getElementById('nc-shade').classList.add('open');
 document.getElementById('nc-drawer').classList.add('open');
 updateNotificationBell();renderNotificationPanel();
 var close=document.getElementById('nc-close');if(close)close.focus();
 if(id){var el=document.querySelector('[data-nc-entry="'+id+'"]');if(el)el.scrollIntoView({block:'center',behavior:'smooth'})}
}
function closeNotificationPanel(){
 notificationsOpen=false;
 var shade=document.getElementById('nc-shade'),drawer=document.getElementById('nc-drawer'),restoreFocus=drawer&&drawer.contains(document.activeElement);
 if(shade)shade.classList.remove('open');if(drawer)drawer.classList.remove('open');
 updateNotificationBell();if(restoreFocus&&page==='instructor'){var bell=document.getElementById('nc-bell');if(bell)bell.focus()}
}
function notificationVisible(n){
 if(notificationsFilter==='attention')return (n.kind==='needs_review'||n.kind==='help_request')&&!n.resolved_at;
 if(notificationsFilter==='activity')return n.kind==='scenario_complete'||n.kind==='story_complete'||!!n.resolved_at;
 if(notificationsFilter==='messages')return n.kind==='help_request';
 return true;
}

function notificationScenario(n){var id=n.participant&&n.participant.assigned_scenario_id||n.class&&n.class.scenario_id,sc=scenarios.find(function(s){return s.id===id});return sc?Object.assign({},sc,{payload:n.participant&&n.participant.assigned_scenario_snapshot||n.class&&n.class.scenario_snapshot||sc.payload}):null}
function notificationMoment(n,idx){
 var s=notificationScenario(n),items=s&&s.payload&&Array.isArray(s.payload.moments)?s.payload.moments:[];return items[idx]||null
}
function notificationContextMarkup(n,index){
 if(!Number.isInteger(index))return '';
 var sc=notificationScenario(n),moments=sc&&sc.payload&&sc.payload.moments||[],m=moments[index];
 if(!m)return '<div class="l101-context"><b>Observation '+(index+1)+'</b><p>The scenario prompt is not available for this saved response.</p></div>';
 return '<div class="l101-context"><div class="eyebrow">What the student was responding to</div>'
 +'<h4>'+h(m.title||'Observation '+(index+1))+' <span class="small muted">· '+(index+1)+' of '+moments.length+'</span></h4>'
 +(m.trainee?'<p><b>Team member:</b> '+h(m.trainee)+'</p>':'')
 +(m.behavior?'<p><b>Situation / observed behavior:</b> '+h(m.behavior)+'</p>':'')
 +(m.context?'<p><b>Background:</b> '+h(m.context)+'</p>':'')
 +(m.question?'<p><b>Decision prompt:</b> '+h(m.question)+'</p>':'')
 +(m.cues?'<details><summary>Facilitator observation cues</summary><p>'+h(m.cues)+'</p></details>':'')
 +(Array.isArray(m.options)&&m.options.length?'<details><summary>Prepared response examples (instructor reference)</summary>'+m.options.map(function(o,i){return '<p><b>'+(i+1)+'.</b> '+h(o.action||'')+(o.outcome?' <em class="small muted">('+h(o.outcome)+')</em>':'')+'</p>'}).join('')+'</details>':'')
 +'</div>';
}
function instructorThreadMarkup(n){
 var messages=notificationMessageRows[n.participant_id]||[];
 return '<div class="l101-thread"><div class="spread"><b>Conversation with '+h(notificationPeople(n).student)+'</b><span class="small muted">'+messages.length+' messages</span></div>'
 +'<div class="l101-thread-history" aria-label="Conversation history">'
 +(messages.length?messages.map(function(m){
 return '<div class="l101-chat-message '+(m.sender_kind==='instructor'?'instructor':'student')+'"><div class="l101-chat-by">'+(m.sender_kind==='student'?'Student':'You')+(Number.isInteger(m.observation_index)?' · Observation '+(m.observation_index+1):'')+'</div>'
 +'<p>'+h(m.content)+'</p><div class="small muted">'+h(notificationTime(m.created_at))+'</div></div>'
 }).join(''):'<p class="small muted">No previous messages recorded for this student.</p>')+'</div>'
 +'<label style="margin-top:12px">Reply to student<textarea rows="3" maxlength="1500" id="l101-reply-'+h(n.id)+'" placeholder="Type your response; the student will see it in their message thread.">'+h(notificationMessageDrafts[n.participant_id]||'')+'</textarea></label>'
 +'<div class="nc-footer"><button class="btn ghost" data-nc-openclass="'+h(n.class_id)+'">Open classroom</button><button class="btn primary" data-l101-send-reply="'+h(n.id)+'">Send reply →</button></div>'
 +'</div>';
}
async function instructorSendMessage(notificationId){
 var n=notificationRows.find(function(x){return x.id===notificationId});if(!n||!instructorUser)return;
 var content=val('l101-reply-'+n.id).trim();if(!content){flash('Write a reply before sending.',true);return}
 try{
  var messages=notificationMessageRows[n.participant_id]||[],lastStudent=messages.slice().reverse().find(function(x){return x.sender_kind==='student'});
  var payload={class_id:n.class_id,participant_id:n.participant_id,sender_kind:'instructor',sender_user_id:instructorUser.id,observation_index:lastStudent&&Number.isInteger(lastStudent.observation_index)?lastStudent.observation_index:null,content:content};
  var r=await db.from('l101_live_messages').insert(payload).select('id').single();
  if(r.error)throw r.error;
  delete notificationMessageDrafts[n.participant_id];
  flash('Reply sent to '+notificationPeople(n).student+'.');
  await loadInstructorNotifications(false);
 }catch(e){error(e)}
}

function renderNotificationPanel(){
 if(!notificationsOpen)return;var el=document.getElementById('nc-body');if(!el)return;
 var active=el.contains(document.activeElement)?document.activeElement:null,focusToken=null;
 if(active){focusToken=active.id?'#'+active.id:null;if(!focusToken){var key=Array.from(active.attributes).find(function(x){return x.name.indexOf('data-nc-')===0||x.name==='data-l101-send-reply'});if(key)focusToken='['+key.name+'="'+key.value+'"]'}}
 var total=notificationRows.length,waiting=attentionCount(),completed=notificationRows.filter(function(n){return n.kind==='scenario_complete'||n.kind==='story_complete'}).length;
 var html='<div class="nc-head"><div><div class="eyebrow">Across all classrooms</div><h2>Instructor Notification Center</h2><p>'+waiting+' need attention · '+completed+' completion updates · Live connection with automatic refresh</p></div><button id="nc-close" aria-label="Close notifications">✕ Close</button></div>';
 html+='<div class="nc-pref"><button id="nc-sound">🔊 Sound: '+(soundEnabled?'On':'Off')+'</button><button id="nc-desktop">▣ Desktop alerts: '+(desktopEnabled?'On':'Off')+'</button></div>';
 html+='<div class="nc-filters">'+[['attention','Needs attention ('+waiting+')'],['messages','Student messages'],['all','All activity ('+total+')'],['activity','Completed / resolved']].map(function(a){return '<button class="'+(notificationsFilter===a[0]?'sel':'')+'" data-nc-filter="'+a[0]+'">'+h(a[1])+'</button>'}).join('')+'</div>';
 var list=notificationRows.filter(notificationVisible);if(notificationsFilter==='attention'||notificationsFilter==='messages'){var seenThreads=new Set();list=list.filter(function(n){if(n.kind!=='help_request')return true;if(seenThreads.has(n.participant_id))return false;seenThreads.add(n.participant_id);return true})}
 if(!list.length)html+='<div class="nc-empty">✓ Nothing needs your attention in this view.<br><small>Incoming student responses from all classes will appear here.</small></div>';
 else list.forEach(function(n){
   var meta=notificationPeople(n),response=notificationResponseRows[n.response_id],note=n.kind==='needs_review'?(response&&response.submitted_text||n.detail):n.detail,
   actionable=!n.resolved_at&&(n.kind==='needs_review'||n.kind==='help_request');
   html+='<section class="nc-item '+(actionable?'attention ':'done ')+(n.kind==='help_request'?'help ':'')+(!n.read_at?'unread':'')+'" data-nc-entry="'+h(n.id)+'">';
   html+='<div class="spread"><div class="nc-class">'+h(meta.className)+(meta.scenario?' · '+h(meta.scenario):'')+'</div><span class="small muted">'+h(notificationTime(n.created_at))+'</span></div>';
   html+='<h3>'+h(meta.student)+' — '+h(n.title)+'</h3><div class="nc-meta"><span>Scenario: '+h(meta.scenario||'Leadership 101')+'</span>'+(response?'<span>· Observation '+(response.observation_index+1)+'</span>':'')+'<span class="nc-priority">'+(actionable?'ACTION NEEDED':'Recorded')+'</span></div>';
   if(n.kind==='needs_review'&&response)html+=notificationContextMarkup(n,response.observation_index);
   else if(n.kind==='help_request'){var thread=notificationMessageRows[n.participant_id]||[],last=thread.slice().reverse().find(function(m){return m.sender_kind==='student'});if(last&&Number.isInteger(last.observation_index))html+=notificationContextMarkup(n,last.observation_index)}
   html+='<div class="nc-text"><b>'+(n.kind==='needs_review'?'Student’s original leadership response':n.kind==='help_request'?'Student’s question / message':'Update')+'</b><p>'+h(note)+'</p></div>';
   if(n.kind==='needs_review'&&!n.resolved_at){
     html+='<div class="nc-rating" role="group" aria-label="Observer evaluation" data-nc-rating="'+h(n.id)+'" data-grade="'+h(notificationDraftGrades[n.id]||'')+'"><button type="button" data-nc-grade="positive" aria-pressed="'+(notificationDraftGrades[n.id]==='positive'?'true':'false')+'" class="'+(notificationDraftGrades[n.id]==='positive'?'chosen':'')+'">Positive</button><button type="button" data-nc-grade="neutral" aria-pressed="'+(notificationDraftGrades[n.id]==='neutral'?'true':'false')+'" class="'+(notificationDraftGrades[n.id]==='neutral'?'chosen':'')+'">Neutral</button><button type="button" data-nc-grade="negative" aria-pressed="'+(notificationDraftGrades[n.id]==='negative'?'true':'false')+'" class="'+(notificationDraftGrades[n.id]==='negative'?'chosen':'')+'">Negative</button></div>';
     html+=rubricControls('nc-rubric-'+n.id,notificationDraftRubrics[n.id]||{});
     html+='<label>Observer comments (optional)<textarea id="nc-comment-'+h(n.id)+'" placeholder="What did the student demonstrate?">'+h(notificationDraftNotes[n.id]||'')+'</textarea></label>';
     html+='<div class="nc-footer"><button class="btn ghost" data-nc-openclass="'+h(n.class_id)+'">Open classroom</button><button class="btn primary" data-nc-submit="'+h(n.id)+'">Save evaluation</button></div>';
   }else if(n.kind==='help_request'){
     html+=instructorThreadMarkup(n);
     if(!n.resolved_at)html+='<div class="nc-footer"><button class="btn ghost" data-nc-resolve="'+h(n.id)+'">Mark resolved without replying</button></div>';
   }else if(!n.read_at){
     html+='<div class="nc-footer"><button class="btn ghost" data-nc-markread="'+h(n.id)+'">Mark as read</button></div>';
   }
   html+='</section>';
 });
 el.innerHTML=html;
 if(focusToken){var restored=el.querySelector(focusToken);if(restored)restored.focus({preventScroll:true})}
 document.getElementById('nc-close').onclick=closeNotificationPanel;
 document.getElementById('nc-sound').onclick=function(){soundEnabled=!soundEnabled;localStorage.setItem('l101_notify_sound',soundEnabled?'yes':'no');if(soundEnabled)notificationChime();renderNotificationPanel()};
 document.getElementById('nc-desktop').onclick=async function(){if(!('Notification' in window)){flash('Desktop notifications are not supported in this browser.',true);return}if(!desktopEnabled){var perm=await Notification.requestPermission();if(perm!=='granted'){flash('Desktop notification permission was not granted.',true);return}}desktopEnabled=!desktopEnabled;localStorage.setItem('l101_notify_desktop',desktopEnabled?'yes':'no');renderNotificationPanel()};
 el.querySelectorAll('[data-nc-filter]').forEach(function(b){b.onclick=function(){notificationsFilter=b.dataset.ncFilter;renderNotificationPanel()}});
 el.querySelectorAll('[data-nc-rating]').forEach(function(box){box.querySelectorAll('[data-nc-grade]').forEach(function(b){b.onclick=function(){box.querySelectorAll('button').forEach(function(x){x.classList.remove('chosen')});b.classList.add('chosen');box.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',String(x===b))});box.dataset.grade=b.dataset.ncGrade;notificationDraftGrades[box.dataset.ncRating]=b.dataset.ncGrade}})});
 el.querySelectorAll('textarea[id^="nc-comment-"]').forEach(function(input){input.oninput=function(){notificationDraftNotes[input.id.slice('nc-comment-'.length)]=input.value}});
 el.querySelectorAll('[data-l101-rubric]').forEach(function(control){control.onchange=function(){var section=control.closest('.nc-item'),n=section&&notificationRows.find(function(x){return x.id===section.dataset.ncEntry});if(n)notificationDraftRubrics[n.id]=rubricFromForm('nc-rubric-'+n.id)}});
 el.querySelectorAll('[data-nc-submit]').forEach(function(b){b.onclick=function(){gradeNotification(b.dataset.ncSubmit)}});
 el.querySelectorAll('textarea[id^="l101-reply-"]').forEach(function(input){input.oninput=function(){var n=notificationRows.find(function(x){return x.id===input.id.slice('l101-reply-'.length)});if(n)notificationMessageDrafts[n.participant_id]=input.value}});
 el.querySelectorAll('[data-l101-send-reply]').forEach(function(b){b.onclick=function(){instructorSendMessage(b.dataset.l101SendReply)}});
 el.querySelectorAll('[data-nc-resolve]').forEach(function(b){b.onclick=function(){resolveNotification(b.dataset.ncResolve)}});
 el.querySelectorAll('[data-nc-markread]').forEach(function(b){b.onclick=function(){markNotificationRead(b.dataset.ncMarkread)}});
 el.querySelectorAll('[data-nc-openclass]').forEach(function(b){b.onclick=async function(){requestedClass=b.dataset.ncOpenclass;instructorView='overview';closeNotificationPanel();await instructorRefresh()}});
}
async function gradeNotification(id){
 var n=notificationRows.find(function(x){return x.id===id});if(!n||n.resolved_at||!n.response_id)return;
 var box=document.querySelector('[data-nc-rating="'+id+'"]'),grade=box&&box.dataset.grade;
 if(!grade){flash('Choose Positive, Neutral or Negative.',true);return}
 var note=val('nc-comment-'+id),rubric=rubricFromForm('nc-rubric-'+id);
 try{var rr=await db.from('l101_live_responses').update({rating:grade,observer_comment:note,rubric:rubric,updated_at:new Date().toISOString()}).eq('id',n.response_id).is('rating',null).select('id');
 if(rr.error)throw rr.error;if(!(rr.data||[]).length){flash('This response was already reviewed by another instructor or tab.',true);await loadInstructorNotifications(false);return}
 delete notificationDraftGrades[id];delete notificationDraftNotes[id];delete notificationDraftRubrics[id];flash('Rating sent to '+notificationPeople(n).student);
 await loadInstructorNotifications(false);
 await instructorRefresh(true);
 }catch(e){error(e)}
}
async function markNotificationRead(id){try{var r=await db.from('l101_live_notifications').update({read_at:new Date().toISOString()}).eq('id',id);if(r.error)throw r.error;await loadInstructorNotifications(false)}catch(e){error(e)}}
async function resolveNotification(id){try{var at=new Date().toISOString(),r=await db.from('l101_live_notifications').update({resolved_at:at,read_at:at}).eq('id',id);if(r.error)throw r.error;flash('Help request marked as handled');await loadInstructorNotifications(false)}catch(e){error(e)}}

async function instructorRefresh(quiet){
 const user=instructorUser,request=++instructorRequest;
 if(page!=='instructor'||!user)return;
 const current=()=>page==='instructor'&&instructorUser?.id===user.id&&request===instructorRequest;
 try{
  const [scenarioList,classList]=await Promise.all([
   db.from('l101_live_scenarios').select('id,title,payload').order('id'),
   db.from('l101_live_classes').select('id,title,code,scenario_id,scenario_snapshot,scenario_version,is_open,created_at,assignment_mode').order('created_at',{ascending:false})
  ]);
  for(const result of [scenarioList,classList])if(result.error)throw result.error;
  if(!current())return;
  const rooms=classList.data||[];
  const classroom=rooms.find(c=>c.id===(requestedClass||selectedClass))||rooms[0];
  let roster=[],reviews=[],liveInjects=[],journeys=[];
  if(classroom){
   const [rosterResult,injectResult]=await Promise.all([
    db.from('l101_live_participants').select('id,class_id,display_name,reflection,joined_at,assigned_scenario_id,assigned_scenario_snapshot,team_name').eq('class_id',classroom.id),
    db.from('l101_live_injects').select('id,title,description,created_at,target_scenario_id').eq('class_id',classroom.id).order('created_at',{ascending:false})
   ]);
   for(const result of [rosterResult,injectResult])if(result.error)throw result.error;
   roster=rosterResult.data||[];
   liveInjects=injectResult.data||[];
   if(roster.length){
    const ids=roster.map(p=>p.id);
    const [reviewResult,storyResult]=await Promise.all([
     db.from('l101_live_responses').select('id,participant_id,observation_index,submitted_text,option_index,rating,observer_comment,rubric').in('participant_id',ids).order('observation_index'),
     db.from('l101_live_story_runs').select('participant_id,current_node,trust_score,pressure_score,finished_at,updated_at').in('participant_id',ids)
    ]);
    for(const result of [reviewResult,storyResult])if(result.error)throw result.error;
    reviews=reviewResult.data||[];
    journeys=storyResult.data||[];
   }
  }
  if(!current())return;
  scenarios=scenarioList.data||[];
  classes=rooms;
  selectedClass=classroom?.id||'';
  requestedClass='';
  participants=roster;
  responses=reviews;
  injects=liveInjects;
  storyRuns=journeys;
  const digest=JSON.stringify([selectedClass,classes,participants,responses,injects,storyRuns]);
  if(!quiet||digest!==lastInstructorHash&&!isTyping()){
   instructorRender();
   lastInstructorHash=digest;
  }
  setStudioConnection('online');
  return true;
 }catch(e){
  if(!current())return;
  setStudioConnection('offline');
  if(!quiet)error(e);
 }
}
function currentClass(){return classes.find(function(x){return x.id===selectedClass})}
function classroomScenario(classroom){
 const scenario=classroom&&scenarios.find(s=>s.id===classroom.scenario_id);
 if(!classroom)return;
 if(classroom.scenario_snapshot){
  return {...scenario,id:classroom.scenario_id,title:classroom.scenario_snapshot.title||scenario?.title,payload:classroom.scenario_snapshot};
 }
 return scenario;
}
function currentScenario(){return classroomScenario(currentClass())}
function scenarioForParticipant(participant){
 const classroom=currentClass(),id=participant?.assigned_scenario_id;
 if(!id)return classroomScenario(classroom);
 const scenario=scenarios.find(s=>s.id===id),snapshot=participant.assigned_scenario_snapshot;
 if(snapshot)return {...scenario,id,title:snapshot.title||scenario?.title,payload:snapshot};
 return id===classroom?.scenario_id?classroomScenario(classroom):scenario;
}

var l101RubricDimensions=['Communication','Empathy','Accountability','Judgment','Integrity'];
function rubricFromForm(prefix){
 var out={};l101RubricDimensions.forEach(function(key){var v=val(prefix+'-'+key.toLowerCase());if(v)out[key]=v});return out;
}
function rubricControls(prefix,values){
 values=values||{};
 return '<div class="l101-rubric-input"><b>Behavior-based feedback</b><p class="small muted">Optional: assess the competencies demonstrated by this response.</p><div class="l101-rubric-grid">'+l101RubricDimensions.map(function(key){
 var id=prefix+'-'+key.toLowerCase(),current=values[key]||'';
 return '<label>'+h(key)+'<select id="'+h(id)+'" data-l101-rubric="'+h(key)+'"><option value="">Not observed</option>'+[['Developing','Developing'],['Effective','Effective'],['Strong','Strong']].map(function(option){return '<option value="'+option[0]+'" '+(current===option[0]?'selected':'')+'>'+option[1]+'</option>'}).join('')+'</select></label>';
 }).join('')+'</div></div>';
}


function l101ScenarioAnalytics(){
 var groups={};participants.forEach(function(p){
  var sc=scenarioForParticipant(p),id=sc&&sc.id||'unassigned',g=groups[id]||(groups[id]={title:sc&&sc.title||'Unassigned',members:0,completed:0,inprogress:0,waiting:0});
  g.members++;var rs=responses.filter(function(r){return r.participant_id===p.id}),story=storyRuns.find(function(x){return x.participant_id===p.id}),steps=(sc&&sc.payload&&sc.payload.moments||[]).length;
  if(story&&story.finished_at||(steps>0&&rs.filter(function(r){return !!r.rating}).length>=steps))g.completed++;
  if(rs.length||story)g.inprogress++;
  g.waiting+=rs.filter(function(r){return !r.rating}).length;
 });
 var metrics='<div class="l101-skill-summary"><h3>Observed leadership competencies</h3><p class="small muted">Counts reflect instructor rubric feedback in this class, excluding unobserved criteria.</p><div class="l101-skill-grid">'
 +['Communication','Empathy','Accountability','Judgment','Integrity'].map(function(dim){
  var grades=responses.map(function(r){return r.rubric&&r.rubric[dim]}).filter(Boolean),
  strong=grades.filter(function(x){return x==='Strong'}).length,effective=grades.filter(function(x){return x==='Effective'}).length,developing=grades.filter(function(x){return x==='Developing'}).length;
  return '<div class="l101-skill-row"><b>'+h(dim)+'</b><span class="small muted">'+grades.length+' observations</span>'
   +'<div class="l101-skill-track">'+(grades.length?'<i style="width:'+(strong/grades.length*100)+'%"></i><em style="width:'+(effective/grades.length*100)+'%"></em><small style="width:'+(developing/grades.length*100)+'%"></small>':'')+'</div>'
   +'<span class="small muted">'+strong+' Strong · '+effective+' Effective · '+developing+' Developing</span></div>';
 }).join('')+'</div><p class="small muted">Bar segments · Navy for Strong, gold for Effective, slate for Developing.</p></div>';
 return '<div class="panel"><div class="spread"><h2>Classroom Progress & Analytics</h2><span class="chip">'+participants.length+' learners · '+Object.keys(groups).length+' scenarios</span></div>'
  +'<p class="muted small">Follow several scenarios at once while students use one joining code.</p><div class="l101-analytics-grid">'
  +Object.keys(groups).map(function(id){var g=groups[id],pct=g.members?Math.round(100*g.completed/g.members):0;
    return '<div class="l101-analytics-card"><div class="eyebrow">'+h(g.title)+'</div><strong>'+g.completed+' / '+g.members+'</strong><span class="small">Completed</span><div class="track"><i style="width:'+pct+'%"></i></div><p class="small">'+g.inprogress+' started · '+g.waiting+' awaiting reviews</p></div>';
   }).join('')+'</div>'+metrics+'</div>';
}
function l101TeamsPanel(){
 var names=Array.from(new Set(participants.map(function(p){return p.team_name}).filter(Boolean))).sort();
 return '<div class="panel"><h2>Team Scenario Assignments</h2><p class="muted small">Set team names in the roster, then assign a scenario to each team.</p>'
 +(names.length?'<div class="l101-team-grid">'+names.map(function(name){var members=participants.filter(function(p){return p.team_name===name});
    return '<div class="l101-team-card"><b>'+h(name)+'</b><p class="small">'+members.length+' learners</p><label>Scenario for this team<select data-team-scenario="'+h(name)+'">'+scenarios.map(function(sc){return '<option value="'+h(sc.id)+'">'+h(sc.title)+'</option>'}).join('')+'</select></label><button class="btn gold compact" data-team-assign="'+h(name)+'">Assign team scenario</button></div>';
  }).join('')+'</div>':'<div class="notice">Add a team name to a student in the roster.</div>')+'</div>';
}
function l101InjectPanel(){
 const prepared=scenarios.filter(s=>s.payload?.injects?.length);
 return `<section class="instructor-panel">
  <div class="instructor-panel-heading"><h3>Release an inject</h3></div>
  <div class="instructor-form-row instructor-inject-form">
   <label>Scenario complication<select id="inject-selector">
    ${prepared.length?prepared.map(s=>`<optgroup label="${h(s.title)}">${s.payload.injects.map((i,n)=>`<option value="${h(s.id)}::${n}">${h(i.title)}</option>`).join('')}</optgroup>`).join(''):'<option value="">No prepared injects</option>'}
   </select></label>
   <button type="button" class="btn primary" id="release-inject" ${prepared.length?'':'disabled'}>Release inject</button>
  </div>
  <p class="instructor-context">Students assigned to the selected scenario receive the inject.</p>
 </section>
 <section class="instructor-panel">
  <div class="instructor-panel-heading"><h3>Released injects <span class="instructor-count">${injects.length}</span></h3></div>
  ${injects.length?injects.map(i=>{
   const target=scenarios.find(s=>s.id===i.target_scenario_id);
   return `<details class="instructor-inject-row" data-instructor-detail="inject-${h(i.id)}">
    <summary><strong>${h(i.title)}</strong><span>${h(target?.title||'Entire classroom')}</span></summary>
    <p>${h(i.description)}</p>
   </details>`;
  }).join(''):'<p class="instructor-empty">No injects have been released.</p>'}
 </section>`;
}
async function l101SetTeam(participantId){
 var student=participants.find(function(p){return p.id===participantId}),input=app.querySelector('[data-team-name="'+participantId+'"]');
 if(!student||!input)return;
 try{
  var r=await db.rpc('l101_set_student_team',{p_participant_id:participantId,p_team:input.value.trim()});
  if(r.error)throw r.error;flash('Team updated for '+student.display_name+'.');await instructorRefresh();
 }catch(e){error(e)}
}
async function l101AssignTeam(team){
 var c=currentClass(),select=Array.from(app.querySelectorAll('[data-team-scenario]')).find(control=>control.dataset.teamScenario===team),members=participants.filter(function(p){return p.team_name===team});
 if(!c||!select||!members.length)return;
 var scenario=scenarios.find(function(s){return s.id===select.value});
 if(!scenario||!window.confirm('Assign '+members.length+' members of '+team+' to '+scenario.title+'? Already-started team assignments cannot be changed.'))return;
 try{
  var r=await db.rpc('l101_assign_team_scenario',{p_class_id:c.id,p_team:team,p_scenario_id:select.value});
  if(r.error)throw r.error;flash('Assigned '+r.data.assigned_count+' learners in '+team+'.');await instructorRefresh();
 }catch(e){error(e)}
}
async function l101AssignScenario(participantId,newId){
 var person=participants.find(function(p){return p.id===participantId}),item=scenarios.find(function(s){return s.id===newId});
 if(!person||!item)return;
 if(!window.confirm('Assign '+person.display_name+' to '+item.title+'? This is allowed only before the student begins.')){instructorRender();return}
 try{
  var r=await db.rpc('l101_assign_scenario',{p_participant_id:participantId,p_scenario_id:newId});
  if(r.error)throw r.error;flash('Assigned '+person.display_name+' to '+item.title+'.');await instructorRefresh();
 }catch(e){error(e);await instructorRefresh()}
}

function instructorProgress(student){
 const scenario=scenarioForParticipant(student);
 const decisions=responses.filter(r=>r.participant_id===student.id);
 const reviewed=decisions.filter(r=>r.rating);
 const story=storyRuns.find(run=>run.participant_id===student.id);
 const total=scenario?.payload?.moments?.length||0;
 return {
  student,scenario,reviewed,total,
  pending:decisions.length-reviewed.length,
  started:decisions.length>0||!!story,
  complete:!!story?.finished_at||(total>0&&reviewed.length>=total)
 };
}

function classStatusMarkup(classroom){
 return `<span class="instructor-status${classroom.is_open?' is-open':''}">${classroom.is_open?'Open':'Closed'}</span>`;
}

function instructorScenarioFace(scenario,classes){
 return scenarioCastPortrait(openingScenarioSpeaker(scenario?.payload),classes,scenario?.id);
}

function instructorScenarioCast(classroom,scenario){
 const people=scenarioPeople(scenario?.payload);
 if(!people.length)return '';
 return `<details class="instructor-cast-picker" data-instructor-detail="cast-${h(classroom.id)}">
  <summary class="btn ghost">Scenario cast</summary>
  <ul class="instructor-cast-menu" aria-label="Scenario characters">
   ${people.map(person=>`<li>
    ${scenarioCastPortrait(person.name,'instructor-cast-face',scenario.id)}
    <span><strong>${h(person.name)}</strong>${person.role?`<small>${h(person.role)}</small>`:''}</span>
   </li>`).join('')}
  </ul>
 </details>`;
}

function instructorClassList(){
 return `<aside class="instructor-panel instructor-class-list" aria-label="Classrooms">
  <div class="instructor-panel-heading">
   <h2>Classrooms <span class="instructor-count">${classes.length}</span></h2>
   <button type="button" class="btn primary" id="new-class">New class</button>
  </div>
  <div class="instructor-class-filters">
   <input type="search" id="instructor-class-search" aria-label="Search classrooms" placeholder="Search classes" value="${h(classSearch)}">
   <select id="instructor-class-status" aria-label="Filter classroom status">
    ${[['all','All'],['open','Open'],['closed','Closed']].map(([status,label])=>`<option value="${status}" ${status===classStatus?'selected':''}>${label}</option>`).join('')}
   </select>
  </div>
  <div class="instructor-class-rows" tabindex="0" aria-label="Your classrooms">
   ${classes.map(c=>`<button type="button" class="instructor-class-row" data-class="${h(c.id)}" aria-pressed="${c.id===selectedClass}">
    <span class="instructor-class-row-face">${instructorScenarioFace(classroomScenario(c),'instructor-cast-face')}</span>
    <span class="instructor-class-row-label"><strong>${h(c.title)}</strong><span class="instructor-class-code">${h(c.code)}</span></span>
    ${classStatusMarkup(c)}
   </button>`).join('')}
   <p class="instructor-empty" id="instructor-no-classes">${classes.length?'No classes match your search.':'Create a class to get started.'}</p>
  </div>
 </aside>`;
}

function filterInstructorClasses(){
 const query=classSearch.trim().toLowerCase();
 const rows=app.querySelectorAll('[data-class]');
 let visible=0;
 rows.forEach(row=>{
  const classroom=classes.find(c=>c.id===row.dataset.class);
  row.hidden=!classroom||!([classroom.title,classroom.code].some(value=>String(value).toLowerCase().includes(query)))||
   (classStatus!=='all'&&(classStatus==='open')!==classroom.is_open);
  if(!row.hidden)visible++;
 });
 document.getElementById('instructor-no-classes').hidden=visible>0;
}

function instructorClassHeader(classroom){
 const scenario=currentScenario();
 const url='/leadership101-live.html?code='+encodeURIComponent(classroom.code);
 return `<div class="instructor-panel instructor-class-header">
  <div class="instructor-class-identity">
   ${instructorScenarioFace(scenario,'instructor-class-portrait')}
   <div>
    <div class="instructor-class-title"><h2>${h(classroom.title)}</h2>${classStatusMarkup(classroom)}</div>
    <p>${h(scenario?.title||'Scenario unavailable')}${classroom.assignment_mode==='hold'?' · Manual assignment':''}</p>
   </div>
  </div>
  <div class="instructor-actions">
   <code class="instructor-join-code" aria-label="Class code">${h(classroom.code)}</code>
   <button type="button" class="btn ghost" id="copy-class">Copy link</button>
   <details class="instructor-qr" data-instructor-detail="qr-${h(classroom.id)}">
    <summary class="btn ghost">Join QR</summary>
    <div class="instructor-qr-content">
     <canvas id="join-qrcode" width="144" height="144" aria-label="QR code for the classroom joining link"></canvas>
     <a id="share-class" href="${url}" target="_blank" rel="noopener">Student joining link</a>
    </div>
   </details>
   ${instructorScenarioCast(classroom,scenario)}
   <button type="button" class="btn ghost" id="toggle-class">${classroom.is_open?'Close joining':'Reopen joining'}</button>
  </div>
 </div>`;
}

function instructorMetrics(learners,pending){
 const metrics=[
  ['roster',learners.length,'Students'],
  ['reviews',pending.length,'Awaiting review'],
  ['overview',responses.length-pending.length,'Evaluated responses'],
  ['roster',learners.filter(l=>l.complete).length,'Completed']
 ];
 return `<div class="instructor-metrics" aria-label="Class progress">
  ${metrics.map(([view,number,label])=>`<button type="button" data-instructor-view="${view}" class="instructor-metric${view==='reviews'&&number?' has-pending':''}">
    <strong>${number}</strong><span>${label}</span>
   </button>`).join('')}
 </div>`;
}

function instructorPendingList(pending,activeId=''){
 if(!pending.length)return '<p class="instructor-empty">No responses awaiting review.</p>';
 return `<ul class="instructor-review-list">${pending.map(r=>{
  const student=participants.find(p=>p.id===r.participant_id);
  const moment=scenarioForParticipant(student)?.payload?.moments?.[r.observation_index];
  return `<li><button type="button" data-instructor-review="${h(r.id)}" aria-pressed="${activeId===r.id}">
   <span><strong>${h(student?.display_name||'Student')}</strong><small>${h(moment?.title||'Checkpoint '+(r.observation_index+1))}</small></span>
   <span class="instructor-list-action">Review</span>
  </button></li>`;
 }).join('')}</ul>`;
}

function instructorOverview(classroom,learners,pending){
 return `<div class="instructor-overview">
  <section class="instructor-panel">
   <div class="instructor-panel-heading"><h3>Review queue</h3><button type="button" class="btn ghost" data-instructor-view="reviews">Open reviews</button></div>
   ${instructorPendingList(pending)}
  </section>
  <section class="instructor-panel">
   <div class="instructor-panel-heading"><h3>Student progress</h3><button type="button" class="btn ghost" data-instructor-view="roster">Open roster</button></div>
   ${learners.length?`<ul class="instructor-progress-list">${learners.map(l=>`<li>
    <span><strong>${h(l.student.display_name)}</strong><small>${h(l.student.team_name||l.scenario?.title||'Awaiting assignment')}</small></span>
    <span class="instructor-progress-label${l.complete?' is-complete':''}">${l.complete?'Completed':l.pending?'Awaiting review':l.started?l.reviewed.length+' / '+l.total+' rated':'Ready'}</span>
   </li>`).join('')}</ul>`:'<p class="instructor-empty">Students appear here after joining.</p>'}
  </section>
  <details class="instructor-panel instructor-analytics" data-instructor-detail="analytics-${h(classroom.id)}">
   <summary>Scenario progress and competencies</summary>
   ${l101ScenarioAnalytics()}
  </details>
 </div>`;
}

function instructorReviewPanel(pending){
 const review=pending.find(r=>r.id===instructorReview)||pending[0];
 instructorReview=review?.id||'';
 if(!review)return '<section class="instructor-panel"><h3>Review responses</h3><p class="instructor-empty">No responses awaiting review.</p></section>';
 const student=participants.find(p=>p.id===review.participant_id);
 const moment=scenarioForParticipant(student)?.payload?.moments?.[review.observation_index];
 const draft=instructorReviewDrafts.get(review.id)||{};
 return `<div class="instructor-review-workspace">
  <section class="instructor-panel" aria-label="Pending student responses">
   <div class="instructor-panel-heading"><h3>Awaiting review <span class="instructor-count">${pending.length}</span></h3></div>
   ${instructorPendingList(pending,review.id)}
  </section>
  <section class="instructor-panel instructor-review-editor" aria-labelledby="active-review-heading">
   <h3 id="active-review-heading" tabindex="-1">${h(student?.display_name||'Student')}</h3>
   <p class="instructor-review-context">Checkpoint ${review.observation_index+1}${moment?.title?' · '+h(moment.title):''}</p>
   ${moment?`<details class="instructor-review-brief" data-instructor-detail="review-${h(review.id)}">
    <summary>Observation and decision question</summary>
    <p><b>Observed behavior</b> ${h(moment.behavior)}</p><p>${h(moment.context)}</p><p><b>Decision</b> ${h(moment.question)}</p>
   </details>`:''}
   <blockquote>${h(review.submitted_text)}</blockquote>
   <div class="rating" role="group" aria-label="Choose observer evaluation" data-rating="${h(review.id)}" data-grade="${h(draft.grade||'')}">
    ${ratingValues.map(grade=>`<button type="button" aria-pressed="${draft.grade===grade}" class="${draft.grade===grade?'selected':''}" data-grade="${grade}">${grade[0].toUpperCase()+grade.slice(1)}</button>`).join('')}
   </div>
   ${rubricControls('response-rubric-'+review.id,draft.rubric)}
   <label>Observer comments<textarea rows="2" id="comment-${h(review.id)}" placeholder="What did the leader demonstrate?">${h(draft.note||'')}</textarea></label>
   <button type="button" class="btn primary instructor-save-review" data-save-rating="${h(review.id)}">Save evaluation</button>
  </section>
 </div>`;
}

function instructorRoster(classroom,learners){
 const roster=learners.map(l=>{
  const p=l.student;
  const chosen=p.assigned_scenario_id||classroom.scenario_id;
  return `<details class="instructor-roster-entry" data-instructor-detail="roster-${h(p.id)}">
   <summary>
    <strong>${h(p.display_name)}${p.team_name?`<small>${h(p.team_name)}</small>`:''}</strong>
    <span class="instructor-roster-scenario">
     ${p.assigned_scenario_id||classroom.assignment_mode!=='hold'?instructorScenarioFace(l.scenario,'instructor-cast-face'):''}
     <span>${h(p.assigned_scenario_id||classroom.assignment_mode!=='hold'?l.scenario?.title||'Unassigned':'Awaiting assignment')}</span>
    </span>
    <span>${l.reviewed.length} / ${l.total} rated${l.pending?' · '+l.pending+' pending':''}${l.complete?' · Completed':''}</span>
   </summary>
   <div class="instructor-learner-controls">
    <div><label>Assigned scenario<select data-assign-scenario="${h(p.id)}" ${l.started?'disabled':''}>
     ${(!p.assigned_scenario_id&&classroom.assignment_mode==='hold'?'<option value="" selected disabled>Choose scenario</option>':'')}
     ${scenarios.map(s=>`<option value="${h(s.id)}" ${s.id===chosen&&(p.assigned_scenario_id||classroom.assignment_mode!=='hold')?'selected':''}>${h(s.title)}</option>`).join('')}
    </select></label>${l.started?'<small>Assignment locked after work begins.</small>':''}</div>
    <div class="instructor-form-row"><label>Team<input data-team-name="${h(p.id)}" maxlength="60" placeholder="Team name" value="${h(p.team_name||'')}"></label>
     <button type="button" class="btn ghost" data-save-team="${h(p.id)}">Save team</button></div>
    <button type="button" class="btn ghost" data-print-participant="${h(p.id)}">Print report</button>
    ${l.reviewed.length?`<div class="instructor-actions instructor-reopen">
     ${l.reviewed.map(r=>`<button type="button" class="btn ghost" data-reopen="${h(r.id)}">Reopen checkpoint ${r.observation_index+1}</button>`).join('')}
    </div>`:''}
   </div>
  </details>`;
 }).join('');
 return `<section class="instructor-panel">
  <div class="instructor-panel-heading"><h3>Student roster <span class="instructor-count">${learners.length}</span></h3>
   <button type="button" class="btn ghost" id="export-class">Export reports</button></div>
  ${roster?`<div class="instructor-roster-labels" aria-hidden="true"><span>Student</span><span>Scenario</span><span>Progress</span></div>${roster}`:'<p class="instructor-empty">No students have joined yet.</p>'}
 </section>
 <details class="instructor-panel instructor-teams" data-instructor-detail="teams-${h(classroom.id)}">
  <summary>Team assignments</summary>${l101TeamsPanel()}
 </details>`;
}

function instructorClassManagement(classroom){
 return `<section class="instructor-panel instructor-manage">
  <div class="instructor-panel-heading"><h3>Manage class</h3><button type="button" class="btn ghost" id="export-class">Export reports</button></div>
  <p class="instructor-management-target">Selected class <strong>${h(classroom.title)}</strong> <code>${h(classroom.code)}</code></p>
  <div class="instructor-management-row">
   <div><h4>Clear activity</h4><p>Remove students, progress, feedback, messages, and released injects. Keep the class setup and join code for the next group.</p></div>
   <button type="button" class="btn instructor-danger-outline" data-class-action="clear">Clear activity</button>
  </div>
  <div class="instructor-management-row">
   <div><h4>Delete class</h4><p>Permanently remove this class and its activity. Its join code stops working.</p></div>
   <button type="button" class="btn instructor-danger-outline" data-class-action="delete">Delete class</button>
  </div>
 </section>`;
}

function instructorRender(){
 const classroom=currentClass();
 const learners=participants.map(instructorProgress).sort((a,b)=>a.student.display_name.localeCompare(b.student.display_name));
 const pending=responses.filter(r=>!r.rating);
 const views=[['overview','Overview'],['reviews','Reviews'],['roster','Roster'],['injects','Live injects'],['manage','Manage class']];
 const focusId=app.contains(document.activeElement)?document.activeElement.id:'';
 const open=Array.from(app.querySelectorAll('[data-instructor-detail][open]')).map(d=>d.dataset.instructorDetail);
 const classScroll=app.querySelector('.instructor-class-rows')?.scrollTop||0;
 const activeView=classroom?instructorView:'';
 let content='';
 if(activeView==='overview')content=instructorOverview(classroom,learners,pending);
 if(activeView==='reviews')content=instructorReviewPanel(pending);
 if(activeView==='roster')content=instructorRoster(classroom,learners);
 if(activeView==='injects')content=l101InjectPanel();
 if(activeView==='manage')content=instructorClassManagement(classroom);

 app.innerHTML=`<div class="instructor-dashboard">
  <div class="instructor-heading">
   <h1>Instructor Command Center</h1>
   <div class="instructor-actions">
    <button type="button" class="btn ghost" id="open-inbox-dashboard">Alerts <span class="instructor-count" id="instructor-inbox-count">${attentionCount()}</span></button>
    <a class="btn ghost" href="/leadership101-builder.html">Scenario builder</a>
    <button type="button" class="btn ghost" id="instructor-logout">Sign out</button>
   </div>
  </div>
  <div class="instructor-workspace">
   ${instructorClassList()}
   <section class="instructor-main" aria-label="Classroom workspace">
    ${classroom?`${instructorClassHeader(classroom)}
     ${instructorMetrics(learners,pending)}
     <nav class="instructor-views" aria-label="Classroom views">
      ${views.map(([key,label])=>`<button type="button" id="instructor-view-${key}" data-instructor-view="${key}" aria-pressed="${key===activeView}">${label}${key==='reviews'&&pending.length?` <span class="instructor-count">${pending.length}</span>`:''}</button>`).join('')}
     </nav>
     ${content}`:'<section class="instructor-panel"><h2>No class selected</h2><p>Choose New class to set up a classroom.</p></section>'}
   </section>
  </div>
 </div>`;
 app.querySelectorAll('[data-instructor-detail]').forEach(d=>{d.open=open.includes(d.dataset.instructorDetail)});
 app.querySelector('.instructor-class-rows').scrollTop=classScroll;
 bindInstructorDashboard(classroom);
 filterInstructorClasses();
 if(focusId)document.getElementById(focusId)?.focus({preventScroll:true});
}

function bindInstructorDashboard(classroom){
 document.getElementById('open-inbox-dashboard').onclick=()=>openNotificationPanel();
 document.getElementById('instructor-logout').onclick=instructorSignOut;
 document.getElementById('new-class').onclick=showCreateClass;
 document.getElementById('instructor-class-search').oninput=event=>{classSearch=event.target.value;filterInstructorClasses()};
 document.getElementById('instructor-class-status').onchange=event=>{classStatus=event.target.value;filterInstructorClasses()};
 app.querySelectorAll('[data-class]').forEach(button=>{button.onclick=async()=>{
  if(selectedClass===button.dataset.class)return;
  requestedClass=button.dataset.class;
  instructorReview='';
  await instructorRefresh();
  app.querySelector('.instructor-class-row[aria-pressed="true"]')?.focus({preventScroll:true});
 }});
 app.querySelectorAll('[data-instructor-view]').forEach(button=>{button.onclick=()=>{
  instructorView=button.dataset.instructorView;
  instructorRender();
  document.getElementById('instructor-view-'+instructorView)?.focus({preventScroll:true});
 }});
 app.querySelectorAll('[data-instructor-review]').forEach(button=>{button.onclick=()=>{
  instructorReview=button.dataset.instructorReview;
  instructorView='reviews';
  instructorRender();
  document.getElementById('active-review-heading')?.focus();
 }});
 if(!classroom)return;
 const link=new URL('/leadership101-live.html?code='+encodeURIComponent(classroom.code),location.origin).href;
 const canvas=document.getElementById('join-qrcode');
 if(canvas&&window.lead101QR)window.lead101QR.toCanvas(canvas,link,{width:144,margin:2,errorCorrectionLevel:'M'}).catch(()=>{});
 document.getElementById('copy-class').onclick=async()=>{try{await navigator.clipboard.writeText(link);flash('Student link copied')}catch(e){error(e)}};
 document.getElementById('toggle-class').onclick=toggleClass;
 const exportButton=document.getElementById('export-class');
 if(exportButton)exportButton.onclick=exportClass;
 const release=document.getElementById('release-inject');
 if(release)release.onclick=releaseInject;
 app.querySelectorAll('[data-class-action]').forEach(b=>{b.onclick=()=>showClassManagement(classroom,b.dataset.classAction)});
 app.querySelectorAll('[data-assign-scenario]').forEach(select=>{select.onchange=()=>l101AssignScenario(select.dataset.assignScenario,select.value)});
 app.querySelectorAll('[data-save-team]').forEach(b=>{b.onclick=()=>l101SetTeam(b.dataset.saveTeam)});
 app.querySelectorAll('[data-team-assign]').forEach(b=>{b.onclick=()=>l101AssignTeam(b.dataset.teamAssign)});
 app.querySelectorAll('[data-reopen]').forEach(b=>{b.onclick=()=>reopenStudentDecision(b.dataset.reopen)});
 app.querySelectorAll('[data-print-participant]').forEach(b=>{b.onclick=()=>printParticipant(b.dataset.printParticipant)});
 const rating=app.querySelector('[data-rating]');
 if(rating){
  const id=rating.dataset.rating;
  const remember=()=>instructorReviewDrafts.set(id,{
   grade:rating.dataset.grade,note:val('comment-'+id),rubric:rubricFromForm('response-rubric-'+id)
  });
  rating.querySelectorAll('[data-grade]').forEach(b=>{b.onclick=()=>{
   rating.dataset.grade=b.dataset.grade;
   rating.querySelectorAll('[data-grade]').forEach(option=>{
    option.classList.toggle('selected',option===b);
    option.setAttribute('aria-pressed',String(option===b));
   });
   remember();
  }});
  document.getElementById('comment-'+id).oninput=remember;
  app.querySelectorAll('[data-l101-rubric]').forEach(s=>{s.onchange=remember});
  app.querySelector('[data-save-rating]').onclick=()=>saveRating(id);
 }
}

async function instructorSignOut(){
 try{
  const result=await db.auth.signOut();
  if(result.error)throw result.error;
  stopNotificationSubscription();
  instructorUser=null;selectedClass='';requestedClass='';instructorReview='';instructorView='overview';
  classSearch='';classStatus='all';instructorReviewDrafts.clear();
  classes=[];participants=[];responses=[];injects=[];storyRuns=[];scenarios=[];
  notificationRows=[];notificationResponseRows={};notificationMessageRows={};
  notificationsReady=false;notifiedIds.clear();closeNotificationPanel();updateNotificationBell();
  if(page==='instructor')instructorLogin();
 }catch(e){error(e)}
}

function instructorDialog(title,body,confirmLabel,danger=false){
 const dialog=document.createElement('dialog');
 dialog.className='instructor-dialog no-print';
 dialog.setAttribute('aria-labelledby','instructor-dialog-title');
 dialog.innerHTML=`<form>
  <h2 id="instructor-dialog-title">${h(title)}</h2>${body}
  <p class="instructor-dialog-error" role="alert" hidden></p>
  <div class="instructor-actions">
   <button type="button" class="btn ghost" data-dialog-cancel>Cancel</button>
   <button type="submit" class="btn ${danger?'instructor-danger':'primary'}" data-dialog-confirm>${h(confirmLabel)}</button>
  </div>
 </form>`;
 document.body.append(dialog);
 dialog.querySelector('[data-dialog-cancel]').onclick=()=>dialog.close();
 dialog.addEventListener('cancel',event=>{if(instructorClassBusy)event.preventDefault()});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.showModal();
 return dialog;
}

async function runInstructorClassAction(dialog,action){
 if(instructorClassBusy)return;
 const buttons=dialog.querySelectorAll('button');
 const message=dialog.querySelector('.instructor-dialog-error');
 instructorClassBusy=true;
 message.hidden=true;
 buttons.forEach(b=>{b.disabled=true});
 try{
  await action();
  dialog.close();
 }catch(e){
  message.textContent=e.message||String(e);
  message.hidden=false;
 }finally{
  instructorClassBusy=false;
  buttons.forEach(b=>{b.disabled=false});
 }
}

function showCreateClass(){
 const dialog=instructorDialog('New class',`
  <label>Class title<input id="new-class-title" required minlength="3" placeholder="Leadership 101 Cohort A" autofocus></label>
  <label>Default scenario<select id="new-class-scenario" required>
   ${scenarios.map(s=>`<option value="${h(s.id)}">${h(s.title)}</option>`).join('')}
  </select></label>
  <label class="l101-hold-setting"><input id="new-class-hold" type="checkbox"><span>Wait for instructor assignment</span></label>
 `,'Create class');
 dialog.querySelector('form').onsubmit=event=>{
  event.preventDefault();
  const title=val('new-class-title').trim(),scenario=val('new-class-scenario');
  if(title.length<3||!scenario){
   const message=dialog.querySelector('.instructor-dialog-error');
   message.textContent='Enter a class title and select a scenario.';
   message.hidden=false;
   return;
  }
  const mode=dialog.querySelector('#new-class-hold').checked?'hold':'default';
  return runInstructorClassAction(dialog,async()=>{
   const result=await db.from('l101_live_classes').insert({
    title,scenario_id:scenario,instructor_id:instructorUser.id,assignment_mode:mode
   }).select('id').single();
   if(result.error)throw result.error;
   requestedClass=result.data.id;
   instructorView='overview';
   classSearch='';classStatus='all';
   await instructorRefresh();
   flash('Classroom created');
  });
 };
}

function showClassManagement(classroom,action){
 if(!['clear','delete'].includes(action))return;
 const clear=action==='clear';
 const confirmation=action.toUpperCase();
 const label=clear?'Clear activity':'Delete class';
 const dialog=instructorDialog(label,`
  <p><strong>${h(classroom.title)}</strong> <code>${h(classroom.code)}</code></p>
  <p>${clear?'All student activity in this class will be permanently removed. The class setup and join code will stay available.':'This class and its student activity will be permanently removed. The join code will stop working.'}</p>
  <label>Type ${confirmation} to confirm<input id="class-action-confirmation" autocomplete="off" autofocus></label>
 `,label,true);
 const input=dialog.querySelector('#class-action-confirmation'),button=dialog.querySelector('[data-dialog-confirm]');
 const entered=()=>input.value.trim().toUpperCase();
 button.disabled=true;
 input.oninput=()=>{button.disabled=entered()!==confirmation||instructorClassBusy};
 dialog.querySelector('form').onsubmit=event=>{
  event.preventDefault();
  if(entered()!==confirmation)return;
  return runInstructorClassAction(dialog,async()=>{
   const result=await db.rpc('l101_manage_class',{
    p_class_id:classroom.id,p_action:action,p_confirmation:entered()
   });
   if(result.error)throw result.error;
   responses.forEach(r=>instructorReviewDrafts.delete(r.id));
   instructorReview='';
   if(!clear&&selectedClass===classroom.id)selectedClass='';
   notificationRows=notificationRows.filter(n=>n.class_id!==classroom.id);
   updateNotificationBell();
   await instructorRefresh();
   await loadInstructorNotifications(false);
   flash(clear?'Class activity cleared.':'Class deleted.');
  }).finally(()=>{if(dialog.open)input.oninput()});
 };
}

async function toggleClass(){try{var c=currentClass(),r=await db.from('l101_live_classes').update({is_open:!c.is_open}).eq('id',c.id);if(r.error)throw r.error;await instructorRefresh()}catch(e){error(e)}}
async function reopenStudentDecision(responseId){
 var r=responses.find(function(x){return x.id===responseId}),who=participants.find(function(p){return p.id===(r&&r.participant_id)});
 if(!r)return;
 if(!window.confirm('Reopen checkpoint '+(r.observation_index+1)+' for '+(who&&who.display_name||'this learner')+'? Later decisions will also reopen, and prior submissions stay in the history.'))return;
 try{var result=await db.rpc('l101_reopen_response',{p_response_id:responseId});if(result.error)throw result.error;flash('Checkpoint reopened. The learner can try again.');await loadInstructorNotifications(false);await instructorRefresh()}catch(e){error(e)}
}
async function saveRating(id){
 const rating=app.querySelector('[data-rating="'+id+'"]');
 const grade=rating?.dataset.grade,button=app.querySelector('[data-save-rating="'+id+'"]');
 if(!ratingValues.includes(grade)){flash('Choose Positive, Neutral, or Negative.',true);return;}
 if(!button||button.disabled)return;
 button.disabled=true;
 try{
  const result=await db.from('l101_live_responses').update({
   rating:grade,observer_comment:val('comment-'+id),rubric:rubricFromForm('response-rubric-'+id),updated_at:new Date().toISOString()
  }).eq('id',id).is('rating',null).select('id');
  if(result.error)throw result.error;
  instructorReviewDrafts.delete(id);
  flash(result.data?.length?'Observer evaluation saved':'This response was already evaluated.',!result.data?.length);
  await instructorRefresh();
  await loadInstructorNotifications(false);
 }catch(e){error(e)}finally{if(button.isConnected)button.disabled=false}
}
async function releaseInject(){if(injectBusy)return;injectBusy=true;var button=document.getElementById('release-inject');if(button)button.disabled=true;try{var split=val('inject-selector').split('::'),id=split[0],index=Number(split[1]),selected=scenarios.find(function(x){return x.id===id}),inj=selected&&selected.payload&&selected.payload.injects[index],c=currentClass();if(!inj){flash('Choose an available inject.',true);return}var r=await db.from('l101_live_injects').insert({class_id:c.id,title:inj.title,description:inj.text,target_scenario_id:id});if(r.error)throw r.error;flash('Scenario-specific inject released.');await instructorRefresh()}catch(e){error(e)}finally{injectBusy=false;if(button&&button.isConnected)button.disabled=false}}

async function loadClassReportExtras(ids){
 const keys=['response_history','dialogue','recovery_plans','story_runs','story_events'];
 if(!ids.length)return Object.fromEntries(keys.map(key=>[key,[]]));
 const extra=await Promise.all([
  db.from('l101_live_response_history').select('participant_id,observation_index,event_kind,submitted_text,option_index,rating,observer_comment,changed_at').in('participant_id',ids),
  db.from('l101_live_dialogue_steps').select('participant_id,character_index,turn_index,chosen_text,reply_text,coaching_tip,delta,next_turn').in('participant_id',ids),
  db.from('l101_live_recovery_plans').select('participant_id,observation_index,plan').in('participant_id',ids),
  db.from('l101_live_story_runs').select('participant_id,current_node,trust_score,pressure_score,finished_at').in('participant_id',ids),
  db.from('l101_live_story_events').select('participant_id,node_id,choice_text,reaction,coaching,trust_delta,pressure_delta,inject_id,created_at').in('participant_id',ids).order('created_at',{ascending:true})
 ]);
 for(const result of extra)if(result.error)throw result.error;
 return Object.fromEntries(keys.map((key,index)=>[key,extra[index].data||[]]));
}

async function exportClass(){
 const classroom=currentClass(),roster=participants,decisions=responses,updates=injects;
 if(!classroom)return;
 try{
  const extra=await loadClassReportExtras(roster.map(p=>p.id));
  download('Leadership101-Class-'+classroom.code+'.json',{classroom,participants:roster,responses:decisions,injects:updates,...extra});
 }catch(e){error(e)}
}

async function printParticipant(id){
 const p=participants.find(student=>student.id===id),scenario=scenarioForParticipant(p),classroom=currentClass();
 if(!p||!scenario||!classroom)return;
 const decisions=responses.filter(r=>r.participant_id===p.id);
 try{
  const extra=await loadClassReportExtras([id]);
  setPrint({
   participant:{name:p.display_name,reflection:p.reflection},class:{title:classroom.title},
   scenario:{title:scenario.title,moments:scenario.payload.moments,characters:scenario.payload.characters||[]},
   responses:decisions,dialogue:extra.dialogue,recovery_plans:extra.recovery_plans,
   story:{run:extra.story_runs[0],history:extra.story_events.map(e=>({
    node_id:e.node_id,choice:e.choice_text,reaction:e.reaction,coaching:e.coaching,is_inject:!!e.inject_id
   }))},
   response_history:extra.response_history.map(e=>({
    observation_index:e.observation_index,event:e.event_kind,rating:e.rating,submitted_text:e.submitted_text,changed_at:e.changed_at
   }))
  });
  window.print();
 }catch(e){error(e)}
}
function normalizeScenario(raw){var o=JSON.parse(JSON.stringify(raw));if(!o.id)o.id='custom-'+Date.now()+'-'+Math.floor(Math.random()*10000);if(!o.title||!Array.isArray(o.moments))throw Error('Scenario requires a title and an observations/moments array.');o.characters=Array.isArray(o.characters)?o.characters:[];o.injects=Array.isArray(o.injects)?o.injects:[];return o}
async function saveScenarios(list){for(var i=0;i<list.length;i++){var o=normalizeScenario(list[i]);var r=await db.from('l101_live_scenarios').upsert({id:o.id,title:o.title,payload:o,owner_id:instructorUser.id});if(r.error)throw r.error}flash(list.length+' scenarios saved to the online library');await instructorRefresh()}
function importScenarios(event){var file=event.target.files&&event.target.files[0];if(!file)return;file.text().then(function(txt){var obj=JSON.parse(txt),list=Array.isArray(obj)?obj:Array.isArray(obj.scenarios)?obj.scenarios:[obj];return saveScenarios(list)}).catch(error)}
function editScenario(id){var sc=scenarios.find(function(s){return s.id===id}),obj=sc?sc.payload:{id:'custom-'+Date.now(),title:'New Leadership Scenario',subtitle:'',description:'',briefing:'',mission:'',characters:[],injects:[],moments:[{title:'First observation',trainee:'Team member',behavior:'Describe an observable behavior.',context:'Background context.',cues:'What should the leader notice?',question:'How should the leader respond?',verify:'How will the leader check improvement?',options:[{action:'Respond with supportive accountability.',reaction:'The team member listens.',outcome:'effective'}]}]};editingScenario=id||'';
app.innerHTML='<div class="panel"><div class="spread"><h2>Scenario Builder</h2><button class="btn" id="back-library">Back to Instructor Dashboard</button></div><p class="muted">Advanced authoring: edit the complete scenario JSON, including its observations, choices, characters, and injects. You can also author scenarios in the offline Studio and import them here.</p><label>Editable scenario JSON<textarea id="scenario-json" style="min-height:530px;font:12px/1.55 ui-monospace,SFMono-Regular,Consolas,monospace">'+h(JSON.stringify(obj,null,2))+'</textarea></label><div class="row" style="margin-top:13px"><button class="btn gold" id="save-scenario">Save Scenario</button><button class="btn ghost" id="export-scenario">Download JSON</button></div></div>';
document.getElementById('back-library').onclick=function(){instructorRefresh()};
document.getElementById('save-scenario').onclick=async function(){try{var current=normalizeScenario(JSON.parse(val('scenario-json')));if(editingScenario&&current.id!==editingScenario)throw Error('Do not change the ID of an existing scenario; duplicate it as a new scenario instead.');await saveScenarios([current])}catch(e){error(e)}};
document.getElementById('export-scenario').onclick=function(){try{download('Leadership101-Scenario.json',JSON.parse(val('scenario-json')))}catch(e){error(e)}};
}
init();
})();
