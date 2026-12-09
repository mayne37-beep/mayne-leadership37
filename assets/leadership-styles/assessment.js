import { isResponse, normalizeClass, responseOptions, scoreAssessment, statements, scenarios, questions, optionOrder, questionPages, styles } from './content.js?v=4';
import { reportRequest } from './report-client.js?v=2';
import { submitWithRetry } from '../class-assessment-retry.js?v=1';

const byId = id => document.getElementById(id);
const classParams = new URLSearchParams(window.location.search);
const classroom = normalizeClass(classParams.get('class'), classParams.get('name'));
const storageKey = `mayne.leadershipStyles.session.v3.${classroom?.id ?? 'individual'}`;
const pages = questionPages(4);
const lastPage = pages.length - 1;
const views = {
  intro: [byId('intro'), byId('assessment-title')],
  questions: [byId('questions'), byId('question-heading')],
  results: [byId('results'), byId('results-heading')],
};
const list = byId('question-list');
const answerError = byId('answer-error');
const previous = byId('previous-questions');
const next = byId('next-questions');
const start = byId('start-assessment');
const progress = byId('assessment-progress');
progress.max = questions.length;

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey)) ?? {};
  } catch {
    return {};
  }
}

const saved = readSession();
let answers = questions.map((_, index) => isResponse(saved.answers?.[index], index) ? saved.answers[index] : null);
let page = Number.isInteger(saved.page) && saved.page >= 0 && saved.page <= lastPage ? saved.page : 0;
let view = 'intro';
const makeOrder = () => {
  const values = [1,2,3,4];
  for (let i=values.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
};
let order = Array.isArray(saved.order) && saved.order.length===4 && [1,2,3,4].every(v=>saved.order.includes(v)) ? saved.order : makeOrder();
let startedAt = Number.isFinite(saved.startedAt) ? saved.startedAt : null;
let completedAt = Number.isFinite(saved.completedAt) ? saved.completedAt : null;
let participant = typeof saved.participant==='string' ? saved.participant : null;
let lastSaved = typeof saved.lastSaved==='string' ? saved.lastSaved : '';
let reporting = false;
let receiptVersion = saved.receiptVersion===2?2:0;

function saveSession() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ answers, page, view, order, startedAt, completedAt, participant, lastSaved, receiptVersion }));
  } catch {
    // The assessment still works in memory when browser storage is unavailable.
  }
}

function append(parent, tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  parent.append(element);
  return element;
}

function fillOverview() {
  for (const name of document.querySelectorAll('[data-class-name]')) {
    name.textContent = classroom?.name ?? '';
    name.hidden = !classroom;
  }

  for (const [id, style] of Object.entries(styles)) {
    const card = append(byId('style-grid'), 'article', '', 'style-card');
    card.dataset.style = id;
    append(card, 'h3', style.name);
    append(card, 'p', style.summary);

    const resource = append(byId('resource-grid'), 'article', '', 'resource-card');
    resource.dataset.style = id;
    append(resource, 'h3', style.name);
    const links = append(resource, 'ul', '', 'resource-links');
    for (const { title, source, url } of style.resources) {
      const item = append(links, 'li');
      const link = append(item, 'a', title);
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      append(item, 'small', source);
    }
  }

  responseOptions.forEach((label, index) => {
    const item = append(byId('scale-legend'), 'li');
    append(item, 'strong', String(index + 1));
    append(item, 'span', label);
  });
}

function updateProgress() {
  const answered = answers.filter((value,index)=>isResponse(value,index)).length;
  byId('answered-count').textContent = `${answered} of ${questions.length} answered`;
  progress.value = answered;
}

function renderQuestions() {
  const [first,end] = pages[page];
  byId('question-range').textContent = `Questions ${first + 1}–${end} of ${questions.length}`;
  previous.textContent = page === 0 ? 'Back to start' : 'Back';
  next.textContent = page === lastPage ? (classroom?'Submit & view my results':'View my results') : 'Continue';
  answerError.textContent = '';
  list.replaceChildren();
  updateProgress();

  const situational = first >= statements.length;
  byId('question-heading').textContent = situational ? 'Choose your first response' : 'Rate your leadership behaviors';
  byId('rating-instructions').textContent = situational ? 'For each workplace scenario, choose the action you would most likely take first, not what sounds ideal. More than one response may be reasonable.' : 'Think about one team or project you helped lead in the past 90 days. Rate how often you actually did each of the following.';
  byId('scale-legend').hidden = situational;
  questions.slice(first, end).forEach((item, offset) => {
    const index = first + offset;
    const question = append(list, 'fieldset', '', 'question');
    const legend = append(question, 'legend');
    append(legend, 'span', `${index + 1}.`, 'question-number');
    const scenario = index >= statements.length;
    append(legend, 'span', scenario ? item[0] : item[1]);
    const choices = append(question, 'div', '', scenario ? 'choices scenario-choices' : 'choices');
    const values = scenario ? optionOrder(index-statements.length, order) : [1,2,3,4,5];
    values.forEach((value, offset) => {
      const text = scenario ? item[value] : responseOptions[value-1];
      const label = append(choices, 'label', '', 'choice');
      const radio = append(label, 'input', '', 'visually-hidden');
      radio.type = 'radio';
      radio.name = `statement-${index}`;
      radio.value = value;
      radio.checked = answers[index] === value;
      radio.addEventListener('change', () => {
        answers[index] = value;
        question.removeAttribute('data-missing');
        answerError.textContent = '';
        updateProgress();
        saveSession();
      });

      const option = append(label, 'span', '', 'choice-face');
      append(option, 'strong', scenario ? String.fromCharCode(65+offset) : String(value));
      append(option, 'span', text, 'choice-word');
    });
  });
}

const formatNames = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

function renderResults({scores,flags,provisional}) {
  const ranked = scores;
  const top = ranked.filter(s=>s.score===ranked[0].score);
  const names = group => formatNames.format(group.map(({id})=>styles[id].name));
  const other = ranked.filter(s=>s.score<ranked[0].score);
  const secondary = other.filter(s=>s.score===other[0]?.score);
  const lowest = ranked.filter(s=>s.score===ranked.at(-1).score);
  byId('top-score-label').textContent = provisional ? 'Provisional leadership profile' : 'Combined leadership style profile';
  byId('top-score-styles').textContent = provisional ? 'Review responses before interpreting' : top.length===4 ? 'No distinct leading preference' : names(top);
  byId('top-score-note').textContent = provisional
    ? 'Your scores are shown below, but the response pattern limits interpretation. Review your choices before identifying a primary or secondary style.'
    : top.length===4 ? 'All four combined scores are tied. Reflect on context instead of assigning a dominant style.'
    : (top.length>1 ? 'Joint highest combined scores. ' : 'Highest combined score. ') + 'These are relative developmental indicators, not measures of leadership effectiveness.';
  byId('secondary-preference').textContent = provisional ? '' : secondary.length ? 'Next highest: '+names(secondary) : 'No distinct secondary preference.';
  byId('least-preference').textContent = provisional ? '' : lowest.length===4 ? 'No distinct lowest score.' : 'Lowest combined score: '+names(lowest);
  const quality = byId('quality-list');
  quality.replaceChildren();
  byId('quality-heading').textContent = flags.length ? 'Review your response pattern' : 'No response-pattern cautions detected';
  for(const flag of flags) append(quality,'li',flag);
  byId('quality-note').textContent = flags.length ? 'These are prompts for reflection, not proof of inaccurate answers. You can review your choices before interpreting your profile.' : 'These basic checks do not establish accuracy, reliability or validity.';
  const scoreList = byId('score-list');
  const detailGrid = byId('detail-grid');
  scoreList.replaceChildren();
  detailGrid.replaceChildren();

  for (const { id, score } of scores) {
    const style = styles[id];
    const row = append(scoreList, 'li', '', 'score-row');
    row.dataset.style = id;
    const heading = append(row, 'div', '', 'score-heading');
    append(heading, 'span', style.name);
    append(heading, 'strong', `${score.toFixed(2)} / 5`);
    const bar = append(row, 'div', '', 'score-track');
    bar.setAttribute('aria-hidden', 'true');
    append(bar, 'span').style.width = `${(score - 1) * 25}%`;

    const card = append(detailGrid, 'article', '', 'detail-card');
    card.dataset.style = id;
    append(card, 'h3', style.name);
    append(card, 'p', style.summary, 'style-summary');
    const sections = append(card, 'dl', '', 'detail-sections');
    for (const [title, text] of [
      ['Strengths', style.strengths],
      ['Limitations to watch', style.limitations],
      ['Developmental focus', style.development],
      ['When to use or watch', ({transformational:'Useful when a team needs shared purpose, innovation or commitment to change.',transactional:'Useful when standards, deadlines or clear accountability are especially important.',servant:'Useful when trust, skill development or removing barriers is the priority.',laissezFaire:'Watch for delayed decisions or absent support. Intentional delegation with clear authority and check-ins is not the same as laissez-faire avoidance.'})[id]],
    ]) {
      const section = append(sections, 'div');
      append(section, 'dt', title);
      append(section, 'dd', text);
    }
  }
}

function participantId(){
 if(participant)return participant;
 const key='mayne.leadershipStyles.participant.'+classroom.id;
 try{participant=localStorage.getItem(key)||crypto.randomUUID();localStorage.setItem(key,participant);}
 catch{participant=crypto.randomUUID();}
 return participant;
}
async function shareReport(){
 if(!classroom||reporting||!scoreAssessment(answers))return;
 const status=byId('class-report-status'),button=byId('submit-class-report'),panel=byId('class-report-panel');
 const snapshot=answers.slice(),fingerprint=JSON.stringify(snapshot);
 const current=()=>JSON.stringify(answers)===fingerprint;
 const mark=(state,message)=>{panel.dataset.delivery=state;status.textContent=message;};
 if(receiptVersion===2&&lastSaved===fingerprint){mark('confirmed','✓ Submission confirmed — your instructor has received your anonymous results.');button.hidden=true;return;}
 reporting=true;button.hidden=false;button.disabled=true;
 const payload={id:classroom.id,participant:participantId(),answers:snapshot,order:order.slice(),elapsed:startedAt===null?undefined:completedAt-startedAt};
 saveSession();
 try{
   await submitWithRetry(()=>reportRequest('submit',payload),{stillCurrent:current,onAttempt:(n,total)=>mark('pending','Sending your class results ('+n+'/'+total+'). Keep this page open until receipt is confirmed.')});
   if(current()){lastSaved=fingerprint;receiptVersion=2;saveSession();mark('confirmed','✓ Submission confirmed — your instructor has received your anonymous results.');button.hidden=true;}
 }catch(error){if(current()){mark('failed','Not received by your instructor yet. '+error.message+' Select Retry sharing before closing this page.');button.hidden=false;button.textContent='Retry sharing';}}
 finally{reporting=false;button.disabled=false;if(!current()&&view==='results')void shareReport();}
}
function show(nextView, focus = true) {
  if (nextView === 'results') {
    if (completedAt===null) completedAt=Date.now();
    const scores = scoreAssessment(answers, {order, elapsed:startedAt===null?undefined:completedAt-startedAt});
    if (!scores) return;
    renderResults(scores);
    if(classroom){byId('class-report-panel').hidden=false;void shareReport();}
  }

  if (nextView==='questions' && startedAt===null) startedAt=Date.now();
  view = nextView;
  for (const [name, [section]] of Object.entries(views)) section.hidden = name !== view;
  byId('resources').hidden = view === 'questions';
  byId('resources-link').hidden = view === 'questions';
  if (view === 'questions') renderQuestions();
  if (view === 'intro') start.textContent = answers.some((value,index)=>isResponse(value,index)) ? 'Resume assessment' : 'Start assessment';
  if (focus) {
    const [section, heading] = views[view];
    section.scrollIntoView({ block: 'start' });
    heading.focus({ preventScroll: true });
  }
  saveSession();
}

byId('assessment-form').addEventListener('submit', event => {
  event.preventDefault();
  const [first,end] = pages[page];
  const missing = answers.slice(first, end).findIndex((value,i) => !isResponse(value,first+i));
  if (missing !== -1) {
    answerError.textContent = `Choose a response for question ${first + missing + 1} to continue.`;
    const question = list.children[missing];
    question.setAttribute('data-missing', '');
    question.querySelector('input').focus();
    return;
  }

  if (page < lastPage) {
    page += 1;
    show('questions');
    return;
  }

  const firstUnanswered = answers.findIndex((value,i) => !isResponse(value,i));
  if (firstUnanswered >= 0) {
    page = pages.findIndex(([start,end]) => firstUnanswered >= start && firstUnanswered < end);
    show('questions');
    return;
  }
  show('results');
});

previous.addEventListener('click', () => {
  if (page === 0) {
    show('intro');
    return;
  }
  page -= 1;
  show('questions');
});
start.addEventListener('click', () => show('questions'));
byId('print-results').addEventListener('click', () => window.print());
byId('retake-assessment').addEventListener('click', () => {
  answers = questions.map(() => null);
  order = makeOrder();
  startedAt = null;
  completedAt = null;
  lastSaved = '';
  receiptVersion = 0;
  page = 0;
  show('questions');
});

byId('review-responses').addEventListener('click',()=>{ page=0; completedAt=null; show('questions'); });

byId('submit-class-report').addEventListener('click',shareReport);
window.addEventListener('online',()=>{if(view==='results')void shareReport();});
byId('class-privacy').hidden=!classroom;
fillOverview();
start.disabled = false;
if (saved.view === 'results' && scoreAssessment(answers)) {
  show('results', false);
} else {
  show(saved.view === 'questions' ? 'questions' : 'intro', false);
}
