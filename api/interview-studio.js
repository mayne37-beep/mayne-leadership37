import { randomBytes, createHash } from 'node:crypto';
import QRCode from 'qrcode';
import { authorized } from './lesson-studio.js';
import { formsBlobStore } from '../src/forms-studio/storage.js';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const str=(x,max)=>typeof x==='string'&&x.length<=max;
const validAsset=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validClip=a=>a&&Number.isInteger(a.person)&&a.person>=0&&a.person<6&&str(a.text,1200)&&a.text.trim()&&['script','question'].includes(a.kind);
const validAudio=a=>validClip(a)&&str(a.data,2800000)&&/^data:audio\/(mpeg|wav);base64,[A-Za-z0-9+/]+={0,2}$/.test(a.data);
const keys=['prepSeconds','answerLimit','autoStop','autoSpeak','speakerMode','mirror','darkMode','quality','autoDownload','showCoaching','roundSize','categoryFilter','positionTitle','interviewMode','environment','rehearsalRound','autoRecord','followups','closingQuestion','hideTimer','sessionVideo','customFollowups','voicesEnabled','voiceRate','missingAudioSilent'];
export function validateConfig(c){
 if(!c||!Array.isArray(c.questions)||!c.questions.length||c.questions.length>150||!c.questions.every(q=>str(q?.text,1200)&&q.text.trim()&&str(q.category,100)&&q.category.trim()))throw fail(400,'Provide 1–150 valid questions.');
 if(!Array.isArray(c.panel)||c.panel.length!==3||new Set(c.panel).size!==3||!c.panel.every(x=>Number.isInteger(x)&&x>=0&&x<6))throw fail(400,'Select three interviewers.');
 const config={};for(const k of keys){let v=c.config?.[k];if(typeof v==='boolean'||str(v,k==='customFollowups'?5000:160))config[k]=v;}
 const voiceMap=Object.fromEntries(c.panel.flatMap(person=>{
  const selection=c.config?.voiceMap?.[person];
  return str(selection,512)&&selection.length?[[person,selection]]:[];
 }));
 const voiceSource=['local','browser'].includes(c.config?.voiceSource)?c.config.voiceSource:'recorded';
 Object.assign(config,{studentMode:true,voiceMap,voiceSource,recordedVoiceVersion:c.config?.recordedVoiceVersion===2?2:1});
 const audio=c.audio||[];if(!Array.isArray(audio)||audio.length>300||!audio.every(a=>a&&Number.isInteger(a.person)&&a.person>=0&&a.person<6&&str(a.text,1200)&&['script','question'].includes(a.kind)&&str(a.data,1400000)&&/^data:audio\/(mpeg|wav);base64,[A-Za-z0-9+/]+={0,2}$/.test(a.data)))throw fail(400,'Invalid audio library. Use MP3/WAV clips up to 1 MB.');
 const refs=c.audioRefs||[];if(!Array.isArray(refs)||refs.length>1100||!refs.every(a=>validClip(a)&&validAsset(a.asset)))throw fail(400,'Invalid saved audio manifest.');
 const questions=c.questions.map(({category,text,interviewer})=>({
  category,text,...(Number.isInteger(interviewer)&&interviewer>=0&&interviewer<6?{interviewer}:{}),
 }));
 return {questions,panel:c.panel,config,audio:audio.filter(a=>a.kind==='script'||questions.some(q=>q.text===a.text)).map(({person,text,kind,data})=>({person,text,kind,data})),audioRefs:refs.filter(a=>a.kind==='script'||questions.some(q=>q.text===a.text)).map(({person,text,kind,asset})=>({person,text,kind,asset}))};
}
export function makeService(store,{now=()=>Date.now(),id=()=>randomBytes(16).toString('hex'),qr=link=>QRCode.toDataURL(link,{width:360,margin:3,errorCorrectionLevel:'M'})}={}){return async(action,p,admin,origin)=>{
 if(!['publish','view','qr','close','audio-put','audio-get'].includes(action))throw fail(400,'Unknown action.');if(!['view','audio-get'].includes(action)&&!admin)throw fail(401,'Instructor site access required.');
 if(action==='audio-put'){if(!validAudio(p))throw fail(400,'Invalid recording. Use MP3/WAV up to 2 MB.');const clip={person:p.person,text:p.text,kind:p.kind,data:p.data};const asset=createHash('sha256').update(JSON.stringify(clip)).digest('hex');const path='interview-studio/audio/'+asset+'.json';if(!await store.read(path)){if(!await store.write(path,clip)&&!await store.read(path))throw fail(409,'Retry saving audio.');}return {asset};}
 if(action==='publish'){if(!str(p.name,120)||!p.name.trim()||![1,7,30].includes(p.days))throw fail(400,'Invalid session name or duration.');const c=validateConfig(p.config);if(JSON.stringify(c).length>3000000)throw fail(413,'Published audio and settings exceed 3 MB. Use shorter compressed MP3 clips.');const key=id(),expires=now()+p.days*86400000;const event={id:key,name:p.name.trim(),expires,closed:false,config:{...c,id:key}};if(!await store.write('interview-studio/'+key+'.json',event))throw fail(409,'Try publishing again.');return {id:key,name:event.name,expires,closed:false};}
 if(!validId(p.id))throw fail(404,'Interview session unavailable.');const path='interview-studio/'+p.id+'.json';const current=await store.read(path);if(!current?.event)throw fail(404,'Interview session unavailable.');const e=current.event;
 if(action==='close'){if(!e.closed&&!await store.write(path,{...e,closed:true},current.etag))throw fail(409,'Session updated; retry closing.');return {closed:true};}
 if(e.closed||e.expires<=now())throw fail(410,'This interview session has closed or expired. Ask your instructor for a new link.');
 if(action==='audio-get'){if(!validAsset(p.asset))throw fail(404,'Recording unavailable.');const ref=e.config.audioRefs?.find(a=>a.asset===p.asset);if(!ref)throw fail(404,'Recording unavailable.');const clip=(await store.read('interview-studio/audio/'+p.asset+'.json'))?.event;if(!validAudio(clip)||clip.person!==ref.person||clip.text!==ref.text||clip.kind!==ref.kind)throw fail(404,'Recording unavailable.');return {data:clip.data};}
 if(action==='view')return {name:e.name,expires:e.expires,config:e.config};
 return {qr:await qr(origin+'/interview-join.html?session='+e.id)};
 }};
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');const send=(status,data)=>res.status(status).json(data);
 if(req.method!=='POST')return send(405,{error:'Use POST.'});const host=req.headers['x-forwarded-host']||req.headers.host;const origin='https://'+host;if(!host||req.headers.origin!==origin)return send(403,{error:'Request origin rejected.'});if(!/^application\/json\b/i.test(req.headers['content-type']||''))return send(415,{error:'JSON required.'});
 const {action,payload}=req.body||{};if(!payload||typeof payload!=='object'||Array.isArray(payload)||JSON.stringify(payload).length>3150000)return send(400,{error:'Invalid or oversized session request.'});const token=process.env.BLOB_READ_WRITE_TOKEN,secret=process.env.LEADERSHIP_ACCESS_SECRET;if(!token||!secret)return send(503,{error:'Session storage unavailable.'});const admin=authorized(req.headers.cookie,secret,process.env.LEADERSHIP_ACCESS_PIN_VERIFIER);
 try{return send(200,await makeService(formsBlobStore(token,process.env.VERCEL_ENV==='production'?'production':'preview'))(action,payload,admin,origin));}catch(e){if(e.status)return send(e.status,{error:e.message});console.error('Interview session failure',e?.name);return send(503,{error:'Session temporarily unavailable. Try again.'});}
}
