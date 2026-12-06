import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'esbuild';

// Ship the pinned model with the site so the browser never contacts a remote inference service.
const model = 'holistic_landmarker.task';
const modelUrl = 'https://storage.googleapis.com/mediapipe-models/holistic_landmarker/holistic_landmarker/float16/1/' + model;
const modelHash = 'e2dab61191e2dcd0a15f943d8e3ed1dce13c82dfa597b9dd39f562975a50c3f8';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function stageModel(root, visionOutput) {
  const cache = join(root, 'node_modules', '.cache', 'live-classroom');
  const file = join(cache, model);
  const cached = await readFile(file).catch(() => null);
  if (cached && hash(cached) === modelHash) {
    await copyFile(file, join(visionOutput, model));
    return;
  }
  const response = await fetch(modelUrl, { signal: AbortSignal.timeout(35000) });
  if (!response.ok) throw new Error('Could not fetch the pinned MediaPipe Holistic model (' + response.status + ').');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (hash(bytes) !== modelHash) throw new Error('The MediaPipe Holistic model checksum did not match.');
  await mkdir(cache, { recursive: true });
  await writeFile(file, bytes);
  await writeFile(join(visionOutput, model), bytes);
}

export async function buildCharacterStudio({ root, out, visionOutput }) {
  const source = join(root, 'src', 'live-classroom', 'character');
  const options = { bundle: true, minify: true, platform: 'browser', target: ['es2022'], legalComments: 'eof' };
  await Promise.all([
    stageModel(root, visionOutput),
    build({ ...options, entryPoints: [join(source, 'session.js')], format: 'esm',
      outfile: join(out, 'assets', 'live-classroom-character-session.js') }),
    build({ ...options, entryPoints: [join(source, 'tracking-worker.js')], format: 'iife',
      outfile: join(out, 'assets', 'live-classroom-character-tracking.js') }),
    copyFile(join(source, 'voice-worklet.js'), join(out, 'assets', 'live-classroom-character-voice.js')),
  ]);
}
