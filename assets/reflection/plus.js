export const rings=['Employee','Coworkers','Family','Organization','Public']
export const activities=[
 ['The Ripple Effect','You publicly criticize an employee during a staff meeting. Who feels the effects, and what happens next?','Your authority may end at the office door. The consequences of your leadership do not.',[0,2,8,9,5],0,'Ask each person to choose a circle. Reveal the rings from the employee outward. Which consequence could you have prevented?'],
 ['The Trust Bank','What causes you to lose trust in a leader?|What small action can restore it?','What will you do to rebuild trust?',[4,6],1,'Compare both rounds. Why does rebuilding trust take time?'],
 ['The Leader I Needed','What did you need from a leader that you never received?|How can you offer that to someone else?','Who needs you to show up this week?',[1,4],2,'Allow a quiet minute. Ask what made that need difficult to voice.'],
 ['The Unspoken Truth','What do employees wish supervisors understood?|What would help them speak up?','How will you invite an honest answer?',[2,0],2,'Keep responses anonymous. Which assumption should a supervisor question?'],
 ['A Culture of Fear','What happens when employees are afraid to speak up?|How might that affect the public?','How will you respond to the next person who brings bad news?',[5,7,11],0,'Ask for fictional situations. Trace one consequence to a member of the public.'],
 ['The Perfect Leader','What qualities would your ideal leader possess?|What observable behavior demonstrates one of them?','What would your team see tomorrow?',[4,6],3,'Start with a word cloud. Turn the most common word into an action.'],
 ['My Leadership Legacy','How do you want people to remember working for you?|Which habit will leave that impression?','What story will your team tell?',[3,15],5,'Read a response slowly. What daily choices would make that story true?'],
 ['Our Classroom Agreement','What do we need from one another to succeed?|How will we respond when we fall short?','What are we agreeing to practice together?',[0,4,6],4,'Group related ideas. Ask the class to agree on three commitments.'],
 ['My Commitment','What will you do differently after this course?|How will you know it is working?','Put your first action on your calendar.',[14,15],3,'Ask students to add a milestone to their Leadership Development Map. Who will notice the change?'],
 ['Leadership 101 · Before and after','What does leadership mean to you?|What does leadership mean to you?','What changed in your thinking over these three weeks?',[0,6,15],1,'Lock round 1 after day one. Reopen this room on the last day and advance to round 2. Compare both rounds. What new behaviors appear?']
].map(([title,q,closing,scenes,track,guide],i)=>({title,questions:q.split('|'),closing,style:{scenes,track},guide,ripple:i===0,mode:'moderated',multiple:true}))
export const themes={
 'Communication':/communicat|listen|clarity|explain|feedback|inform|silence|share|tell|told/i,
 'Trust':/trust|honest|integrity|lie[ds]?\b|transparent|promise/i,
 'Fairness':/fair|favor|bias|equal|equity/i,
 'Autonomy':/micromanag|control|delegat|autonom|independen/i,
 'Accountability':/accountab|responsib|own(ed|ership)|blame|mistake/i,
 'Support':/support|care[ds]?\b|kind|understand|empath|help|respect|recogn/i,
 'Well-being':/family|stress|anxiet|sleep|exhaust|burnout|home|afraid|fear/i
}
export function clock(end){
 if(!end)return ''
 let n=Math.max(0,Math.ceil((end-Date.now())/1000))
 return n?Math.floor(n/60)+'∶'+String(n%60).padStart(2,'0'):'Time’s up'
}
export async function media(room,type,file){
 const db=await caches.open('reflection-local-media-v2'),key='/assets/reflection/local/'+room+'/'+type
 if(file===null)return db.delete(key)
 if(file)return db.put(key,new Response(file))
 const x=await db.match(key)
 return x?URL.createObjectURL(await x.blob()):''
}
