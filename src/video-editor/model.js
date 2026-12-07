export const MIN_CLIP = 0.1;
export const STILL_SECONDS = 4;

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

export function timeline(clips) {
  let end = 0;
  return clips.map(clip => {
    const start = end;
    end = seconds(start + clipLength(clip));
    return { clip, start, end };
  });
}

export function entryAt(entries, time) {
  return entries.find(entry => time >= entry.start && time < entry.end);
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
  return [
    { ...entry.clip, out: sourceTime },
    { ...entry.clip, id: crypto.randomUUID(), in: sourceTime },
  ];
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
