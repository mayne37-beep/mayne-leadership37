import { assessmentLink, classNameLimit, normalizeClass } from './content.js';

const byId = id => document.getElementById(id);
const storagePrefix = 'mayne.leadershipStyles.class.v1.';
const classForm = byId('class-form');
const className = byId('class-name');
const savedList = byId('class-list');
const share = byId('class-share');
const studentUrl = byId('student-url');
const copyMessage = byId('copy-message');
const qrFrame = byId('class-qr');
const downloadQr = byId('download-qr');
const printQr = byId('print-qr');

function readClasses() {
  let keys;
  try {
    keys = Object.keys(localStorage).filter(key => key.startsWith(storagePrefix));
  } catch {
    return [];
  }

  return keys.flatMap(key => {
    try {
      const entry = JSON.parse(localStorage.getItem(key));
      const classroom = normalizeClass(entry?.id, entry?.name);
      const created = Number(entry?.created);
      return classroom && Number.isFinite(created) ? [{ ...classroom, created }] : [];
    } catch {
      return [];
    }
  }).sort((first, second) => second.created - first.created);
}

let classes = readClasses();
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

function renderSavedClasses(selected) {
  savedList.replaceChildren();
  byId('saved-classes').hidden = classes.length === 0;
  for (const classroom of classes) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const name = document.createElement('strong');
    const date = document.createElement('span');
    const created = new Date(classroom.created);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(classroom.id === selected?.id));
    name.textContent = classroom.name;
    date.textContent = Number.isNaN(created.getTime()) ? classroom.id.slice(0, 8) : `${dateFormat.format(created)} · ${classroom.id.slice(0, 8)}`;
    button.append(name, date);
    button.addEventListener('click', () => showShare(classroom));
    item.append(button);
    savedList.append(item);
  }
}

function renderQr(url, classroom) {
  qrFrame.replaceChildren();
  downloadQr.hidden = true;
  printQr.hidden = true;
  try {
    const size = 450;
    const quietZone = 44;
    const scratch = document.createElement('div');
    new window.QRCode(scratch, {
      text: url,
      width: size,
      height: size,
      colorDark: '#10243a',
      colorLight: '#ffffff',
      correctLevel: window.QRCode.CorrectLevel.M,
    });

    const image = document.createElement('canvas');
    image.width = size + 2 * quietZone;
    image.height = image.width;
    const paint = image.getContext('2d');
    paint.fillStyle = '#ffffff';
    paint.fillRect(0, 0, image.width, image.height);
    paint.drawImage(scratch.querySelector('canvas'), quietZone, quietZone);

    const png = image.toDataURL('image/png');
    const preview = document.createElement('img');
    preview.alt = `Student assessment QR code for ${classroom.name}`;
    preview.src = png;
    preview.width = image.width;
    preview.height = image.height;
    qrFrame.append(preview);
    downloadQr.href = png;
    downloadQr.download = `leadership-styles-qr-${classroom.id.slice(0, 8)}.png`;
    downloadQr.hidden = false;
    printQr.hidden = false;
  } catch {
    qrFrame.textContent = 'QR code unavailable in this browser. Share the student link below.';
  }
}

function showShare(classroom, focus = true) {
  const url = assessmentLink(window.location.origin, classroom);
  const title = byId('share-title');
  title.textContent = classroom.name;
  studentUrl.value = url;
  byId('open-student').href = url;
  byId('print-link').textContent = url;
  copyMessage.textContent = '';
  renderQr(url, classroom);
  renderSavedClasses(classroom);
  share.hidden = false;
  if (focus) title.focus();
}

className.maxLength = classNameLimit;
className.addEventListener('input', () => className.setCustomValidity(''));
classForm.addEventListener('submit', event => {
  event.preventDefault();
  const name = className.value.trim();
  if (!name) {
    className.setCustomValidity('Enter a class name.');
    className.reportValidity();
    return;
  }

  const classroom = { id: crypto.randomUUID(), name, created: Date.now() };
  const message = byId('storage-message');
  try {
    localStorage.setItem(storagePrefix + classroom.id, JSON.stringify(classroom));
    classes = readClasses();
    message.textContent = '';
  } catch {
    classes = [classroom, ...classes];
    message.textContent = 'This browser could not save the class. Copy the link or download the QR code before closing this page.';
  }
  classForm.reset();
  showShare(classroom);
});

byId('copy-link').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(studentUrl.value);
    copyMessage.textContent = 'Class link copied.';
  } catch {
    studentUrl.focus();
    studentUrl.select();
    copyMessage.textContent = 'Use your browser’s Copy command to copy the selected link.';
  }
});
printQr.addEventListener('click', () => window.print());
byId('create-class').disabled = false;
if (classes.length) showShare(classes[0], false);
