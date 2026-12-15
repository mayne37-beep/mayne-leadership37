import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeService, validateConfig } from '../../api/interview-studio.js';

const origin='https://www.mayneleadership.com';
const config={questions:[{text:'Describe a time you helped your team.',category:'Leadership'}],panel:[1,2,4],config:{studentMode:false,positionTitle:'Analyst',secret:'never copied'},audio:[]};
function fixture(){
 let clock=1700000000000, serial=0;
 const rows=new Map();
 const store={read:async p=>rows.get(p),write:async(p,event,etag)=>{const r=rows.get(p);if(r&&r.etag!==etag)return false;rows.set(p,{event,etag:String(Number(r?.etag||0)+1)});return true}};
 const api=makeService(store,{now:()=>clock,id:()=>String(++serial).padStart(32,'0'),qr:async link=>link});
 return {api,advance:ms=>{clock+=ms}};
}
test('publish, anonymous viewing, protected mutations, and expiry',async()=>{
 const {api,advance}=fixture();
 const p={name:'Class practice',days:1,config};
 await assert.rejects(api('publish',p,false,origin),e=>e.status===401);
 const {id}=await api('publish',p,true,origin);
 const guest=await api('view',{id},false,origin);
 assert.equal(guest.config.config.studentMode,true);
 assert.equal(guest.config.config.secret,undefined);
 assert.deepEqual(guest.config.panel,[1,2,4]);
 assert.equal((await api('qr',{id},true,origin)).qr,origin+'/interview-join.html?session='+id);
 for(const action of ['close','qr'])await assert.rejects(api(action,{id},false,origin),e=>e.status===401);
 await assert.rejects(api('view',{id:'invalid'},false,origin),e=>e.status===404);
 advance(86400001);
 await assert.rejects(api('view',{id},false,origin),e=>e.status===410);
});
test('closing a session prevents future anonymous opens',async()=>{
 const {api}=fixture();
 const {id}=await api('publish',{name:'Class',days:7,config},true,origin);
 await api('close',{id},true,origin);
 await assert.rejects(api('view',{id},false,origin),e=>e.status===410);
});
test('reject invalid panels and questions; discard stale question audio',()=>{
 assert.throws(()=>validateConfig({...config,panel:[1,1,2]}),e=>e.status===400);
 assert.throws(()=>validateConfig({...config,questions:[]}),e=>e.status===400);
 const clip={person:1,text:'Old question',kind:'question',data:'data:audio/mpeg;base64,AAAA'};
 assert.deepEqual(validateConfig({...config,audio:[clip]}).audio,[]);
});
test('guest route is public but instructor route stays behind existing PIN',()=>{
 const middleware=readFileSync(new URL('../../middleware.js',import.meta.url),'utf8');
 assert.match(middleware,/['"]\/interview-join\.html['"]/);
 assert.match(middleware,/['"]\/api\/interview-studio['"]/);
 assert.doesNotMatch(middleware,/['"]\/interview-studio\.html['"]/);
 for(const page of ['interview-join.html','interview-studio.html'])assert.match(readFileSync(new URL('../../'+page,import.meta.url),'utf8'),/embeddedQuestionBank/);
});



test('guest never receives a live generation setting; static panel is unconditional',()=>{
 const c=validateConfig({...config,config:{voiceSource:'neural',panelAnimation:true}});
 assert.equal(c.config.voiceSource,'recorded');
 assert.equal(c.config.panelAnimation,undefined);
 assert.equal(c.config.recordedVoiceVersion,1);
 assert.equal(validateConfig({...config,config:{voiceSource:'local'}}).config.voiceSource,'local');
});
test('private reusable clips are only served through active session manifests',async()=>{
 const {api,advance}=fixture();
 const clip={person:1,text:config.questions[0].text,kind:'question',data:'data:audio/wav;base64,AAAA'};
 await assert.rejects(api('audio-put',clip,false,origin),e=>e.status===401);
 const {asset}=await api('audio-put',clip,true,origin);
 assert.equal((await api('audio-put',clip,true,origin)).asset,asset);
 const {id}=await api('publish',{name:'Recorded class',days:1,config:{...config,audioRefs:[{person:1,text:clip.text,kind:'question',asset}]}},true,origin);
 assert.equal((await api('view',{id},false,origin)).config.audioRefs[0].asset,asset);
 assert.equal((await api('audio-get',{id,asset},false,origin)).data,clip.data);
 const other=await api('publish',{name:'Other class',days:1,config},true,origin);
 await assert.rejects(api('audio-get',{id:other.id,asset},false,origin),e=>e.status===404);
 await api('close',{id},true,origin);
 await assert.rejects(api('audio-get',{id,asset},false,origin),e=>e.status===410);
});
test('instructor generation only, static guest portrait, and reusable recording playback',async()=>{
 const {Script}=await import('node:vm');
 for(const page of ['interview-studio.html','interview-join.html']){
  const html=readFileSync(new URL('../../'+page,import.meta.url),'utf8');
  const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(()=>new Script(source));
  assert.doesNotMatch(source,/faceRig|mouthWarp|waitingMotionToggle|liveMotionToggle/);
  assert.match(html,/\.person \.portrait\{animation:none!important;transform:none!important/);
  assert.match(source,/const neuralAvailable=\(\)=>webInstructor/);
  assert.match(source,/indexedDB.open\('mayne-interview-recorded-voices-v1'/);
  const speech=source.slice(source.indexOf('function speakLine('),source.indexOf('\nfunction speakQuestion'));
  assert.doesNotMatch(speech,/neuralRequest/);
  assert.match(speech,/clipData\(clip\)/);
 }
});


test('anonymous interview loads saved audio without initializing a worker',async()=>{
 const {JSDOM,VirtualConsole}=await import('jsdom');
 const clip={person:0,text:'Describe a time you helped your team.',kind:'question',asset:'a'.repeat(64)};
 let workers=0,played=0,requests=[];
 const html=readFileSync(new URL('../../interview-join.html',import.meta.url),'utf8').replace('await loadLibrary();setupWebSharing();','await loadLibrary();setupWebSharing();window.__testSpeech=()=>new Promise(resolve=>speakLine(bank[0].text,0,resolve));');
 const vc=new VirtualConsole(),errors=[];vc.on('jsdomError',e=>errors.push(e.message));vc.on('error',e=>errors.push(String(e)));
 const dom=new JSDOM(html,{url:'https://www.mayneleadership.com/interview-join.html?session='+'1'.repeat(32),runScripts:'dangerously',virtualConsole:vc,beforeParse(w){
  w.scrollTo=()=>{};
  w.Worker=class{constructor(){workers++;throw Error('Unexpected student AI worker');}};
  w.Audio=class{constructor(src){this.src=src;}pause(){}play(){played++;queueMicrotask(()=>this.onended?.());return Promise.resolve();}};
  w.fetch=async(url,opts)=>{const {action}=JSON.parse(opts.body);requests.push(action);return {ok:true,json:async()=>action==='view'?{config:{id:'test',...config,panel:[0,1,2],config:{voiceSource:'neural',voicesEnabled:true},audioRefs:[clip]}}:{data:'data:audio/wav;base64,AAAA'}};};
 }});
 try{
  for(let i=0;i<100&&!dom.window.__testSpeech;i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(typeof dom.window.__testSpeech,'function',errors.join('; '));
  await dom.window.__testSpeech();
  assert.equal(played,1);assert.equal(workers,0);assert.deepEqual(requests,['view','audio-get']);
  assert.equal(dom.window.document.querySelectorAll('#panelGrid canvas').length,0);
 }finally{dom.window.close();}
});
