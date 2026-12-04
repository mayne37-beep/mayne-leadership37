import test from 'node:test';
import assert from 'node:assert/strict';
import { facePose } from '../../src/character-mask/face-pose.js';
import { isDefaultSharedCameraInset, makeLayer, makeProject, makeScene, makeSource, normalizeProject, PLACE } from '../../src/mayne-studio/model.js';

test('character selection is per camera layer and old projects open with the mask off', () => {
  const project = makeProject();
  const camera = makeSource('camera');
  const scene = makeScene('blank', 'Role play');
  project.sources.push(camera);
  project.scenes.push(scene);
  const masked = makeLayer(camera.id, PLACE.inset);
  const legacy = makeLayer(camera.id, PLACE.inset);
  const invalid = makeLayer(camera.id);
  masked.characterMask = 'riley';
  delete legacy.characterMask;
  invalid.characterMask = 'constructor';
  scene.layers.push(masked, legacy, invalid);
  const restored = normalizeProject(JSON.parse(JSON.stringify(project)));
  assert.deepEqual(restored.scenes[0].layers.map(layer => layer.characterMask), ['riley', '', '']);
  assert.equal(isDefaultSharedCameraInset(masked, camera), false);
  assert.equal(isDefaultSharedCameraInset(legacy, camera), true);
});

test('face pose converts normalized landmarks and uses subject-relative blinks', () => {
  const points = Array.from({ length: 478 }, () => ({ x: .5, y: .5 }));
  points[10] = { x: .5, y: .25 };
  points[152] = { x: .5, y: .75 };
  points[33] = { x: .4, y: .4 };
  points[263] = { x: .6, y: .45 };
  points[234] = { x: .35, y: .5 };
  points[454] = { x: .65, y: .5 };
  const result = { faceLandmarks: [points], faceBlendshapes: [{ categories: [
    { categoryName: 'eyeBlinkLeft', score: .9 },
    { categoryName: 'jawOpen', score: .7 },
  ] }] };
  const pose = facePose(result, 800, 600);
  assert.equal(pose.x, 400);
  assert.equal(pose.y, 300);
  assert.equal(pose.height, 300);
  assert.ok(pose.roll > 0);
  assert.equal(pose.rightBlink, .9);
  assert.equal(pose.leftBlink, 0);
  assert.equal(pose.mouth, .7);
  assert.equal(facePose({ faceLandmarks: [] }, 800, 600), null);
});
