import { FRAME_LAYOUTS, TRANSITION_TYPES, frameBox } from './model.js';

const FORMAT = 'mayne-video-editor';
const VERSION = 1;
const ENCODER = new TextEncoder();
const MAGIC = ENCODER.encode('MAYNEVE1');
const HEADER_SIZE = MAGIC.length + 4;
const MAX_MANIFEST = 32 * 1024 * 1024;
const ERROR = 'This file does not contain a supported Mayne Video Editor project.';
const IMAGE_MIME = /^image\/(?:avif|bmp|gif|jpeg|png|webp)$/i;
const AV_MIME = /^(?:video|audio)\/[a-z0-9.+-]+$/i;
const THUMBNAIL = /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireData(condition) {
  if (!condition) throw new Error(ERROR);
}

const string = value => typeof value === 'string';
const number = value => Number.isFinite(value);
const duration = value => number(value) && value >= 0;
const unit = value => number(value) && value >= 0 && value <= 1;
const id = value => string(value) && UUID.test(value);
const label = (value, limit) => string(value) ? value.slice(0, limit) : '';

function safeMime(value, kind) {
  const type = label(value, 150).split(';', 1)[0].toLowerCase();
  return (kind === 'image' ? IMAGE_MIME : AV_MIME).test(type) ? type : 'application/octet-stream';
}

function mediaEntry(asset) {
  requireData(asset && id(asset.id) && string(asset.name) && Number.isSafeInteger(asset.size) && asset.size > 0);
  requireData(['video', 'audio', 'image'].includes(asset.kind));
  const item = { id: asset.id, name: label(asset.name, 1024), kind: asset.kind, size: asset.size, mime: safeMime(asset.mime, asset.kind) };
  if (asset.kind !== 'image') {
    requireData(duration(asset.duration) && asset.duration > 0 && duration(asset.origin));
    item.duration = asset.duration;
    item.origin = asset.origin;
  }
  if (asset.kind !== 'audio') {
    requireData(asset.width > 0 && number(asset.width) && asset.height > 0 && number(asset.height));
    item.width = asset.width;
    item.height = asset.height;
    if (string(asset.thumb) && THUMBNAIL.test(asset.thumb)) item.thumb = asset.thumb;
    if (asset.kind === 'video') item.hasAudio = Boolean(asset.hasAudio);
  }
  return item;
}

function range(item, limit = Infinity) {
  requireData(duration(item?.in) && number(item.out) && item.out > item.in && item.out <= limit + 0.001);
  return { in: item.in, out: item.out };
}

function caption(item) {
  if (!item) return null;
  requireData(['lower', 'caption', 'center'].includes(item.style));
  return { ...range(item), style: item.style, text: label(item.text, 160), detail: label(item.detail, 140) };
}

function videoItem(item, assets, layer = false) {
  requireData(item && id(item.id) && ['video', 'image', 'title'].includes(item.kind));
  const asset = assets.get(item.assetId);
  requireData(item.kind === 'title' ? !layer && !item.assetId : asset?.kind === item.kind);
  const value = { ...range(item, asset?.duration), id: item.id, kind: item.kind, name: label(item.name, 1024) };
  if (asset) {
    value.assetId = asset.id;
    value.fit = item.fit === 'cover' ? 'cover' : 'contain';
    value.volume = unit(item.volume) ? item.volume : 1;
  } else value.subtitle = label(item.subtitle, 160);
  if (layer) {
    requireData(duration(item.start) && item.box && ['x', 'y', 'width', 'height'].every(key => number(item.box[key])));
    value.start = item.start;
    value.box = frameBox(item.box);
    value.layout = Object.hasOwn(FRAME_LAYOUTS, item.layout) ? item.layout : 'custom';
    value.opacity = unit(item.opacity) ? item.opacity : 1;
  } else {
    if (Object.hasOwn(FRAME_LAYOUTS, item.layout)) value.layout = item.layout;
    value.overlay = caption(item.overlay);
    if (item.transition && item.transition.type !== 'cut' && Object.hasOwn(TRANSITION_TYPES, item.transition.type) &&
      duration(item.transition.duration)) value.transition = { type: item.transition.type, duration: item.transition.duration };
  }
  return value;
}

export function readSnapshot(value) {
  const project = value?.project;
  requireData(value?.format === FORMAT && value.version === VERSION && id(project?.id));
  requireData(Array.isArray(project.media) && Array.isArray(project.clips) && Array.isArray(project.layers));
  const media = project.media.map(mediaEntry);
  const assets = new Map(media.map(asset => [asset.id, asset]));
  requireData(media.length === assets.size);
  const clips = project.clips.map(item => videoItem(item, assets));
  const layers = project.layers.map(item => videoItem(item, assets, true));
  requireData(new Set([...clips, ...layers].map(item => item.id)).size === clips.length + layers.length);
  let audio = null;
  if (project.audio) {
    const asset = assets.get(project.audio.assetId);
    requireData(asset?.kind === 'audio' && duration(project.audio.start) && unit(project.audio.volume));
    audio = { ...range(project.audio, asset.duration), assetId: asset.id, start: project.audio.start, volume: project.audio.volume };
  }
  return { id: project.id, name: label(project.name, 100).trim() || 'Untitled video', media, clips, layers, audio };
}

function remapProject(project, ids) {
  const relink = item => item.assetId ? { ...item, assetId: ids.get(item.assetId) } : item;
  return {
    id: project.id, name: project.name,
    media: project.media.map(asset => ({ ...asset, id: ids.get(asset.id) })),
    clips: project.clips.map(relink), layers: (project.layers ?? []).map(relink),
    audio: project.audio ? relink(project.audio) : null,
  };
}

export async function collectProject(project, load, siteOwner) {
  const pairs = await Promise.all(project.media.map(async asset => {
    const blob = await load(asset.id);
    if (!blob?.size) throw new Error('Source media is missing for ' + asset.name + '.');
    return { asset: { ...asset, size: blob.size, mime: blob.type }, blob };
  }));
  const siteIds = project.site?.owner === siteOwner && siteOwner;
  const ids = new Map(pairs.map(({ asset }) => [asset.id, siteIds && id(asset.siteId) ? asset.siteId : asset.id]));
  const snapshot = {
    format: FORMAT,
    version: VERSION,
    project: remapProject({ ...project, media: pairs.map(pair => pair.asset) }, ids),
  };
  snapshot.project = readSnapshot(snapshot);
  const blobs = new Map(pairs.map(({ asset, blob }) => [ids.get(asset.id), blob]));
  return { snapshot, blobs };
}

export function buildBackup({ snapshot, blobs }) {
  const json = ENCODER.encode(JSON.stringify(snapshot));
  if (json.byteLength > MAX_MANIFEST) throw new Error('This project has too much metadata for one backup.');
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, json.byteLength, true);
  return new Blob([MAGIC, length, json, ...snapshot.project.media.map(asset => blobs.get(asset.id))],
    { type: 'application/octet-stream' });
}

export async function readBackup(backup) {
  requireData(backup.size >= HEADER_SIZE);
  const header = new Uint8Array(await backup.slice(0, HEADER_SIZE).arrayBuffer());
  requireData(MAGIC.every((byte, index) => header[index] === byte));
  const length = new DataView(header.buffer).getUint32(MAGIC.length, true);
  requireData(length > 0 && length <= MAX_MANIFEST && length <= backup.size - HEADER_SIZE);
  const json = await backup.slice(HEADER_SIZE, HEADER_SIZE + length).text();
  let snapshot;
  try { snapshot = JSON.parse(json); } catch { throw new Error(ERROR); }
  const project = readSnapshot(snapshot);
  let at = HEADER_SIZE + length;
  const blobs = new Map();
  for (const asset of project.media) {
    requireData(asset.size <= backup.size - at);
    blobs.set(asset.id, backup.slice(at, at + asset.size, asset.mime));
    at += asset.size;
  }
  requireData(at === backup.size);
  return { project, blobs };
}

export function localCopy(project, blobs, site) {
  const ids = new Map(project.media.map(asset => [asset.id, crypto.randomUUID()]));
  const copy = remapProject(project, ids);
  copy.id = crypto.randomUUID();
  if (site) {
    copy.site = site;
    copy.media.forEach((asset, index) => { asset.siteId = project.media[index].id; });
  }
  return { project: copy, files: project.media.map(asset => ({ id: ids.get(asset.id), blob: blobs.get(asset.id) })) };
}

export function backupName(name) {
  return (name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').trim() || 'Mayne-Video') + '.maynevideo';
}
