export const $=id=>document.getElementById(id)
export const getRoom=()=>location.hash.slice(1)
const storeKey='mayne.reflection.host.v1'
function instructor(){
 let key=localStorage.getItem(storeKey)
 if(!key){key=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');localStorage.setItem(storeKey,key)}
 return key
}
export async function api(action,p={},room=getRoom()){
 const response=await fetch('/api/reflection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,key:(room&&localStorage.getItem('remote.'+room))||instructor(),room,...p}),signal:AbortSignal.timeout(12000)})
 const x=await response.json()
 if(!response.ok)throw Object.assign(Error(x.error||'Please reconnect to the instructor site.'),{status:response.status})
 return x
}
export function invite(room){return location.origin+'/reflection-join.html#'+room}
export function qr(room,size){
 $('qr').replaceChildren()
 new QRCode($('qr'),{text:invite(room),width:size,height:size,correctLevel:QRCode.CorrectLevel.M})
}
export const channel=room=>'mayne-reflection-'+room
export const backgrounds=['Conference','After hours','In the office','Last day','Mentoring','Parking lot','Celebration','Mirror','Dinner','Late arrival','Support','Sleepless','Ball game','Promotion','Drive home','Reflection']
