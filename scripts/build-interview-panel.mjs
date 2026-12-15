import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import JSZip from 'jszip';

const assetPath = 'assets/interview-panel/speechelo-v22';

export async function buildInterviewPanel(root, output) {
  const source = join(root, 'src', 'interview-panel');
  const target = join(output, assetPath);
  const { people, clips } = JSON.parse(await readFile(join(source, 'speechelo-v22.json'), 'utf8'));
  const files = new Set();
  await mkdir(target, { recursive: true });

  for (const person of people) {
    if (!/^[a-z]+$/.test(person.id)) throw new Error('Invalid interview voice identifier');
    const archive = await JSZip.loadAsync(await readFile(join(source, `${person.id}.zip`)));
    const rows = clips.filter(clip => clip.person === person.id);
    for (const row of rows) {
      if (!/^[a-z]+_[a-z0-9_]+\.mp3$/.test(row.file) || row.file !== `${person.id}_${row.id}.mp3` || files.has(row.file)) {
        throw new Error(`Invalid or duplicated interview clip ${row.file}`);
      }
      const audio = await archive.file(row.file)?.async('nodebuffer');
      if (!audio || row.voice !== person.voice || audio.length !== row.bytes || createHash('sha256').update(audio).digest('hex') !== row.sha256) {
        throw new Error(`Interview audio failed verification for ${row.file}`);
      }
      files.add(row.file);
      await writeFile(join(target, row.file), audio);
    }
  }
  if (files.size !== clips.length) throw new Error('The interview audio catalogue contains an unknown voice');

  const published = {
    base: `/${assetPath}/`,
    clips: clips.map(({ person, script, voice, kind, file }) => ({ person, script, voice, kind, file })),
  };
  await writeFile(join(target, 'library.js'), `window.MayneInterviewAudio = ${JSON.stringify(published)};\n`);
}
