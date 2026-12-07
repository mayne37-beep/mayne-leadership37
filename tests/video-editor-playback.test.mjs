import assert from 'node:assert/strict';
import test from 'node:test';
import { timeline } from '../src/video-editor/model.js';
import { Preview } from '../src/video-editor/preview.js';

for (const type of ['iris', 'pixel']) {
  test('preview paints ' + type + ' while a video play promise is pending', async t => {
    class Media {
      currentTime = 0;
      ended = false;
      playing = false;
      play() {
        this.playing = true;
        return this.ready ?? Promise.resolve();
      }
      pause() { this.playing = false; }
      removeAttribute() {}
      load() {}
    }

    const frames = [];
    const errors = [];
    globalThis.Audio = Media;
    globalThis.requestAnimationFrame = callback => frames.push(callback);
    globalThis.cancelAnimationFrame = () => {};
    t.after(() => {
      delete globalThis.Audio;
      delete globalThis.requestAnimationFrame;
      delete globalThis.cancelAnimationFrame;
    });

    const project = {
      clips: [
        { id: 'first', kind: 'video', in: 0, out: 2, volume: 1 },
        { id: 'second', kind: 'video', in: 0, out: 2, volume: 1, transition: { type, duration: 0.4 } },
      ],
    };
    const entries = timeline(project.clips);
    const preview = new Preview({}, () => {}, () => {}, error => errors.push(error));
    const incoming = new Media();
    const outgoing = new Media();
    preview.videos.set('first', outgoing);
    preview.videos.set('second', incoming);
    let finishStarting;
    outgoing.ready = new Promise(resolve => { finishStarting = resolve; });
    preview.loadPicture = async entry => {
      const player = entry.clip.id === 'first' ? outgoing : incoming;
      const offset = -entry.start;
      player.currentTime = 1.6 + offset;
      return { clip: entry.clip, player, start: entry.start, offset };
    };
    const painted = [];
    preview.paint = time => painted.push(time);
    preview.update(project, entries);
    const starting = preview.seek(1.6, true);
    await new Promise(resolve => setImmediate(resolve));

    assert.ok(incoming.playing && outgoing.playing);
    assert.ok(frames.length, 'preview schedules frames while media starts');
    incoming.currentTime = 0.32;
    outgoing.currentTime = 1.65;
    frames.shift()(performance.now());
    assert.ok(painted.at(-1) > 1.6 && painted.at(-1) <= 1.65);
    assert.equal(incoming.playing, false, 'the faster stream waits for the slower stream');

    outgoing.currentTime = 2;
    incoming.currentTime = 0.4;
    frames.shift()(performance.now() + 750);
    assert.ok(painted.at(-1) < 1.8, 'a late frame still paints part of the transition');

    finishStarting();
    await starting;
    preview.stop();
    assert.deepEqual(errors, []);
  });
}
