let opening;

function database() {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    const request = indexedDB.open('mayne-video-editor', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('projects', { keyPath: 'id' });
      request.result.createObjectStore('media');
      request.result.createObjectStore('recordings', { keyPath: 'id' });
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); opening = null; };
      resolve(db);
    };
  }).catch(error => {
    opening = null;
    throw error;
  });
  return opening;
}

async function read(store, key) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const table = db.transaction(store).objectStore(store);
    const request = key === undefined ? table.getAll() : table.get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const listProjects = async () => (await read('projects')).sort((a, b) => b.updated - a.updated);
export const loadMedia = id => read('media', id);
export const loadRecording = id => read('recordings', id);

export async function saveProject(project, expectedRevision, blobs = [], recordingId) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['projects', 'media', 'recordings'], 'readwrite');
    const projects = transaction.objectStore('projects');
    const request = projects.get(project.id);
    const revision = expectedRevision + 1;
    let failure;
    request.onsuccess = () => {
      if ((request.result?.revision ?? 0) !== expectedRevision) {
        failure = new Error('This project changed in another tab. Reopen it to load the latest saved version.');
        transaction.abort();
        return;
      }
      if (recordingId) {
        const recordings = transaction.objectStore('recordings');
        const pending = recordings.get(recordingId);
        pending.onsuccess = () => {
          if (!pending.result) {
            failure = new Error('This recording was already added to a project in another tab.');
            transaction.abort();
            return;
          }
          recordings.delete(recordingId);
        };
      }
      for (const { id, blob } of blobs) transaction.objectStore('media').put(blob, id);
      projects.put({ id: project.id, project, revision, updated: Date.now() });
    };
    transaction.oncomplete = () => resolve(revision);
    transaction.onabort = () => reject(failure || transaction.error || new Error('Project storage was interrupted.'));
  });
}

export async function stageRecording(blob, name) {
  const db = await database();
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('recordings', 'readwrite');
    const store = transaction.objectStore('recordings');
    const now = Date.now();
    const cursor = store.openCursor();
    cursor.onsuccess = () => {
      const item = cursor.result;
      if (!item) return;
      if (item.value.created < now - 86400000) item.delete();
      item.continue();
    };
    store.put({ id, blob, name, created: now });
    transaction.oncomplete = () => resolve(id);
    transaction.onabort = () => reject(transaction.error || new Error('Recording handoff was interrupted.'));
  });
}
