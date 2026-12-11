import test from 'node:test';import assert from 'node:assert/strict';import {newGame,newQuestion,cloneGame,validateGame,rowsToGame,gameRows} from '../../src/challenge/model.js';import {examples} from '../../src/challenge/seeds.js';import {settings,cleanGame} from '../../dist/challenge-server.mjs';
import {spawnSync} from 'node:child_process';
test('The server boots in runtimes without a native WebSocket',()=>{const result=spawnSync(process.execPath,['--no-experimental-require-module','--input-type=module','-e',"globalThis.WebSocket=undefined;await import('./dist/challenge-server.mjs');"],{cwd:process.cwd(),encoding:'utf8'});assert.equal(result.status,0,result.stderr);});
test('All 30 demonstration questions publish and cover all 13 formats',()=>{const games=examples();assert.equal(games.reduce((n,g)=>n+g.questions.length,0),30);for(const g of games)assert.deepEqual(validateGame(g,true),[]);assert.equal(new Set(games.flatMap(g=>g.questions.map(q=>q.type))).size,13);});
test('Portable row import retains correct ordering, scale, pins, media and manual review',()=>{for(const game of examples()){const imported=rowsToGame(gameRows(game));assert.deepEqual(imported.errors,[]);for(let i=0;i<game.questions.length;i++){const original=game.questions[i],copy=imported.game.questions[i];assert.equal(copy.type,original.type);assert.equal(copy.explanation,original.explanation);assert.equal(copy.video,original.video||'');assert.equal(copy.lowLabel,original.lowLabel||'Low');assert.equal(copy.highLabel,original.highLabel||'High');assert.deepEqual(copy.tags,original.tags||[]);assert.equal(copy.tolerance,original.tolerance);assert.deepEqual(copy.target,original.target);assert.equal(copy.correct.length,original.correct.length);}}});
test('Unknown types and columns fail with specific validation',()=>{const r=rowsToGame([{type:'unsupported',question:'hello',weird:'data'}]);assert(r.errors.some(x=>x.includes('unsupported type')));assert(r.errors.some(x=>x.includes('unsupported columns')));});
test('Duplicate produces independent identifiers and answer keys',()=>{const g=examples()[0],copy=cloneGame(g);assert.notEqual(copy.id,g.id);copy.questions.forEach((q,i)=>{assert.notEqual(q.id,g.questions[i].id);q.correct.forEach(c=>assert(q.choices.some(x=>x.id===c)));});});
test('Server sanitizes rich content and rejects unsafe media',()=>{const g=examples()[0];g.questions[0].body='<p>Useful</p><script>alert(1)</script><img src=x onerror=alert(1)>';assert(!cleanGame(g,true).questions[0].body.includes('script'));g.questions[0].media='javascript:alert(1)';assert.throws(()=>cleanGame(g,true));});
test('Accuracy, challenge, and discussion defaults are enforced',()=>{assert.equal(settings({mode:'accuracy',speed:true}).speed,false);assert.equal(settings({mode:'discussion',leaderboard:true}).leaderboard,false);assert.throws(()=>settings({teams:100}));});


import {STARTERS,ENGAGE_PRESETS,makeStarter} from '../../src/challenge/engage-starters.js';
test('Mayne Engage starters are publishable with fresh question and choice identifiers',()=>{
 for(const source of STARTERS){
  const a=makeStarter(source.id),b=makeStarter(source.id);
  assert.deepEqual(validateGame(a,true),[]);
  assert.equal(a.questions.length,5);
  assert.notEqual(a.id,b.id);
  const ids=new Set(a.questions.flatMap(q=>[q.id,...q.choices.map(c=>c.id)]));
  assert.equal(ids.size,25);
  for(const q of a.questions){assert.equal(q.correct.length,1);assert.ok(q.choices.some(c=>c.id===q.correct[0]));assert.ok(q.explanation);assert.ok(q.tags.length);}
  assert.ok(b.questions.every(q=>!ids.has(q.id)&&q.choices.every(c=>!ids.has(c.id))));
 }
});
test('Mayne Engage delivery presets preserve unrelated preferences and apply intended overrides',()=>{
 for(const preset of ENGAGE_PRESETS){
  const game=makeStarter('leadership',preset.id,{retentionDays:14,music:true,speed:true});
  assert.equal(game.settings.retentionDays,14);
  for(const [key,value] of Object.entries(preset.settings))assert.equal(game.settings[key],value);
  assert.deepEqual(validateGame(game,true),[]);
 }
 const game=makeStarter('leadership');
 assert.equal(game.settings.mode,'accuracy');assert.equal(game.settings.speed,false);assert.equal(game.settings.leaderboard,false);
 assert.throws(()=>makeStarter('unknown'));assert.throws(()=>makeStarter('leadership','unknown'));
});
