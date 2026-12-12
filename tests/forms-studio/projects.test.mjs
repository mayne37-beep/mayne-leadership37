import test from 'node:test';
import assert from 'node:assert/strict';
import {makeProjectService} from '../../src/forms-studio/projects.js';
import {makeService} from '../../api/forms-studio.js';
import {validate} from '../../assets/forms-studio/model.js';
import {templates,makeTemplate} from '../../assets/forms-studio/templates.js';
const id=c=>c.repeat(32);
const draft={id:id('a'),kind:'form',title:'Incomplete draft',description:'',thanks:'Thanks',questions:[{id:id('b'),type:'short',text:'',required:true,options:[],correct:[],points:0}],sessions:[],liveSessions:[]};
function fixture(){const map=new Map();let seq=0;return {read:async p=>structuredClone(map.get(p)||null),write:async(p,event,etag)=>{if(map.get(p)?.etag!==etag)return false;map.set(p,{event:structuredClone(event),etag:String(++seq)});return true}};}
test('cloud draft save, owner isolation, stale revision and history restoration',async()=>{
 const s=makeProjectService(fixture()),owner='owner',p={id:draft.id,revision:0,draft};
 await assert.rejects(s('project-list',{},null),{status:401});
 const first=await s('project-save',p,owner);assert.equal(first.revision,1);assert.equal(first.draft.questions[0].text,'');
 assert.equal((await s('project-list',{},'other')).projects.length,0);
 await assert.rejects(s('project-get',{id:draft.id},'other'),{status:404});
 const second=await s('project-save',{...p,revision:1,draft:{...draft,title:'Second',folder:'Leadership',favorite:true}},owner);assert.equal(second.revision,2);
 await assert.rejects(s('project-save',{...p,revision:1},owner),{status:409});
 const h=await s('project-history',{id:draft.id},owner);assert.equal(h.versions[0].revision,1);
 const restored=await s('project-restore',{id:draft.id,revision:2,version:1},owner);assert.equal(restored.revision,3);assert.equal(restored.draft.title,draft.title);assert.equal(restored.draft.folder,'Leadership');assert.equal(restored.draft.favorite,true);
});
test('project recycle bin and archived session references are preserved',async()=>{
 const s=makeProjectService(fixture()),owner='owner',p={id:draft.id,revision:0,draft};
 await s('project-save',p,owner);const t=await s('project-state',{id:draft.id,revision:1,state:'trash'},owner);assert.equal(t.trashed,true);
 await assert.rejects(s('project-save',{...p,revision:2},owner),{status:409});
 const r=await s('project-state',{id:draft.id,revision:2,state:'recover'},owner);assert.equal(r.trashed,false);
 const saved=await s('project-save',{...p,revision:3,draft:{...draft,sessions:[{id:id('c'),name:'Class',status:'open'}]}},owner);
 await assert.rejects(s('project-state',{id:draft.id,revision:saved.revision,state:'trash'},owner),{status:409});
 await assert.rejects(s('project-save',{...p,revision:saved.revision},owner),{status:409});
 const restored=await s('project-restore',{id:draft.id,revision:saved.revision,version:1},owner);assert.equal(restored.draft.sessions.length,1);
});
test('session recycle bin retains responses and restores closed',async()=>{
 const s=makeService(fixture()),form={...draft,questions:[{...draft.questions[0],text:'Comment'}]},owner='owner';
 const {id:session}=await s('publish',{form,name:'Class'},owner);
 const response={id:session,submission:id('d'),answers:{[id('b')]:'Example'}};
 await s('submit',response,null);await s('archive',{id:session},owner);assert.equal((await s('view',{id:session},null)).status,'open');
 await assert.rejects(s('trash',{id:session},'other'),{status:404});
 await s('trash',{id:session},owner);assert.equal((await s('view',{id:session},null)).status,'closed');
 await assert.rejects(s('receipt',response,null),{status:404});
 await assert.rejects(s('submit',response,null),{status:404});
 await assert.rejects(s('reopen',{id:session},owner),{status:409});
 const r=await s('recover',{id:session},owner);assert.equal(r.status,'closed');assert.equal((await s('report',{id:session},owner)).responses.length,1);
});
test('all starter templates validate and have unique questions',()=>{
 assert.equal(templates.length,12);for(const t of templates){const f=makeTemplate(t.id);assert.equal(validate(f).title,t.title);}
});
