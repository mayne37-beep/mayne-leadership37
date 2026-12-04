import { DEFAULT_SHORTCUTS, normalizeShortcuts, normalizeExtraShortcuts } from './shortcuts.js';
import { TRANSITIONS, DEFAULT_FAVORITE_TRANSITIONS, normalizeFavoriteTransitions } from './transitions.js';
import { TIMER_STYLES, TIMER_ENDINGS, TIMER_BACKGROUNDS, MAX_TIMER_SECONDS } from './timer.js';
import { DEFAULT_EMOJI, findEmoji } from './emojis.js';
import { messageStyleDefaults, messageStyleId, normalizeMessageAppearance } from './message-styles.js';
import { MAX_IMPORTED_MASKS, maskFit, studioMaskId, studioMasks } from './masks.js';

export const WIDTH = 1920;
export const HEIGHT = 1080;
export const VERSION = 1;
export const SCENE_LIMIT = 100;
export const SOURCE_LIMIT = 100;
export const DEFAULT_SCENE_GROUP = 'General';
export const sceneGroup = value => typeof value === 'string' && value.trim()
  ? value.trim().slice(0,40) : DEFAULT_SCENE_GROUP;
export const OVERLAY_LIMIT = 100;
export const OVERLAY_GROUPS = Object.freeze({
  messages:'Messages', instructor:'Instructor names', announcements:'Announcements',
  emojis:'Emojis', pointers:'Arrows & pointers', media:'Images & videos', other:'Other',
});
export const defaultOverlayGroup = type => type === 'emoji' ? 'emojis'
  : type === 'lower' ? 'instructor'
  : ['arrow','hand'].includes(type) ? 'pointers'
  : ['image','video','graphic'].includes(type) ? 'media' : 'messages';
export const overlayGroup = (group,type) => Object.hasOwn(OVERLAY_GROUPS,group)
  ? group : defaultOverlayGroup(type);
export const SOURCES = {
  camera: 'Camera', mic: 'Microphone', screen: 'Screen share', powerpoint: 'PowerPoint',
  image: 'Image', video: 'Video', audio: 'Audio', title: 'Text', scene: 'Scene', timer: 'Classroom timer',
};
export const BACKGROUNDS = {
  studio: 'Training studio', office: 'Sunlit office', reading: 'Reading room',
  navy: 'Midnight blue', black: 'Black', custom: 'Uploaded image',
};
export const TEMPLATES = {
  standby: 'Standby', presenter: 'Presenter', slides: 'Slides + presenter',
  discussion: 'Discussion', activity: 'Activity', break: 'Break', blank: 'Blank',
};
// Legacy overlay types remain readable. New overlays include emoji reactions.
export const OVERLAYS = {
  image: 'Image', video: 'Video', message: 'Message', emoji: 'Emoji',
  lower: 'Lower third (legacy)', arrow: 'Arrow (legacy)', hand: 'Raised hand (legacy)', graphic: 'Media (legacy)',
};
export const OVERLAY_CHOICES = { image: 'Image', video: 'Video', message: 'Message', emoji: 'Emoji' };
export const OVERLAY_MOTIONS = {
  fade: 'Fade', pop: 'Pop (zoom)', slide: 'Slide up', 'slide-left': 'Slide left',
  'slide-right': 'Slide right', 'slide-down': 'Slide down', none: 'Instant',
};
export const AUDIO = new Set(['mic', 'screen', 'audio', 'video']);
export const VISUAL = new Set(['camera', 'screen', 'powerpoint', 'image', 'video', 'title', 'scene', 'timer']);
export const PLACE = {
  full: { x: 0, y: 0, w: 100, h: 100 },
  slides: { x: 5, y: 10, w: 66, h: 75 },
  inset: { x: 74, y: 53, w: 22, h: 36 },
  graphic: { x: 68, y: 66, w: 27, h: 29 },
  title: { x: 5, y: 80, w: 90, h: 15 },
  arrow: { x: 51, y: 42, w: 16, h: 22 },
};
export const uid = () => crypto.randomUUID();
export const clone = value => structuredClone(value);

const choices = (value, options, fallback) => Object.hasOwn(options, value) ? value : fallback;
const oneOf = (value, options, fallback) => options.includes(value) ? value : fallback;
const string = (value, fallback = '', size = 120) => typeof value === 'string' ? value.slice(0, size) : fallback;
const identifier = (value, fallback = '') => typeof value === 'string' && /^[a-z0-9_-]{1,64}$/i.test(value) ? value : fallback;
export function clamp(value, min, max, fallback = min) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}
export const dbGain = db => db <= -60 ? 0 : Math.pow(10, db / 20);
export const gainDb = gain => gain > 0.0001 ? 20 * Math.log10(gain) : -80;
export const clock = (seconds, long = false) => {
  const total = Math.max(0, Math.floor(seconds));
  const pair = value => String(value).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  return (long || hours ? pair(hours) + ':' : '') + pair(Math.floor(total / 60) % 60) + ':' + pair(total % 60);
};

export function makeSource(type, name, options = {}) {
  return { id: uid(), type, name: name || SOURCES[type], asset: '', device: '', text: 'On-screen title',
    sub: '', gain: 0, mute: false, route: type === 'mic' ? 'always' : 'scene',
    sceneId: '', sync: false, page: 0, loop: false, autoplay: true, ...options };
}
export function makeLayer(source, placement = PLACE.full) {
  return { id: uid(), source, ...placement, opacity: 100, visible: true, fit: 'cover', timerStyle: '',
    page: 0, characterMask: '', matte: 'off', key: '#00a040', coverage: 'balanced',
    keyStrength: 50, keySoftness: 50, keyDespill: 0, mirror: false };
}
export function makeOverlay(type, options = {}) {
  const presets = {
    lower: { name: 'Instructor name', text: 'Instructor', sub: 'Mayne Leadership', seconds: 0, x: 5, y: 79, w: 50, h: 16 },
    message: { name: 'Class prompt', text: 'Share your thoughts in chat', seconds: 8, x: 22, y: 6, w: 56, h: 12,
      messageStyle: 'classic', messageAppearance: messageStyleDefaults('classic') },
    arrow: { name: 'Pointer arrow', seconds: 4, ...PLACE.arrow },
    hand: { name: 'Raise hand', text: 'Raise your hand', seconds: 6, x: 64, y: 72, w: 31, h: 21 },
    graphic: { name: 'Graphic', seconds: 0, ...PLACE.graphic },
    image: { name: 'Image overlay', seconds: 0, ...PLACE.graphic },
    video: { name: 'Video overlay', seconds: 0, ...PLACE.graphic },
    emoji: { name: 'Emoji reaction', emoji: DEFAULT_EMOJI, seconds: 5,
      x: 73, y: 12, w: 19, h: 27, animation: 'pop', exitAnimation: 'fade' },
  };
  return { id: uid(), type, name: OVERLAYS[type], group: defaultOverlayGroup(type), text: '', sub: '', asset: '', emoji: DEFAULT_EMOJI, seconds: 0,
    animation: type === 'arrow' || type === 'hand' ? 'pop' : 'slide',
    exitAnimation: type === 'arrow' || type === 'hand' ? 'pop' : 'slide',
    fit: 'contain', opacity: 100, loop: true, ...presets[type], ...options };
}

/** Assign one existing device to a scene, without creating or connecting a second
 * device stream. Other scenes keep their explicit source/layer selections. */
export function assignDeviceToScene(project, scene, device) {
  if (!device || !['camera', 'mic'].includes(device.type) ||
      !project.sources.some(source => source.id === device.id))
    throw new Error('Choose an existing camera or microphone input.');
  const current = scene.layers.find(layer => layer.source === device.id);
  if (current) return current;
  if (scene.layers.length >= 40)
    throw new Error('“' + scene.name + '” already has 40 layers. Remove an input before adding this camera.');
  const placement = device.type === 'camera' ? PLACE.inset : PLACE.full;
  const layer = makeLayer(device.id, placement);
  scene.layers.push(layer);
  return layer;
}

/** Identify placements the previous "all scenes" update may have inserted.
 * Detection only: do NOT automatically delete user-edited or original layers.
 * The operator reviews suggested removals before applying anything. */
export function isDefaultSharedCameraInset(layer, device) {
  return device?.type === 'camera' && !!layer && layer.source === device.id &&
    ['x','y','w','h'].every(key => layer[key] === PLACE.inset[key]) &&
    layer.opacity === 100 && layer.visible !== false && layer.fit === 'cover' &&
    (layer.matte ?? 'off') === 'off' && !layer.characterMask && layer.mirror !== true;
}

export function makeScene(template, name = TEMPLATES[template]) {
  const defaults = {
    standby: ['studio', 'Class begins shortly', 'Get settled and check your audio.'],
    presenter: ['studio', 'Leadership Classroom', ''],
    slides: ['navy', 'Slides + Presenter', ''],
    discussion: ['reading', 'Let’s discuss', 'What stood out to you?'],
    activity: ['navy', 'Classroom activity', 'Follow the instructions from your facilitator.'],
    break: ['office', 'We’ll be right back', 'Take a moment to recharge.'],
    blank: ['black', '', ''],
  };
  const [background, title, caption] = defaults[template] ?? defaults.blank;
  return { id: uid(), name, group: DEFAULT_SCENE_GROUP, template, background, title, caption, backdrop: '', layers: [] };
}

export function makeProject(name = 'Leadership Classroom') {
  return {
    id: uid(), name, version: VERSION, updated: Date.now(),
    // Fresh projects are empty: the operator creates every scene and input explicitly.
    scenes: [],
    sources: [], importedMasks: [], overlays: [makeOverlay('message')],
    transition: 'fade', duration: 450, master: 0, masterMute: false, timerSeconds: 300,
    timerStyle: 'digital', timerColor: '#16a3a0', timerBackground: 'solid',
    timerOpacity: 100, timerEnd: 'stop', timerChime: false, timerFlash: false,
    timerPresets: [],
    shortcuts: { ...DEFAULT_SHORTCUTS }, extraShortcuts: [], favoriteTransitions: [...DEFAULT_FAVORITE_TRANSITIONS],
  };
}

function placement(input) {
  return {
    x: clamp(input.x, -100, 100, 0), y: clamp(input.y, -100, 100, 0),
    w: clamp(input.w, 1, 200, 100), h: clamp(input.h, 1, 200, 100),
  };
}

function unique(items, limit, toValue) {
  const results = new Map();
  for (const item of Array.isArray(items) ? items.slice(0, limit) : []) {
    if (!item || !identifier(item.id) || results.has(item.id)) continue;
    const value = toValue(item);
    if (value) results.set(item.id, value);
  }
  return [...results.values()];
}

export function normalizeProject(input) {
  if (!input || input.version !== VERSION || !Array.isArray(input.scenes)) {
    throw new Error('Choose a Mayne Studio project created with this version.');
  }
  const sources = unique(input.sources, SOURCE_LIMIT, s => Object.hasOwn(SOURCES, s.type) ? {
    id: s.id, type: s.type, name: string(s.name, SOURCES[s.type]),
    asset: identifier(s.asset), device: string(s.device, '', 256),
    sceneId: identifier(s.sceneId), sync: s.sync === true, page: Math.floor(clamp(s.page,0,199,0)),
    text: string(s.text, '', 180), sub: string(s.sub, '', 240),
    gain: clamp(s.gain, -60, 6, 0), mute: s.mute === true,
    route: oneOf(s.route, ['always', 'scene'], s.type === 'mic' ? 'always' : 'scene'),
    loop: s.loop === true, autoplay: s.autoplay !== false,
  } : null);
  const sourceIds = new Set(sources.map(s => s.id));
  const importedMasks = unique(input.importedMasks, MAX_IMPORTED_MASKS, mask => Object.hasOwn(studioMasks, mask.id) ? null : {
    id: mask.id, name: string(mask.name, 'Custom character', 80).trim() || 'Custom character', fit: maskFit(mask.fit),
  });
  const scenes = unique(input.scenes, SCENE_LIMIT, scene => ({
    id: scene.id, name: string(scene.name, 'Scene'), group: sceneGroup(scene.group),
    template: choices(scene.template, TEMPLATES, 'blank'),
    background: choices(scene.background, BACKGROUNDS, 'black'), title: string(scene.title, '', 100),
    caption: string(scene.caption, '', 200), backdrop: identifier(scene.backdrop),
    layers: unique(scene.layers, 40, layer => sourceIds.has(layer.source) ? {
      id: layer.id, source: layer.source, ...placement(layer),
      opacity: clamp(layer.opacity, 0, 100, 100), visible: layer.visible !== false,
      fit: oneOf(layer.fit, ['cover', 'contain', 'stretch'], 'cover'), page: Math.floor(clamp(layer.page, 0, 199, 0)),
      timerStyle: oneOf(layer.timerStyle, [...Object.keys(TIMER_STYLES),''], ''),
      characterMask: studioMaskId(layer.characterMask, importedMasks),
      matte: oneOf(layer.matte, ['off', 'chroma', 'person'], 'off'),
      key: /^#[a-f0-9]{6}$/i.test(layer.key) ? layer.key : '#00a040',
      coverage: oneOf(layer.coverage, ['balanced', 'more', 'most'], 'balanced'),
      keyStrength: Math.round(clamp(layer.keyStrength, 0, 100, 50)),
      keySoftness: Math.round(clamp(layer.keySoftness, 0, 100, 50)),
      keyDespill: Math.round(clamp(layer.keyDespill, 0, 100, 0)),
      mirror: layer.mirror === true,
    } : null),
  }));
  const overlays=unique(input.overlays, OVERLAY_LIMIT, overlay => Object.hasOwn(OVERLAYS, overlay.type) ? {
      id: overlay.id, type: overlay.type, name: string(overlay.name, OVERLAYS[overlay.type]),
      group: overlayGroup(overlay.group,overlay.type),
      text: string(overlay.text, '', 160), sub: string(overlay.sub, '', 160), asset: identifier(overlay.asset),
      emoji: findEmoji(overlay.emoji)?.emoji || DEFAULT_EMOJI,
      seconds: clamp(overlay.seconds, 0, 3600, 0),
      animation: choices(overlay.animation, OVERLAY_MOTIONS, 'slide'),
      exitAnimation: choices(overlay.exitAnimation, OVERLAY_MOTIONS, choices(overlay.animation, OVERLAY_MOTIONS, 'slide')),
      fit: oneOf(overlay.fit, ['contain', 'cover', 'stretch'], 'contain'),
      opacity: clamp(overlay.opacity, 0, 100, 100), loop: overlay.loop !== false, ...placement(overlay),
      ...(overlay.type === 'message' ? {
        messageStyle: messageStyleId(overlay.messageStyle),
        messageAppearance: normalizeMessageAppearance(overlay.messageAppearance,overlay.messageStyle),
      } : {}),
    } : null);
  const shortcuts=normalizeShortcuts(input.shortcuts);
  // Empty projects are valid. Previously created projects retain their exact scenes.
  return {
    id: identifier(input.id, uid()), name: string(input.name, 'Studio project', 90).trim() || 'Studio project',
    version: VERSION, updated: clamp(input.updated, 0, Number.MAX_SAFE_INTEGER, Date.now()), sources, scenes, importedMasks,
    overlays,
    transition: choices(input.transition, TRANSITIONS, 'fade'),
    duration: clamp(input.duration, 100, 2500, 450),
    master: clamp(input.master, -60, 6, 0), masterMute: input.masterMute === true,
    timerSeconds: Math.floor(clamp(input.timerSeconds, 1, MAX_TIMER_SECONDS, 300)),
    timerStyle: choices(input.timerStyle, TIMER_STYLES, 'digital'),
    timerColor: typeof input.timerColor === 'string' && /^#[0-9a-f]{6}$/i.test(input.timerColor) ? input.timerColor : '#16a3a0',
    timerBackground: choices(input.timerBackground, TIMER_BACKGROUNDS, 'solid'),
    timerOpacity: clamp(input.timerOpacity, 10, 100, 100),
    timerEnd: choices(input.timerEnd, TIMER_ENDINGS, 'stop'),
    timerChime: input.timerChime === true, timerFlash: input.timerFlash === true,
    timerPresets: (Array.isArray(input.timerPresets)?input.timerPresets:[]).slice(0,8)
      .filter(item => item && typeof item.name === 'string' && item.name.trim() &&
        Number.isInteger(item.seconds) && item.seconds >= 1 && item.seconds <= MAX_TIMER_SECONDS)
      .map(item => ({ name: item.name.trim().slice(0,32), seconds:item.seconds })),
    shortcuts, extraShortcuts: normalizeExtraShortcuts(input.extraShortcuts,shortcuts,overlays.map(o=>o.id),scenes.map(s=>s.id)),
    favoriteTransitions: normalizeFavoriteTransitions(input.favoriteTransitions),
  };
}

/** Walk only the layers that actually belong to a composition. A scene can
 * appear as a resizable visual layer in another scene. Cycles and excessive
 * nesting are ignored for both rendering and media routing. */
export function visibleSceneLayers(shot, root = shot.scene, includeHidden = false) {
  const result = [];
  const walk = (scene, path) => {
    if (!scene || path.has(scene.id) || path.size >= 10) return;
    const next = new Set(path);
    next.add(scene.id);
    for (const layer of scene.layers) {
      if (!layer.visible && !includeHidden) continue;
      const source = shot.sources.get(layer.source);
      if (!source) continue;
      if (source.type === 'scene') walk(shot.scenes?.get(source.sceneId), next);
      else result.push({ layer, source, scene });
    }
  };
  walk(root, new Set());
  return result;
}

/** Prevent self-references and indirect loops before adding a scene as a layer. */
export function canEmbedScene(project, parentId, childId) {
  if (!parentId || !childId || parentId === childId) return false;
  const scenes = new Map(project.scenes.map(scene => [scene.id, scene]));
  const sources = new Map(project.sources.map(source => [source.id, source]));
  if (!scenes.has(parentId) || !scenes.has(childId)) return false;
  const seen = new Set();
  const visit = id => {
    if (id === parentId) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return (scenes.get(id)?.layers ?? []).some(layer => {
      const source = sources.get(layer.source);
      return source?.type === 'scene' && visit(source.sceneId);
    });
  };
  return !visit(childId);
}

/** Discover decks reused through an embedded scene or by assigning the same
 * PowerPoint input to two or more scenes. Linking is based on stable source
 * IDs, not scene names, positions, or copies of the original slide deck.
 *
 * This also repairs older saved projects and scenes where an instructor added
 * the PowerPoint *after* embedding an initially empty slides scene. The first
 * real deck layer supplies the initial page; subsequent navigation uses the
 * PowerPoint source as the project's canonical playhead.
 *
 * Unreused decks are left alone: Preview and Program may intentionally sit
 * on different slides in a simple, single-scene presentation. */
export function linkReusedDecks(project, shots = []) {
  const sources = new Map(project.sources.map(source => [source.id, source]));
  const scenes = new Map(project.scenes.map(scene => [scene.id, scene]));
  const shot = { sources, scenes };
  const embedded = new Set();
  const uses = new Map();
  const firstLayer = new Map();
  for (const scene of project.scenes) {
    for (const layer of scene.layers) {
      const source = sources.get(layer.source);
      if (source?.type === 'scene' && scenes.has(source.sceneId)) embedded.add(source.sceneId);
      if (source?.type !== 'powerpoint') continue;
      if (!uses.has(source.id)) uses.set(source.id, new Set());
      uses.get(source.id).add(scene.id);
      if (!firstLayer.has(source.id)) firstLayer.set(source.id, layer);
    }
  }
  const linked = new Set([...uses].filter(([, sceneIds]) => sceneIds.size > 1)
    .map(([sourceId]) => sourceId));
  for (const sceneId of embedded) {
    for (const {source} of visibleSceneLayers(shot, scenes.get(sceneId), true))
      if (source.type === 'powerpoint') linked.add(source.id);
  }
  for (const sourceId of linked) {
    const source = sources.get(sourceId);
    if (!source || source.sync) continue;
    // When enabling sharing during a class, do not unexpectedly jump an
    // already-live slide back to the slide stored in the editable scene.
    const active = shots.map(shot => shot?.scene
      ? visibleSceneLayers(shot).find(({source}) => source.id === sourceId)?.layer
      : null).find(Boolean);
    source.page = active?.page ?? firstLayer.get(sourceId)?.page ?? source.page ?? 0;
    source.sync = true;
  }
  return linked;
}

/** When a scene is reused, all decks inside it share one playhead regardless
 * of whether it is rendered full-frame, embedded, Preview, or Program. */
export function linkSceneDecks(project, sceneId) {
  const shot = { scene: project.scenes.find(scene => scene.id === sceneId),
    scenes: new Map(project.scenes.map(scene => [scene.id, scene])),
    sources: new Map(project.sources.map(source => [source.id, source])) };
  const ids = new Set();
  for (const {layer,source} of visibleSceneLayers(shot, shot.scene, true)) {
    if (source.type !== 'powerpoint') continue;
    if (!source.sync) source.page = layer.page;
    source.sync = true;
    ids.add(source.id);
  }
  syncLinkedDecks(project);
  return ids;
}

/** Synchronize old separate layer slide numbers and on-air snapshots without
 * altering unrelated decks that intentionally have independent Preview/Program. */
export function syncLinkedDecks(project, shots = []) {
  // Reconcile newly reused decks on every scene change/navigation. This is
  // inexpensive for a 100-scene project and prevents late-imported PowerPoints
  // from silently remaining independent in previously embedded studios.
  linkReusedDecks(project, shots);
  const states = new Map(project.sources.filter(source =>
    source.type === 'powerpoint' && source.sync).map(source => [source.id,source.page]));
  if (!states.size) return;
  const allScenes = new Set(project.scenes);
  for (const shot of shots) {
    if (!shot) continue;
    allScenes.add(shot.scene);
    for (const scene of shot.scenes?.values() ?? []) allScenes.add(scene);
    for (const source of shot.sources?.values() ?? []) if (states.has(source.id))
      { source.sync = true; source.page = states.get(source.id); }
  }
  for (const scene of allScenes) for (const layer of scene?.layers ?? [])
    if (states.has(layer.source)) layer.page = states.get(layer.source);
}

export function assetIds(project) {
  return [...new Set([...project.sources.map(s => s.asset), ...project.scenes.map(s => s.backdrop),
    ...project.overlays.map(o => o.asset), ...(project.importedMasks ?? []).map(mask => mask.id)].filter(Boolean))];
}

export function transitionProgress(start, duration, now) {
  const progress = duration ? clamp((now - start) / duration, 0, 1) : 1;
  return { progress, eased: progress * progress * (3 - 2 * progress) };
}

export function audioWeights(incoming, outgoing, progress) {
  const weights = new Map();
  if (outgoing) for (const layer of outgoing.layers) if (layer.visible) weights.set(layer.source, 1 - progress);
  if (incoming) for (const layer of incoming.layers) {
    if (layer.visible) weights.set(layer.source, Math.min(1, (weights.get(layer.source) ?? 0) + progress));
  }
  return weights;
}
