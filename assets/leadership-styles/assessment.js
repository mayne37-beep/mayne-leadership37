import { isResponse, normalizeClass, responseOptions, scoreAssessment, statements, styles } from './content.js';

const byId = id => document.getElementById(id);
const classParams = new URLSearchParams(window.location.search);
const classroom = normalizeClass(classParams.get('class'), classParams.get('name'));
const storageKey = `mayne.leadershipStyles.session.v1.${classroom?.id ?? 'individual'}`;
const pageSize = 4;
const lastPage = Math.ceil(statements.length / pageSize) - 1;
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
progress.max = statements.length;

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey)) ?? {};
  } catch {
    return {};
  }
}

const saved = readSession();
let answers = statements.map((_, index) => isResponse(saved.answers?.[index]) ? saved.answers[index] : null);
let page = Number.isInteger(saved.page) && saved.page >= 0 && saved.page <= lastPage ? saved.page : 0;
let view = 'intro';

function saveSession() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ answers, page, view }));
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
  const answered = answers.filter(isResponse).length;
  byId('answered-count').textContent = `${answered} of ${statements.length} answered`;
  progress.value = answered;
}

function renderQuestions() {
  const first = page * pageSize;
  const end = Math.min(first + pageSize, statements.length);
  byId('question-range').textContent = `Statements ${first + 1}–${end} of ${statements.length}`;
  previous.textContent = page === 0 ? 'Back to start' : 'Back';
  next.textContent = page === lastPage ? 'View my results' : 'Continue';
  answerError.textContent = '';
  list.replaceChildren();
  updateProgress();

  statements.slice(first, end).forEach(([, statement], offset) => {
    const index = first + offset;
    const question = append(list, 'fieldset', '', 'question');
    const legend = append(question, 'legend');
    append(legend, 'span', `${index + 1}.`, 'question-number');
    append(legend, 'span', statement);
    const choices = append(question, 'div', '', 'choices');

    responseOptions.forEach((text, offset) => {
      const value = offset + 1;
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
      append(option, 'strong', String(value));
      append(option, 'span', text, 'choice-word');
    });
  });
}

const formatNames = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

function renderResults(scores) {
  const top = scores.filter(({ average }) => average === scores[0].average);
  const allEqual = top.length === scores.length;
  byId('top-score-label').textContent = top.length === 1 ? 'Most frequently reported' : 'Tied for highest frequency';
  byId('top-score-styles').textContent = allEqual ? 'All four styles scored equally' : formatNames.format(top.map(({ id }) => styles[id].name));
  byId('top-score-note').textContent = allEqual
    ? 'Look for a recent situation where you leaned more on one style. What did the team need from you?'
    : 'Think of a recent example. Which of these behaviors helped your team, and when might a different approach have helped?';

  const scoreList = byId('score-list');
  const detailGrid = byId('detail-grid');
  scoreList.replaceChildren();
  detailGrid.replaceChildren();

  for (const { id, average } of scores) {
    const style = styles[id];
    const row = append(scoreList, 'li', '', 'score-row');
    row.dataset.style = id;
    const heading = append(row, 'div', '', 'score-heading');
    append(heading, 'span', style.name);
    append(heading, 'strong', `${average.toFixed(1)} / 5`);
    const bar = append(row, 'div', '', 'score-track');
    bar.setAttribute('aria-hidden', 'true');
    append(bar, 'span').style.width = `${(average - 1) * 25}%`;

    const card = append(detailGrid, 'article', '', 'detail-card');
    card.dataset.style = id;
    append(card, 'h3', style.name);
    append(card, 'p', style.summary, 'style-summary');
    const sections = append(card, 'dl', '', 'detail-sections');
    for (const [title, text] of [
      ['Strengths', style.strengths],
      ['Limitations to watch', style.limitations],
      ['Developmental focus', style.development],
    ]) {
      const section = append(sections, 'div');
      append(section, 'dt', title);
      append(section, 'dd', text);
    }
  }
}

function show(nextView, focus = true) {
  if (nextView === 'results') {
    const scores = scoreAssessment(answers);
    if (!scores) return;
    renderResults(scores);
  }

  view = nextView;
  for (const [name, [section]] of Object.entries(views)) section.hidden = name !== view;
  byId('resources').hidden = view === 'questions';
  byId('resources-link').hidden = view === 'questions';
  if (view === 'questions') renderQuestions();
  if (view === 'intro') start.textContent = answers.some(isResponse) ? 'Resume assessment' : 'Start assessment';
  if (focus) {
    const [section, heading] = views[view];
    section.scrollIntoView({ block: 'start' });
    heading.focus({ preventScroll: true });
  }
  saveSession();
}

byId('assessment-form').addEventListener('submit', event => {
  event.preventDefault();
  const first = page * pageSize;
  const missing = answers.slice(first, first + pageSize).findIndex(value => !isResponse(value));
  if (missing !== -1) {
    answerError.textContent = `Choose a rating for statement ${first + missing + 1} to continue.`;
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

  const firstUnanswered = answers.findIndex(value => !isResponse(value));
  if (firstUnanswered >= 0) {
    page = Math.floor(firstUnanswered / pageSize);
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
  answers = statements.map(() => null);
  page = 0;
  show('questions');
});

fillOverview();
start.disabled = false;
if (saved.view === 'results' && scoreAssessment(answers)) {
  show('results', false);
} else {
  show(saved.view === 'questions' ? 'questions' : 'intro', false);
}
