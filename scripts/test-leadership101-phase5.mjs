import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {isScenarioSpeaker, openingScenarioSpeaker, scenarioPeople, scenarioPortrait} from '../src/leadership101-cast.js';
const ids=Array.from({length:8},(_,i)=>'l101-'+String(i+2).padStart(2,'0'));
for(const id of ids){
 test(id+' has a complete immersive branching graph',()=>{
  const story=JSON.parse(readFileSync(new URL('../data/leadership101-phase5/'+id+'.json',import.meta.url),'utf8'));
  assert.equal(story.version,2);assert.ok(story.nodes[story.start]);assert.equal(Object.keys(story.nodes).length,15);
  const visited=new Set(),pending=[story.start];
  while(pending.length){const at=pending.pop();if(visited.has(at))continue;assert.ok(story.nodes[at],id+' missing '+at);visited.add(at);const node=story.nodes[at];if(node.ending)continue;
   assert.ok(node.choices.length>=2,at);for(const choice of node.choices){assert.ok(choice.text.length>24);assert.ok(choice.reaction);assert.ok(choice.coaching);assert.ok(Number.isInteger(choice.trust));assert.ok(Number.isInteger(choice.pressure));if(choice.next==='__ending__')pending.push('ending-strong','ending-fragile','ending-damaged');else pending.push(choice.next)}
  }
  assert.equal(visited.size,15);
  for(const outcome of ['strong','fragile','damaged'])assert.equal(story.nodes['ending-'+outcome].ending,true);
  assert.ok(story.injectChoices.length>=2);
 });
}

test('each authored scenario speaker has a distinct shipped portrait',()=>{
 const root=new URL('../',import.meta.url);
 for(const id of ['l101-01',...ids]){
  const file=id==='l101-01'?'data/leadership101-first-time-leader-story.json':'data/leadership101-phase5/'+id+'.json';
  const story=JSON.parse(readFileSync(new URL(file,root),'utf8'));
  const people=scenarioPeople({story});
  assert.ok(people.some(person=>person.name===openingScenarioSpeaker({story})));
  const images=new Set();
  for(const {name} of people){
   const portrait=scenarioPortrait(id,name);
   assert.ok(portrait,`${id} needs a portrait for ${name}`);
   assert.ok(existsSync(new URL(portrait.file.slice(1),root)),portrait.file);
   assert.equal(scenarioPortrait(id,' '+name.toUpperCase()+' '),portrait);
   if(portrait.columns){
    assert.ok(portrait.column>=0&&portrait.column<portrait.columns);
    assert.ok(portrait.row>=0&&portrait.row<portrait.rows);
   }
   const position=[portrait.file,portrait.column,portrait.row].join(':');
   assert.ok(!images.has(position),`${id} reuses a portrait for ${name}`);
   images.add(position);
  }
 }
 for(const name of ['Elena Cruz','Marcus Bell','Priya Nair']){
  assert.ok(scenarioPortrait('l101-01',name),`A checkpoint character needs a portrait for ${name}`);
 }
 assert.equal(scenarioPortrait('l101-04','Malik Thompson'),undefined);
 assert.equal(isScenarioSpeaker('Narrator'),false);
});
