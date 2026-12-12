// Emulate the provider API rather than bypassing the production storage adapter.
export function mockBlobSdk({weakReadTag=true}={}){
 const data=new Map();let version=0;const log=[];
 const fullUrl=p=>'https://test.private.blob.vercel-storage.com/'+p;
 const pathOf=u=>u.startsWith('https://')?new URL(u).pathname.slice(1):u;
 const sdk={
  get:async(p,o)=>{log.push({op:'get',path:p,options:o});const found=data.get(pathOf(p));return found?{statusCode:200,stream:new Response(found.body).body,blob:{url:fullUrl(pathOf(p)),etag:weakReadTag?'W/'+found.etag:found.etag}}:null;},
  head:async(u,o)=>{log.push({op:'head',path:pathOf(u),options:o});const found=data.get(pathOf(u));if(!found)throw Error('Missing blob');return {etag:found.etag};},
  put:async(p,body,o)=>{log.push({op:'put',path:p,options:o});const found=data.get(pathOf(p));if(found?(!o.allowOverwrite||o.ifMatch!==found.etag):o.allowOverwrite){throw Object.assign(Error('Version mismatch'),{name:'BlobPreconditionFailedError'});}const etag='"'+(++version)+'"';data.set(pathOf(p),{body,etag});return {etag};}
 };
 return {sdk,data,log};
}
