import {$,api,getRoom,invite,qr,channel,backgrounds} from './shared.js'
const room=getRoom(),demo=room==='preview',bus=typeof BroadcastChannel==='function'?new BroadcastChannel(channel(room)):null
const track=new Audio()
track.loop=true
let s,signature='',current='',enabled=false,local=false,lastGood=Date.now(),refresh=0,rotation=0,nextScene=0,nextCard=0,prevTrack=-2,toolTime,shown=new Set(),lastId='',active=[],stale=false
const sample={config:{title:'Leadership 101',questions:['What did a leader do to earn your trust?'],style:{speed:16,volume:20,dim:25,track:3,density:2,seconds:8,recycle:true,scenes:[4,6,13,14]}},round_no:0,display:'waterfall',posts:['She gave me credit in the room where the decision was made.','He called me after the meeting to see if I was okay.','When I made a mistake, we fixed it together.','She asked what we needed and followed through.','He remembered my daughter’s graduation.','I could disagree with her and still get the next assignment.','He asked the night shift first.','She listened.','I had room to learn.','When she didn’t know, she said so.'].map((body,id)=>({body,id,author:''}))}
if(!demo)qr(room,320);else $('sample').hidden=false
function clear(){active.forEach(x=>x.node.remove());active=[];$('cloud').replaceChildren();$('statement').textContent='';shown.clear();nextCard=0;lastId=''}
function black(){return local||stale||!s||s.display==='black'}
function silence(){track.pause();$('blank').hidden=false;clear();signature=''}
function audio(){
 const st=s?.config.style
 if(!enabled||black()||s.display==='closing'||st.track<0){track.pause();return}
 if(prevTrack!==st.track){prevTrack=st.track;track.src='/assets/reflection/'+st.track+'.mp3'}
 track.volume=st.volume/100
 if(track.paused)track.play().catch(()=>{enabled=false;$('audio').textContent='Enable audio'})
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
 const key=JSON.stringify([i,d,st,locked,d==='waterfall'?null:posts])
 if(signature!==key){
 signature=key;clear();nextScene=0
 $('label').textContent=c.title+'  /  Round '+(i+1)+(locked?'  ·  Closed':'')
 $('question').textContent=c.questions[i];$('heading').hidden=d==='closing'
 $('shade').style.opacity=d==='closing'?'1':st.dim/100
 $('cloud').hidden=d!=='cloud';$('stream').hidden=d!=='waterfall'
 $('qrBox').hidden=demo||locked||d==='closing'||(d!=='waiting'&&!st.qr)
 $('qrBox').classList.toggle('big',d==='waiting')
 $('link').hidden=d!=='waiting'||locked||demo;$('link').textContent=invite(room).split('://')[1]
 $('statement').style.fontSize=''
 if(d==='waiting'&&locked)$('statement').textContent='Responses closed'
 if(d==='cloud')cloud()
 if(d==='spotlight'&&posts[0]){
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
 nextCard=now+[0,3600,2050,1150][st.density]
}
function frame(now){
 if(!demo&&now-lastGood>11000&&!stale){stale=true;silence()}
 if(!black()){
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
 try{let x=demo?sample:await api('project');if(rev!==refresh)return;s=x;lastGood=Date.now();stale=false;render()}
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
