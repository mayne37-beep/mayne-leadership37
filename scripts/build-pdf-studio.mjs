import { buildCharacterStudio } from './build-live-classroom-characters.mjs';
import { cp, mkdir, readdir, rm, copyFile, readFile, writeFile } from 'node:fs/promises';
import { themePage } from './site-theme.mjs';
import { buildInterviewPanel } from './build-interview-panel.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { buildWordConverter } from './build-word-converter.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'public');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
// Retain every existing page, route, asset, and student response surface.
for(const entry of await readdir(root,{withFileTypes:true})) {
  if (!entry.isFile()) continue;
  if (/\.html$/i.test(entry.name)) {
    const html = await readFile(path.join(root,entry.name),'utf8');
    await writeFile(path.join(out,entry.name),await themePage(html,entry.name,root));
  } else if (/\.(css|svg|xml|txt)$/.test(entry.name)) {
    await copyFile(path.join(root,entry.name),path.join(out,entry.name));
  }
}
await cp(path.join(root,'assets'),path.join(out,'assets'),{recursive:true});
await buildInterviewPanel(root,out);
const require=createRequire(import.meta.url);
const pdfiumDist=path.dirname(require.resolve('@embedpdf/pdfium'));
await copyFile(path.join(pdfiumDist,'pdfium.wasm'),path.join(out,'assets','pdfium.wasm'));
await build({entryPoints:[path.join(root,'src','pdf-studio-app.js')],outfile:path.join(out,'assets','pdf-studio.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof',external:['/assets/pdf-ocr.js']});
await build({entryPoints:[path.join(root,'src','pdf-studio-ocr.js')],outfile:path.join(out,'assets','pdf-ocr.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof'});
const ocrDir=path.join(out,'assets','pdf-ocr');await mkdir(ocrDir,{recursive:true});
await copyFile(require.resolve('tesseract.js/dist/worker.min.js'),path.join(ocrDir,'worker.min.js'));
const coreDir=path.dirname(require.resolve('tesseract.js-core'));
for(const entry of await readdir(coreDir)) if(/\.wasm(?:\.js)?$/.test(entry)||/^tesseract-core.*\.js$/.test(entry)) await copyFile(path.join(coreDir,entry),path.join(ocrDir,entry));
await copyFile(require.resolve('tesseract.js/dist/worker.min.js.LICENSE.txt'),path.join(ocrDir,'worker.min.js.LICENSE.txt'));
const licenseDir=path.join(out,'assets','pdf-licenses');await mkdir(licenseDir,{recursive:true});
await copyFile(path.resolve(pdfiumDist,'..','LICENSE'),path.join(licenseDir,'embedpdf-MIT.txt'));
await copyFile(path.resolve(pdfiumDist,'..','LICENSE.pdfium'),path.join(licenseDir,'pdfium-BSD.txt'));
await copyFile(require.resolve('tesseract.js/LICENSE.md'),path.join(licenseDir,'tesseract-Apache-2.0.txt'));
await copyFile(path.join(coreDir,'LICENSE'),path.join(licenseDir,'tesseract-core-Apache-2.0.txt'));
await copyFile(require.resolve('pdf-lib/LICENSE.md'),path.join(licenseDir,'pdf-lib-MIT.txt'));
console.log('PDF Studio built; existing pages preserved; PDF and OCR engines served from this site.');
await buildWordConverter(root,out);
await build({entryPoints:[path.join(root,'src','document-studio-pro.js')],outfile:path.join(out,'assets','document-studio-pro.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof',external:['/assets/pdf-ocr.js']});
console.log('Document Studio Pro built.');

await build({entryPoints:[path.join(root,'src','lesson-export.js')],outfile:path.join(out,'assets','lesson-export.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof'});
console.log('Lesson Studio export runtime built.');

await build({entryPoints:[path.join(root,'src','challenge','App.jsx')],outfile:path.join(out,'assets','challenge-app.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof'});
console.log('Leadership Challenge Studio built.');
await build({entryPoints:[path.join(root,'src','engage','App.jsx')],outfile:path.join(out,'assets','engage-app.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof'});
console.log('Mayne Engage built.');
// Bundle mixed CommonJS/ESM dependencies for the existing Vercel function loader.
await mkdir(path.join(root,'dist'), {recursive:true});
await build({entryPoints:[path.join(root,'src/challenge/server.js')],outfile:path.join(root,'dist/challenge-server.mjs'),bundle:true,format:'esm',platform:'node',target:'node20',minify:false,banner:{js:"import {createRequire as __nodeRequire} from 'node:module';const require=__nodeRequire(import.meta.url);"}});
console.log('Challenge Studio server bundled for Vercel.');
await build({entryPoints:[path.join(root,'src/lms/app.js')],outfile:path.join(out,'assets/lms-app.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof'});
console.log('Mayne Learning Studio built.');

await build({entryPoints:[path.join(root,'src/classroom-projects.js')],outfile:path.join(out,'assets/classroom-projects.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof'});

await build({entryPoints:[path.join(root,'src/lms/lesson-frame.js')],outfile:path.join(out,'assets/lms-lesson.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof'});
console.log('Learning Studio interactive lesson player built.');

await build({entryPoints:[path.join(root,'src/systems-pdf.js')],outfile:path.join(out,'assets/systems-pdf.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof'});
console.log('Systems Mapping Studio PDF export built.');

await build({entryPoints:[path.join(root,'src/leadership101-live.js')],outfile:path.join(out,'assets/leadership101-live.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022']});
console.log('Leadership 101 live classroom client bundled.');

await build({entryPoints:[path.join(root,'src/leadership101-builder.js')],outfile:path.join(out,'assets/leadership101-builder.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022']});
console.log('Leadership 101 visual scenario builder compiled.');

await build({entryPoints:[path.join(root,'src/video-studio-character-import.js')],outfile:path.join(out,'assets/video-studio-character-import.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022']});
console.log('Video Studio character ZIP import module built.');

await build({entryPoints:[path.join(root,'src','video-studio-narration-import.js')],
 outfile:path.join(out,'assets','video-studio-narration-import.js'),bundle:true,
 minify:true,format:'esm',platform:'browser',target:['es2022']});
console.log('Video Studio complete narration-pack importer built.');

const videoEditorAssets = path.join(out, 'assets', 'video-editor');
await build({
  entryPoints: ['app', 'worker'].map(name => path.join(root, 'src', 'video-editor', name + '.js')),
  outdir: videoEditorAssets, splitting: true, chunkNames: 'chunks/[name]-[hash]',
  bundle: true, minify: true, format: 'esm', platform: 'browser', target: ['es2022'], legalComments: 'eof',
});
await copyFile(path.join(root, 'node_modules', 'mediabunny', 'LICENSE'), path.join(videoEditorAssets, 'mediabunny-MPL-2.0.txt'));
const aacEncoder = path.join(root, 'node_modules', '@mediabunny', 'aac-encoder');
await copyFile(path.join(aacEncoder, 'dist', 'bundles', 'mediabunny-aac-encoder.worker.js'), path.join(videoEditorAssets, 'aac-worker.js'));
await copyFile(path.join(aacEncoder, 'licenses', 'ffmpeg', 'COPYING.LGPLv2.1'), path.join(videoEditorAssets, 'ffmpeg-LGPL-2.1.txt'));
console.log('Video Editor and local render worker built.');

await build({
  entryPoints: [path.join(root, 'src', 'live-classroom', 'App.jsx')],
  outfile: path.join(out, 'assets', 'live-classroom.js'),
  bundle: true, minify: true, format: 'esm', platform: 'browser', target: ['es2022'], legalComments: 'eof',
  external: ['/assets/live-classroom-document-renderer.js?v=2', '/assets/live-classroom-direct-powerpoint.js?v=1',
    '/assets/live-classroom-character-session.js?v=2'],
});
for (const module of ['document-converter', 'document-renderer', 'direct-powerpoint']) {
  await build({
    entryPoints: [path.join(root, 'src', 'live-classroom', module + '.js')],
    outfile: path.join(out, 'assets', 'live-classroom-' + module + '.js'),
    bundle: true, minify: true, format: 'esm', platform: 'browser', target: ['es2022'], legalComments: 'eof',
  });
}
await copyFile(path.join(path.dirname(require.resolve('@web-ppt/core/package.json')), 'LICENSE'),
  path.join(licenseDir, 'web-ppt-MIT.txt'));
await copyFile(path.join(path.dirname(require.resolve('fflate')), '..', 'LICENSE'),
  path.join(licenseDir, 'fflate-MIT.txt'));
console.log('Live Classroom meeting client built.');

const visionPackage = path.dirname(require.resolve('@mediapipe/tasks-vision'));
const visionOutput = path.join(out, 'assets', 'live-classroom-vision');
await cp(path.join(visionPackage, 'wasm'), visionOutput, { recursive: true });
for (const model of ['person.tflite', 'person-landscape.tflite']) {
  await copyFile(path.join(root, 'vendor', 'live-classroom', model), path.join(visionOutput, model));
}
await copyFile(path.join(root, 'vendor', 'live-classroom', 'LICENSE.txt'), path.join(visionOutput, 'LICENSE.txt'));
await buildCharacterStudio({ root, out, visionOutput });
await build({
  entryPoints: [path.join(root, 'src', 'live-classroom', 'presenter-portrait.js')],
  outfile: path.join(out, 'assets', 'live-classroom-portrait.js'),
  bundle: true, minify: true, format: 'iife', platform: 'browser', target: ['es2022'], legalComments: 'eof',
});

await build({
  entryPoints: [path.join(root, 'src', 'mayne-studio', 'app.js')],
  outdir: path.join(out, 'assets'), entryNames: 'mayne-studio-app', chunkNames: 'mayne-studio/chunks/[name]-[hash]',
  bundle: true, splitting: true, minify: true, format: 'esm', platform: 'browser', target: ['es2022'], legalComments: 'eof',
  external: ['/assets/live-classroom-direct-powerpoint.js?v=1'],
});
const ortDist = path.dirname(require.resolve('onnxruntime-web/wasm'));
const segmentation = path.join(out, 'assets', 'mayne-studio', 'segmentation');
await mkdir(segmentation, { recursive: true });
for (const file of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) {
  await copyFile(path.join(ortDist, file), path.join(segmentation, file));
}
await copyFile(path.join(root, 'vendor', 'mayne-studio', 'person.onnx'), path.join(segmentation, 'person.onnx'));
await copyFile(path.join(root, 'vendor', 'mayne-studio', 'LICENSE.txt'), path.join(segmentation, 'model-LICENSE.txt'));
await copyFile(path.join(root, 'vendor', 'mayne-studio', 'onnxruntime-LICENSE.txt'), path.join(segmentation, 'onnxruntime-LICENSE.txt'));
await build({
  entryPoints: [path.join(root, 'src', 'mayne-studio', 'person-worker.js')],
  outfile: path.join(out, 'assets', 'mayne-studio', 'person-worker.js'),
  bundle: true, minify: true, format: 'esm', platform: 'browser', target: ['es2022'], legalComments: 'eof',
  external: ['/assets/mayne-studio/segmentation/ort.wasm.min.mjs'],
});
console.log('Mayne Studio switcher built.');

await build({entryPoints:[path.join(root,'src/forms-studio/import.js')],outfile:path.join(out,'assets/forms-studio/import.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof'});

// Private cross-device instructor file repository.
await build({entryPoints:[path.join(root,'src','file-repository.js')],outfile:path.join(out,'assets','file-repository.js'),bundle:true,minify:true,format:'esm',platform:'browser',target:['es2022'],legalComments:'eof'});
console.log('Mayne File Repository client built.');
