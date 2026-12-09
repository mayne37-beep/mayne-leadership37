// Shared retry policy: retry transport errors, timeouts, and transient server failures.
export async function submitWithRetry(send,{onAttempt=()=>{},stillCurrent=()=>true,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),random=Math.random}={}){
 const delays=[0,1000,2000,4000,8000,12000];
 let last;
 for(let i=0;i<delays.length;i++){
  if(i)await wait(delays[i]+Math.floor(random()*500));
  if(!stillCurrent())throw Error('Submission changed; submit the current assessment.');
  onAttempt(i+1,delays.length);
  try{
   const result=await send();
   if(result?.saved!==true)throw Error('The server did not confirm receipt.');
   return result;
  }catch(error){
   last=error;
   if(error?.status>=400&&error.status<500&&![408,425,429].includes(error.status))throw error;
  }
 }
 throw last||Error('Submission not confirmed.');
}
