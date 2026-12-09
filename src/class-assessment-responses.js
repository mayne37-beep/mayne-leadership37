// Preserve the original classes/<id>.json record and store new responses independently.
// A repeated submission from the same participant updates only that participant's record.
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const prefix=id=>'responses/'+id+'/';
const pathFor=(id,participant)=>prefix(id)+participant+'.json';
function participantFromPath(id,path){const tail=path.slice(prefix(id).length);return path.startsWith(prefix(id))&&tail.endsWith('.json')&&uuid.test(tail.slice(0,-5))?tail.slice(0,-5):null}
async function pathsFor(store,id){return (await store.list(prefix(id))).filter(k=>participantFromPath(id,k))}
export async function responseCount(store,record){
 const id=record.classroom.id;
 const ids=new Set(Object.keys(record.responses||{}));
 for(const path of await pathsFor(store,id))ids.add(participantFromPath(id,path));
 return ids.size;
}
export async function readResponses(store,record){
 const id=record.classroom.id, responses={...(record.responses||{})};
 const paths=await pathsFor(store,id);
 for(let i=0;i<paths.length;i+=25){
  const batch=paths.slice(i,i+25);
  const rows=await Promise.all(batch.map(k=>store.read(k)));
  for(let j=0;j<rows.length;j++){
   const participant=participantFromPath(id,batch[j]),r=rows[j]?.event;
   // A listed but unreadable record must not silently reduce a reported count.
   if(!r||r.participant!==participant||typeof r.submitted!=='string'||!r.scores)throw Error('A class response is temporarily unreadable.');
   const old=responses[participant];if(!old||r.submitted>=old.submitted)responses[participant]=r;
  }
 }
 return {...record,responses};
}
export async function saveResponse(store,record,response){
 const id=record.classroom.id,participant=response.participant,key=pathFor(id,participant);
 for(let i=0;i<5;i++){
  const current=await store.read(key);
  // Keep the previous class limit as a best-effort admission check for new participants.
  // Concurrent distinct first-time submissions can pass the check together.
  if(!current&&!record.responses?.[participant]&&await responseCount(store,record)>=500)return 'full';
  if(await store.write(key,response,current?.etag))return 'saved';
 }
 return 'retry';
}
