import { authorized } from './lesson-studio.js';
import { createReportService, ReportError } from '../src/multi-assessment/service.js';
import { reportStore } from '../src/multi-assessment/storage.js';
export const config={maxDuration:30};
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
 const send=(status,data)=>res.status(status).json(data);
 if(req.method!=='POST'){res.setHeader('Allow','POST');return send(405,{error:'Use POST.'});}
 let same=false;try{const origin=new URL(req.headers.origin);same=origin.host===(req.headers['x-forwarded-host']||req.headers.host)&&origin.protocol==='https:';}catch{}
 if(!same)return send(403,{error:'Request origin rejected.'});
 if(!/^application\/json\b/i.test(req.headers['content-type']||''))return send(415,{error:'JSON required.'});
 const {action,payload}=req.body||{};
 if(!['list','register','report','delete','submit','info'].includes(action)||!payload||typeof payload!=='object'||Array.isArray(payload)||JSON.stringify(payload).length>6000)return send(400,{error:'Invalid reporting request.'});
 const secret=process.env.LEADERSHIP_ACCESS_SECRET,token=process.env.BLOB_READ_WRITE_TOKEN;
 const auth=authorized(req.headers.cookie,secret,process.env.LEADERSHIP_ACCESS_PIN_VERIFIER);
 if(!['info','submit'].includes(action)&&!auth)return send(401,{error:'Instructor site PIN required.'});
 if(!token)return send(503,{error:'Class reporting storage is unavailable.'});
 try{
  const service=createReportService(reportStore(token,process.env.VERCEL_ENV==='production'?'production':'preview'));
  return send(200,await service(action,payload,auth));
 }catch(error){if(error instanceof ReportError)return send(error.status,{error:error.message});console.error('Multi-assessment reporting failed',error?.name);return send(503,{error:'Class reporting is temporarily unavailable. Please retry.'});}
}
