import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import middleware from '../../middleware.js';
import { characters, groupOf, scenes } from '../../src/live-classroom/character/catalog.js';
import { findCharacter, normalizeCharacterPreferences } from '../../src/live-classroom/character/preferences.js';
import { facePose, facePosition, shoulderPosition } from '../../src/live-classroom/character/motion.js';
import { drawnPoints, portraitDefaults, portraitRig, portraitSource } from '../../src/live-classroom/character/artwork.js';
import { publishCharacterInput, restorePhysicalInput } from '../../src/live-classroom/character/publication.js';

test('the recovered cast and same-origin media are available in the classroom without a site PIN', async () => {
  assert.equal(characters.filter(person => groupOf(person) === 'cartoon').length, 24);
  assert.equal(characters.filter(person => groupOf(person) === 'illustrated').length, 8);
  for (const name of ['Creasy Bear', 'Riff Raccoon', 'Dottie Donkey', 'Office Robot']) {
    assert(characters.some(person => person.name === name), name);
  }
  for (const asset of ['/assets/live-classroom-character-session.js', '/assets/live-classroom-character-tracking.js',
    '/assets/live-classroom-character-voice.js', '/assets/live-classroom-vision/holistic_landmarker.task',
    ...characters.flatMap(person => [person.src, person.thumb]).map(name => '/assets/live-classroom-characters/' + name),
    ...scenes.filter(scene => scene.src).map(scene => '/assets/live-classroom-characters/' + scene.src)]) {
    const response = await middleware(new Request('https://www.mayneleadership.com' + asset));
    assert.equal(response.headers.get('x-middleware-next'), '1', asset);
  }
  assert.notEqual((await middleware(new Request('https://www.mayneleadership.com/assets/live-classroom-characters/private.html')))
    .headers.get('x-middleware-next'), '1');
});

test('character preferences preserve calibration and a switch partner while sanitizing invalid entries', () => {
  const center = { x: .5, y: .4, width: .21, roll: 0, yaw: .03, pitch: .38 };
  const saved = normalizeCharacterPreferences({ character: 'bear', alternate: 'robot', scene: 'custom', voice: 'bright',
    hands: false, framing: 3, strength: -.3, mirror: false, center, mode: 'live' });
  assert.deepEqual(saved, { character: 'bear', alternate: 'robot', scene: 'custom', voice: 'bright',
    framing: 1.24, strength: .6, mirror: false, center });
  assert.equal(normalizeCharacterPreferences({ character: 'invalid' }).character, 'maya-puppet');
  for (const id of ['ellie', 'pip', 'bram', 'mina']) {
    assert.equal(normalizeCharacterPreferences({ character: id }).character, 'maya-puppet', id);
    assert.equal(normalizeCharacterPreferences({ character: 'bear', alternate: id }).alternate, '', id);
  }
  assert.equal(normalizeCharacterPreferences({ center: { ...center, width: 0 } }).center, null);
});

test('facial blendshapes drive independent blink, expression and lips while head landmarks drive orientation', () => {
  const makeFace = (deltaX, deltaY) => {
    const points = Array.from({ length: 478 }, () => ({ x: .5, y: .4 }));
    Object.entries({ 33: [.36,.35], 263: [.64,.38], 152: [.50,.66], 234: [.27,.48], 454: [.73,.48],
      1: [.51 + deltaX,.47 + deltaY] }).forEach(([i,[x,y]]) => { points[i] = { x,y }; });
    return facePosition(points, .75);
  };
  const center = makeFace(0,0);
  const turned = makeFace(.06,-.03);
  const shapes = Object.entries({ eyeBlinkLeft: .75, eyeBlinkRight: .04, jawOpen: .43, mouthPucker: .58,
    browOuterUpRight: .65, mouthSmileLeft: .52 }).map(([categoryName, score]) => ({ categoryName, score }));
  const pose = facePose(turned, center, shapes, 'cartoon');
  assert.equal(pose.blinkL, 1);
  assert.equal(pose.blinkR, 0);
  assert(pose.jaw > .9 && pose.round > .8 && pose.browR > .8);
  assert(Math.abs(pose.yaw) > .2 && Math.abs(pose.pitch) > .25);
});

test('shoulder tracking only uses the shoulder landmarks', () => {
  const body = Array.from({ length: 33 }, () => ({ x: .5, y: .6, visibility: 0 }));
  body[11] = { x: .65, y: .5, visibility: .96 };
  body[12] = { x: .35, y: .54, visibility: .96 };
  const result = shoulderPosition(body, .75);
  body[13] = { x: .85, y: .3, visibility: .98 };
  body[15] = { x: .72, y: .08, visibility: .99 };
  assert.deepEqual(shoulderPosition(body, .75), result);
  assert(result.scale >= .3 && Math.abs(result.tilt) > 0);
});

test('generated and uploaded portraits get usable face rigs and custom selections round-trip', () => {
  const art = decodeURIComponent(portraitSource(portraitDefaults).split(',')[1]);
  assert.match(art, /^<svg /);
  assert.doesNotMatch(art, /fill="url\(#lcchar-[^)]+-bg\)"/);
  const rig = portraitRig(drawnPoints, { top: .06, bottom: 1 });
  assert.equal(rig.style, 3);
  assert.deepEqual(rig.eyes[0].slice(0, 2), drawnPoints[0]);
  assert.deepEqual(rig.mouth.slice(0, 2), drawnPoints[2]);
  assert(rig.faceTop < rig.eyes[0][1] && rig.head[3] > rig.mouth[1]);
  assert.throws(() => portraitRig([drawnPoints[1], drawnPoints[0], drawnPoints[2]], { top: 0, bottom: 1 }), /Place the left/);
  const custom = { id: 'custom-11111111-2222-4333-8444-555555555555', name: 'Casey', rig };
  const pref = normalizeCharacterPreferences({ character: custom.id, alternate: 'robot', hands: true });
  assert.equal(pref.character, custom.id);
  assert.equal(pref.alternate, 'robot');
  assert(!Object.hasOwn(pref, 'hands'));
  assert.equal(findCharacter(pref.character, [custom]), custom);
  assert.equal(findCharacter(pref.character).id, 'maya-puppet');
});

function publication() {
  const events = [];
  const clone = { readyState: 'live', stop() { this.readyState = 'ended'; events.push('stop clone'); } };
  const studio = { readyState: 'live', clone: () => clone };
  const call = {
    participants: () => ({ local: { tracks: {} } }),
    isDestroyed: () => false,
    localVideo: () => false,
    localAudio: () => false,
    setLocalVideo: (enabled, options) => events.push(['video', enabled, options]),
    setLocalAudio: (enabled, options) => events.push(['audio', enabled, options]),
    updateInputSettings: async input => { events.push(input); },
  };
  return { studio, call, clone, events };
}

test('the outgoing video is a separate canvas-track clone, installed before the classroom unmutes', async () => {
  const { studio, call, clone, events } = publication();
  assert.equal(await publishCharacterInput(call, 'video', studio, () => true), clone);
  assert.deepEqual(events, [
    ['video', false, { discardTrack: true }],
    { video: { settings: { customTrack: clone }, processor: { type: 'none' } } },
    ['video', true, undefined],
  ]);
  assert.equal(studio.readyState, 'live');
});

test('handing back the physical camera waits for Daily to confirm the animated track was muted', async () => {
  const { call, events } = publication();
  const outgoing = { enabled: true, readyState: 'live' };
  let acknowledged = false;
  call.participants = () => ({ local: { tracks: { video: { track: outgoing } } } });
  call.localVideo = () => !acknowledged;
  const switching = restorePhysicalInput(call, 'video', 'saved-camera');
  assert.equal(outgoing.enabled, false);
  assert.deepEqual(events, [['video', false, { discardTrack: true }]]);
  acknowledged = true;
  await switching;
  assert.deepEqual(events.at(-1), { video: { settings: { deviceId: { exact: 'saved-camera' } }, processor: { type: 'none' } } });
});

test('a failed or canceled source change never enables a physical input', async () => {
  const { studio, call, clone, events } = publication();
  let valid = true;
  call.updateInputSettings = async () => { valid = false; };
  assert.equal(await publishCharacterInput(call, 'audio', studio, () => valid), null);
  assert.equal(clone.readyState, 'ended');
  assert(!events.some(entry => entry[1] === true));

  clone.readyState = 'live';
  call.updateInputSettings = async () => { throw new Error('send failed'); };
  await assert.rejects(publishCharacterInput(call, 'video', studio, () => true), /send failed/);
  assert.equal(clone.readyState, 'ended');
  assert(!events.some(entry => entry[1] === true));

  call.updateInputSettings = async input => { events.push(input); };
  await restorePhysicalInput(call, 'audio', 'saved-mic');
  assert.deepEqual(events.at(-1), { audio: { settings: { deviceId: { exact: 'saved-mic' } }, processor: { type: 'none' } } });
  assert(!events.some(entry => entry[1] === true));
});

test('the audio worklet runs its pitch effect on a real input signal', async () => {
  const source = await readFile(new URL('../../src/live-classroom/character/voice-worklet.js', import.meta.url), 'utf8');
  const sampleRate = 48000;
  let Worklet;
  runInNewContext(source, {
    AudioWorkletProcessor: class { port = {}; }, sampleRate,
    registerProcessor: (_, implementation) => { Worklet = implementation; },
  });
  const voice = new Worklet();
  const step = 128;
  const measure = semitones => {
    voice.port.onmessage({ data: { semitones, robot: 0 } });
    const output = [];
    for (let block = 0; block < 240; block++) {
      const input = Float32Array.from({ length: step }, (_, i) => .4 * Math.sin((block * step + i) * Math.PI * 2 * 440 / sampleRate));
      const samples = new Float32Array(step);
      voice.process([[input]], [[samples]]);
      if (block >= 100) output.push(...samples);
    }
    function energyAt(hz) {
      let re = 0, im = 0;
      output.forEach((value, i) => {
        const angle = i * Math.PI * 2 * hz / sampleRate;
        re += value * Math.cos(angle);
        im += value * Math.sin(angle);
      });
      return Math.hypot(re, im);
    }
    return { natural: energyAt(440), shifted: Math.max(...Array.from({ length: 61 }, (_, i) => energyAt(285 + i))) };
  };
  const natural = measure(0);
  const deep = measure(-6);
  assert(natural.natural > natural.shifted * 20);
  assert(deep.shifted > deep.natural * 5);
});
