import { BlobPreconditionFailedError, get, list, put } from '@vercel/blob';
export function reportStore(token,environment){
 const root='leadership-styles-report/v1/'+environment+'/';
 async function read(path){
  const value=await get(root+path,{access:'private',token,useCache:false,abortSignal:AbortSignal.timeout(7000)});
  if(!value)return null;
  if(!value.stream||!value.blob.etag)throw Error('Unable to read class data.');
  return {event:await new Response(value.stream).json(),etag:value.blob.etag};
 }
 return {read,async write(path,event,etag){
  const options={access:'private',token,addRandomSuffix:false,allowOverwrite:!!etag,contentType:'application/json',abortSignal:AbortSignal.timeout(7000)};
  try{await put(root+path,JSON.stringify(event),etag?{...options,ifMatch:etag}:options);return true;}
  catch(error){if(error instanceof BlobPreconditionFailedError)return false;const latest=await read(path).catch(()=>null);if(latest&&latest.etag!==etag)return false;throw error;}
 },async list(prefix){
  let cursor;const keys=[];
  do{const page=await list({prefix:root+prefix,limit:100,cursor,token,abortSignal:AbortSignal.timeout(7000)});keys.push(...page.blobs.map(b=>b.pathname.slice(root.length)));cursor=page.hasMore?page.cursor:undefined;}while(cursor);
  return keys;
 }};
}
