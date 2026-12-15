import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { validateConfig } from '../../api/interview-studio.js';
import { buildInterviewPanel } from '../../scripts/build-interview-panel.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = name => readFile(join(root, name), 'utf8');
const bankScript = 'assets/interview-panel/class-practice-questions.js';
const pickerScript = 'assets/interview-panel/question-picker.js';

test('practice exposes the full studio and loads stock recordings on demand', async () => {
  const output = await mkdtemp(join(tmpdir(), 'mayne-interview-panel-'));
  try {
    await buildInterviewPanel(root, output);
    const target = join(output, 'assets/interview-panel/speechelo-v22');
    const context = { window: {} };
    vm.runInNewContext(await readFile(join(target, 'library.js'), 'utf8'), context);
    const library = context.window.MayneInterviewAudio;
    assert.equal(library.clips.length, 240);
    assert.equal(new Set(library.clips.map(clip => clip.voice)).size, 6);
    assert.equal((await readdir(target)).filter(file => file.endsWith('.mp3')).length, 240);
    assert.ok(!library.clips.some(clip => 'data' in clip));

    const html = (await read('interview-practice.html')).replace(
      'const audioReady = initializeAudio();',
      `const audioReady = initializeAudio(); window.practiceReady=audioReady.then(()=>({
        assets: clips.size,
        available: voiceSlots().filter(slot=>recordingStatus(slot)==='current').length,
        classQuestions: bank.filter(question=>question.category==='Class practice'),
        recordingFor: sharedQuestionRecording,
        mode: effectiveVoiceMode(),
        intro: clips.get('sarah_intro').url,
        queuedQuestions: () => Array.from(queue, question => question.id),
        exportIntro: () => currentAudioForExport([voiceSlotMap().get('sarah_intro')])
      }));`
    );
    const requests = [];
    const intro = await readFile(join(target, 'sarah_intro.mp3'));
    const [additions, picker] = await Promise.all([read(bankScript), read(pickerScript)]);
    const dom = new JSDOM(html, {
      url: 'https://www.mayneleadership.com/interview-practice.html',
      runScripts: 'dangerously',
      beforeParse(window) {
        window.MayneInterviewAudio = library;
        window.eval(additions);
        window.eval(picker);
        window.scrollTo = () => {};
        window.Audio = class { pause() {} };
        window.fetch = async path => {
          requests.push(path);
          assert.equal(path, `${library.base}sarah_intro.mp3`);
          return new Response(intro);
        };
      },
    });
    try {
      const state = await dom.window.practiceReady;
      assert.equal(state.assets, 240);
      assert.equal(state.available, 294);
      assert.equal(state.classQuestions.length, 9);
      assert.match(state.classQuestions[2].text, /evaluate those paths, .*what was the final outcome\?$/);
      for (const q of state.classQuestions) {
        const clip = state.recordingFor(q.text);
        assert.equal(clip.key, q.id);
        assert.equal(clip.script, q.text);
        const audio = await readFile(join(root, clip.url.slice(1)));
        assert.ok(audio.length > 1000);
      }
      assert.equal(state.recordingFor(state.classQuestions[2].text + ' Edited.'), undefined);
      assert.equal(state.mode, 'natural');
      assert.equal(state.intro, `${library.base}sarah_intro.mp3`);
      const page = dom.window.document;
      assert.equal(page.getElementById('waiting').hidden, false);
      for (const tab of ['studio', 'panel', 'bank', 'voiceStudio', 'settings', 'review']) {
        assert.equal(page.querySelector(`.tabs [data-tab="${tab}"]`).hidden, false, tab);
      }
      const choose = page.getElementById('waitingPanel');
      assert.equal(choose.hidden, false);
      choose.click();
      assert.equal(page.getElementById('panel').hidden, false);
      const roster = page.getElementById('rosterGrid');
      assert.equal(roster.querySelectorAll('button').length, 6);
      roster.querySelector('button[aria-pressed="true"]').click();
      roster.querySelector('button:last-child').click();
      page.getElementById('applyPanel').click();
      assert.equal(page.getElementById('waiting').hidden, false);
      assert.match(page.getElementById('waitingRoster').textContent, /Marcus Johnson/);
      assert.doesNotMatch(page.getElementById('waitingRoster').textContent, /Sarah Mitchell/);
      page.getElementById('waitingQuestions').click();
      const selection = page.getElementById('questionPicker');
      const search = selection.querySelector('[data-search]');
      search.value = 'Class practice';
      search.dispatchEvent(new dom.window.Event('input'));
      assert.equal(selection.querySelectorAll('input[type="checkbox"]').length, 9);
      selection.querySelector('input[value="question_029"]').click();
      selection.querySelector('input[value="question_031"]').click();
      selection.querySelector('button[aria-label="Move question 2 earlier"]').click();
      selection.querySelector('[data-apply]').click();
      assert.equal(page.getElementById('waiting').hidden, false);
      assert.equal(page.getElementById('roundSize').value, 'selected');
      assert.deepEqual(Array.from(state.queuedQuestions()), ['question_031', 'question_029']);
      page.getElementById('waitingQuestions').click();
      selection.querySelector('[data-clear]').click();
      assert.equal(selection.querySelector('[data-apply]').disabled, true);
      selection.querySelector('[data-cancel]').click();
      assert.deepEqual(Array.from(state.queuedQuestions()), ['question_031', 'question_029']);
      page.querySelector('[data-tab="bank"]').click();
      const speaker = page.querySelector('select[aria-label="Panel member for question_029"]');
      assert.equal(speaker.value, '');
      assert.equal(speaker.options.length, 7);
      speaker.value = '5';
      speaker.dispatchEvent(new dom.window.Event('change'));
      assert.equal(state.classQuestions[0].interviewer, 5);
      assert.deepEqual(Array.from(state.queuedQuestions()), ['question_031', 'question_029']);
      page.querySelector('[data-tab="voiceStudio"]').click();
      assert.match(page.getElementById('voiceCounts').textContent, /294 current, 0 missing/);
      assert.equal(requests.length, 0);
      const [packed] = await state.exportIntro();
      assert.equal(packed.type, 'audio/mpeg');
      assert.equal(packed.data, intro.toString('base64'));
      assert.deepEqual(requests, [`${library.base}sarah_intro.mp3`]);
      assert.doesNotMatch(html, /animation\s*:\s*presence/);
    } finally {
      dom.window.close();
    }
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});

test('class practice questions are added to a saved bank once without disturbing its edits', async () => {
  const context = { window: {} };
  vm.runInNewContext(await read(bankScript), context);
  const { addToBank, updateSavedBank } = context.window.MayneInterviewBankAdditions;
  const questions = addToBank([]);
  assert.equal(new Set(questions.map(question => question.id)).size, 9);
  const edited = { id: 'question_001', category: 'My class', text: 'Tell us about a time you coached a peer.' };
  const alreadyAdded = {
    ...questions[5],
    id: 'question_custom',
    text: questions[5].text.replaceAll('’', "'"),
  };
  const storage = new Map();
  const readLocal = (key, fallback) => storage.get(key) ?? fallback;
  const saveLocal = (key, value) => Boolean(storage.set(key, value));
  const updated = updateSavedBank([edited, alreadyAdded], readLocal, saveLocal);
  assert.equal(updated.length, 10);
  assert.equal(updated[0], edited);
  assert.equal(updated[1], alreadyAdded);
  assert.equal(storage.get('mayne-interview-bank-v1'), updated);

  const afterRemoval = updated.filter(question => question.id !== 'question_029');
  assert.equal(updateSavedBank(afterRemoval, readLocal, saveLocal), afterRemoval);
});

test('home and classroom pages offer practice and the instructor QR area', async () => {
  for (const name of ['index.html', 'facilitation.html']) {
    const dom = new JSDOM(await read(name));
    const page = dom.window.document;
    assert.match(page.querySelector('a[href="interview-practice.html"]').textContent, /Practice Interview/);
    assert.match(page.querySelector('a[href="interview-studio.html?view=class"]').textContent, /Instructor Setup\s*&\s*QR Codes/);
    dom.window.close();
  }
});

test('class publishing keeps custom audio, selected questions, and browser voices for the panel', () => {
  const config = {
    questions: [{ text: 'Tell us about yourself.', category: 'Introduction', interviewer: 2 }],
    panel: [0, 1, 2],
    audioRefs: [{ person: 0, text: 'Tell us about yourself.', kind: 'question', asset: 'a'.repeat(64) }],
  };
  const saved = validateConfig({ ...config, config: {
    recordedVoiceVersion: 2,
    roundSize: 'selected',
    voiceSource: 'browser',
    voiceMap: { 0: 'studio:browser-default', 1: 'Microsoft Online Voice', 2: 'x'.repeat(513), 3: 'Outside the panel' },
  } });
  assert.equal(saved.config.recordedVoiceVersion, 2);
  assert.equal(saved.config.roundSize, 'selected');
  assert.equal(saved.config.voiceSource, 'browser');
  assert.deepEqual(saved.config.voiceMap, { 0: 'studio:browser-default', 1: 'Microsoft Online Voice' });
  assert.deepEqual(saved.questions, config.questions);
  assert.deepEqual(saved.audioRefs, config.audioRefs);
  assert.equal(validateConfig(config).config.recordedVoiceVersion, 1);
});
