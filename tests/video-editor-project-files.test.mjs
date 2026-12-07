import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBackup, collectProject, localCopy, readBackup, readSnapshot } from '../src/video-editor/project-files.js';
import { audioClip, mediaClip, mediaLayer, newProject, titleClip } from '../src/video-editor/model.js';

function fixture() {
  const asset = (kind, name) => ({
    id: crypto.randomUUID(), kind, name, width: 1280, height: 720, origin: 0, duration: 2, hasAudio: kind === 'video',
  });
  const video = asset('video', 'Lesson.mp4');
  const image = asset('image', 'Brand.png');
  const audio = asset('audio', 'Voice.wav');
  const clip = mediaClip(video);
  clip.in = 0.2;
  clip.out = 1.8;
  clip.transition = { type: 'iris', duration: 0.4 };
  clip.overlay = { style: 'caption', text: 'Example', detail: '', in: 0.2, out: 1 };
  const project = {
    ...newProject('Editing lesson'), clips: [titleClip('Introduction'), clip], media: [video, image, audio],
    layers: [mediaLayer(image, 0.8, 0)], audio: audioClip(audio),
  };
  const blobs = new Map([
    [video.id, new Blob(['video source'], { type: 'video/mp4' })],
    [image.id, new Blob(['image source'], { type: 'image/png' })],
    [audio.id, new Blob(['audio source'], { type: 'audio/wav' })],
  ]);
  return { project, load: id => Promise.resolve(blobs.get(id)) };
}

test('portable backup restores source bytes, timing, effects, text and layers as a separate project', async () => {
  const { project, load } = fixture();
  const pack = await collectProject(project, load);
  const restored = await readBackup(buildBackup(pack));
  const { project: copy, files } = localCopy(restored.project, restored.blobs);
  assert.notEqual(copy.id, project.id);
  assert.notEqual(copy.media[0].id, project.media[0].id);
  assert.equal(copy.clips[1].assetId, copy.media[0].id);
  assert.equal(copy.clips[1].in, 0.2);
  assert.deepEqual(copy.clips[1].transition, project.clips[1].transition);
  assert.deepEqual(copy.clips[1].overlay, project.clips[1].overlay);
  assert.equal(copy.layers[0].assetId, copy.media[1].id);
  assert.deepEqual(copy.layers[0].box, project.layers[0].box);
  assert.equal(copy.audio.assetId, copy.media[2].id);
  assert.deepEqual(await Promise.all(files.map(({ blob }) => blob.text())), ['video source', 'image source', 'audio source']);
});

test('opening a website project can reuse the same cloud media on save, while a backup is detached', async () => {
  const { project, load } = fixture();
  const { snapshot, blobs } = await collectProject(project, load);
  const owner = crypto.randomUUID();
  const { project: copy, files } = localCopy(snapshot.project, blobs, { owner, id: project.id, revision: crypto.randomUUID() });
  const locally = id => Promise.resolve(files.find(file => file.id === id)?.blob);
  const siteSave = await collectProject(copy, locally, owner);
  assert.deepEqual(siteSave.snapshot.project.media.map(asset => asset.id), project.media.map(asset => asset.id));

  const backup = await readBackup(buildBackup(await collectProject(copy, locally)));
  assert.equal(backup.project.site, undefined);
  assert.notEqual(backup.project.media[0].id, project.media[0].id);
});

test('backup parsing rejects missing media and invalid project references', async () => {
  const { project, load } = fixture();
  const pack = await collectProject(project, load);
  const backup = buildBackup(pack);
  await assert.rejects(readBackup(backup.slice(0, backup.size - 1)), /supported Mayne/);
  pack.snapshot.project.layers[0].assetId = crypto.randomUUID();
  assert.throws(() => readSnapshot(pack.snapshot), /supported Mayne/);
});
