import { e, icon } from '../mayne-studio/ui.js';
import {
  DEFAULT_TRANSITION, FRAME_LAYOUTS, MIN_CLIP, MIN_FRAME_SIZE, MIN_TRANSITION, TRANSITION_TYPES,
  audioClip, clamp, clipLength, entryAt, frameBox,
  layerEntry, mediaClip, mediaLayer, moveClip, newProject, projectDuration,
  seconds, split, timecode, timeline, titleClip, transitionCapacity, trim, visibleOverlay,
} from './model.js';
import { listProjects, loadMedia, loadRecording, saveProject } from './store.js';
import { exportProfiles, inspectMedia } from './media.js';
import { Preview } from './preview.js';

const $ = id => document.getElementById(id);
const shapes = {
  play: '<path d="m8 5 12 7-12 7Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  'skip-back': '<path d="M6 6v12m13-12-9 6 9 6Z"/>',
  'skip-next': '<path d="M18 6v12M5 6l9 6-9 6Z"/>',
  undo: '<path d="M9 5 4 10l5 5m-5-5h10a5 5 0 0 1 0 10h-3"/>',
  redo: '<path d="m15 5 5 5-5 5m5-5H10a5 5 0 0 0 0 10h3"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8 8 12 12M8 16l12-12"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  sliders: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="#132136"/><circle cx="15" cy="17" r="2" fill="#132136"/>',
  edit: '<path d="M4 20h4L20 8l-4-4L4 16Zm10-14 4 4"/>',
  fullscreen: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  transition: '<path d="M3 6h18v12H3ZM3 18 21 6M12 6v12"/>',
};
const glyph = name => shapes[name]
  ? `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${shapes[name]}</svg>`
  : icon(name, 16);
for (const node of document.querySelectorAll('[data-icon]')) node.innerHTML = glyph(node.dataset.icon);
for (const button of document.querySelectorAll('[data-close]')) button.onclick = () => button.closest('dialog').close();

const LAST_PROJECT = 'mayne-video-editor-last-project';
const AUDIO = 'audio-track';
const size = Object.freeze({ video: 'Video', title: 'Title card', image: 'Image', audio: 'Audio' });
const overlayName = Object.freeze({ lower: 'Lower third', caption: 'Caption', center: 'Centered text' });
const mainLayouts = { full: 'Full frame', left: 'Left half', right: 'Right half' };
const layerLayouts = {
  custom: 'Custom', ...mainLayouts, 'bottom-right': 'Bottom right', 'top-right': 'Top right',
  'bottom-left': 'Bottom left', 'top-left': 'Top left',
};
const fitOptions = { contain: 'Fit entire frame', cover: 'Fill and crop' };

let session;
let entries = [];
let total = 0;
let selected = null;
let past = [];
let future = [];
let busy = false;
let dragId;
let activeTrim;
let movingLayer;
let exportWorker;
let exportUrl;
let formats = [];
let formatRequest = 0;
let exportRun = 0;

const preview = new Preview($('preview-canvas'), loadMedia, showTime, error => notice(error.message, true));
const current = () => session.project;
const selection = () => entries.find(entry => entry.clip.id === selected);
const projectLayers = () => session?.project.layers ?? [];
const layerSelection = () => projectLayers().find(layer => layer.id === selected);
const selectedSpan = () => {
  const layer = layerSelection();
  return layer ? layerEntry(layer) : selection();
};
const mainEnd = () => entries.at(-1)?.end ?? 0;
const textTarget = time => {
  const item = selection() || entryAt(entries, Math.min(time, total - 0.001));
  return item?.clip.kind !== 'title' ? item : null;
};
const assetFor = id => current().media.find(asset => asset.id === id);
const rulerDuration = () => total || 24;
const position = time => (time / rulerDuration() * 100) + '%';

function notice(message = '', error = false) {
  $('notice').textContent = message;
  $('notice').dataset.error = error;
}

function saveStatus(message, state) {
  $('save-state').textContent = message;
  $('save-state').dataset.state = state;
}

function persist(owner, project, blobs = [], recordingId) {
  const saving = owner.saving.catch(() => {}).then(async () => {
    owner.revision = await saveProject(project, owner.revision, blobs, recordingId);
  });
  owner.saving = saving;
  if (owner === session) saveStatus('Saving…', 'saving');
  saving.then(() => {
    if (owner === session && owner.saving === saving) saveStatus('Saved on this device', 'saved');
  }, error => {
    if (owner === session && owner.saving === saving) {
      saveStatus('Save failed', 'error');
      notice(error.name === 'QuotaExceededError'
        ? 'This browser ran out of space for project media.'
        : error.message || 'The project could not be saved.', true);
    }
  });
  return saving;
}

function openProject(record) {
  preview.clearMedia();
  session = { project: record.project, revision: record.revision || 0, saving: Promise.resolve() };
  selected = null;
  past = [];
  future = [];
  try { localStorage.setItem(LAST_PROJECT, record.project.id); } catch {}
  saveStatus(session.revision ? 'Saved on this device' : 'New project', session.revision ? 'saved' : 'new');
  render(0);
}

function editSnapshot(project) {
  return { clips: project.clips, layers: project.layers ?? [], audio: project.audio };
}

function remember(project) {
  past.push(editSnapshot(project));
  if (past.length > 40) past.shift();
  future = [];
}

function edit(next, { time = preview.time, undo = true, keepFields = false, play = false } = {}) {
  if (undo) remember(current());
  session.project = next;
  notice();
  render(time, keepFields, play);
  return persist(session, next);
}

function undoEdit(redo) {
  const from = redo ? future : past;
  const to = redo ? past : future;
  if (!from.length) return;
  to.push(editSnapshot(current()));
  edit({ ...current(), ...from.pop() }, { undo: false }).catch(() => {});
}

function setBusy(value) {
  busy = value;
  updateControls();
}

function showTime(time, playing) {
  $('scrub').value = time;
  $('current-time').textContent = timecode(time, true);
  $('playhead').style.left = position(time);
  const label = playing ? 'Pause preview' : 'Play preview';
  if ($('play').getAttribute('aria-label') !== label) {
    $('play').setAttribute('aria-label', label);
    $('play').innerHTML = glyph(playing ? 'pause' : 'play');
  }
  const active = selectedSpan();
  $('add-text').disabled = busy || !textTarget(time);
  showLayerGuide(time, playing);
  $('split').disabled = busy || !active || time - active.start < MIN_CLIP - 0.00001 || active.end - time < MIN_CLIP - 0.00001;
}

function updateControls() {
  const ready = Boolean(session) && !busy;
  for (const id of ['project-name', 'projects', 'project-new', 'sample-project', 'add-title', 'import-layer']) $(id).disabled = !ready;
  for (const button of document.querySelectorAll('[data-action="import"], .media-item, .media-layer')) button.disabled = !ready;
  for (const id of ['play', 'jump-start', 'jump-end', 'scrub', 'export-open']) $(id).disabled = !ready || !total;
  $('clip-remove').disabled = !ready || !(selectedSpan() || (selected === AUDIO && current().audio));
  $('transitions').disabled = !ready || entries.length < 2;
  $('undo').disabled = !ready || !past.length;
  $('redo').disabled = !ready || !future.length;
  showTime(preview.time, preview.running);
}

function render(time = preview.time, keepFields = false, play = false) {
  const project = current();
  entries = timeline(project.clips);
  total = projectDuration(entries, projectLayers());
  if (selected !== AUDIO && !selectedSpan()) selected = null;
  const trackHeight = Math.min(3, projectLayers().length) * 35 + (entries.length > 1 ? 37 : 0);
  $('editor-grid').style.setProperty('--layer-stack-space', trackHeight + 'px');
  if (selected === AUDIO && !project.audio) selected = null;
  $('project-name').value = project.name;
  $('total-time').textContent = timecode(total, true);
  $('scrub').max = total;
  $('preview-canvas').hidden = !total;
  $('preview-empty').hidden = Boolean(total);
  $('fullscreen').hidden = !total || !$('monitor-frame').requestFullscreen;
  renderMedia();
  renderTimeline();
  renderInspector(keepFields);
  preview.update(project, entries);
  preview.seek(time, play);
  updateControls();
}

function renderMedia() {
  const assets = current().media;
  $('media-count').textContent = assets.length ? String(assets.length) : '';
  $('media-empty').hidden = Boolean(assets.length);
  $('media-list').innerHTML = assets.map(asset => `<li>
    <button type="button" class="media-item" data-asset="${e(asset.id)}" aria-label="Add ${e(asset.name)} to timeline" title="Add ${e(asset.name)} to timeline">
      ${asset.thumb ? `<img class="media-thumb" src="${e(asset.thumb)}" alt="">` : `<span class="media-thumb" data-icon>${glyph('audio')}</span>`}
      <span><strong class="media-label">${e(asset.name)}</strong><small class="media-type">${size[asset.kind]}${asset.duration ? ' · ' + timecode(asset.duration, asset.duration < 1) : ''}</small></span>
      ${glyph('plus')}
    </button>
    ${asset.kind === 'audio' ? '' : `<button type="button" class="control media-layer" data-layer-asset="${e(asset.id)}"
      aria-label="Add ${e(asset.name)} as layer" title="Place ${e(asset.name)} over the video at the playhead">Layer</button>`}
  </li>`).join('');
}

function renderRuler() {
  const width = $('timeline-sheet').clientWidth || 600;
  const length = rulerDuration();
  const ideal = length / Math.max(3, Math.floor(width / 105));
  const base = 10 ** Math.floor(Math.log10(ideal));
  const step = [1, 2, 2.5, 5, 10].map(value => value * base).find(value => value >= ideal);
  $('timeline-sheet').style.setProperty('--grid-spacing', position(step));
  let markup = '';
  for (let index = 0; index * step / 4 < length; index++) {
    const value = index * step / 4;
    const minor = index % 4 !== 0;
    markup += `<div class="tick${minor ? ' minor' : ''}" style="left:${position(value)}">${minor ? '' : '<span>' + timecode(value, step < 1) + '</span>'}</div>`;
  }
  $('ruler').innerHTML = markup;
}

function renderLayerTracks() {
  const topFirst = projectLayers().slice().reverse();
  $('layer-labels').innerHTML = topFirst.map((layer, index) =>
    `<span><span data-icon>${glyph(layer.kind)}</span>Layer ${topFirst.length - index}</span>`).join('');
  $('layer-tracks').innerHTML = topFirst.map(layer => `<div class="track visual-track">
    <div class="block visual-layer${layer.id === selected ? ' selected' : ''}" style="left:${position(layer.start)};width:${position(clipLength(layer))}">
      <button type="button" data-select="${layer.id}" aria-pressed="${layer.id === selected}" title="${e(layer.name)} layer">
        <span class="clip-caption">${glyph(layer.kind)}<b>${e(layer.name)}</b></span>
      </button>
    </div>
  </div>`).join('');
}

function renderTransitions() {
  const track = $('transition-track');
  track.hidden = entries.length < 2;
  $('transition-label').hidden = track.hidden;
  track.innerHTML = entries.slice(1).map(({ clip, start, transition }, index) => {
    const label = TRANSITION_TYPES[transition?.type ?? 'cut'];
    const title = label + ' from ' + entries[index].clip.name + ' to ' + clip.name;
    const duration = transition?.duration ?? 0;
    const range = duration ? `<span class="transition-range" style="left:${position(start)};width:${position(duration)}" aria-hidden="true"></span>` : '';
    return range + `<button type="button" class="control transition-chip${duration ? ' active' : ''}"
      data-transition="${clip.id}" style="left:${position(start + duration / 2)}" title="${e(title)}"
      aria-label="${e(title)}">${glyph('transition')}<span>${label}</span></button>`;
  }).join('');
}

function renderTimeline() {
  renderLayerTracks();
  renderTransitions();
  $('video-track').innerHTML = entries.length ? entries.map(({ clip, start, end }) => {
    const asset = assetFor(clip.assetId);
    const isSelected = clip.id === selected;
    const thumb = asset?.thumb ? `<span class="clip-thumb" style="background-image:url('${e(asset.thumb)}')"></span>` : '';
    const mark = isSelected && clip.kind === 'video'
      ? '<span class="trim-handle trim-in" data-trim="in" aria-hidden="true"></span><span class="trim-handle trim-out" data-trim="out" aria-hidden="true"></span>' : '';
    return `<div class="block ${clip.kind}${isSelected ? ' selected' : ''}" data-block="${clip.id}" data-kind="${clip.kind}" draggable="true"
      style="left:${position(start)};width:${position(end - start)}">
      <button type="button" data-select="${clip.id}" aria-pressed="${isSelected}" title="${e(clip.name)} · ${timecode(end - start, true)}">
        ${thumb}<span class="clip-caption">${glyph(clip.kind)}<b>${e(clip.name)}</b></span>
      </button>${mark}</div>`;
  }).join('') : '<div class="timeline-empty">Add footage, an image, or a title card</div>';
  $('text-track').innerHTML = entries.map(entry => {
    const layer = visibleOverlay(entry);
    if (!layer) return '';
    const { clip } = entry;
    return `<div class="block text-layer" style="left:${position(layer.start)};width:${position(layer.end - layer.start)}">
      <button type="button" data-select="${clip.id}" data-seek="${layer.start}" title="${e(clip.overlay.text)}">
        <span class="clip-caption">${glyph('title')}<b>${e(clip.overlay.text)}</b></span></button></div>`;
  }).join('');
  const audio = current().audio;
  const length = audio ? Math.min(total - audio.start, audio.out - audio.in) : 0;
  $('audio-track').innerHTML = length > 0 ? `<div class="block sound-layer${selected === AUDIO ? ' selected' : ''}"
    style="left:${position(audio.start)};width:${position(length)}">
    <button type="button" data-select="${AUDIO}" aria-pressed="${selected === AUDIO}" title="${e(assetFor(audio.assetId).name)}">
      <span class="clip-caption">${glyph('audio')}<b>${e(assetFor(audio.assetId).name)}</b></span></button></div>` : '';
  renderRuler();
}

const field = (label, fieldName, value, min, max) => `<label>${label}<input data-field="${fieldName}" type="number" min="${min}" max="${max}" step="0.001" value="${seconds(value)}"></label>`;
const textField = (label, fieldName, value, max = 100) => `<label>${label}<input data-field="${fieldName}" type="text" maxlength="${max}" value="${e(value)}"></label>`;
const options = (items, value) => Object.entries(items).map(([key, label]) => `<option value="${key}"${key === value ? ' selected' : ''}>${label}</option>`).join('');
const percentControl = (label, name, value) => `<label>${label} <output>${Math.round(value * 100)}%</output>
  <input aria-label="${label}" data-field="${name}" type="range" min="0" max="100" value="${Math.round(value * 100)}"></label>`;
const volume = value => percentControl('Volume', 'volume', value);
const section = (label, fields) => `<div class="field-group"><h3>${label}</h3>${fields}</div>`;

function overlaySettings(clip) {
  const layer = clip.overlay;
  if (!layer) return section('On-screen text', '<button type="button" class="control" data-inspect="add-text">' + glyph('plus') + 'Add text</button>');
  return section('On-screen text', `
    <label>Style<select data-field="text-style">${options(overlayName, layer.style)}</select></label>
    <label>Text<textarea data-field="text-value" maxlength="160" rows="2">${e(layer.text)}</textarea></label>
    ${layer.style !== 'caption' ? textField('Second line', 'text-detail', layer.detail, 140) : ''}
    <div class="field-pair">
      ${field('Start in clip (s)', 'text-in', Math.max(0, seconds(layer.in - clip.in)), 0, clipLength(clip) - MIN_CLIP)}
      ${field('End in clip (s)', 'text-out', clamp(seconds(layer.out - clip.in), 0, clipLength(clip)), MIN_CLIP, clipLength(clip))}
    </div><button type="button" class="control danger" data-inspect="remove-text">Remove text</button>`);
}

function showInspector(markup, keepFields) {
  const inspector = $('inspector');
  if (!keepFields) {
    inspector.innerHTML = markup;
    return;
  }
  const template = document.createElement('template');
  template.innerHTML = markup;
  for (const selector of ['.inspector-title strong', '.clip-info']) {
    const source = template.content.querySelector(selector);
    const target = inspector.querySelector(selector);
    if (source && target) {
      target.textContent = source.textContent;
      if (source.title) target.title = source.title;
    }
  }
  for (const input of template.content.querySelectorAll('[data-field]')) {
    const target = inspector.querySelector('[data-field="' + input.dataset.field + '"]');
    if (!target) continue;
    if (target.type === 'number') {
      target.min = input.min;
      target.max = input.max;
    }
    if (target.value !== input.value) target.value = input.value;
    if (target.type === 'range') target.previousElementSibling.value = target.value + '%';
  }
}

function renderLayerInspector(layer, keepFields) {
  const layers = projectLayers();
  const index = layers.indexOf(layer);
  const asset = assetFor(layer.assetId);
  const { box } = layer;
  const timing = field('Start on timeline (s)', 'start', layer.start, 0, total) + (layer.kind === 'image'
    ? field('Duration (s)', 'duration', clipLength(layer), MIN_CLIP, 3600 - layer.in)
    : `<div class="field-pair">${field('Source in (s)', 'in', layer.in, 0, layer.out - MIN_CLIP)}
      ${field('Source out (s)', 'out', layer.out, layer.in + MIN_CLIP, asset.duration)}</div>`);
  showInspector(`<div class="inspector-title"><span>${glyph(layer.kind)}</span><strong title="${e(layer.name)}">${e(layer.name)}</strong></div>
    <p class="clip-info">${size[layer.kind]} layer · ${timecode(clipLength(layer), true)} · At ${timecode(layer.start, true)}</p>
    <div class="clip-actions">
      <button class="control" type="button" data-inspect="raise-layer"${index === layers.length - 1 ? ' disabled' : ''}>${glyph('up')}Bring higher</button>
      <button class="control" type="button" data-inspect="lower-layer"${index === 0 ? ' disabled' : ''}>${glyph('down')}Send lower</button>
    </div>` + section('Timing', timing) + section('Picture', `
      <label>Layout<select data-field="layout">${options(layerLayouts, layer.layout)}</select></label>
      <label>Frame fit<select data-field="fit">${options(fitOptions, layer.fit)}</select></label>
      <div class="field-pair">${field('Left (%)', 'box-x', box.x, 0, 100 - box.width)}${field('Top (%)', 'box-y', box.y, 0, 100 - box.height)}</div>
      <div class="field-pair">${field('Width (%)', 'box-width', box.width, MIN_FRAME_SIZE, 100)}${field('Height (%)', 'box-height', box.height, MIN_FRAME_SIZE, 100)}</div>
      ${percentControl('Opacity', 'opacity', layer.opacity)}`) +
      (asset.hasAudio ? section('Audio', volume(layer.volume)) : ''), keepFields);
}

function renderInspector(keepFields = false) {
  const layer = layerSelection();
  $('settings-label').textContent = layer ? 'Layer settings' : 'Clip settings';
  if (layer) {
    renderLayerInspector(layer, keepFields);
    return;
  }
  if (selected === AUDIO) {
    const audio = current().audio;
    const asset = assetFor(audio.assetId);
    showInspector(`<div class="inspector-title"><span>${glyph('audio')}</span><strong title="${e(asset.name)}">${e(asset.name)}</strong></div>
      <p class="clip-info">Audio track · ${timecode(audio.out - audio.in, true)}</p>` +
      section('Timing', field('Start on timeline (s)', 'start', audio.start, 0, Math.max(total, audio.start)) +
        `<div class="field-pair">${field('Source in (s)', 'in', audio.in, 0, audio.out - MIN_CLIP)}${field('Source out (s)', 'out', audio.out, audio.in + MIN_CLIP, asset.duration)}</div>`) +
      section('Audio', volume(audio.volume)), keepFields);
    return;
  }
  const active = selection();
  if (!active) {
    showInspector(`<div class="inspector-empty"><span class="empty-icon">${glyph('sliders')}</span>
      <p>Select a clip</p><span>Trim footage, adjust volume, and add on-screen text.</span></div>`);
    return;
  }
  const { clip, start } = active;
  const asset = assetFor(clip.assetId);
  const index = entries.indexOf(active);
  const heading = `<div class="inspector-title"><span>${glyph(clip.kind)}</span><strong title="${e(clip.name)}">${e(clip.name)}</strong></div>
    <p class="clip-info">${size[clip.kind]} · ${timecode(clipLength(clip), true)} · At ${timecode(start, true)}</p>
    <div class="clip-actions">
      <button class="control" type="button" data-inspect="earlier"${index === 0 ? ' disabled' : ''}>${glyph('left')}Earlier</button>
      <button class="control" type="button" data-inspect="later"${index === entries.length - 1 ? ' disabled' : ''}>Later${glyph('right')}</button>
    </div>`;
  let timing = clip.kind === 'video'
    ? `<div class="field-pair">${field('Source in (s)', 'in', clip.in, 0, clip.out - MIN_CLIP)}${field('Source out (s)', 'out', clip.out, clip.in + MIN_CLIP, asset.duration)}</div>
      <div class="clip-actions"><button type="button" class="control" data-inspect="mark-in">Set in here</button><button type="button" class="control" data-inspect="mark-out">Set out here</button></div>`
    : field('Duration (s)', 'duration', clipLength(clip), MIN_CLIP, 3600 - clip.in);
  if (clip.kind === 'title') timing += textField('Title', 'title', clip.name) + textField('Subtitle', 'subtitle', clip.subtitle, 160);
  const picture = clip.kind !== 'title' ? section('Picture', `
    <label>Layout<select data-field="layout">${options(mainLayouts, clip.layout || 'full')}</select></label>
    <label>Frame fit<select data-field="fit">${options(fitOptions, clip.fit)}</select></label>`) : '';
  showInspector(heading + section(clip.kind === 'title' ? 'Title card' : 'Timing', timing) + picture +
    (asset?.hasAudio ? section('Audio', volume(clip.volume)) : '') + (clip.kind === 'title' ? '' : overlaySettings(clip)), keepFields);
}

function selectItem(id, time) {
  const previous = selected;
  selected = id;
  renderTimeline();
  renderInspector();
  const item = selectedSpan();
  if (time !== undefined) preview.seek(time);
  else if (item && (previous !== id || preview.time < item.start || preview.time >= item.end)) preview.seek(item.start);
  else if (id === AUDIO && previous !== AUDIO && total) preview.seek(current().audio.start);
  updateControls();
}

function selectFollowing(index, clips) {
  selected = clips[Math.min(index, clips.length - 1)]?.id ?? null;
}

function withClip(clip, time, keepFields = false) {
  edit({ ...current(), clips: current().clips.map(item => item.id === clip.id ? clip : item) }, { time, keepFields }).catch(() => {});
}

function withLayer(layer, { time = preview.time, keepFields = false } = {}) {
  const layers = projectLayers().map(item => item.id === layer.id ? layer : item);
  edit({ ...current(), layers }, { time, keepFields }).catch(() => {});
}

function shiftClip(id, index) {
  const original = entries.find(item => item.clip.id === id);
  const clips = moveClip(current().clips, id, index);
  if (clips === current().clips) return;
  const next = timeline(clips).find(item => item.clip.id === id);
  selected = id;
  edit({ ...current(), clips }, { time: next.start + clamp(preview.time - original.start, 0, clipLength(next.clip) - 0.001) }).catch(() => {});
}

function splitSelected() {
  if (busy) return;
  const entry = selectedSpan();
  const pieces = entry && split(entry, preview.time);
  if (!pieces) return;
  const time = seconds(entry.start + clipLength(pieces[0]));
  const key = layerSelection() ? 'layers' : 'clips';
  if (key === 'layers') pieces[1].start = time;
  const parts = current()[key].flatMap(clip => clip.id === entry.clip.id ? pieces : [clip]);
  selected = pieces[1].id;
  const at = key === 'clips' ? timeline(parts).find(item => item.clip.id === selected).start : time;
  edit({ ...current(), [key]: parts }, { time: at }).catch(() => {});
}

function removeSelected() {
  if (busy || !selected) return;
  if (selected === AUDIO) {
    selected = null;
    edit({ ...current(), audio: null }).catch(() => {});
    return;
  }
  const layer = layerSelection();
  if (layer) {
    selected = null;
    edit({ ...current(), layers: projectLayers().filter(item => item.id !== layer.id) }).catch(() => {});
    return;
  }
  const entry = selection();
  const clips = current().clips.filter(clip => clip.id !== selected);
  selectFollowing(entries.indexOf(entry), clips);
  edit({ ...current(), clips }, { time: entry.start }).catch(() => {});
}

function addTitle() {
  if (busy) return;
  const clip = titleClip();
  const clips = current().clips.slice();
  const index = selection() ? entries.indexOf(selection()) + 1 : clips.length;
  clips.splice(index, 0, clip);
  const at = timeline(clips)[index].start;
  selected = clip.id;
  edit({ ...current(), clips }, { time: at }).catch(() => {});
  const title = $('inspector').querySelector('[data-field="title"]');
  title.focus();
  title.select();
}

function addAsset(id, asLayer = false) {
  if (busy) return;
  const asset = assetFor(id);
  if (asLayer) {
    const layers = projectLayers();
    const layer = mediaLayer(asset, preview.time, layers.length);
    selected = layer.id;
    edit({ ...current(), layers: [...layers, layer] }, { time: layer.start }).catch(() => {});
    return;
  }
  if (asset.kind === 'audio') {
    if (current().audio?.assetId === id) { selectItem(AUDIO); return; }
    selected = AUDIO;
    edit({ ...current(), audio: audioClip(asset) }, { time: 0 }).catch(() => {});
    return;
  }
  const clip = mediaClip(asset);
  selected = clip.id;
  edit({ ...current(), clips: [...current().clips, clip] }, { time: mainEnd() }).catch(() => {});
}

function editTrim(entry, edge, value, keepFields = false) {
  const clip = trim(entry.clip, edge, value, assetFor(entry.clip.assetId).duration);
  if (clip[edge] === entry.clip[edge]) { renderTimeline(); renderInspector(keepFields); return; }
  withClip(clip, edge === 'in' ? entry.start : clamp(preview.time, entry.start, entry.start + clipLength(clip) - 0.001), keepFields);
}

function inspectAction(action) {
  if (busy) return;
  const layer = layerSelection();
  if (layer) {
    const layers = projectLayers();
    const index = layers.indexOf(layer);
    const reordered = moveClip(layers, layer.id, index + (action === 'raise-layer' ? 1 : -1));
    if (reordered !== layers) edit({ ...current(), layers: reordered }).catch(() => {});
    return;
  }
  const entry = selection();
  if (!entry) return;
  const { clip, start, end } = entry;
  if (action === 'earlier' || action === 'later') {
    shiftClip(clip.id, entries.indexOf(entry) + (action === 'earlier' ? -1 : 1));
    $('inspector').querySelector('[data-inspect="' + action + '"]:not(:disabled)')?.focus();
  } else if (action === 'add-text') {
    const offset = clamp(preview.time - start, 0, clipLength(clip) - MIN_CLIP);
    const textIn = seconds(clip.in + offset);
    const next = { ...clip, overlay: { style: 'lower', text: 'Your on-screen text', detail: '', in: textIn, out: seconds(Math.min(clip.out, textIn + 4)) } };
    withClip(next, start + offset);
    const text = $('inspector').querySelector('[data-field="text-value"]');
    text.focus();
    text.select();
  } else if (action === 'remove-text') {
    withClip({ ...clip, overlay: null });
  } else {
    if (preview.time < start || preview.time > end) { notice('Move the playhead inside the selected clip before setting a trim point.'); return; }
    editTrim(entry, action === 'mark-in' ? 'in' : 'out', clip.in + preview.time - start);
  }
}

function changeLayer(layer, key, value, number) {
  let next = { ...layer };
  const asset = assetFor(layer.assetId);
  if (key === 'in' || key === 'out') next = trim(layer, key, number, asset.duration);
  else if (key === 'duration') next = trim(layer, 'out', layer.in + number);
  else if (key === 'start') next.start = clamp(seconds(number), 0, total);
  else if (key === 'opacity' || key === 'volume') next[key] = Number(value) / 100;
  else if (key === 'layout') {
    next.layout = value;
    next.box = FRAME_LAYOUTS[value] ? { ...FRAME_LAYOUTS[value] } : layer.box;
  } else if (key.startsWith('box-')) {
    next.layout = 'custom';
    next.box = frameBox({ ...layer.box, [key.slice(4)]: number });
  } else if (key === 'fit') next.fit = value;
  const time = key === 'start' ? next.start : clamp(preview.time, next.start, layerEntry(next).end - 0.001);
  withLayer(next, { time, keepFields: true });
}

function changeInspector(element) {
  if (busy) return;
  const key = element.dataset.field;
  if (!key) return;
  const raw = element.value;
  const number = element.valueAsNumber;
  if (element.type === 'number' && !Number.isFinite(number)) { renderInspector(true); return; }
  const layer = layerSelection();
  if (layer) { changeLayer(layer, key, raw, number); return; }
  if (selected === AUDIO) {
    const audio = current().audio;
    const next = key === 'start' ? { ...audio, start: clamp(seconds(number), 0, Math.max(total, audio.start)) }
      : key === 'volume' ? { ...audio, volume: Number(raw) / 100 }
        : trim(audio, key, number, assetFor(audio.assetId).duration);
    edit({ ...current(), audio: next }, { keepFields: true }).catch(() => {});
    return;
  }
  const entry = selection();
  if (!entry) return;
  const { clip, start } = entry;
  if (key === 'in' || key === 'out') { editTrim(entry, key, number, true); return; }
  let next = { ...clip };
  if (key === 'duration') next = trim(clip, 'out', clip.in + number);
  else if (key === 'volume') next.volume = Number(raw) / 100;
  else if (key === 'title') next.name = raw.trim() || 'Untitled card';
  else if (key === 'subtitle' || key === 'fit' || key === 'layout') next[key] = raw;
  else if (key.startsWith('text-')) {
    const layer = { ...clip.overlay };
    if (key === 'text-in' || key === 'text-out') {
      const edge = key.slice(5);
      const range = { in: clamp(layer.in - clip.in, 0, clipLength(clip) - MIN_CLIP), out: clamp(layer.out - clip.in, MIN_CLIP, clipLength(clip)) };
      const clipped = trim(range, edge, number, clipLength(clip));
      layer.in = seconds(clip.in + clipped.in);
      layer.out = seconds(clip.in + clipped.out);
    } else layer[key === 'text-value' ? 'text' : key.slice(5)] = raw;
    next.overlay = layer;
  }
  const time = key.startsWith('text-') && next.overlay
    ? start + clamp(next.overlay.in - clip.in, 0, clipLength(clip) - 0.001)
    : clamp(preview.time, start, start + clipLength(next) - 0.001);
  withClip(next, time, key !== 'text-style');
}

async function importFiles(files, asLayer = false) {
  if (!files.length || !session || busy) return;
  setBusy(true);
  const project = current();
  const added = [];
  const errors = [];
  const clips = [...project.clips];
  const layers = [...projectLayers()];
  const at = asLayer ? preview.time : mainEnd();
  preview.stop();
  let audio = project.audio;
  let first;
  try {
    for (const file of files) {
      notice('Reading ' + file.name + '…');
      try {
        const asset = await inspectMedia(file, file.name);
        if (asLayer && asset.kind === 'audio') throw new Error('Use Import media for an audio file.');
        added.push({ asset, blob: file });
        if (asLayer) {
          const layer = mediaLayer(asset, at, layers.length);
          layers.push(layer);
          first ??= layer.id;
        } else if (asset.kind === 'audio') {
          if (!audio) { audio = audioClip(asset); first ??= AUDIO; }
        } else {
          const clip = mediaClip(asset);
          clips.push(clip);
          first ??= clip.id;
        }
      } catch (error) {
        errors.push(file.name + ' — ' + error.message);
      }
    }
    if (added.length) {
      const next = { ...project, clips, layers, audio, media: [...project.media, ...added.map(({ asset }) => asset)] };
      await persist(session, next, added.map(({ asset, blob }) => ({ id: asset.id, blob })));
      remember(project);
      session.project = next;
      selected = first || selected;
      render(first === AUDIO ? 0 : at);
    }
    const suffix = asLayer ? (added.length === 1 ? ' as a layer. ' : ' as layers. ') : '. ';
    const result = added.length ? 'Imported ' + added.length + (added.length === 1 ? ' file' : ' files') + suffix : '';
    notice(result + errors.slice(0, 2).join(' ') + (errors.length > 2 ? ' ' + (errors.length - 2) + ' more files could not be opened.' : ''), Boolean(errors.length));
  } catch (error) {
    notice(error.name === 'QuotaExceededError' ? 'This browser ran out of space for the imported files.' : error.message, true);
  } finally {
    setBusy(false);
  }
}

async function openSample() {
  if (busy) return;
  setBusy(true);
  try {
    await session.saving;
    const path = '/assets/leadership-101/rise-style-banners/batch-3/07-vision.webp';
    const response = await fetch(path);
    if (!response.ok) throw new Error('The sample image could not be loaded.');
    const blob = await response.blob();
    const asset = await inspectMedia(blob, 'Creating a Vision.webp');
    const first = titleClip('Creating a vision', 'Leadership 101');
    const slide = mediaClip(asset);
    slide.out = 5;
    const last = titleClip('What will change?', 'Name one action your team can take this week.');
    const project = { ...newProject('Creating a Vision — Sample'), media: [asset], clips: [first, slide, last] };
    const revision = await saveProject(project, 0, [{ id: asset.id, blob }]);
    openProject({ project, revision });
    selectItem(first.id, 0);
    notice('Sample opened. Select a clip or press Space to preview.');
  } catch (error) {
    notice(error.message, true);
  } finally {
    setBusy(false);
  }
}

async function showProjects() {
  if (busy) return;
  try {
    await session.saving.catch(() => {});
    const records = await listProjects();
    $('projects-list').replaceChildren();
    if (!records.length) $('projects-list').textContent = 'Projects appear here after you add media or make an edit.';
    for (const record of records) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'control';
      button.textContent = record.project.name;
      const label = document.createElement('time');
      label.dateTime = new Date(record.updated).toISOString();
      label.textContent = new Date(record.updated).toLocaleDateString();
      button.append(label);
      button.onclick = () => {
        $('projects-dialog').close();
        openProject(record);
        notice();
      };
      $('projects-list').append(button);
    }
    $('projects-dialog').showModal();
  } catch (error) { notice(error.message, true); }
}

async function importRecording(id) {
  setBusy(true);
  try {
    notice('Opening the Mayne Studio recording…');
    const record = await loadRecording(id);
    if (!record) throw new Error('The recording handoff has expired. Import your saved recording from this device.');
    const asset = await inspectMedia(record.blob, record.name);
    if (asset.kind !== 'video') throw new Error('The handed-off file is not a video.');
    const clip = mediaClip(asset);
    const project = { ...newProject(record.name.replace(/\.[^.]+$/, '').slice(0, 100)), media: [asset], clips: [clip] };
    const revision = await saveProject(project, 0, [{ id: asset.id, blob: record.blob }], id);
    openProject({ project, revision });
    selectItem(clip.id, 0);
    notice('Mayne Studio recording added to the timeline.');
  } catch (error) {
    notice(error.message, true);
  } finally {
    const url = new URL(location.href);
    url.searchParams.delete('recording');
    history.replaceState(null, '', url);
    setBusy(false);
  }
}

function transitionIndex() {
  return entries.findIndex(entry => entry.clip.id === $('transition-cut').value);
}

function updateTransitionControls() {
  const maximum = transitionCapacity(entries, transitionIndex());
  const cut = $('transition-type').value === 'cut';
  const unavailable = !cut && maximum < MIN_TRANSITION;
  const duration = $('transition-duration');
  duration.disabled = cut || unavailable;
  duration.max = Math.max(MIN_TRANSITION, maximum);
  if (duration.valueAsNumber > Number(duration.max)) duration.value = duration.max;
  for (const id of ['transition-apply', 'transition-preview']) $(id).disabled = unavailable;
  $('transition-hint').textContent = unavailable
    ? 'Lengthen either clip or shorten an adjacent transition to make room.'
    : cut ? 'Choose an effect to blend or reveal the next clip.'
      : 'The clips overlap for this duration, shortening the finished video.';
}

function loadTransition() {
  const entry = entries[transitionIndex()];
  const saved = entry?.clip.transition;
  $('transition-type').value = saved && Object.hasOwn(TRANSITION_TYPES, saved.type) ? saved.type : 'cut';
  $('transition-duration').value = entry?.transition?.duration ?? saved?.duration ?? DEFAULT_TRANSITION;
  updateTransitionControls();
}

function openTransition(id) {
  if (busy || entries.length < 2) return;
  preview.stop();
  const picker = $('transition-cut');
  const cuts = entries.slice(1);
  picker.replaceChildren(...cuts.map(({ clip }, index) => new Option(entries[index].clip.name + ' → ' + clip.name, clip.id)));
  const nearest = cuts.reduce((left, right) => Math.abs(right.start - preview.time) < Math.abs(left.start - preview.time) ? right : left);
  picker.value = id ?? nearest.clip.id;
  loadTransition();
  $('transition-dialog').showModal();
}

function applyTransition(event) {
  event.preventDefault();
  const index = transitionIndex();
  if (busy || index <= 0) return;
  const type = $('transition-type').value;
  const duration = $('transition-duration').valueAsNumber;
  const maximum = transitionCapacity(entries, index);
  if (type !== 'cut' && (!Number.isFinite(duration) || maximum < MIN_TRANSITION)) return;
  const clips = current().clips.slice();
  const clip = { ...clips[index] };
  if (type === 'cut') delete clip.transition;
  else clip.transition = { type, duration: clamp(seconds(duration), MIN_TRANSITION, maximum) };
  clips[index] = clip;
  const applied = timeline(clips)[index];
  const play = event.submitter?.value === 'preview';
  const time = play ? Math.max(0, applied.start - 0.4) : applied.start + (applied.transition?.duration ?? 0) / 2;
  $('transition-dialog').close();
  edit({ ...current(), clips }, { time, play }).catch(() => {});
}

function hasSound() {
  const project = current();
  const audio = project.audio;
  return Boolean(audio?.volume && audio.start < total) || [...project.clips, ...projectLayers()].some(clip => clip.volume > 0 && assetFor(clip.assetId)?.hasAudio);
}

async function pickFormats() {
  const request = ++formatRequest;
  const preferred = $('export-format').value;
  $('export-format').replaceChildren();
  $('export-start').disabled = true;
  $('export-status').textContent = 'Checking available formats…';
  try {
    const available = await exportProfiles(Number($('export-resolution').value), hasSound());
    if (request !== formatRequest) return;
    formats = available;
    for (const profile of formats) $('export-format').add(new Option(profile.label, profile.id));
    if (formats.some(item => item.id === preferred)) $('export-format').value = preferred;
    $('export-start').disabled = !formats.length;
    $('export-status').textContent = formats.length ? 'Rendering uses your device.' : 'No compatible encoder is available at this resolution. Try desktop Chrome or Edge.';
  } catch (error) {
    if (request === formatRequest) $('export-status').textContent = error.message;
  }
}

function openExport() {
  if (busy || !total) return;
  preview.stop();
  $('export-form').reset();
  $('export-summary').textContent = current().name + ' · ' + timecode(total, true);
  $('export-progress').hidden = true;
  $('export-download').hidden = true;
  $('export-close').textContent = 'Close';
  $('export-start').hidden = false;
  $('export-resolution').disabled = false;
  $('export-format').disabled = false;
  $('export-dialog').showModal();
  pickFormats();
}

function finishExport(run, message, success = false) {
  if (run !== exportRun || !$('export-dialog').open) return;
  exportWorker?.terminate();
  exportWorker = null;
  $('export-close').textContent = 'Close';
  $('export-status').textContent = message;
  $('export-start').hidden = success;
  $('export-start').disabled = false;
  $('export-resolution').disabled = success;
  $('export-format').disabled = success;
  $('export-progress').hidden = !success;
  if (success) $('export-progress').value = 1;
}

async function beginExport(event) {
  event.preventDefault();
  if ($('export-resolution').disabled) return;
  const profile = formats.find(item => item.id === $('export-format').value);
  if (!profile) return;
  const run = ++exportRun;
  const project = current();
  const withAudio = hasSound();
  const height = Number($('export-resolution').value);
  $('export-resolution').disabled = true;
  $('export-format').disabled = true;
  $('export-start').disabled = true;
  $('export-progress').hidden = false;
  $('export-progress').value = 0;
  $('export-status').textContent = 'Preparing media…';
  $('export-close').textContent = 'Cancel export';
  try {
    const ids = new Set([...project.clips, ...projectLayers()].map(clip => clip.assetId).filter(Boolean));
    if (project.audio?.volume && project.audio.start < total) ids.add(project.audio.assetId);
    const assets = await Promise.all([...ids].map(async id => {
      const asset = assetFor(id);
      const blob = await loadMedia(id);
      if (!blob) throw new Error('A project source is missing. Reimport the original file.');
      return { ...asset, blob };
    }));
    if (run !== exportRun || !$('export-dialog').open) return;
    exportWorker = new Worker('/assets/video-editor/worker.js', { type: 'module' });
    exportWorker.onerror = ({ message }) => finishExport(run, message || 'The export engine could not load.');
    exportWorker.onmessage = ({ data }) => {
      if (run !== exportRun || !$('export-dialog').open) return;
      if (data.error) { finishExport(run, data.error); return; }
      if ('progress' in data) {
        $('export-progress').value = data.progress;
        $('export-status').textContent = 'Rendering ' + Math.floor(data.progress * 100) + '%…';
        return;
      }
      const blob = new Blob([data.buffer], { type: 'video/' + profile.id });
      exportUrl = URL.createObjectURL(blob);
      const download = $('export-download');
      download.href = exportUrl;
      download.download = (project.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').trim() || 'Mayne-Video') + '.' + profile.id;
      download.hidden = false;
      finishExport(run, 'Your video is ready to download.', true);
      download.focus();
    };
    exportWorker.postMessage({ project, assets, profile, height, withAudio });
  } catch (error) {
    finishExport(run, error.message);
  }
}

$('export-dialog').addEventListener('close', () => {
  exportWorker?.terminate();
  exportWorker = null;
  exportRun++;
  formatRequest++;
  if (exportUrl) URL.revokeObjectURL(exportUrl);
  exportUrl = null;
});
$('transition-type').innerHTML = options(TRANSITION_TYPES, 'cut');
$('transitions').onclick = () => openTransition();
$('transition-cut').onchange = loadTransition;
$('transition-type').onchange = updateTransitionControls;
$('transition-form').onsubmit = applyTransition;
$('export-open').onclick = openExport;
$('export-form').onsubmit = beginExport;
$('export-resolution').onchange = pickFormats;

for (const button of document.querySelectorAll('[data-action="import"]')) button.onclick = () => $('file-input').click();
function readPicker(event, asLayer = false) {
  importFiles([...event.target.files], asLayer);
  event.target.value = '';
}
$('file-input').onchange = event => readPicker(event);
$('import-layer').onclick = () => $('layer-input').click();
$('layer-input').onchange = event => readPicker(event, true);
$('sample-project').onclick = openSample;
$('help').onclick = () => { preview.stop(); $('help-dialog').showModal(); };
$('projects').onclick = showProjects;
$('project-new').onclick = async () => {
  if (busy) return;
  setBusy(true);
  try {
    await session.saving;
    openProject({ project: newProject() });
    notice();
    $('project-name').disabled = false;
    $('project-name').focus();
    $('project-name').select();
  } catch (error) { notice(error.message, true); }
  finally { setBusy(false); }
};
$('project-name').onchange = ({ target }) => {
  const name = target.value.trim() || 'Untitled video';
  target.value = name;
  if (!session || name === current().name) return;
  session.project = { ...current(), name };
  persist(session, current()).catch(() => {});
};
$('project-name').onkeydown = event => {
  if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
};
$('media-list').onclick = event => {
  const item = event.target.closest('[data-asset], [data-layer-asset]');
  if (item) addAsset(item.dataset.asset ?? item.dataset.layerAsset, Boolean(item.dataset.layerAsset));
};
$('inspector').onclick = event => {
  const button = event.target.closest('[data-inspect]');
  if (button) inspectAction(button.dataset.inspect);
};
$('inspector').oninput = event => {
  if (event.target.type === 'range') event.target.previousElementSibling.value = event.target.value + '%';
};
$('inspector').onchange = event => changeInspector(event.target);
$('inspector').onkeydown = event => {
  if (event.key === 'Enter' && event.target.matches('input')) { event.preventDefault(); event.target.blur(); }
};
$('play').onclick = () => preview.toggle();
$('jump-start').onclick = () => preview.seek(0);
$('jump-end').onclick = () => preview.seek(total);
$('scrub').oninput = event => preview.seek(Number(event.target.value));
$('fullscreen').onclick = () => $('monitor-frame').requestFullscreen().catch(error => notice(error.message, true));
$('undo').onclick = () => undoEdit(false);
$('redo').onclick = () => undoEdit(true);
$('split').onclick = splitSelected;
$('clip-remove').onclick = removeSelected;
$('add-title').onclick = addTitle;
$('add-text').onclick = () => {
  const entry = textTarget(preview.time);
  if (!entry) return;
  selectItem(entry.clip.id, clamp(preview.time, entry.start, entry.end - 0.001));
  if (entry.clip.overlay) {
    const field = $('inspector').querySelector('[data-field="text-value"]');
    field.focus();
    field.select();
  } else inspectAction('add-text');
};
$('zoom').oninput = ({ target }) => {
  $('timeline-sheet').style.width = target.value + '%';
  renderRuler();
};
new ResizeObserver(renderRuler).observe($('timeline-scroll'));
$('timeline-sheet').onclick = event => {
  const transition = event.target.closest('[data-transition]');
  if (transition) {
    openTransition(transition.dataset.transition);
    return;
  }
  const button = event.target.closest('[data-select]');
  if (!button || busy) return;
  const { select, seek } = button.dataset;
  selectItem(select, seek === undefined ? undefined : Number(seek));
  $('timeline-sheet').querySelector('[data-select="' + select + '"]')?.focus({ preventScroll: true });
};

const guide = $('layer-guide');
function placeGuide(box) {
  Object.assign(guide.style, { left: box.x + '%', top: box.y + '%', width: box.width + '%', height: box.height + '%' });
}
function showLayerGuide(time, playing) {
  const layer = layerSelection();
  guide.hidden = playing || !layer || time < layer.start || time >= layerEntry(layer).end;
  if (!guide.hidden) placeGuide(movingLayer?.edited?.box ?? layer.box);
}
guide.onpointerdown = event => {
  const layer = layerSelection();
  if (!layer || busy || event.button !== 0) return;
  event.preventDefault();
  preview.stop();
  movingLayer = {
    layer, resize: event.target.hasAttribute('data-resize-layer'), pointer: event.pointerId,
    x: event.clientX, y: event.clientY, bounds: $('monitor-frame').getBoundingClientRect(),
  };
  guide.setPointerCapture(event.pointerId);
};
guide.onpointermove = event => {
  if (movingLayer?.pointer !== event.pointerId) return;
  const { layer, resize, bounds, x, y } = movingLayer;
  const dx = (event.clientX - x) * 100 / bounds.width;
  const dy = (event.clientY - y) * 100 / bounds.height;
  const box = resize ? frameBox({ ...layer.box,
    width: Math.min(100 - layer.box.x, layer.box.width + dx),
    height: Math.min(100 - layer.box.y, layer.box.height + dy),
  }) : frameBox({ ...layer.box, x: layer.box.x + dx, y: layer.box.y + dy });
  movingLayer.edited = { ...layer, layout: 'custom', box };
  placeGuide(box);
  preview.paint(preview.time, movingLayer.edited);
};
function finishLayerMove(event, commit) {
  if (movingLayer?.pointer !== event.pointerId) return;
  const { edited } = movingLayer;
  movingLayer = null;
  if (guide.hasPointerCapture(event.pointerId)) guide.releasePointerCapture(event.pointerId);
  if (commit && edited) withLayer(edited, { keepFields: true });
  else {
    showLayerGuide(preview.time, preview.running);
    preview.paint(preview.time);
  }
}
guide.onpointerup = event => finishLayerMove(event, true);
guide.onpointercancel = event => finishLayerMove(event, false);

const ruler = $('ruler');
function seekFromPointer(event) {
  const rect = ruler.getBoundingClientRect();
  preview.seek(clamp((event.clientX - rect.left) / rect.width, 0, 1) * total);
}
ruler.onpointerdown = event => {
  if (!total || busy || event.button !== 0) return;
  event.preventDefault();
  ruler.setPointerCapture(event.pointerId);
  seekFromPointer(event);
};
ruler.onpointermove = event => {
  if (ruler.hasPointerCapture(event.pointerId)) seekFromPointer(event);
};

const track = $('video-track');
track.onpointerdown = event => {
  const handle = event.target.closest('[data-trim]');
  if (!handle || busy || event.button !== 0) return;
  event.preventDefault();
  preview.stop();
  const block = handle.closest('[data-block]');
  const entry = selection();
  const maximum = assetFor(entry.clip.assetId).duration;
  activeTrim = { handle, block, entry, maximum, edge: handle.dataset.trim, sourceX: event.clientX, pointer: event.pointerId };
  block.draggable = false;
  handle.setPointerCapture(event.pointerId);
};
track.onpointermove = event => {
  if (activeTrim?.pointer !== event.pointerId) return;
  const { block, entry, maximum, edge, sourceX } = activeTrim;
  const offset = (event.clientX - sourceX) / track.clientWidth * rulerDuration();
  const clip = trim(entry.clip, edge, entry.clip[edge] + offset, maximum);
  activeTrim.value = clip[edge];
  block.style.left = position(entry.start + clip.in - entry.clip.in);
  block.style.width = position(clipLength(clip));
};
function finishTrim(event, commit) {
  if (activeTrim?.pointer !== event.pointerId) return;
  const { handle, block, entry, edge, value } = activeTrim;
  activeTrim = null;
  block.draggable = true;
  if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
  if (commit && value !== undefined) editTrim(entry, edge, value);
  else renderTimeline();
}
track.onpointerup = event => finishTrim(event, true);
track.onpointercancel = event => finishTrim(event, false);
track.ondragstart = event => {
  const block = event.target.closest('[data-block]');
  if (!block || busy || activeTrim) { event.preventDefault(); return; }
  dragId = block.dataset.block;
  event.dataTransfer.setData('text/plain', dragId);
  event.dataTransfer.effectAllowed = 'move';
};
function clearDrag() {
  dragId = null;
  track.querySelector('.drop-target')?.classList.remove('drop-target');
}
track.ondragend = clearDrag;
function watchDrop(element, canReorder = false, asLayer = false) {
  element.ondragover = event => {
    if (busy) return;
    if (event.dataTransfer.types.includes('Files')) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      element.classList.add('is-drop');
    } else if (canReorder && dragId) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      track.querySelector('.drop-target')?.classList.remove('drop-target');
      const block = event.target.closest('[data-block]');
      if (block && block.dataset.block !== dragId) block.classList.add('drop-target');
    }
  };
  element.ondragleave = event => {
    if (!element.contains(event.relatedTarget)) {
      element.classList.remove('is-drop');
      track.querySelector('.drop-target')?.classList.remove('drop-target');
    }
  };
  element.ondrop = event => {
    element.classList.remove('is-drop');
    if (busy) return;
    if (event.dataTransfer.files.length) {
      event.preventDefault();
      importFiles([...event.dataTransfer.files], asLayer);
    } else if (canReorder && dragId) {
      event.preventDefault();
      const id = event.target.closest('[data-block]')?.dataset.block;
      const index = id ? entries.findIndex(item => item.clip.id === id) : entries.length - 1;
      shiftClip(dragId, index);
      clearDrag();
    }
  };
}
watchDrop($('dropzone'));
watchDrop(track, true);
watchDrop($('layer-tracks'), false, true);

document.addEventListener('keydown', event => {
  if (!session || busy || document.querySelector('dialog[open]') ||
    event.target.closest('input, textarea, select, [contenteditable]')) return;
  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && key === 'z') { event.preventDefault(); undoEdit(event.shiftKey); }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (key === ' ' && total && !event.target.closest('button, a')) { event.preventDefault(); preview.toggle(); }
  if (key === 's' && !$('split').disabled) { event.preventDefault(); splitSelected(); }
  if (key === 'delete' && selected) { event.preventDefault(); removeSelected(); }
  if (key === 'home' && total) { event.preventDefault(); preview.seek(0); }
  if (key === 'end' && total) { event.preventDefault(); preview.seek(total); }
});

(async () => {
  try {
    const records = await listProjects();
    let last;
    try { last = localStorage.getItem(LAST_PROJECT); } catch {}
    openProject(records.find(record => record.id === last) || records[0] || { project: newProject() });
    const recording = new URLSearchParams(location.search).get('recording');
    if (recording) await importRecording(recording);
  } catch (error) {
    saveStatus('Editor unavailable', 'error');
    notice(error.message || 'This browser could not open project storage.', true);
  }
})();
