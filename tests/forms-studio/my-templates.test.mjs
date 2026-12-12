import test from 'node:test';
import assert from 'node:assert/strict';
import {makeProjectService} from '../../src/forms-studio/projects.js';
import {makeTemplate} from '../../assets/forms-studio/templates.js';
import {defaultWorkflow} from '../../assets/forms-studio/workflow.js';
const id=c=>c.repeat(32);
function fixture(){const map=new Map();let seq=0;return {read:async p=>structuredClone(map.get(p)||null),write:async(p,event,etag)=>{if(map.get(p)?.etag!==etag)return false;map.set(p,{event:structuredClone(event),etag:String(++seq)});return true}};}
test('template snapshots retain scoring and delivery but never class sessions, dates or response records',async()=>{
 const s=makeProjectService(fixture()),draft=makeTemplate('leadership');draft.delivery={theme:'forest'};draft.workflow={...defaultWorkflow(),opensAt:'2026-12-11T13:00:00Z',closesAt:'2026-12-11T14:00:00Z',certificate:'completion'};draft.sessions=[{id:id('c'),name:'Class',status:'open',responses:['private']}];draft.liveSessions=[{code:'ABCDEF1234'}];draft.responses=['private'];draft.aiReviewRequired=true;
 const request={id:id('a'),revision:0,name:'Leadership reflection',category:'Leadership',draft};
 const t=await s('project-template-save',request,'owner');assert.equal(t.revision,1);assert.equal(t.questions,10);assert.equal(t.theme,'forest');
 const copy=await s('project-template-get',{id:t.id},'owner');assert.deepEqual(copy.draft.sessions,[]);assert.deepEqual(copy.draft.liveSessions,[]);assert.equal(Object.hasOwn(copy.draft,'responses'),false);assert.equal(copy.draft.workflow.opensAt,null);assert.equal(copy.draft.workflow.closesAt,null);assert.equal(copy.draft.workflow.certificate,'completion');assert.deepEqual(copy.draft.questions[1].scoring,draft.questions[1].scoring);assert.equal(copy.draft.aiReviewRequired,true);
 assert.equal((await s('project-list',{},'owner')).projects.length,0);
 assert.equal((await s('project-template-list',{},'owner')).templates.length,1);
});
test('private owner isolation, edit revision checks, deletion does not affect saved projects',async()=>{
 const s=makeProjectService(fixture()),draft=makeTemplate('course'),owner='owner',request={id:id('b'),revision:0,name:'Evaluation',category:'Training',draft};
 await assert.rejects(s('project-template-save',request,null),{status:401});
 await s('project-template-save',request,owner);
 assert.deepEqual((await s('project-template-list',{},'other')).templates,[]);
 await assert.rejects(s('project-template-get',{id:request.id},'other'),{status:404});
 await assert.rejects(s('project-template-delete',{id:request.id,revision:1},'other'),{status:404});
 await s('project-save',{id:draft.id,revision:0,draft},owner);
 const edited=await s('project-template-save',{...request,revision:1,name:'New name',category:'New category'},owner);assert.equal(edited.revision,2);
 await assert.rejects(s('project-template-save',{...request,revision:1},owner),{status:409});await assert.rejects(s('project-template-delete',{id:request.id,revision:1},owner),{status:409});
 await s('project-template-delete',{id:request.id,revision:2},owner);
 assert.deepEqual((await s('project-template-list',{},owner)).templates,[]);assert.equal((await s('project-get',{id:draft.id},owner)).draft.title,draft.title);
});
test('incomplete templates and invalid names rejected without overwriting existing template',async()=>{
 const s=makeProjectService(fixture()),draft=makeTemplate('course'),p={id:id('c'),revision:0,name:'Evaluation',category:'Training',draft};
 await assert.rejects(s('project-template-save',{...p,name:' '},'owner'),{status:400});
 await s('project-template-save',p,'owner');
 await assert.rejects(s('project-template-save',{...p,revision:1,draft:{...draft,questions:[]}},'owner'),{status:400});
 assert.equal((await s('project-template-get',{id:p.id},'owner')).revision,1);
});
