import {validate} from '../../assets/forms-studio/model.js';
import {validateWorkflow} from '../../assets/forms-studio/workflow.js';
import {TYPES,CHOICE} from '../../assets/forms-studio/model.js';
const ID=/^[a-f0-9]{32}$/;
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const text=(v,max)=>{if(typeof v!=='string'||v.length>max)fail(400,'Invalid draft text.');return v;};
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const arr=(v,max)=>{if(!Array.isArray(v)||v.length>max)fail(400,'Invalid draft collection.');return v;};
const clone=x=>JSON.parse(JSON.stringify(x));
// Drafts may be incomplete. Publishing still uses strict form/workflow validation.
export function draftData(d){
 if(!obj(d)||!ID.test(d.id)||!['form','survey','quiz','assessment'].includes(d.kind))fail(400,'Invalid draft.');
 const questions=arr(d.questions,100).map(q=>{if(!obj(q)||!ID.test(q.id)||!Object.hasOwn(TYPES,q.type))fail(400,'Invalid draft question.');
 const options=arr(q.options??[],20).map(x=>text(x,250)),correct=arr(q.correct??[],20).map(x=>text(x,250));
 const logic=q.logic??{mode:'all',rules:[]};if(!obj(logic)||!['all','any'].includes(logic.mode))fail(400,'Invalid draft logic.');
 const rules=arr(logic.rules,10).map(r=>{if(!obj(r)||typeof r.source!=='string'||!['eq','neq','contains','notContains','gte','lte'].includes(r.op)||!(typeof r.value==='string'||typeof r.value==='number'||r.value===null))fail(400,'Invalid draft condition.');return {source:r.source,op:r.op,value:r.value};});
 const scoring=arr(q.scoring??[],20).map(x=>{if(!obj(x)||typeof x.category!=='string'||!(x.weight===null||Number.isFinite(x.weight)))fail(400,'Invalid draft scoring.');return {category:x.category,weight:x.weight,reverse:x.reverse===true,values:arr(x.values??[],20).map(v=>{if(v!==null&&!Number.isFinite(v))fail(400,'Invalid draft score.');return v;})};});
 return {id:q.id,type:q.type,text:text(q.text??'',2000),required:q.required===true,options,correct,points:Number.isFinite(q.points)?q.points:0,logic:{mode:logic.mode,rules},scoring,explanation:text(q.explanation??'',1500),section:text(q.section??'',100),rows:arr(q.rows??[],10).map(x=>text(x,200)),columns:arr(q.columns??[],7).map(x=>text(x,100)),images:arr(q.images??[],20).map(x=>text(x,24000)),partialCredit:q.partialCredit===true};});
 if(new Set(questions.map(q=>q.id)).size!==questions.length)fail(400,'Duplicate question identifiers.');
 const categories=arr(d.categories??[],20).map(c=>{if(!obj(c)||!ID.test(c.id))fail(400,'Invalid draft category.');return {id:c.id,name:text(c.name??'',100),low:Number.isFinite(c.low)?c.low:null,high:Number.isFinite(c.high)?c.high:null,feedback:arr(c.feedback,3).map(x=>text(x,1000))};});
 const sessions=arr(d.sessions??[],100).map(s=>{if(!obj(s)||!ID.test(s.id))fail(400,'Invalid session reference.');return {id:s.id,name:text(s.name??'',160),status:['open','closed','trashed'].includes(s.status)?s.status:'closed',availability:text(s.availability??'',30),archived:s.archived===true,workflow:obj(s.workflow)?{opensAt:s.workflow.opensAt??null,closesAt:s.workflow.closesAt??null,approval:s.workflow.approval===true,certificate:s.workflow.certificate===true}:null};});
 const liveSessions=arr(d.liveSessions??[],100).map(s=>{if(!obj(s)||!/^[A-F0-9]{10}$/.test(s.code))fail(400,'Invalid live session reference.');return {code:s.code,created:text(s.created??'',50)};});
 const workflow=d.workflow==null?null:clone(d.workflow);if(workflow!==null&&(!obj(workflow)||JSON.stringify(workflow).length>12000))fail(400,'Invalid draft workflow.');
 const delivery=d.delivery==null?null:clone(d.delivery);if(delivery!==null&&(!obj(delivery)||JSON.stringify(delivery).length>26000))fail(400,'Invalid draft delivery settings.');
 const out={delivery,id:d.id,kind:d.kind,title:text(d.title??'',160),description:text(d.description??'',4000),thanks:text(d.thanks??'',1000),questions,categories,showResult:d.showResult===true,aiReviewRequired:d.aiReviewRequired===true,sessions,liveSessions,workflow,folder:text(d.folder??'',80),favorite:d.favorite===true,archived:d.archived===true,trashed:d.trashed===true};
 if(JSON.stringify(out).length>130000)fail(413,'Draft exceeds cloud save limit.');return out;
}
export function makeProjectService(store,{clock=()=>Date.now()}={}){
 return async(action,p,owner)=>{
 if(!owner)fail(401,'Instructor access required.');
 if(typeof action==='string'&&action.startsWith('project-template-'))return makeTemplateService(store,{clock})(action,p,owner);
 if(!['project-list','project-get','project-save','project-history','project-restore','project-state'].includes(action))fail(400,'Unknown project action.');
 const path='projects/'+owner+'.json';
 for(let attempt=0;attempt<5;attempt++){
 const current=await store.read(path),workspace=current?.event??{projects:[]},etag=current?.etag,projects=workspace.projects;
 const item=projects.find(x=>x.id===p.id),meta=x=>({id:x.id,revision:x.revision,updated:x.updated,title:x.draft.title,kind:x.draft.kind,folder:x.draft.folder,favorite:x.draft.favorite,archived:x.draft.archived,trashed:x.draft.trashed,questions:x.draft.questions.length,sessions:x.draft.sessions.length});
 if(action==='project-list')return {projects:projects.map(meta)};
 if(!ID.test(p.id??''))fail(400,'Invalid project identifier.');
 if(action==='project-get'||action==='project-history'){if(!item)fail(404,'Project unavailable.');return action==='project-get'?{...meta(item),draft:item.draft}:{...meta(item),versions:item.history.map(x=>({revision:x.revision,updated:x.updated,title:x.draft.title}))};}
 if(action!=='project-save'&&!item)fail(404,'Project unavailable.');
 if(!Number.isInteger(p.revision)||p.revision!==(item?.revision??0))fail(409,'Cloud version changed. Download the current version or save your local copy as a new project.');
 let draft;
 if(action==='project-save'){draft=draftData(p.draft);if(draft.id!==p.id)fail(400,'Project identifier mismatch.');if(item?.draft.trashed)fail(409,'Restore this project from the recycle bin first.');if(item&&(draft.trashed!==item.draft.trashed||draft.archived!==item.draft.archived))fail(409,'Use the project state controls to archive or recover a project.');if(item){const currentIds=new Set(draft.sessions.map(s=>s.id)),liveIds=new Set(draft.liveSessions.map(s=>s.code));if(item.draft.sessions.some(s=>!currentIds.has(s.id))||item.draft.liveSessions.some(s=>!liveIds.has(s.code)))fail(409,'Published-session references cannot be removed by cloud saving. Restore the cloud version or save a new copy.');}}
 else if(action==='project-restore'){const old=item.history.find(x=>x.revision===p.version);if(!old)fail(404,'Version unavailable.');draft={...clone(old.draft),sessions:item.draft.sessions,liveSessions:item.draft.liveSessions,folder:item.draft.folder,favorite:item.draft.favorite,archived:item.draft.archived,trashed:item.draft.trashed};}
 else {if(!['archive','unarchive','trash','recover'].includes(p.state))fail(400,'Invalid project state.');draft={...item.draft};if(p.state==='archive')draft.archived=true;if(p.state==='unarchive')draft.archived=false;if(p.state==='trash'){if(draft.sessions.length||draft.liveSessions.length)fail(409,'Projects with published sessions must be archived, not trashed.');draft.trashed=true;}if(p.state==='recover')draft.trashed=false;}
 if(!item&&projects.length>=50)fail(409,'Workspace contains 50 projects. Export a backup or contact the site owner.');
 if(!item&&(draft.archived||draft.trashed))fail(400,'New projects must be active.');
 const updated=new Date(clock()).toISOString(),revision=(item?.revision??0)+1;
 const history=item?[{revision:item.revision,updated:item.updated,draft:item.draft},...item.history].slice(0,10):[];
 const next={id:p.id,revision,updated,draft,history};
 workspace.projects=projects.filter(x=>x.id!==p.id).concat(next);
 if(JSON.stringify(workspace).length>2500000)fail(413,'Cloud workspace storage limit reached. Export a backup; existing versions are retained.');
 if(await store.write(path,workspace,etag))return {...meta(next),draft:next.draft};
 }
 fail(409,'Workspace busy. Retry.');
 };
}

export function templateData(d){
 // Only authoring data is retained; never retain session records or response references.
 const clean=draftData({...d,sessions:[],liveSessions:[],archived:false,trashed:false,favorite:false});
 let valid;try{valid=validate(clean);clean.workflow=validateWorkflow(clean.workflow?{...clean.workflow,opensAt:null,closesAt:null}:null,valid);}catch(e){fail(400,e.message);}
 return {...clean,delivery:valid.delivery,workflow:clean.workflow,sessions:[],liveSessions:[]};
}
export function makeTemplateService(store,{clock=()=>Date.now()}={}){
 return async(action,p,owner)=>{
 if(!owner)fail(401,'Instructor access required.');
 if(!['project-template-list','project-template-get','project-template-save','project-template-delete'].includes(action))fail(400,'Unknown template action.');
 const path='templates/'+owner+'.json';
 for(let attempt=0;attempt<6;attempt++){
 const current=await store.read(path),etag=current?.etag,items=current?.event?.templates??[];
 const metadata=x=>({id:x.id,name:x.name,category:x.category,updated:x.updated,revision:x.revision,kind:x.draft.kind,questions:x.draft.questions.length,description:x.draft.description.slice(0,240),theme:x.draft.delivery?.theme??'navy',preview:x.draft.questions.slice(0,3).map(q=>q.text.slice(0,160))});
 if(action==='project-template-list')return {templates:items.map(metadata).sort((a,b)=>b.updated.localeCompare(a.updated)||a.name.localeCompare(b.name))};
 if(typeof p.id!=='string'||!ID.test(p.id))fail(400,'Invalid template identifier.');
 const item=items.find(x=>x.id===p.id);
 if(action==='project-template-get'){if(!item)fail(404,'Template unavailable.');return {...metadata(item),draft:item.draft};}
 if(action==='project-template-delete'&&!item)fail(404,'Template unavailable.');
 if(!Number.isInteger(p.revision)||p.revision!==(item?.revision??0))fail(409,'Template changed on another device. Refresh My Templates before editing.');
 let next=null;
 if(action==='project-template-save'){
 if(!item&&items.length>=50)fail(409,'The template library is limited to 50 templates.');
 const name=text(p.name,160).trim(),category=text(p.category??'',80).trim();if(!name)fail(400,'Enter a template name.');
 next={id:p.id,name,category,revision:(item?.revision??0)+1,updated:new Date(clock()).toISOString(),draft:templateData(p.draft)};
 }
 const templates=items.filter(x=>x.id!==p.id);if(next)templates.push(next);
 if(JSON.stringify({templates}).length>2500000)fail(413,'Template library storage limit reached.');
 if(await store.write(path,{templates},etag))return next?metadata(next):{ok:true};
 }
 fail(409,'Template library busy. Retry.');
 };
}
