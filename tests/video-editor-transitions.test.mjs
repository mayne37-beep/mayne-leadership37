import assert from 'node:assert/strict';
import test from 'node:test';
import { entryAt, overlapProgress, pictureAt, split, timeline, transitionCapacity } from '../src/video-editor/model.js';

const clip = (id, duration, type, overlap) => ({
  id, in: 0, out: duration,
  ...(type ? { transition: { type, duration: overlap } } : {}),
});

test('each transition overlaps adjacent clips by its own duration', () => {
  const entries = timeline([clip('a', 3), clip('b', 3, 'fade', 0.6), clip('c', 2, 'iris', 0.7), clip('d', 2, 'pixel', 0.8)]);
  assert.deepEqual(entries.map(({ start, end }) => [start, end]), [[0, 3], [2.4, 5.4], [4.7, 6.7], [5.9, 7.9]]);
  const during = pictureAt(entries, 5);
  assert.equal(during.entry.clip.id, 'c');
  assert.equal(during.outgoing.clip.id, 'b');
  assert.equal(during.effect, 'iris');
  assert.ok(Math.abs(overlapProgress(during.entry, 5) - 3 / 7) < 0.000001);
  assert.equal(entryAt(entries, 5).clip.id, 'c');
  assert.equal(pictureAt(entries, 5.4).outgoing, undefined);
});

test('neighboring transitions leave room between overlaps when a clip is shortened', () => {
  const entries = timeline([clip('a', 3), clip('b', 1, 'wipe', 0.6), clip('c', 2, 'fade', 0.8)]);
  assert.equal(entries[1].transition.duration, 0.6);
  assert.equal(entries[2].transition.duration, 0.3);
  assert.equal(entries[2].start, 3.1);
  assert.equal(transitionCapacity(entries, 1), 0.6);
  assert.equal(transitionCapacity(entries, 2), 0.3);
});

test('splitting a clip keeps an incoming effect on its left piece', () => {
  const entries = timeline([clip('a', 3), clip('b', 3, 'iris', 0.6)]);
  const [left, right] = split(entries[1], 3.4);
  assert.deepEqual(left.transition, { type: 'iris', duration: 0.6 });
  assert.equal(right.transition, undefined);
  assert.equal(right.in, 1);
  assert.deepEqual(pictureAt(timeline([entries[0].clip, left, right]), 3.5).entry.clip, right);
});

test('older clips and unsupported effects use straight cuts', () => {
  const entries = timeline([clip('a', 2, 'fade', 0.6), clip('b', 1), clip('c', 1, 'other', 0.6)]);
  assert.deepEqual(entries.map(({ start, end }) => [start, end]), [[0, 2], [2, 3], [3, 4]]);
  assert.ok(entries.every(entry => !entry.transition));
});
