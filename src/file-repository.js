import { createClient } from '@supabase/supabase-js';
import { AUTH_URL, AUTH_KEY } from './lms/model.js';

// All file-listing and download privileges are checked by a server-side
// Supabase Edge Function. Its service key never reaches the browser.
const auth = createClient(AUTH_URL, AUTH_KEY, {
  auth: { storageKey: 'mayne-lms-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
const ENDPOINT = AUTH_URL + '/functions/v1/mayne-file-repository';
const BUCKET = 'mayne-file-repository';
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
function errorMessage(error) {
  const detail = String(error?.message || error || 'An unexpected problem occurred.');
  if (/storage.*(limit|size)|exceed|too large|413|payload/i.test(detail)) {
    return 'The file exceeds the current cloud storage size limit. Try a smaller file or increase the storage plan limit.';
  }
  if (/401|403|unauthoriz|instructor repository/i.test(detail)) return 'Sign in with an authorized Mayne Learning instructor account.';
  return detail;
}
function bytes(n) {
  const v = Number(n || 0);
  if (!Number.isFinite(v)) return 'Size unknown';
  if (v < 1024) return v + ' B';
  const unit = Math.min(4, Math.floor(Math.log(v) / Math.log(1024)));
  return (v / 1024 ** unit).toFixed(unit > 1 ? 1 : 0) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][unit];
}
const stamp = (s) => s ? new Date(s).toLocaleDateString(undefined, { year:'numeric', month:'short', day:'numeric' }) : '';
function fileKind(file) {
  const n = String(file.file_name || '').toLowerCase();
  const mime = String(file.mime_type || '').toLowerCase();
  if (/\.html?$/.test(n)) return 'html';
  if (mime.startsWith('video/') || /\.(mp4|mov|avi|webm|mkv|m4v)$/.test(n)) return 'video';
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/.test(n)) return 'image';
  if (/\.(docx?|pdf|pptx?|xlsx?|txt|rtf|odt|ods|odp|csv)$/.test(n) || /application\/pdf/.test(mime)) return 'document';
  return 'other';
}
const kindIcon = (kind) => ({ video: '▶', document: '▤', html: '⌘', image: '▧', other: '▣' }[kind] || '▣');
function setBusy(value) {
  busy = value;
  for (const name of ['repo-upload-btn', 'repo-refresh', 'repo-signout']) el(name).disabled = value;
}
function updatePending() {
  el('repo-pending').textContent = pendingFiles.length
    ? pendingFiles.length + ' selected · ' + bytes(pendingFiles.reduce((n, f) => n + f.size, 0)) + ' total'
    : 'No files selected';
}
function button(label, cls, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls || '';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}
function render() {
  const folders = [...new Set(files.map(f => f.folder_name || 'General'))].sort((a,b) => a.localeCompare(b));
  const filter = el('repo-folder-filter');
  const selected = filter.value;
  filter.replaceChildren();
  const all = document.createElement('option');
  all.value = '';
  all.textContent = 'All folders';
  filter.append(all);
  for (const name of folders) {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    filter.append(opt);
  }
  filter.value = folders.includes(selected) ? selected : '';
  const term = el('repo-search').value.trim().toLocaleLowerCase();
  const folder = filter.value;
  const kind = el('repo-type-filter').value;
  const visible = files.filter(f => (!term || f.file_name.toLocaleLowerCase().includes(term))
    && (!folder || f.folder_name === folder) && (!kind || fileKind(f) === kind));
  el('repo-count').textContent = files.length + ' file' + (files.length===1?'':'s') + ' stored';
  listEl.replaceChildren();
  if (!visible.length) {
    const p = document.createElement('p');
    p.className = 'repo-muted';
    p.textContent = files.length ? 'No files match these filters.' : 'No files yet. Upload your first file above.';
    listEl.append(p);
    return;
  }
  for (const f of visible) {
    const row = document.createElement('div');
    row.className = 'repo-row';
    const ico = document.createElement('span');
    ico.className = 'repo-file-icon';
    ico.textContent = kindIcon(fileKind(f));
    ico.setAttribute('aria-hidden','true');
    const info = document.createElement('div');
    info.className = 'repo-file-main';
    const filename = document.createElement('div');
    filename.className = 'repo-file-name';
    filename.textContent = f.file_name;
    const meta = document.createElement('div');
    meta.className = 'repo-file-meta';
    meta.textContent = (f.folder_name || 'General') + ' · ' + bytes(f.size_bytes) + ' · ' + stamp(f.created_at);
    info.append(filename,meta);
    const actions = document.createElement('div');
    actions.className = 'repo-row-actions';
    actions.append(button('Download','primary',()=>downloadFile(f)),button('Delete','danger',()=>deleteFile(f)));
    row.append(ico,info,actions);
    listEl.append(row);
  }
}
async function call(action, payload = {}) {
  const { data: session, error: sessionError } = await auth.auth.getSession();
  if (sessionError || !session.session) throw Error('Your sign-in expired. Sign in again.');
  const response = await fetch(ENDPOINT, {
    method:'POST',
    headers: { 'Content-Type':'application/json', 'apikey':AUTH_KEY, 'Authorization':'Bearer ' + session.session.access_token },
    body:JSON.stringify({action,...payload}),
  });
  let data;
  try { data = await response.json(); } catch { throw Error('File service is temporarily unavailable.'); }
  if (!response.ok) throw Error(data.error || 'The file service returned an error (' + response.status + ').');
  return data;
}
async function refresh() {
  if (!currentUser) return;
  try {
    const data = await call('list');
    files = data.files || [];
    render();
  } catch (error) {
    files = [];
    render();
    status(errorMessage(error),true);
  }
}
async function upload() {
  if (!currentUser || busy) return;
  if (!pendingFiles.length) return status('Choose one or more files first.',true);
  const folder = uploadFolder.value.trim().replace(/\s+/g,' ').slice(0,60) || 'General';
  const chosen = [...pendingFiles];
  setBusy(true);
  let completed = 0;
  const failed = [];
  try {
    for (let index = 0; index < chosen.length; index++) {
      const file = chosen[index];
      status('Uploading ' + (index + 1) + ' of ' + chosen.length + ': ' + file.name);
      try {
        const permission = await call('upload-permission',{name:file.name,folder,size:file.size});
        const { error } = await auth.storage.from(BUCKET)
          .uploadToSignedUrl(permission.path, permission.token, file, {
            contentType:file.type || 'application/octet-stream',
            cacheControl:'3600',
          });
        if (error) throw error;
        completed++;
      } catch (error) { failed.push(file.name + ': ' + errorMessage(error)); }
    }
    pendingFiles = [];
    uploadInput.value = '';
    updatePending();
    await refresh();
    status(completed + ' file' + (completed === 1 ? '' : 's') + ' uploaded. ' +
      (failed.length ? failed.length + ' failed: ' + failed.join(' | ') : 'You can now sign in from another computer to download.'),
      failed.length > 0);
  } catch (error) { status(errorMessage(error),true); }
  finally { setBusy(false); }
}
async function downloadFile(file) {
  try {
    status('Preparing your download…');
    const { url } = await call('download',{path:file.storage_path});
    // Server signs a short-lived download-only URL. Files are always downloaded
    // as attachments, including HTML, so uploaded scripts are never executed here.
    const link = document.createElement('a');
    link.href = url;
    link.rel = 'noopener';
    link.download = file.file_name;
    document.body.append(link);
    link.click();
    link.remove();
    status('Download requested: '+file.file_name);
  } catch (error) { status(errorMessage(error),true); }
}
async function deleteFile(file) {
  if (!window.confirm('Permanently delete "' + file.file_name + '" from your repository?')) return;
  try {
    await call('delete',{path:file.storage_path});
    await refresh();
    status('Deleted: ' + file.file_name);
  } catch (error) { status(errorMessage(error),true); }
}
async function updateAccount() {
  const {data,error} = await auth.auth.getUser();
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
  } else if (changed) {
    status('');
    await refresh();
  }
}
el('repo-login-form').addEventListener('submit',async event => {
  event.preventDefault();
  const submit = event.currentTarget.querySelector('button[type=submit]');
  submit.disabled = true;
  status('Signing in…');
  try {
    const {error} = await auth.auth.signInWithPassword({
      email:el('repo-email').value.trim(),
      password:el('repo-password').value,
    });
    if (error) throw error;
    el('repo-password').value = '';
    await updateAccount();
  } catch (error) { status(errorMessage(error),true); }
  finally { submit.disabled=false; }
});
el('repo-signout').addEventListener('click',async()=>{
  const {error} = await auth.auth.signOut({scope:'local'});
  if (error) return status(errorMessage(error),true);
  await updateAccount();
  status('Signed out.');
});
uploadInput.addEventListener('change',()=>{
  pendingFiles = Array.from(uploadInput.files || []);
  updatePending();
});
for (const type of ['dragenter','dragover']) drop.addEventListener(type,event=>{
  event.preventDefault();
  drop.classList.add('dragging');
});
for (const type of ['dragleave','drop']) drop.addEventListener(type,event=>{
  event.preventDefault();
  drop.classList.remove('dragging');
});
drop.addEventListener('drop',event=>{
  pendingFiles = Array.from(event.dataTransfer?.files || []);
  updatePending();
});
el('repo-upload-btn').addEventListener('click',upload);
el('repo-refresh').addEventListener('click',refresh);
el('repo-search').addEventListener('input',render);
el('repo-folder-filter').addEventListener('change',render);
el('repo-type-filter').addEventListener('change',render);
auth.auth.onAuthStateChange(()=>{setTimeout(()=>{void updateAccount();},0);});
void updateAccount();
