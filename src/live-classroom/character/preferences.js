import { characters, scenes } from './catalog.js';

const key = 'mayne-live-classroom-character-studio';
const limit = (value, min, max, fallback) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
export const voices = [
  { id: 'natural', name: 'Natural', semitones: 0, robot: 0 },
  { id: 'warm', name: 'Warm', semitones: -3, robot: 0 },
  { id: 'deep', name: 'Deep', semitones: -6, robot: 0 },
  { id: 'bright', name: 'Bright', semitones: 4, robot: 0 },
  { id: 'robot', name: 'Robot', semitones: -2, robot: .72 },
];

export const findCharacter = id => characters.find(character => character.id === id) ?? characters.find(character => character.id === 'maya-puppet');
export const findScene = key => scenes.find(scene => scene.key === key) ?? scenes[0];
export const findVoice = id => voices.find(voice => voice.id === id) ?? voices[0];

export function normalizeCharacterPreferences(value) {
  const center = value?.center;
  const keys = ['x', 'y', 'width', 'roll', 'yaw', 'pitch'];
  return {
    character: findCharacter(value?.character).id,
    alternate: characters.some(item => item.id === value?.alternate) ? value.alternate : '',
    scene: value?.scene === 'custom' ? 'custom' : findScene(value?.scene).key,
    voice: findVoice(value?.voice).id,
    hands: value?.hands !== false,
    mirror: value?.mirror !== false,
    strength: limit(value?.strength, .6, 1.5, 1),
    framing: limit(value?.framing, .83, 1.24, 1),
    center: center && keys.every(k => Number.isFinite(center[k]) && Math.abs(center[k]) <= 4) && center.width > .02
      ? Object.fromEntries(keys.map(k => [k, center[k]])) : null,
  };
}

export function loadCharacterPreferences() {
  try { return normalizeCharacterPreferences(JSON.parse(localStorage.getItem(key))); }
  catch { return normalizeCharacterPreferences(); }
}

export function saveCharacterPreferences(value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
