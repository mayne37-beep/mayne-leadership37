import { characterMasks } from '../character-mask/characters.js';

export const MAX_IMPORTED_MASKS = 32;
export const portraitMasks = Object.freeze({
  avery: {
    name: 'Avery · Project Lead', path: '/assets/mayne-studio/masks/avery.webp',
    fit: { x: .5042, y: .6203, width: .5304, height: .6411,
      leftEye: [.3752, .5011, .1110], rightEye: [.6271, .5021, .1118], mouth: [.5040, .7604, .2279] },
  },
  mateo: {
    name: 'Mateo · New Team Member', path: '/assets/mayne-studio/masks/mateo.webp',
    fit: { x: .5070, y: .6332, width: .5021, height: .6300,
      leftEye: [.3946, .5079, .1072], rightEye: [.6147, .5067, .1034], mouth: [.5098, .7621, .1997] },
  },
  priya: {
    name: 'Priya · Stakeholder', path: '/assets/mayne-studio/masks/priya.webp',
    fit: { x: .5140, y: .6207, width: .5145, height: .6181,
      leftEye: [.3981, .5039, .1114], rightEye: [.6234, .5045, .1132], mouth: [.5161, .7482, .2007] },
  },
});

export const studioMasks = Object.freeze({ ...characterMasks,
  ...Object.fromEntries(Object.entries(portraitMasks).map(([id, mask]) => [id, mask.name])),
});

export const studioMaskId = (id, imported = []) => typeof id === 'string' &&
  (Object.hasOwn(studioMasks, id) || imported.some(mask => mask.id === id)) ? id : '';

export const defaultMaskFit = Object.freeze({ x: .5, y: .60, width: .74, height: .77 });
const within = (value, min, max = 1) => typeof value === 'number' && value >= min && value <= max;

export function maskFit(value) {
  if (!value || !within(value.x, .15, .85) || !within(value.y, .15, .88) ||
      !within(value.width, .22) || !within(value.height, .25)) return defaultMaskFit;
  const fit = { x: value.x, y: value.y, width: value.width, height: value.height };
  for (const key of ['leftEye', 'rightEye', 'mouth']) {
    const point = value[key];
    if (Array.isArray(point) && point.length === 3 && within(point[0], .07, .93) &&
        within(point[1], .12, .92) && within(point[2], .025, .50)) fit[key] = [...point];
  }
  return fit;
}
