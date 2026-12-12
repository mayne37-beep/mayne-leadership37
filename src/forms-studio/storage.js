import { BlobPreconditionFailedError, get, head, put } from '@vercel/blob';

// Preserve the original Forms Studio namespace and JSON format.
// The storage API supplies the canonical version used for conditional writes.
// A GET response's HTTP ETag can instead refer to a compressed representation.
const strongTag=t=>typeof t==='string'&&t.trim()!==''&&!/^W\//i.test(t);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function formsBlobStore(token,environment,{sdk={get,head,put},pause=sleep,log=console.warn}={}){
 const root='sign-up-studio/v1/'+environment+'/forms-studio-v1/';
 const options=()=>({token,abortSignal:AbortSignal.timeout(7000)});
 const fetchBody=async path=>{
   const result=await sdk.get(root+path,{...options(),access:'private',useCache:false,headers:{'Accept-Encoding':'identity'}});
   if(!result)return null;
   if(!result.stream||!result.blob?.url)throw Error('Forms storage returned no data.');
   return {event:await new Response(result.stream).json(),tag:result.blob.etag,url:result.blob.url};
 };
 const metadata=async url=>{
   const result=await sdk.head(url,options());
   if(!strongTag(result?.etag))throw Error('Forms storage returned no strong version identifier.');
   return result.etag;
 };
 async function read(path){
   for(let i=0;i<3;i++){
     const first=await fetchBody(path);if(!first)return null;
     const version=await metadata(first.url);
     if(first.tag===version)return {event:first.event,etag:version};
     // If the HTTP representation tag differs, bracket another cache-bypassed
     // read with two control-plane version checks. Never use a newer version
     // with a body read before that version was observed.
     const fresh=await fetchBody(path);
     if(!fresh)return null;
     const after=await metadata(fresh.url);
     if(version===after&&first.url===fresh.url)return {event:fresh.event,etag:after};
     await pause(30*(i+1));
   }
   throw Object.assign(Error('The form is being updated. Please retry; your answers are still on this page.'),{status:409});
 }
 async function write(path,event,etag){
   const opts={...options(),access:'private',addRandomSuffix:false,allowOverwrite:!!etag,contentType:'application/json'};
   if(etag&&!strongTag(etag))throw Error('Refusing unsafe write without a strong version.');
   try{await sdk.put(root+path,JSON.stringify(event),etag?{...opts,ifMatch:etag}:opts);return true;}
   catch(error){
     if(error instanceof BlobPreconditionFailedError||error?.name==='BlobPreconditionFailedError'){
       log('Forms conditional write conflict');return false;
     }
     // On ambiguous failures, reread to detect a competing/committed write.
     // Never retry as an unconditional overwrite.
     const latest=await read(path).catch(()=>null);
     if(latest&&latest.etag!==etag)return false;
     throw error;
   }
 }
 return {read,write};
}
