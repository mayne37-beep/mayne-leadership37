import { createClient } from '@supabase/supabase-js';
import { AUTH_URL, AUTH_KEY } from './lms/model.js';

// The shared website PIN is NOT authorization to view cloud files.
// This page also requires an individual Supabase login and server-enforced RLS.
const cloud = createClient(AUTH_URL, AUTH_KEY, {
  auth: { storageKey: 'mayne-lms-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
const BUCKET = 'mayne-file-repository';
const TABLE = 'mayne_repository_files';
const el = (id) => document.getElementById(id);
const loginPanel = el('repo-login');
const appPanel = el('repo-app');
const listEl = el('repo-list');
const uploadInput = el('repo-upload-input');
const uploadFolder = el('repo-upload-folder');
const drop = el('repo-drop');
let currentUser = null;
let files = [];
let pendingFiles = [];
let busy = false;

function status(message, error = false) {
  const target = el('repo-status');
  target.hidden = !message;
  target.classList.toggle('error', error);
  target.textContent = message || '';
}
function messageFrom(error) {
  const detail = String(error?.message || error || 'An unexpected problem occurred.');
  if (/bucket not found|relation .* does not exist|could not find the table|schema cache/i.test(detail)) {
    return 'File storage is not configured yet. A site administrator must apply the File Repository database migration.';
  }
  if (/exceed|too large|payload too large|entity too large|413/i.test(detail)) {
    return 'This file exceeds the configured cloud storage upload limit. Try a smaller file or increase the storage plan limit.';
  }
  if (/row-level security|permission denied|unauthoriz|403|42501/i.test(detail)) {
    return 'This account does not have instructor repository access.';
  }
  return detail;
}
const bytes = (n) => {
  if (!Number.isFinite(Number(n))) return 'Size unknown';
  const v = Number(n);
  if (v < 1024) return v + ' B';
  const unit = Math.min(4, Math.floor(Math.log(v) / Math.log(1024)));
  return (v / 1024 ** unit).toFixed(unit > 1 ? 1 : 0) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][unit];
};
const stamp = (s) => s ? new Date(s).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';
const fileKind = (file) => {
  const n = String(file.file_name || '').toLowerCase();
  const mime = String(file.mime_type || '').toLowerCase();
  if (/\.(html?|xhtml)$/.test(n)) return 'html';
  if (mime.startsWith('video/') || /\.(mp4|mov|avi|webm|mkv|m4v)$/.test(n)) return 'video';
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/.test(n)) return 'image';
  if (/\.(docx?|pdf|pptx?|xlsx?|txt|rtf|odt|ods|odp|csv)$/.test(n) || /application\/pdf/.test(mime)) return 'document';
  return 'other';
};
const kindIcon = (kind) => ({ video: '▶', document: '▤', html: '⌘', image: '▧', other: '▣' }[kind] || '▣');
function setBusy(value) {
  busy = value;
  el('repo-upload-btn').disabled = value;
  el('repo-refresh').disabled = value;
  el('repo-signout').disabled = value;
}
function updatePending() {
  el('repo-pending').textContent = pendingFiles.length
    ? pendingFiles.length + ' selected · ' + bytes(pendingFiles.reduce((n, file) => n + file.size, 0)) + ' total'
    : 'No files selected';
}
function createButton(label, className, handler) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className || '';
  button.textContent = label;
  button.addEventListener('click', handler);
  return button;
}
function render() {
  const folders = [...new Set(files.map((file) => file.folder_name || 'General'))].sort((a, b) => a.localeCompare(b));
  const folderSelect = el('repo-folder-filter');
  const selected = folderSelect.value;
  folderSelect.replaceChildren();
  const all = document.createElement('option');
  all.value = '';
  all.textContent = 'All folders';
  folderSelect.append(all);
  folders.forEach((name) => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    folderSelect.append(opt);
  });
  folderSelect.value = folders.includes(selected) ? selected : '';

  const term = el('repo-search').value.trim().toLocaleLowerCase();
  const folder = folderSelect.value;
  const kind = el('repo-type-filter').value;
  const shown = files.filter((item) => (!term || item.file_name.toLocaleLowerCase().includes(term))
    && (!folder || (item.folder_name || 'General') === folder)
    && (!kind || fileKind(item) === kind));
  el('repo-count').textContent = files.length + ' file' + (files.length === 1 ? '' : 's') + ' stored';
  listEl.replaceChildren();
  if (!shown.length) {
    const p = document.createElement('p');
    p.className = 'repo-muted';
    p.textContent = files.length ? 'No files match these filters.' : 'No files yet. Upload your first file above.';
    listEl.append(p);
    return;
  }
  for (const item of shown) {
    const row = document.createElement('div');
    row.className = 'repo-row';
    const ico = document.createElement('span');
    ico.className = 'repo-file-icon';
    const kind = fileKind(item);
    ico.textContent = kindIcon(kind);
    ico.setAttribute('aria-hidden', 'true');
    const main = document.createElement('div');
    main.className = 'repo-file-main';
    const title = document.createElement('div');
    title.className = 'repo-file-name';
    title.textContent = item.file_name;
    const meta = document.createElement('div');
    meta.className = 'repo-file-meta';
    meta.textContent = (item.folder_name || 'General') + ' · ' + bytes(item.size_bytes) + ' · ' + stamp(item.created_at);
    main.append(title, meta);
    const actions = document.createElement('div');
    actions.className = 'repo-row-actions';
    actions.append(createButton('Download', 'primary', () => downloadFile(item)),
      createButton('Delete', 'danger', () => deleteFile(item)));
    row.append(ico, main, actions);
    listEl.append(row);
  }
}
async function refresh() {
  if (!currentUser) return;
  try {
    const { data, error } = await cloud.from(TABLE)
      .select('id,file_name,folder_name,size_bytes,mime_type,storage_path,created_at')
      .eq('owner_id', currentUser.id)
      .order('created_at', { ascending: false })
      .limit(1000);
    if (error) throw error;
    files = data || [];
    render();
  } catch (error) {
    files = [];
    render();
    status(messageFrom(error), true);
  }
}
function sanitizeName(name) {
  return String(name).replace(/[\/\\\u0000-\u001f\u007f]/g, '_').trim().slice(0, 180) || 'file';
}
async function upload() {
  if (!currentUser || busy) return;
  if (!pendingFiles.length) return status('Choose one or more files first.', true);
  const folder = uploadFolder.value.trim().replace(/\s+/g, ' ').slice(0, 60) || 'General';
  const count = pendingFiles.length;
  setBusy(true);
  let completed = 0;
  const failures = [];
  try {
    for (const file of pendingFiles) {
      if (file.name.length > 255) {
        failures.push(file.name + ': filename is too long.');
        continue;
      }
      const id = crypto.randomUUID();
      const path = currentUser.id + '/' + id + '/' + sanitizeName(file.name);
      status('Uploading ' + (completed + failures.length + 1) + ' of ' + count + ': ' + file.name);
      const { error: uploadError } = await cloud.storage.from(BUCKET).upload(path, file, {
        contentType: file.type || 'application/octet-stream',
        cacheControl: '3600',
        upsert: false,
      });
      if (uploadError) {
        failures.push(file.name + ': ' + messageFrom(uploadError));
        continue;
      }
      const { error: recordError } = await cloud.from(TABLE).insert({
        id,
        owner_id: currentUser.id,
        storage_path: path,
        file_name: file.name,
        folder_name: folder,
        size_bytes: file.size,
        mime_type: file.type || 'application/octet-stream',
      });
      if (recordError) {
        await cloud.storage.from(BUCKET).remove([path]);
        failures.push(file.name + ': ' + messageFrom(recordError));
        continue;
      }
      completed++;
    }
    pendingFiles = [];
    uploadInput.value = '';
    updatePending();
    await refresh();
    status(completed + ' file' + (completed === 1 ? '' : 's') + ' uploaded. ' +
      (failures.length ? failures.length + ' failed: ' + failures.join(' | ') : 'Open this page on another computer to download.'),
    failures.length > 0);
  } catch (error) {
    status(messageFrom(error), true);
  } finally {
    setBusy(false);
  }
}
async function downloadFile(item) {
  try {
    status('Preparing download: ' + item.file_name);
    const { data, error } = await cloud.storage.from(BUCKET).download(item.storage_path);
    if (error) throw error;
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = item.file_name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    status('Download ready: ' + item.file_name);
  } catch (error) {
    status(messageFrom(error), true);
  }
}
async function deleteFile(item) {
  if (!window.confirm('Permanently delete "' + item.file_name + '" from your repository?')) return;
  try {
    const { error: storageError } = await cloud.storage.from(BUCKET).remove([item.storage_path]);
    if (storageError) throw storageError;
    const { error: recordError } = await cloud.from(TABLE).delete()
      .eq('id', item.id).eq('owner_id', currentUser.id);
    if (recordError) throw recordError;
    await refresh();
    status('Deleted: ' + item.file_name);
  } catch (error) {
    status(messageFrom(error), true);
  }
}
async function updateAccount() {
  const { data, error } = await cloud.auth.getUser();
  const user = error ? null : data.user;
  const changed = user?.id !== currentUser?.id;
  currentUser = user;
  loginPanel.hidden = !!user;
  appPanel.hidden = !user;
  el('repo-account').textContent = user ? 'Signed in as ' + (user.email || 'instructor') : '';
  if (!user) {
    files = [];
    pendingFiles = [];
    updatePending();
    if (error && error.code !== 'session_not_found') status('Sign in to reach your files.');
  } else if (changed) {
    status('');
    await refresh();
  }
}
el('repo-login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('button[type=submit]');
  submit.disabled = true;
  status('Signing in…');
  try {
    const { error } = await cloud.auth.signInWithPassword({
      email: el('repo-email').value.trim(),
      password: el('repo-password').value,
    });
    if (error) throw error;
    el('repo-password').value = '';
    await updateAccount();
  } catch (error) {
    status(messageFrom(error), true);
  } finally {
    submit.disabled = false;
  }
});
el('repo-signout').addEventListener('click', async () => {
  const { error } = await cloud.auth.signOut({ scope: 'local' });
  if (error) return status(messageFrom(error), true);
  await updateAccount();
  status('Signed out.');
});
uploadInput.addEventListener('change', () => {
  pendingFiles = Array.from(uploadInput.files || []);
  updatePending();
});
for (const eventName of ['dragenter', 'dragover']) {
  drop.addEventListener(eventName, (event) => {
    event.preventDefault();
    drop.classList.add('dragging');
  });
}
for (const eventName of ['dragleave', 'drop']) {
  drop.addEventListener(eventName, (event) => {
    event.preventDefault();
    drop.classList.remove('dragging');
  });
}
drop.addEventListener('drop', (event) => {
  pendingFiles = Array.from(event.dataTransfer?.files || []);
  updatePending();
});
el('repo-upload-btn').addEventListener('click', upload);
el('repo-refresh').addEventListener('click', refresh);
el('repo-search').addEventListener('input', render);
el('repo-type-filter').addEventListener('change', render);
el('repo-folder-filter').addEventListener('change', render);
cloud.auth.onAuthStateChange(() => { setTimeout(() => { void updateAccount(); }, 0); });
void updateAccount();
