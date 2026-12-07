import { download } from '../mayne-studio/output.js';
import { backupName, buildBackup, collectProject, localCopy, readBackup } from './project-files.js';
import { listProjects, loadMedia, saveProject } from './store.js';

const $ = id => document.getElementById(id);

function renderList(container, records, title, open, empty) {
  container.replaceChildren();
  if (!records.length) {
    container.textContent = empty;
    return;
  }
  for (const record of records) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'control';
    button.textContent = title(record);
    const updated = new Date(record.updated ?? record.updated_at);
    const date = document.createElement('time');
    date.dateTime = updated.toISOString();
    date.textContent = updated.toLocaleDateString();
    button.append(date);
    button.onclick = () => open(record);
    container.append(button);
  }
}

export function setupProjectLibrary({ current, pending, openProject, connectWebsite, setBusy, notice, stopPreview }) {
  const dialog = $('projects-dialog');
  let site;
  let user;
  let working = false;
  let saveUponSignIn = false;

  function showStatus(message = '', error = false) {
    const status = $('project-menu-status');
    status.textContent = message;
    status.dataset.error = error;
  }

  async function run(work) {
    if (working) return;
    working = true;
    setBusy(true);
    for (const button of dialog.querySelectorAll('button, input')) button.disabled = true;
    try { await work(); }
    catch (error) {
      const message = error.name === 'QuotaExceededError'
        ? 'This browser ran out of space while restoring the project.' : error.message;
      if (dialog.open) showStatus(message, true);
      else notice(message, true);
    } finally {
      working = false;
      setBusy(false);
      for (const button of dialog.querySelectorAll('button, input')) button.disabled = false;
      $('save-website-project').disabled = !user?.instructor;
    }
  }

  function showTab(onSite) {
    $('projects-list').hidden = onSite;
    $('website-projects').hidden = !onSite;
    $('device-project-tab').setAttribute('aria-pressed', String(!onSite));
    $('site-project-tab').setAttribute('aria-pressed', String(onSite));
    showStatus();
  }

  async function loadLocal() {
    const records = await listProjects();
    renderList($('projects-list'), records, record => record.project.name, record => {
      if (working) return;
      dialog.close();
      openProject(record);
      notice();
    }, 'Projects appear here after you import media or make an edit.');
  }

  async function loadSiteList() {
    const list = $('website-project-list');
    if (!user?.instructor) { list.replaceChildren(); return; }
    const projects = await site.list(user.id);
    renderList(list, projects, record => record.name, record => run(async () => {
      await pending();
      await restore(await site.open(user.id, record.id, progress('Opening website project')), 'Website project opened.');
    }), 'Your projects will appear here after you use Save to site.');
  }

  function showAccount() {
    $('website-login').hidden = Boolean(user);
    $('website-signed-in').hidden = !user;
    $('website-user').textContent = user?.email ?? '';
    $('save-website-project').disabled = working || !user?.instructor;
    if (user && !user.instructor) showStatus('Website saving is available with a Mayne Learning instructor account.', true);
  }

  function progress(action) {
    return (done, total) => showStatus(total ? action + ' · ' + Math.floor(done / total * 100) + '%' : action + '…');
  }

  async function restore(archive, message) {
    const { project, files } = localCopy(archive.project, archive.blobs, archive.site);
    const revision = await saveProject(project, 0, files);
    dialog.close();
    openProject({ project, revision });
    notice(message);
  }

  async function saveToSite() {
    showStatus('Preparing source media…');
    const link = await site.save(user.id, current(), loadMedia, progress('Saving to site'));
    try { await connectWebsite(link); }
    catch {
      showStatus('Saved to site. You can reopen it from On the site.');
      return;
    }
    showStatus('Project and source media saved to the site.');
    notice('Project saved to the site.');
    await loadSiteList().catch(() => {});
  }

  async function openWebsite(saveIntent) {
    showTab(true);
    saveUponSignIn = saveIntent;
    showStatus('Opening website projects…');
    if (!site) {
      const { openVideoWebsiteProjects } = await import('./website-projects.js');
      site = openVideoWebsiteProjects();
    }
    user = await site.account();
    showStatus();
    showAccount();
    if (user?.instructor && saveUponSignIn) {
      saveUponSignIn = false;
      await saveToSite();
    } else if (user?.instructor) await loadSiteList();
  }

  function show(onSite = false) {
    if (working) return;
    stopPreview();
    showTab(onSite);
    dialog.showModal();
    run(async () => {
      if (onSite) await openWebsite(true);
      else { await pending(); await loadLocal(); }
    });
  }

  $('device-project-tab').onclick = () => run(async () => {
    showTab(false);
    saveUponSignIn = false;
    await pending();
    await loadLocal();
  });
  $('site-project-tab').onclick = () => run(() => openWebsite(false));
  $('website-login').onsubmit = event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    event.currentTarget.reset();
    run(async () => {
      showStatus('Signing in…');
      user = await site.signIn(fields.get('email'), fields.get('password'));
      showStatus();
      showAccount();
      if (user?.instructor && saveUponSignIn) {
        saveUponSignIn = false;
        await saveToSite();
      } else if (user?.instructor) await loadSiteList();
    });
  };
  $('website-sign-out').onclick = () => run(async () => {
    await site.signOut();
    user = null;
    $('website-project-list').replaceChildren();
    showAccount();
    showStatus('Signed out.');
  });
  $('save-website-project').onclick = () => run(saveToSite);
  $('download-project-backup').onclick = () => run(async () => {
    showStatus('Preparing the project backup…');
    const project = current();
    const archive = await collectProject(project, loadMedia);
    download(buildBackup(archive), backupName(project.name));
    showStatus('Backup downloaded with your project and source media.');
  });
  $('open-project-backup').onclick = () => $('project-backup-file').click();
  $('project-backup-file').onchange = event => {
    const [file] = event.currentTarget.files;
    event.currentTarget.value = '';
    if (!file) return;
    run(async () => {
      showStatus('Opening the project backup…');
      await pending();
      await restore(await readBackup(file), 'Project backup opened.');
    });
  };
  dialog.oncancel = event => { if (working) event.preventDefault(); };

  return show;
}
