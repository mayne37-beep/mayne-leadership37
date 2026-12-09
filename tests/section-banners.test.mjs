import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const pages=[["index.html","mayne-home-banner.webp"],["assessments.html","mayne-assessments-banner.webp"],["facilitation.html","mayne-classroom-banner.webp"],["tools.html","mayne-thinking-banner.webp"]];
for(const [page,asset] of pages)test('Banner '+page,()=>{const html=readFileSync(new URL('../'+page,import.meta.url),'utf8');assert.ok(html.includes('assets/section-banners/'+asset));assert.ok(html.includes('width="1896" height="829"'));assert.ok(html.includes('id="main"'));const bytes=readFileSync(new URL('../assets/section-banners/'+asset,import.meta.url));assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(bytes.length<300000);});
