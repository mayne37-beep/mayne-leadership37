import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { generateDarkCss, themePage } from '../scripts/site-theme.mjs';
const fixture = '<!doctype html><html><head><meta name="theme-color" content="#ffffff"><style>:root{--ink:#152d49;--bg:#fff}body{color:var(--ink);background:var(--bg)}.card{background:white;border:1px solid #dce8f3;color:#152d49}.badge{background:#e9bd71;color:#10243a}canvas,.qr-code{background:#fff}@media print{body{background:white}}</style></head><body><main id="main">Existing content</main></body></html>';
test('dark overrides are scoped, protect accent text, and omit canvas/QR/print',()=>{
  const css=generateDarkCss([':root{--ink:#152d49;--bg:#fff}body{color:var(--ink);background:var(--bg)}.card{background:white;border:1px solid #dce8f3;color:#152d49}.badge{background:#e9bd71;color:#10243a}canvas,.qr-code{background:#fff}@media print{body{background:white}}']);
  assert.match(css,/data-mayne-theme="dark"/);
  assert.match(css,/#0c1d30/);
  assert.match(css,/#142d47/);
  assert.match(css,/#f0f5fb/);
  assert.doesNotMatch(css,/\.badge|canvas|qr-code|@media print/);
});
test('injection preserves original markup and adds no network dependencies',async()=>{
  const html=await themePage(fixture,'index.html',process.cwd());
  assert.match(html,/<main id="main">Existing content<\/main>/);
  assert.match(html,/id="mayne-theme-css"/);
  assert.match(html,/id="mayne-theme-boot"/);
  assert.equal(html.replace(/<style id="mayne-theme-css">[\s\S]*?<\/style><script id="mayne-theme-boot">[\s\S]*?<\/script>/,''),fixture);
  assert.equal(await themePage(html,'index.html',process.cwd()),html);
});
test('toggle defaults to current appearance, persists, and returns to original',async()=>{
  const html=await themePage(fixture,'index.html',process.cwd());
  const dom=new JSDOM(html,{url:'https://mayneleadership.com/leadership-styles.html?class=test',runScripts:'dangerously'});
  await new Promise(resolve=>dom.window.addEventListener('load',resolve,{once:true}));
  const {document,localStorage}=dom.window;
  const button=document.getElementById('mayne-theme-switch');
  assert.ok(button);
  assert.equal(document.documentElement.dataset.mayneTheme,undefined);
  button.click();
  assert.equal(document.documentElement.dataset.mayneTheme,'dark');
  assert.equal(button.getAttribute('aria-pressed'),'true');
  assert.equal(localStorage.getItem('mayne-leadership-theme-v1'),'dark');
  button.click();
  assert.equal(document.documentElement.dataset.mayneTheme,undefined);
  assert.equal(document.querySelector('meta[name="theme-color"]').content,'#ffffff');
  assert.equal(localStorage.getItem('mayne-leadership-theme-v1'),'light');
  dom.window.close();
});
test('clean video output is not modified or overlaid',async()=>{
  const html=await themePage(fixture,'mayne-studio.html',process.cwd());
  const dom=new JSDOM(html,{url:'https://mayneleadership.com/mayne-studio.html?output=1',runScripts:'dangerously',beforeParse(w){w.localStorage.setItem('mayne-leadership-theme-v1','dark');}});
  await new Promise(resolve=>dom.window.addEventListener('load',resolve,{once:true}));
  assert.equal(dom.window.document.getElementById('mayne-theme-switch'),null);
  assert.equal(dom.window.document.documentElement.dataset.mayneTheme,undefined);
  dom.window.close();
});
