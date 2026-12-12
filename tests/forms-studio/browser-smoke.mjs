import { chromium } from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
import {makeService} from '../../api/forms-studio.js';
import {makeProjectService} from '../../src/forms-studio/projects.js';
import {makeLiveService} from '../../src/forms-studio/live.js';
const files=resolve('public'),data=new Map();let seq=0;
const store={read:async p=>structuredClone(data.get(p)||null),write:async(p,event,etag)=>{if(data.get(p)?.etag!==etag)return false;data.set(p,{event:structuredClone(event),etag:String(++seq)});return true;}};
const owner='smoke-test-owner',forms=makeService(store),projects=makeProjectService(store),live=makeLiveService(store);
const server=createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/api/forms-studio'){let raw='';for await(const c of req)raw+=c;const {action,payload}=JSON.parse(raw);const auth=req.headers.authorization?owner:null;const service=action.startsWith('project-')?projects:action.startsWith('live-')?live:forms;let status=200,result;try{result=await service(action,payload,auth)}catch(e){status=e.status||500;result={error:e.message}}res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(result));return;}
 const path=resolve(files,'.'+url.pathname);if(!path.startsWith(files+sep)){res.writeHead(403).end();return;}const body=await readFile(path);const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'}[extname(path)]||'application/octet-stream';res.writeHead(200,{'Content-Type':mime});res.end(body);
 }catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});const instructor=await browser.newContext({viewport:{width:1440,height:900}}),page=await instructor.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto(base+'/forms-studio.html');await page.getByRole('button',{name:'Course evaluation template',exact:true}).click();
 await page.getByRole('button',{name:'Design & delivery',exact:true}).click();await page.getByLabel('Theme',{exact:true}).selectOption('forest');
 await page.getByRole('button',{name:'Save to cloud',exact:true}).click();await page.getByText('Cloud version saved.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Share & sessions',exact:true}).click();await page.getByRole('button',{name:'Publish session',exact:true}).click();
 await page.getByText('Session published. Share its participant link.',{exact:true}).waitFor();
 const link=await page.getByLabel('Public response link').inputValue();assert.ok(link.includes('/forms-respond.html?id='));
 assert.ok(await page.locator('.qr').count()>0,'QR created');
 const student=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),guest=await student.newPage();guest.on('pageerror',e=>errors.push(e.message));
 await guest.goto(link);await guest.getByRole('heading',{name:'Course evaluation',exact:true}).waitFor();
 const selects=guest.locator('form select');assert.equal(await selects.count(),2);await selects.nth(0).selectOption('5');await selects.nth(1).selectOption('4');await guest.locator('form textarea').fill('More practice scenarios');
 await guest.getByRole('button',{name:'Submit',exact:true}).click();await guest.getByText('Your response was received.',{exact:true}).waitFor();
 assert.ok(await guest.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'no horizontal overflow on mobile');
 await page.getByRole('button',{name:'View results',exact:true}).click();await page.getByRole('heading',{name:/Analytics dashboard/}).waitFor();
 assert.ok(await page.getByText('1 of 1 submitted responses',{exact:false}).count()>0);
 await page.getByRole('button',{name:'Project settings',exact:true}).click();await page.getByRole('button',{name:'Refresh cloud library',exact:true}).click();await page.getByRole('button',{name:'Open cloud copy',exact:true}).waitFor();
 // New browser context restores a saved cloud draft using the same workspace key.
 const key=await page.evaluate(()=>localStorage.getItem('mayne-forms-workspace-v1'));const other=await browser.newContext();await other.addInitScript(k=>localStorage.setItem('mayne-forms-workspace-v1',k),key);const remote=await other.newPage();remote.on('pageerror',e=>errors.push(e.message));await remote.goto(base+'/forms-studio.html');await remote.getByRole('button',{name:'Cloud workspace & recovery',exact:true}).click();await remote.getByRole('button',{name:'Refresh cloud library',exact:true}).click();await remote.getByRole('button',{name:'Open cloud copy',exact:true}).click();await remote.getByRole('heading',{name:'Course evaluation',exact:true}).first().waitFor();
 // Save an existing form with a published class as a private reusable template.
 await page.getByRole('button',{name:'Save as Template',exact:true}).click();
 await page.getByLabel('Template name',{exact:true}).fill('My reusable course evaluation');
 await page.getByLabel('Template category',{exact:true}).fill('Training');
 await page.getByRole('button',{name:'Save new template',exact:true}).click();
 await page.getByText('Template saved to your private cloud library.',{exact:true}).waitFor();
 await page.getByRole('heading',{name:'My reusable course evaluation',exact:true}).waitFor();
 await page.getByRole('button',{name:'Use Template',exact:true}).click();
 await page.getByLabel('Title',{exact:true}).waitFor();
 assert.equal(await page.getByLabel('Title',{exact:true}).inputValue(),'Course evaluation');
 await page.getByRole('button',{name:'Share & sessions',exact:true}).click();
 assert.equal(await page.getByLabel('Public response link').count(),0,'fresh template has no old class links');
 await page.getByRole('button',{name:'My Templates',exact:true}).first().click();
 await page.getByRole('button',{name:'Edit Template',exact:true}).click();
 await page.getByLabel('Title',{exact:true}).fill('Updated course evaluation');
 await page.getByRole('button',{name:'Update template',exact:true}).click();
 await page.getByRole('button',{name:'Update existing template',exact:true}).click();
 await page.getByText('Template saved to your private cloud library.',{exact:true}).waitFor();
 await remote.getByRole('button',{name:'My Templates',exact:true}).first().click();
 await remote.getByRole('heading',{name:'My reusable course evaluation',exact:true}).waitFor();
 await remote.getByRole('button',{name:'Use Template',exact:true}).click();
 assert.equal(await remote.getByLabel('Title',{exact:true}).inputValue(),'Updated course evaluation');
 await page.getByRole('button',{name:'Delete Template',exact:true}).click();
 await page.getByText('Template deleted. Existing forms are unchanged.',{exact:true}).waitFor();
 // Priority instructor templates are discoverable and create complete editable forms.
 await page.getByRole('button',{name:'Browse template library',exact:true}).click();
 await page.getByLabel('Search built-in templates',{exact:true}).fill('End-of-Course Evaluation');
 const evaluation=page.locator('.template-card').filter({has:page.getByRole('heading',{name:'End-of-Course Evaluation',exact:true})});
 await evaluation.getByRole('button',{name:'Use template',exact:true}).click();
 assert.equal(await page.getByLabel('Title',{exact:true}).inputValue(),'End-of-Course Evaluation');
 assert.equal(await page.locator('.q').count(),25);
 await page.getByRole('button',{name:'Browse template library',exact:true}).click();
 await page.getByLabel('Search built-in templates',{exact:true}).fill('Pre/Post Course Knowledge Assessment');
 await page.locator('.template-card').filter({has:page.getByRole('heading',{name:'Pre/Post Course Knowledge Assessment',exact:true})}).getByRole('button',{name:'Use template',exact:true}).click();
 assert.equal(await page.locator('.q').count(),10);
 assert.deepEqual(errors,[]);console.log('Forms Studio browser smoke passed: build, theme, cloud save/restore, QR, mobile submission and report.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
