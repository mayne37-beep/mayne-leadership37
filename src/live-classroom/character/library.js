import { isCustomCharacterId } from './preferences.js';

const databaseName = 'mayne-character-library';
const storeName = 'characters';
const listeners = new Set();
let snapshot = { status: 'loading', characters: [] };
let reading;
let channel;

async function access(mode, action) {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const request = action(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

function send(status, characters) {
  snapshot = { status, characters };
  for (const listener of listeners) listener();
  return snapshot;
}

async function refresh() {
  try {
    const records = await access('readonly', store => store.getAll());
    const old = new Map(snapshot.characters.map(character => [character.id, character]));
    const cast = records.sort((a, b) => b.created - a.created).map(({ image, ...record }) => {
      const previous = old.get(record.id);
      old.delete(record.id);
      if (previous) return previous;
      const url = URL.createObjectURL(image);
      return { ...record, group: 'custom', src: url, thumb: url };
    });
    for (const character of old.values()) URL.revokeObjectURL(character.src);
    return send('ready', cast);
  } catch {
    return send('unavailable', snapshot.characters);
  }
}

export const characterLibrarySnapshot = () => snapshot;

export function loadCharacterLibrary() {
  if (snapshot.status === 'ready') return Promise.resolve(snapshot);
  reading ??= refresh().finally(() => { reading = null; });
  return reading;
}

export function subscribeCharacterLibrary(listener) {
  listeners.add(listener);
  if (!channel && typeof BroadcastChannel === 'function') {
    channel = new BroadcastChannel(databaseName);
    channel.onmessage = () => void refresh();
  }
  return () => listeners.delete(listener);
}

export async function saveCustomCharacter({ name, role, image, rig }) {
  const id = 'custom-' + crypto.randomUUID();
  const record = { id, name, role, image, rig, created: Date.now() };
  await access('readwrite', store => store.add(record));
  await refresh();
  channel?.postMessage('changed');
  return id;
}

export async function deleteCustomCharacter(id) {
  if (!isCustomCharacterId(id)) throw new Error('Choose a character from My Characters.');
  await access('readwrite', store => store.delete(id));
  const deleted = snapshot.characters.find(character => character.id === id);
  if (deleted) URL.revokeObjectURL(deleted.src);
  send(snapshot.status, snapshot.characters.filter(character => character.id !== id));
  channel?.postMessage('changed');
}
