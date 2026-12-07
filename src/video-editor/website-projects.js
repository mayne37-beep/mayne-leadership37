import { createClient } from '@supabase/supabase-js';
import { AUTH_KEY, AUTH_URL } from '../lms/model.js';
import { collectProject, readSnapshot } from './project-files.js';

const TABLE = 'mayne_video_projects';
const BUCKET = 'mayne-video-projects';
const CHUNK_BYTES = 4 * 1024 * 1024;
const SUMMARY = 'id,name,revision,updated_at';
const CONFLICT = 'This project changed on another computer. Open its latest website version or download a backup of your current edits.';

function checked(result) {
  if (!result.error) return result.data;
  if (result.status === 401) throw new Error('Your sign-in expired. Sign in again to use website projects.');
  if (result.error.code === '42501' || result.status === 403) throw new Error('Sign in with your Mayne Learning instructor account.');
  throw new Error('The site could not access your video projects. Try again.');
}

function conflict() {
  return new Error(CONFLICT);
}

function storageError(error, action) {
  const status = Number(error.statusCode ?? error.status);
  if (status === 401 || status === 403) throw new Error('Sign in with your Mayne Learning instructor account to ' + action + ' this project.');
  if (status === 413 || /quota|size limit|storage limit/i.test(error.message)) {
    throw new Error('The site ran out of space for this upload. You can download a project backup.');
  }
  throw new Error('The site could not ' + action + ' this source file. Try again.');
}

function partPath(userId, projectId, assetId, part) {
  return [userId, projectId, assetId, String(part)].join('/');
}

function duplicate(error) {
  return Number(error.statusCode ?? error.status) === 409 || /^duplicate$/i.test(error.error ?? error.code ?? error.statusCode ?? '') ||
    /^(?:the )?resource already exists\.?$/i.test(error.message);
}

export function openVideoWebsiteProjects(client = createClient(AUTH_URL, AUTH_KEY, {
  auth: { storageKey: 'mayne-lms-auth', detectSessionInUrl: false },
  db: { timeout: 30000 },
})) {
  const table = () => client.from(TABLE);
  const storage = () => client.storage.from(BUCKET);
  const owned = (query, userId, id) => query.eq('user_id', userId).eq('id', id);
  const record = (userId, id, fields = SUMMARY) => owned(table().select(fields), userId, id).maybeSingle();

  async function account() {
    const { data, error } = await client.auth.getSession();
    if (error || !data.session?.user) return null;
    const { id, email } = data.session.user;
    const instructor = checked(await client.from('ml360_admins').select('user_id').eq('user_id', id).maybeSingle());
    return { id, email, instructor: Boolean(instructor) };
  }

  async function uploadAsset(userId, projectId, asset, blob, progress) {
    for (let offset = 0, part = 0; offset < blob.size; offset += CHUNK_BYTES, part++) {
      const chunk = blob.slice(offset, offset + CHUNK_BYTES, 'application/octet-stream');
      const { error } = await storage().upload(partPath(userId, projectId, asset.id, part), chunk, { upsert: false });
      if (error && !duplicate(error)) storageError(error, 'save');
      progress(chunk.size);
    }
  }

  async function openAsset(userId, projectId, asset, progress) {
    const parts = [];
    for (let offset = 0, part = 0; offset < asset.size; offset += CHUNK_BYTES, part++) {
      const { data, error } = await storage().download(partPath(userId, projectId, asset.id, part));
      if (error) storageError(error, 'open');
      if (data?.size !== Math.min(CHUNK_BYTES, asset.size - offset)) {
        throw new Error('The site returned an incomplete copy of ' + asset.name + '.');
      }
      parts.push(data);
      progress(data.size);
    }
    return new Blob(parts, { type: asset.mime });
  }

  return {
    account,
    async signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      return account();
    },
    async signOut() {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw new Error('The site could not sign you out. Try again.');
    },
    async list(userId) {
      return checked(await table().select(SUMMARY).eq('user_id', userId)
        .order('updated_at', { ascending: false }).limit(500));
    },
    async save(userId, project, load, progress) {
      const site = project.site?.owner === userId ? project.site : null;
      const id = site?.id ?? project.id;
      const previous = checked(await record(userId, id, SUMMARY + ',snapshot'));
      if ((previous?.revision ?? null) !== (site?.revision ?? null)) throw conflict();
      const previousAssets = new Set(previous ? readSnapshot(previous.snapshot).media.map(asset => asset.id) : []);
      const { snapshot, blobs } = await collectProject(project, load, userId);
      const fresh = snapshot.project.media.filter(asset => !previousAssets.has(asset.id));
      const total = fresh.reduce((size, asset) => size + asset.size, 0);
      let uploaded = 0;
      progress(0, total);
      for (const asset of fresh) await uploadAsset(userId, id, asset, blobs.get(asset.id), bytes => {
        uploaded += bytes;
        progress(uploaded, total);
      });

      const revision = crypto.randomUUID();
      const values = { name: snapshot.project.name, revision, snapshot };
      const saved = previous
        ? await owned(table().update(values), userId, id).eq('revision', previous.revision).select(SUMMARY).maybeSingle()
        : await table().insert({ ...values, user_id: userId, id }).select(SUMMARY).single();
      if (saved.data && !saved.error) return { id, owner: userId, revision };
      // Check whether the commit succeeded before a connection interruption.
      const latest = await record(userId, id);
      if (latest.data?.revision === revision) return { id, owner: userId, revision };
      if (latest.data || !saved.error) throw conflict();
      checked(saved);
    },
    async open(userId, id, progress) {
      const saved = checked(await record(userId, id, SUMMARY + ',snapshot'));
      if (!saved) throw new Error('This website project is no longer available.');
      const project = readSnapshot(saved.snapshot);
      const blobs = new Map();
      const total = project.media.reduce((size, asset) => size + asset.size, 0);
      let downloaded = 0;
      progress(0, total);
      for (const asset of project.media) blobs.set(asset.id, await openAsset(userId, id, asset, bytes => {
        downloaded += bytes;
        progress(downloaded, total);
      }));
      return { project, blobs, site: { id, owner: userId, revision: saved.revision } };
    },
  };
}
