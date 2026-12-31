import {themes,rings,media,clock} from './plus.js'
import {$,api,getRoom,invite,qr,channel,backgrounds} from './shared.js'
const room=getRoom(),demo=room==='preview',bus=typeof BroadcastChannel==='function'?new BroadcastChannel(channel(room)):null
const track=new Audio()
track.loop=true
let lastAudio='',s,signature='',current='',enabled=false,local=false,lastGood=Date.now(),refresh=0,rotation=0,nextScene=0,nextCard=0,prevTrack=-2,toolTime,shown=new Set(),lastId='',active=[],stale=false
const sample={config:{title:'Leadership 101',questions:['What did a leader do to earn your trust?'],style:{speed:16,volume:20,dim:25,track:3,density:2,seconds:8,recycle:true,scenes:[4,6,13,14]}},round_no:0,display:'waterfall',posts:['She gave me credit in the room where the decision was made.','He called me after the meeting to see if I was okay.','When I made a mistake, we fixed it together.','She asked what we needed and followed through.','He remembered my daughter’s graduation.','I could disagree with her and still get the next assignment.','He asked the night shift first.','She listened.','I had room to learn.','When she didn’t know, she said so.'].map((body,id)=>({body,id,author:''}))}
if(!demo)qr(room,320);else {
 $('sample').hidden=false
 sample.controls={};sample.posts.push(...['I will give credit in the meeting.','I will explain the reason for the change.','I will ask for a different opinion.'].map((body,i)=>({body,id:10+i,author:''})))
 sample.config.questions.push('What should leaders do next?')
 sample.posts.forEach((p,i)=>{p.audience=i%5;p.round_no=i<10?0:1})
 const menu=element('select');menu.style.cssText='width:auto;display:inline;padding:6px;font-size:12px'
 for(const mode of ['waterfall','ripple','wall','float','mosaic','single','cloud','split','closing'])menu.add(new Option(mode,mode))
 menu.onchange=()=>{sample.display=menu.value;sample.controls.compare=1;poll()}
 $('tools').append(menu)
 const freeze=element('button','','Freeze');freeze.onclick=()=>{sample.controls.freeze=!sample.controls.freeze;freeze.textContent=sample.controls.freeze?'Resume':'Freeze';render()};$('tools').append(freeze)
}
function clear(){turn=-1;elapsed=0;$('extra').replaceChildren();active.forEach(x=>x.node.remove());active=[];$('cloud').replaceChildren();$('statement').textContent='';shown.clear();nextCard=0;lastId=''}
function black(){return local||stale||!s||s.display==='black'}
function silence(){lastAudio='';clearInterval(fade);$('clip').pause();track.pause();$('blank').hidden=false;clear();signature=''}
let videoURL='',musicURL='',version=-1,lastTick=0,elapsed=0,turn=-1,fade
async function loadMedia(st){
 const v=version=st.media||0
 const read=k=>media(room,k).catch(()=>'')
 const [video,music]=await Promise.all([st.video?read('video'):'',st.music?read('music'):''])
 if(v!==version)return
 for(let url of [videoURL,musicURL])if(url)URL.revokeObjectURL(url)
 videoURL=video;musicURL=music
 const clip=$('clip');clip.hidden=!video
 if(video){clip.src=video;clip.play().catch(()=>clip.hidden=true)}else{clip.pause();clip.removeAttribute('src')}
 audio()
}
function audio(){
 clearInterval(fade)
 if(!enabled||black()){track.pause();return}
 const st=s.config.style
 const url=st.music&&musicURL|| (st.track>=0?'/assets/reflection/'+st.track+'.mp3':'')
 const target=s.controls?.quiet||s.display==='closing'||!url?0:st.volume/100
 function step(){
 if(prevTrack!==url&&track.volume>.01&&!track.paused){track.volume=Math.max(0,track.volume-.035);return}
 if(prevTrack!==url){track.pause();track.volume=0;prevTrack=url;if(url)track.src=url}
 if(target&&track.paused)track.play().catch(()=>{enabled=false;$('audio').textContent='Enable audio';clearInterval(fade)})
 let delta=target-track.volume
 if(Math.abs(delta)<.012){track.volume=target;if(!target)track.pause();clearInterval(fade)}
 else track.volume+=Math.sign(delta)*.012
 }
 fade=setInterval(step,50);step()
}
function element(tag,cls='',text=''){
 const el=document.createElement(tag);el.className=cls;el.textContent=text;return el
}
function tile(p){
 const el=element('div','tile',p.body)
 el.append(element('small','', (p.author||'Anonymous')+(p.edited?' · edited':'')))
 return el
}
function page(n){
 if(turn===n)return;turn=n
 let {posts,display:d,round_no:i,config:c,controls:k={}}=s
 const stage=$('extra');stage.replaceChildren();stage.className=d
 if(!posts.length){stage.append(element('h2','','Waiting for reflections…'));return}
 const cycle=(a,num)=>Array.from({length:Math.min(num,a.length)},(_,j)=>a[(n*num+j)%a.length])
 if(d==='split'){
 for(let j of [k.compare,i]){
 const side=element('div','column'),group=posts.filter(p=>p.round_no===j)
 side.append(element('small','','Round '+(j+1)),element('h3','',c.questions[j]))
 if(!group.length)side.append(element('p','','No approved responses yet.'))
 for(let p of cycle(group,innerWidth<700?1:2))side.append(tile(p))
 stage.append(side)
 }
 }else if(d==='ripple'){
 const field=element('div','field'),list=element('div','effects')
 field.append(element('strong','', 'Decision'))
 rings.forEach((name,j)=>{
 const ring=element('div','ring');ring.append(element('span','',name));ring.style.setProperty('--j',j);field.append(ring)
 const group=posts.filter(p=>p.audience===j),box=element('div','effect')
 box.style.setProperty('--j',j);box.append(element('small','',name+' · '+group.length),element('div','',group.length?cycle(group,1)[0].body:'…'))
 list.append(box)
 })
 stage.append(field,list)
 }else{
 const size=d==='single'?1:innerWidth<650?2:d==='mosaic'?9:d==='wall'?6:4
 for(const p of cycle(posts,size))stage.append(tile(p))
 }
}
function transport(){
 const frozen=!!s.controls?.freeze
 document.body.classList.toggle('still',frozen)
 if(frozen||black())$('clip').pause()
 else if(videoURL&&$('clip').paused)$('clip').play().catch(()=>{})
}
let recorder,capture,chunks=[]
$('record').onclick=async()=>{
 if(recorder?.state==='recording'){recorder.stop();return}
 try{
 if(!navigator.mediaDevices?.getDisplayMedia||!window.MediaRecorder)throw Error()
 capture=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true,preferCurrentTab:true})
 if(capture.getVideoTracks()[0].getSettings().displaySurface&&capture.getVideoTracks()[0].getSettings().displaySurface!=='browser'){capture.getTracks().forEach(t=>t.stop());alert('Select only the presentation tab.');return}
 chunks=[];recorder=new MediaRecorder(capture)
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
 recorder.onstop=()=>{const url=URL.createObjectURL(new Blob(chunks,{type:recorder.mimeType})),a=element('a');a.href=url;a.download='Reflection.'+(recorder.mimeType.includes('mp4')?'mp4':'webm');a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);capture.getTracks().forEach(t=>t.stop());$('record').textContent='Record tab'}
 capture.getVideoTracks()[0].onended=()=>{if(recorder.state==='recording')recorder.stop()}
 recorder.start(1000);$('record').textContent='Stop & save'
 }catch{capture?.getTracks().forEach(t=>t.stop());alert('Recording requires screen sharing permission in a supported desktop browser. Select the presenter tab and include tab audio.')}
}

function photo(now){
 const st=s.config.style,pool=st.scenes.length?st.scenes:backgrounds.map((_,i)=>i)
 let src=st.custom?localStorage.getItem(channel(room)+'.image'):null
 src||='/assets/reflection/'+pool[rotation++%pool.length]+'.webp'
 nextScene=now+1000*st.seconds
 if(src===current)return
 current=src;let img=new Image();img.onload=()=>{if(src!==current)return;let old=$('scene').lastElementChild;$('scene').append(img);requestAnimationFrame(()=>img.className='on');if(old)setTimeout(()=>old.remove(),1300)};img.src=src
}
function cloud(){
 const counts=new Map(),skip=new Set('a an and as at be by for from had has have he her him his i in is it me my of on our she that the their them they this to us was we were when with you your'.split(' '))
 for(let p of s.posts)for(let w of p.body.toLowerCase().match(/[\p{L}\p{N}’'-]+/gu)||[])if(w.length>1&&!skip.has(w))counts.set(w,(counts.get(w)||0)+1)
 let sorted=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,32)
 sorted.forEach(([word,n],i)=>{let t=document.createElement('span');t.textContent=word;t.title=String(n);t.style.color=['#ffce83','#a1f2de','#fff','#c4d4ff'][i%4];t.style.fontSize='clamp(17px,'+(1.25+3.9*Math.sqrt(n/sorted[0][1])/(1+i*.06))+'vw,90px)';$('cloud').append(t)})
 if(!sorted.length)$('statement').textContent='Waiting for words…'
}
function render(){
 if(black()){silence();return}
 $('blank').hidden=true
 let {display:d,config:c,round_no:i,posts,locked}=s,st=c.style
 if(version!==(st.media||0))loadMedia(st)
 transport()
 const audioKey=JSON.stringify([d,st,s.controls?.quiet])
 if(lastAudio!==audioKey){lastAudio=audioKey;audio()}
 const key=JSON.stringify([i,d,st,locked,s.controls?.theme,s.controls?.compare,d==='waterfall'?null:posts])
 if(signature!==key){
 signature=key;clear();nextScene=0
 document.body.classList.remove('glass','paper','plain');document.body.classList.add(st.skin||'glass')
 document.body.style.setProperty('--size',(st.font||100)/100);document.body.style.setProperty('--alpha',(st.opacity||88)/100)
 $('label').textContent=c.title+'  /  Round '+(i+1)+(locked?'  ·  Closed':'')
 $('question').textContent=d==='split'?'Two perspectives':(s.controls?.theme?s.controls.theme+' · ':'')+c.questions[i];$('heading').hidden=d==='closing'
 $('shade').style.opacity=d==='closing'?'1':st.dim/100
 $('cloud').hidden=d!=='cloud';$('stream').hidden=d!=='waterfall'
 $('qrBox').hidden=demo||locked||d==='closing'||(d!=='waiting'&&!st.qr)
 $('qrBox').classList.toggle('big',d==='waiting')
 $('link').hidden=d!=='waiting'||locked||demo;$('link').textContent=invite(room).split('://')[1]
 $('statement').style.fontSize=''
 if(d==='waiting'&&locked)$('statement').textContent='Responses closed'
 if(d==='cloud')cloud()
 if(['ripple','split','wall','float','single','mosaic'].includes(d))page(0)
 if(d==='spotlight'&&posts[0]){
 $('shade').style.opacity='.78'
 const p=posts[0];$('statement').textContent=p.body+'\n\n'+(p.author||'Anonymous')+(p.edited?' · edited':'')
 if(p.body.length>140)$('statement').style.fontSize='clamp(18px,2.2vw,50px)'
 }
 if(d==='closing')$('statement').textContent=c.closing||'What will you do differently?'
 audio()
 }
 if(d==='waterfall'){
 $('statement').textContent=posts.length?'':'Waiting for reflections…'
 active=active.filter(x=>{if(posts.some(p=>p.id===x.id&&p.body===x.body&&p.edited===x.edited))return true;x.node.remove();shown.delete(x.id);return false})
 }
}
function add(now){
 const st=s.config.style,stream=$('stream'),W=stream.clientWidth,H=stream.clientHeight
 let choices=s.posts.filter(p=>!active.some(x=>x.id===p.id))
 let p=choices.find(x=>!shown.has(x.id))
 if(!p&&st.recycle){if(choices.length>1)choices=choices.filter(x=>x.id!==lastId);p=choices[Math.floor(Math.random()*choices.length)]}
 if(!p||!H||!W)return
 let node=document.createElement('article'),head=document.createElement('div')
 head.textContent=(p.author||'Anonymous')+(p.edited?' · edited':'');node.append(head,document.createTextNode(p.body));stream.append(node)
 const width=W*(W<680?.82:W<1000?.4:.26+Math.random()*.045)
 node.style.width=width+'px'
 let h=node.offsetHeight,velocity=H/(st.speed*1000),left
 for(let k=0;k<48;k++){
 let x=Math.random()*(W-width)
 if(active.every(v=>v.left+v.width+10<x||v.left>x+width+10||velocity*(now-v.start)>v.h+18)){left=x;break}
 }
 if(left===undefined){node.remove();return}
 node.style.left=left+'px';node.style.transform='translateY(-100%)'
 active.push({...p,node,start:now,left,width,h});shown.add(p.id);lastId=p.id
 nextCard=now+[0,3600,2050,1150][st.density]*(st.build===false?1:1+1.4*Math.max(0,1-elapsed/18000))
}
function frame(now){
 if(!demo&&Date.now()-lastGood>11000&&!stale){stale=true;silence()}
 let dt=lastTick?now-lastTick:0;lastTick=now
 const time=black()||s.display==='closing'?'':clock(s.controls?.timer)
 if($('timer').textContent!==time)$('timer').textContent=time
 if(!black()&&s.controls?.freeze){active.forEach(p=>p.start+=dt);nextCard+=dt;nextScene+=dt}
 else if(!black()){
 elapsed+=dt
 if(['ripple','split','wall','float','single','mosaic'].includes(s.display))page(Math.floor(elapsed/(s.display==='single'?8500:15500)))
 if(now>nextScene)photo(now)
 if(s.display==='waterfall'){
 const H=$('stream').clientHeight
 active=active.filter(p=>{const y=H*(now-p.start)/(s.config.style.speed*1000)-p.h;if(y>=H){p.node.remove();return false}p.node.style.transform='translateY('+y+'px)';return true})
 if(now>nextCard){nextCard=now+220;add(now)}
 }
 }
 requestAnimationFrame(frame)
}
let pollTimer
async function poll(){
 clearTimeout(pollTimer);let rev=++refresh
 try{let x=demo?{...sample,posts:sample.posts.filter(p=>p.round_no===0||sample.display==='split')}:await api('project');if(rev!==refresh)return;s=x;if(s.controls?.theme&&themes[s.controls.theme])s.posts=s.posts.filter(p=>themes[s.controls.theme].test(p.body));lastGood=Date.now();stale=false;render()}
 catch{if(rev===refresh){stale=true;silence()}}
 finally{if(rev===refresh&&!demo)pollTimer=setTimeout(poll,1800)}
}
if(bus)bus.onmessage=e=>{if(e.data==='black'){clearTimeout(pollTimer);refresh++;stale=true;silence();pollTimer=setTimeout(poll,3000)}else poll()}
function hide(){local=!local;$('hide').textContent=local?'Restore':'Blackout';render();wake()}
function wake(){clearTimeout(toolTime);$('tools').classList.remove('fade');toolTime=setTimeout(()=>$('tools').classList.add('fade'),2400)}
$('hide').onclick=hide;$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
$('audio').onclick=()=>{enabled=!enabled;$('audio').textContent=enabled?'Mute':'Enable audio';audio()}
window.onpointermove=window.onpointerdown=wake;window.onkeydown=e=>{if(e.key.toLowerCase()==='b')hide();wake()}
window.onresize=()=>{signature='';if(s)render()}
wake();poll();requestAnimationFrame(frame)
