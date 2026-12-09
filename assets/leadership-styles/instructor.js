import { assessmentLink, classNameLimit, normalizeClass } from './content.js';
import { reportRequest } from './report-client.js?v=2';
import { visualSummary } from './report-visuals.js';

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
let selectedClass = null;
let reportData = null;
let requestVersion=0;
let pendingRefresh=null;
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

function classDeleteButton(item,c,remove){
 const b=document.createElement('button');b.type='button';b.textContent='Delete class';b.setAttribute('aria-label','Delete class '+c.name);
 b.style.cssText='display:block;width:auto;margin:6px 0 12px auto;padding:6px 12px;background:#991b1b;color:white;border:1px solid #991b1b;border-radius:6px;font-weight:600;cursor:pointer;';
 b.disabled=deletingClasses.has(c.id);b.onclick=()=>remove(c);item.append(b);
}
const deletingClasses=new Set();
async function deleteClass(c){
 if(deletingClasses.has(c.id)||!confirm('Delete class "'+c.name+'"? Its QR link will stop collecting feedback, and the saved report will be removed. Export any needed results first.'))return;
 deletingClasses.add(c.id);renderSavedClasses(selectedClass);
 try{
  await reportRequest('delete',{id:c.id,name:c.name});
  try{localStorage.removeItem(storagePrefix+c.id)}catch{}
  classes=classes.filter(x=>x.id!==c.id);
  if(selectedClass?.id===c.id){selectedClass=null;requestVersion++;reportData=null;pendingRefresh=null;document.body.classList.remove('class-report-presenting');share.hidden=true;byId('class-report').hidden=true;if(classes.length)showShare(classes[0],false);}
  byId('storage-message').textContent='Class deleted: '+c.name;
 }catch(e){byId('storage-message').textContent='Unable to delete class: '+e.message}
 finally{deletingClasses.delete(c.id);renderSavedClasses(selectedClass);}
}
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
    date.textContent = Number.isNaN(created.getTime()) ? classroom.id.slice(0, 8) : `${dateFormat.format(created)} · ${classroom.count===undefined?'not yet synced':classroom.count+' responses'}`;
    button.append(name, date);
    button.addEventListener('click', () => showShare(classroom));
    item.append(button);
    classDeleteButton(item,classroom,deleteClass);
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
  selectedClass=classroom;
  void loadReport(classroom,true);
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
classForm.addEventListener('submit', async event => {
  event.preventDefault();
  const name = className.value.trim();
  if (!name) {
    className.setCustomValidity('Enter a class name.');
    className.reportValidity();
    return;
  }

  let classroom = { id: crypto.randomUUID(), name, created: Date.now() };
  const button=byId('create-class');button.disabled=true;
  try{const result=await reportRequest('register',classroom);classroom={...result.classroom,count:0};}catch(error){byId('storage-message').textContent=error.message+' No class link was created. Please try again.';button.disabled=false;return;}
  button.disabled=false;
  const message = byId('storage-message');
  try {
    localStorage.setItem(storagePrefix + classroom.id, JSON.stringify(classroom));
    classes = [{...classroom},...classes.filter(c=>c.id!==classroom.id)];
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
const styleIds=['transformational','transactional','servant','laissezFaire'];
const styleNames=['Transformational','Transactional','Servant','Laissez-faire'];
function el(tag,value,parent){const node=document.createElement(tag);node.textContent=value;parent.append(node);return node;}
function renderVisuals(data){
 const summary=visualSummary(data);
 const average=byId('report-average-chart'),distribution=byId('report-distribution-chart'),legend=byId('report-distribution-legend');
 average.replaceChildren();distribution.replaceChildren();legend.replaceChildren();
 byId('report-visual-empty').hidden=summary.count>0;
 byId('report-charts').hidden=summary.count===0;
 byId('report-discussion').hidden=summary.count===0;
 if(!summary.count)return;
 for(const s of summary.averages){
   const row=el('div','',average);row.className='visual-average-row';row.dataset.style=s.id;
   const heading=el('div','',row);heading.className='visual-bar-label';
   el('strong',s.label,heading);el('span',s.score===null?'—':s.score.toFixed(2)+' / 5',heading);
   const track=el('div','',row);track.className='visual-bar-track';track.setAttribute('aria-hidden','true');
   const bar=el('div','',track);bar.className='visual-bar';bar.style.width=s.width+'%';
 }
 for(const c of summary.categories){
   if(c.count){
     const segment=el('div','',distribution);segment.dataset.style=c.id;segment.className='visual-segment';segment.style.flexGrow=String(c.count);
     if(c.percent>=9)el('span',String(c.count),segment);
   }
   const row=el('div','',legend);row.className='visual-legend-row';row.dataset.style=c.id;
   el('span','',row).className='visual-swatch';
   el('span',c.label,row);el('strong',c.count+' ('+Math.round(c.percent)+'%)',row);
 }
}
function renderReport(data){
 reportData=data;
 renderVisuals(data);
 byId('report-present').disabled=!data.count;byId('report-print').disabled=!data.count;
 byId('report-title').textContent=data.classroom.name+' · Class report';
 byId('report-count').textContent=String(data.count);
 byId('report-provisional').textContent=String(data.provisional);
 byId('report-summary').textContent=data.count?'Class averages include all submissions, including provisional results. Leading-style counts exclude provisional responses.':'No completed assessments received yet.';
 const averages=byId('report-averages');averages.replaceChildren();
 styleIds.forEach((id,i)=>{
   const row=el('div','',averages);row.className='report-average';
   el('strong',styleNames[i],row);
   el('span',data.means[id]===null?'—':data.means[id].toFixed(2)+' / 5',row);
   el('small',data.leaders[id]+' highest score',row);
 });
 byId('report-ties').textContent='Tied highest scores (non-provisional): '+data.tied;
 const tbody=byId('report-rows');tbody.replaceChildren();
 data.responses.forEach((r,i)=>{
   const tr=el('tr','',tbody);
   el('td','Participant '+String(i+1).padStart(2,'0')+' · '+r.participant.slice(0,8),tr);
   styleIds.forEach(id=>el('td',r.scores[id].toFixed(2),tr));
   el('td',r.provisional?'Provisional':r.caution?'Review suggested':'No caution',tr);
   el('td',new Date(r.submitted).toLocaleString(),tr);
 });
 byId('report-export').disabled=!data.count;
 byId('report-status').textContent='Live · last successful update '+new Date().toLocaleTimeString();
}
async function loadReport(classroom,reset=false){
 if(!classroom)return;
 if(reset){
   requestVersion++;reportData=null;pendingRefresh=null;byId('class-report').hidden=false;byId('report-title').textContent=classroom.name+' · Class report';
   for(const id of ['report-export','report-present','report-print'])byId(id).disabled=true;
   for(const id of ['report-charts','report-discussion','report-visual-empty'])byId(id).hidden=true;
   byId('report-count').textContent='—';byId('report-provisional').textContent='—';byId('report-rows').replaceChildren();byId('report-averages').replaceChildren();byId('report-summary').textContent='';byId('report-ties').textContent='';
 }
 if(pendingRefresh)return pendingRefresh;
 const generation=requestVersion;
 byId('report-status').textContent=reportData?'Syncing · displaying last confirmed report…':'Loading class report…';
 const task=(async()=>{
  try{
   // Legacy locally saved classes may not have been registered; normal polling only reads.
   let result;
   try{result=await reportRequest('report',{id:classroom.id});}
   catch(error){if(error.status!==404||!reset)throw error;await reportRequest('register',classroom);result=await reportRequest('report',{id:classroom.id});}
   if(generation!==requestVersion)return;
   const existing=classes.find(c=>c.id===classroom.id);if(existing)existing.count=result.count;
   renderSavedClasses(classroom);renderReport(result);
  }catch(error){if(generation===requestVersion)byId('report-status').textContent='Disconnected / update failed: '+error.message+(reportData?' · Last confirmed count retained.':'')+' · Retrying automatically.';}
 })();
 pendingRefresh=task;
 try{await task;}finally{if(pendingRefresh===task)pendingRefresh=null;}
}
async function loadClasses(){
 try{
   const result=await reportRequest('list');
   const deleted=new Set(result.deletedIds||[]);
   for(const id of deleted)try{localStorage.removeItem(storagePrefix+id)}catch{}
   const merged=new Map(classes.filter(c=>!deleted.has(c.id)).map(c=>[c.id,c]));
   for(const c of result.classes)merged.set(c.id,c);
   classes=[...merged.values()].sort((a,b)=>b.created-a.created);
   if(selectedClass&&deleted.has(selectedClass.id)){selectedClass=null;requestVersion++;reportData=null;pendingRefresh=null;share.hidden=true;byId('class-report').hidden=true;}
   renderSavedClasses(selectedClass);
   if(!selectedClass&&classes.length)showShare(classes[0],false);
 }catch(error){byId('storage-message').textContent=error.message+' Saved local links are still available.';}
}
byId('report-refresh').addEventListener('click',()=>{if(selectedClass)void loadReport(selectedClass);});
setInterval(()=>{if(selectedClass&&document.visibilityState!=='hidden')void loadReport(selectedClass);},5000);
window.addEventListener('online',()=>{if(selectedClass)void loadReport(selectedClass);});
document.addEventListener('visibilitychange',()=>{if(selectedClass&&document.visibilityState==='visible')void loadReport(selectedClass);});
byId('report-export').addEventListener('click',()=>{
 if(!reportData)return;
 const rows=[['Anonymous ID',...styleNames,'Response quality','Submitted UTC'],...reportData.responses.map(r=>[r.participant,...styleIds.map(id=>r.scores[id].toFixed(2)),r.provisional?'Provisional':r.caution?'Review suggested':'No caution',r.submitted])];
 const quote=v=>'"'+String(v).replaceAll('"','""')+'"';
 const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='leadership-class-'+reportData.classroom.id.slice(0,8)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
function setPresentation(active){
 document.body.classList.toggle('class-report-presenting',active);
 byId('report-present').setAttribute('aria-pressed',String(active));
 byId('report-present').textContent=active?'Exit class feedback view':'Present class feedback';
 if(active)byId('report-title').scrollIntoView({block:'start'});
}
byId('report-present').addEventListener('click',()=>setPresentation(!document.body.classList.contains('class-report-presenting')));
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&document.body.classList.contains('class-report-presenting'))setPresentation(false);});
byId('report-print').addEventListener('click',()=>{if(!reportData)return;document.body.classList.add('print-class-feedback');try{window.print();}finally{document.body.classList.remove('print-class-feedback');}});
void loadClasses();
byId('create-class').disabled = false;
if (classes.length) showShare(classes[0], false);
