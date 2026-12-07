export const MIN_CLIP = 0.1;
export const STILL_SECONDS = 4;
export const MIN_TRANSITION = 0.1;
export const DEFAULT_TRANSITION = 0.6;
export const TRANSITION_TYPES = Object.freeze({
  cut: 'Straight cut',
  fade: 'Crossfade',
  dip: 'Fade through black',
  iris: 'Circle reveal',
  pixel: 'Pixel dissolve',
  wipe: 'Wipe right',
  'wipe-left': 'Wipe left',
  'slide-left': 'Slide in from right',
  'push-left': 'Push left',
  'zoom-in': 'Zoom in',
});

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const seconds = value => Math.round(value * 1000) / 1000;
export const clipLength = clip => seconds(clip.out - clip.in);

export function newProject(name = 'Untitled video') {
  return { id: crypto.randomUUID(), name, media: [], clips: [], layers: [], audio: null };
}

export function mediaClip(asset) {
  return {
    id: crypto.randomUUID(), assetId: asset.id, kind: asset.kind, name: asset.name,
    in: 0, out: asset.kind === 'image' ? STILL_SECONDS : asset.duration,
    volume: 1, fit: 'contain', overlay: null,
  };
}

export function titleClip(title = 'Your lesson title', subtitle = '') {
  return { id: crypto.randomUUID(), kind: 'title', name: title, subtitle, in: 0, out: STILL_SECONDS, overlay: null };
}

export function audioClip(asset) {
  return { assetId: asset.id, start: 0, in: 0, out: asset.duration, volume: 0.25 };
}

function overlapLimit(outgoing, incoming) {
  return Math.max(0, seconds(Math.min(outgoing, incoming) - MIN_CLIP));
}

export function transitionCapacity(entries, index) {
  const from = entries[index - 1];
  const to = entries[index];
  if (!from || !to) return 0;
  return overlapLimit(
    clipLength(from.clip) - (from.transition?.duration ?? 0),
    clipLength(to.clip) - (entries[index + 1]?.transition?.duration ?? 0),
  );
}

export function timeline(clips) {
  const entries = [];
  for (const clip of clips) {
    const previous = entries.at(-1);
    const length = clipLength(clip);
    const requested = clip.transition;
    const capacity = previous ? overlapLimit(
      clipLength(previous.clip) - (previous.transition?.duration ?? 0), length,
    ) : 0;
    const valid = requested?.type !== 'cut' && Object.hasOwn(TRANSITION_TYPES, requested?.type);
    const wanted = Number.isFinite(requested?.duration) ? seconds(requested.duration) : DEFAULT_TRANSITION;
    const duration = valid && capacity >= MIN_TRANSITION ? clamp(wanted, MIN_TRANSITION, capacity) : 0;
    const start = seconds((previous?.end ?? 0) - duration);
    const entry = { clip, start, end: seconds(start + length) };
    if (duration) entry.transition = { type: requested.type, duration, end: previous.end };
    entries.push(entry);
  }
  return entries;
}

export function entryAt(entries, time) {
  return entries.findLast(entry => time >= entry.start && time < entry.end);
}

export function pictureAt(entries, time) {
  const index = entries.findLastIndex(entry => time >= entry.start && time < entry.end);
  const entry = entries[index];
  const transition = entry?.transition;
  if (!transition || time >= transition.end) return { entry };
  return { entry, outgoing: entries[index - 1], effect: transition.type };
}

export function overlapProgress(entry, time) {
  return clamp((time - entry.start) / entry.transition.duration, 0, 1);
}

export function trim(clip, edge, time, maximum = 3600) {
  if (!Number.isFinite(time)) return clip;
  const next = edge === 'in'
    ? clamp(seconds(time), 0, seconds(clip.out - MIN_CLIP))
    : clamp(seconds(time), seconds(clip.in + MIN_CLIP), maximum);
  return { ...clip, [edge]: next };
}

export function split(entry, time) {
  const sourceTime = seconds(entry.clip.in + time - entry.start);
  if (sourceTime < seconds(entry.clip.in + MIN_CLIP) || sourceTime > seconds(entry.clip.out - MIN_CLIP)) return null;
  const next = { ...entry.clip, id: crypto.randomUUID(), in: sourceTime };
  delete next.transition;
  return [{ ...entry.clip, out: sourceTime }, next];
}

export function moveClip(clips, id, index) {
  const current = clips.findIndex(clip => clip.id === id);
  if (current < 0 || current === index || index < 0 || index >= clips.length) return clips;
  const next = clips.slice();
  next.splice(index, 0, next.splice(current, 1)[0]);
  return next;
}

export function visibleOverlay(entry) {
  const { clip, start } = entry;
  if (!clip.overlay?.text.trim()) return null;
  const from = Math.max(clip.in, clip.overlay.in);
  const to = Math.min(clip.out, clip.overlay.out);
  return to > from ? { start: seconds(start + from - clip.in), end: seconds(start + to - clip.in) } : null;
}

export function timecode(time, precise = false) {
  const hundredths = Math.floor(Math.max(0, time) * 100 + 0.000001);
  const whole = Math.floor(hundredths / 100);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  const secs = String(whole % 60).padStart(2, '0');
  const left = hours ? hours + ':' + String(minutes).padStart(2, '0') : String(minutes).padStart(2, '0');
  return left + ':' + secs + (precise ? '.' + String(hundredths % 100).padStart(2, '0') : '');
}

export const FRAME_LAYOUTS = {
  full: { x: 0, y: 0, width: 100, height: 100 },
  left: { x: 0, y: 0, width: 50, height: 100 },
  right: { x: 50, y: 0, width: 50, height: 100 },
  'bottom-right': { x: 63, y: 62, width: 34, height: 34 },
  'top-right': { x: 63, y: 4, width: 34, height: 34 },
  'bottom-left': { x: 3, y: 62, width: 34, height: 34 },
  'top-left': { x: 3, y: 4, width: 34, height: 34 },
};

const CORNERS = ['bottom-right', 'top-right', 'bottom-left', 'top-left'];
export const MIN_FRAME_SIZE = 5;

export function frameBox(box) {
  const width = clamp(seconds(box.width), MIN_FRAME_SIZE, 100);
  const height = clamp(seconds(box.height), MIN_FRAME_SIZE, 100);
  return {
    width, height,
    x: clamp(seconds(box.x), 0, seconds(100 - width)),
    y: clamp(seconds(box.y), 0, seconds(100 - height)),
  };
}

export function mediaLayer(asset, start, index) {
  const layer = mediaClip(asset);
  const layout = CORNERS[index % CORNERS.length];
  return { ...layer, start: seconds(start), layout, box: { ...FRAME_LAYOUTS[layout] }, opacity: 1, volume: 0 };
}

export function layerEntry(layer) {
  return { clip: layer, start: layer.start, end: seconds(layer.start + clipLength(layer)) };
}

export function projectDuration(entries, layers) {
  return layers.reduce((end, layer) => Math.max(end, layerEntry(layer).end), entries.at(-1)?.end || 0);
}
