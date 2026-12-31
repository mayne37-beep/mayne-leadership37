import {media} from './plus.js'
import {channel} from './shared.js'
async function data(url){
 if(!url)throw Error('Media unavailable on this device.')
 const r=await fetch(url)
 if(!r.ok)throw Error('Could not load the selected media.')
 const blob=await r.blob()
 if(url.startsWith('blob:'))URL.revokeObjectURL(url)
 return new Promise((ok,no)=>{let f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(blob)})
}
export async function replay(s){
 const posts=s.posts.filter(p=>p.round_no===s.round_no&&p.status==='approved').map(p=>p.body)
 if(!posts.length)throw Error('Approve at least one response first.')
 const st=s.config.style,room=s.room
 const images=st.video?[]:st.custom?[localStorage.getItem(channel(room)+'.image')]:await Promise.all((st.scenes.length?st.scenes:Array.from({length:16},(_,i)=>i)).map(i=>data('/assets/reflection/'+i+'.webp')))
 const video=st.video?await data(await media(room,'video')):''
 const music=st.music?await data(await media(room,'music')):st.track>=0?await data('/assets/reflection/'+st.track+'.mp3'):''
 const args=JSON.stringify({images,video,music,posts,st,prompt:s.config.questions[s.round_no],closing:s.config.closing}).replaceAll('<','\\u003c')
 const html='<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Reflection Studio · Offline</title><style>body{background:#071523 center/cover;color:white;margin:0;overflow:hidden;font:18px system-ui}video,main{position:fixed;inset:0;width:100%;height:100%;object-fit:cover}h1{text-align:center;margin:4vh 6vw;font:normal clamp(25px,3vw,65px) Georgia;text-shadow:0 1px 8px black}article{position:absolute;top:100%;padding:1em;border-radius:16px;overflow-wrap:anywhere}footer{position:fixed;bottom:2vh;left:2vw;z-index:1}button{padding:9px;border:0;border-radius:9px;margin:4px;cursor:pointer}</style><video loop muted playsinline></video><main><h1></h1></main><footer><button>Pause</button><button>Play music</button><button>Closing</button></footer><script>('+play.toString()+')('+args+')</script>'
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download='Reflection-round-'+(s.round_no+1)+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function play({images,video,music,posts,st,prompt,closing}){
 const main=document.querySelector('main'),title=document.querySelector('h1'),clip=document.querySelector('video'),[pause,sound,end]=document.querySelectorAll('button')
 title.textContent=prompt;main.style.background='rgba(3,9,20,'+st.dim/100+')'
 let i=0,j=0,held=false,stop=false
 const track=new Audio(music);track.volume=st.volume/100;track.loop=true;sound.hidden=!music
 if(video){clip.src=video;clip.play()}else clip.hidden=true
 function bg(){if(!held&&!stop&&images.length)document.body.style.backgroundImage='url('+images[j++%images.length]+')'}
 bg();setInterval(bg,st.seconds*1000)
 function add(){
 if(stop||held||(!st.recycle&&i>=posts.length))return
 const el=document.createElement('article');el.textContent=posts[i%posts.length]
 const cols=innerWidth>740?3:1
 el.style.cssText='left:'+(i%cols*32+3+Math.random()*2)+'%;width:'+(cols===3?24:78)+'%;font-size:'+((st.font||100)/100)+'em;background:rgba(7,21,37,'+(st.opacity||88)/100+')'
 i++;main.append(el)
 el.animate([{transform:'translateY(0)'},{transform:'translateY(-110vh) translateY(-100%)'}],st.speed*1000).onfinish=()=>el.remove()
 }
 add();setInterval(add,[0,3600,2050,1150][st.density])
 pause.onclick=()=>{held=!held;pause.textContent=held?'Resume':'Pause';document.getAnimations().forEach(a=>held?a.pause():a.play());if(video)held?clip.pause():clip.play()}
 sound.onclick=()=>{if(track.paused){track.play();sound.textContent='Mute'}else{track.pause();sound.textContent='Play music'}}
 end.onclick=()=>{stop=true;track.pause();main.replaceChildren(title);title.style.marginTop='42vh';title.textContent=closing||'What will you do differently?';main.style.background='#061323';document.querySelector('footer').hidden=true}
}
