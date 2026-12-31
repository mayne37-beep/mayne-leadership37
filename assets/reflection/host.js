import {$,api,invite,qr,getRoom,backgrounds,channel} from './shared.js'
const examples=[
 ['Behind the Title',['Without naming anyone, what did a difficult leader do?','How did that experience follow you home?','What did a leader you trusted do differently?','What do you want someone to say about your leadership?'],'What experience are you creating for others?'],
 ['Who earned your trust?',['What one action earned your trust?','What made that action matter?','How could you repeat it this week?'],'What will your team see you do first?'],
 ['Leading through change',['What is one word that describes change here?','What information do you wish you had?','What can a supervisor do even without an answer?'],'What will you communicate tomorrow?'],
 ['Blank activity',[''],'What will you do differently?']
].map(([title,questions,closing])=>({title,questions,closing,mode:'moderated',multiple:true,named:false}))
let saved=JSON.parse(localStorage.getItem('mayne.reflection.templates')||'[]'),s,seq=0,seen='',socket,toast,selected=[],initial,edit,busy=0
function say(msg){clearTimeout(toast);$('alert').textContent=msg;toast=setTimeout(()=>$('alert').textContent='',4600)}
function templates(i=0){
 $('template').replaceChildren(...examples.concat(saved).map((x,k)=>new Option(x.title,k)));$('template').selectedIndex=i;fill()
}
function fill(){
 let i=+$('template').value,c=examples.concat(saved)[i];initial=c.style
 $('title').value=i===3?'':c.title;$('questions').value=c.questions.join('\n');$('closing').value=c.closing;$('mode').value=c.mode;$('multiple').checked=c.multiple;$('named').checked=c.named;$('removeTemplate').hidden=i<examples.length;explain()
}
function explain(){$('explain').textContent={live:'No review step. Anyone with this link can post directly to the screen.',moderated:'Responses start in your private queue. Approve, then reveal.',cinematic:'All responses start approved. Review and hide any you want to exclude before clicking Reveal waterfall.'}[$('mode').value]}
function config(){
 const c={title:$('title').value.trim(),questions:$('questions').value.split('\n').map(x=>x.trim()).filter(Boolean),mode:$('mode').value,closing:$('closing').value.trim(),named:$('named').checked,multiple:$('multiple').checked,style:initial}
 if(!c.title||!c.questions.length||c.questions.length>12||c.questions.some(q=>q.length>320))throw Error('Enter a title and 1–12 questions up to 320 characters each.')
 return c
}
$('template').onchange=fill;$('mode').onchange=explain
function persist(i){localStorage.setItem('mayne.reflection.templates',JSON.stringify(saved));templates(i)}
$('saveTemplate').onclick=()=>{try{saved.push(config());persist(saved.length+examples.length-1);say('Saved in this browser.')}catch(e){say(e.message)}}
$('removeTemplate').onclick=()=>{saved.splice(+$('template').value-examples.length,1);persist(0)}
$('create').onsubmit=async e=>{
 e.preventDefault();$('submit').disabled=true
 try{let x=await api('create',{config:config()});location.hash=x.room}catch(e){say(e.message)}finally{$('submit').disabled=false}
}
async function route(){
 const room=getRoom();seq++;s=null;seen='';socket?.close();socket=null
 $('setup').hidden=!!room;$('studio').hidden=true;$('newRoom').textContent=room?'All sessions':'New session'
 if(!room){
 try{let x=await api('list');$('rooms').replaceChildren();if(!x.length)$('rooms').textContent='Your first room will appear here.'
 for(let r of x){let a=document.createElement('a'),d=document.createElement('time');a.className='roomlink btn';a.href='#'+r.room;d.textContent=new Date(r.created).toLocaleString();a.append(r.title,d);$('rooms').append(a)}
 }catch(e){$('rooms').textContent=e.message}return
 }
 socket=typeof BroadcastChannel==='function'?new BroadcastChannel(channel(room)):null
 await update('view')
}
$('newRoom').onclick=()=>{if(getRoom())location.hash='';else{templates(3);$('title').focus()}}
async function update(action,data={}){
 const room=getRoom(),rev=++seq;if(!room)return
 busy++
 try{
 let x=await api(action,data,room);if(room!==getRoom())return
 if(action==='delete'){socket?.postMessage('black');localStorage.removeItem(channel(room)+'.image');location.hash='';return}
 if(action!=='view')socket?.postMessage('refresh')
 if(rev!==seq)return
 if(!s){
 $('studio').hidden=false;qr(room,164);$('link').value=$('test').href=invite(room);$('present').href='/reflection-present.html#'+room;loadStyle(x.config.style)
 }
 s=x;render()
 }catch(e){say(e.message);if(!s)$('newRoom').textContent='Return to sessions';if(s)$('status').textContent='Disconnected · retrying'}
 finally{busy--}
}
function render(){
 const c=s.config,i=s.round_no,all=s.posts.filter(p=>p.round_no===i),count=state=>all.filter(p=>p.status===state).length
 $('titleNow').textContent=c.title;$('kind').textContent=c.mode+' · '+(c.named?'Display names':'No names')+' · '+(c.multiple?'Multiple entries':'One per browser')
 $('status').textContent='Round '+(i+1)+' of '+c.questions.length+' · '+(s.locked?'Locked':'Accepting responses')
 $('current').textContent=c.questions[i];$('prev').disabled=!i;$('next').disabled=i>=c.questions.length-1
 $('lock').textContent=s.locked?'Reopen responses':'Lock responses'
 $('displayState').textContent='Presenter · '+s.display+' · '+count('approved')+' approved'
 document.querySelectorAll('[data-show]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.show===s.display))
 $('totals').textContent=all.length+' responses · '+count('pending')+' pending'
 const list=all.filter(p=>!$('filter').value||p.status===$('filter').value).reverse(),key=JSON.stringify(list)
 if(seen===key)return;seen=key;$('posts').replaceChildren()
 if(!list.length)$('posts').textContent='No responses in this view yet.'
 for(const p of list){
 const el=document.createElement('article'),line=document.createElement('small'),body=document.createElement('p'),acts=document.createElement('div')
 line.className=p.status;line.textContent=(p.author||'Anonymous')+' · '+p.status+(p.edited?' · edited':'');body.textContent=p.body;acts.className='actions'
 const add=(name,fn)=>{const b=document.createElement('button');b.textContent=name;b.onclick=fn;acts.append(b)}
 const mark=status=>update('post',{id:p.id,status})
 if(p.status!=='approved')add('Approve',()=>mark('approved'))
 else add('Spotlight',()=>update('display',{display:'spotlight',id:p.id}))
 if(p.status!=='hidden')add('Hide',()=>mark('hidden'))
 add('Edit',()=>{edit=p;$('revision').value=p.body;$('editor').showModal()})
 add('Delete',()=>{if(confirm('Delete this response?'))mark('delete')})
 el.append(line,body,acts);$('posts').append(el)
 }
}
$('replace').onclick=()=>{if(!$('revision').value.trim())return;update('post',{id:edit.id,status:edit.status,body:$('revision').value});$('editor').close()}
$('cancel').onclick=()=>$('editor').close()
$('filter').onchange=render
$('prev').onclick=()=>update('round',{index:s.round_no-1});$('next').onclick=()=>update('round',{index:s.round_no+1})
$('lock').onclick=()=>update('lock',{locked:!s.locked})
$('black').onclick=()=>{socket?.postMessage('black');update('display',{display:'black'})}
document.querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>update('display',{display:b.dataset.show}))
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('link').value);say('Student link copied.')}catch{$('link').select();say('Copy the highlighted link.')}}
$('duplicate').onclick=()=>{saved.push({...s.config,style:{...s.config.style,custom:false},title:(s.config.title+' · copy').slice(0,90)});persist(saved.length+examples.length-1);location.hash=''}
for(const action of ['clear','delete'])$(action).onclick=()=>{if(confirm(action==='clear'?'Permanently clear every round and lock responses?':'Delete this session and all its responses permanently?'))update(action)}
const sliders=['dim','speed','track','volume','density','seconds']
function loadStyle(x){
 selected=x.scenes.slice();sliders.forEach(k=>$(k).value=x[k]);$('qrShow').checked=x.qr;$('recycle').checked=x.recycle;$('custom').checked=x.custom;$('upload').value=''
 $('scenes').replaceChildren()
 backgrounds.forEach((name,i)=>{const b=document.createElement('button'),img=new Image();img.alt=b.title=name;img.src='/assets/reflection/'+i+'.webp';b.append(img);b.setAttribute('aria-pressed',selected.includes(i));b.onclick=()=>{selected=selected.includes(i)?selected.filter(j=>j!==i):[...selected,i];b.setAttribute('aria-pressed',selected.includes(i))};$('scenes').append(b)})
}
$('upload').onchange=async()=>{
 const file=$('upload').files[0],room=getRoom();if(!file)return
 try{let image=await createImageBitmap(file),c=document.createElement('canvas'),scale=Math.min(1,1600/image.width,1200/image.height);c.width=image.width*scale;c.height=image.height*scale;c.getContext('2d').drawImage(image,0,0,c.width,c.height);image.close();localStorage.setItem(channel(room)+'.image',c.toDataURL('image/jpeg',.8));$('custom').checked=true;say('Background ready. Apply settings to display it.')}catch{say('Unable to store image. Try a smaller photo.')}
}
$('apply').onclick=()=>{
 const style={scenes:selected,qr:$('qrShow').checked,recycle:$('recycle').checked,custom:$('custom').checked}
 sliders.forEach(k=>style[k]=+$(k).value)
 if(style.custom&&!localStorage.getItem(channel(getRoom())+'.image'))return say('Upload a background first.')
 update('style',{style})
}
function exportRows(){return [['Round','Question','Name','Comment','Status','Edited','Submitted UTC'],...s.posts.map(p=>[p.round_no+1,s.config.questions[p.round_no],p.author,p.body,p.status,p.edited,p.created])]}
$('csv').onclick=()=>{
 const csv=exportRows().map(row=>row.map(x=>'"'+String(x).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n')
 let a=document.createElement('a');a.download='Reflections.csv';a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('pdf').onclick=()=>{$('export').textContent=s.config.title+'\n\n'+exportRows().map(r=>r.join('  ·  ')).join('\n\n');window.print();$('export').textContent=''}
templates();window.onhashchange=route;route();setInterval(()=>{if(getRoom()&&!busy)update('view')},3000)
