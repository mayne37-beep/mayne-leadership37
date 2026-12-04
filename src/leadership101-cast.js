const assetRoot = '/assets/leadership-101/';
const normalizeName = value => String(value || '').trim().toLowerCase();

export function isScenarioSpeaker(name) {
 const normalized = normalizeName(name);
 return !!normalized && normalized !== 'narrator' && normalized !== 'live classroom update';
}

function sheet(file, cell, columns = 3, rows = 3) {
 return {file, columns, rows, column: cell % columns, row: Math.floor(cell / columns)};
}

function atlas(group, cell) {
 return sheet(`${assetRoot}scenario-cast/portraits-${group}.webp`, cell);
}

function lab(cell) {
 return sheet(assetRoot + 'conversation-lab-cast.webp', cell, 3, 2);
}

function neutral(pack, name) {
 return {file: `${assetRoot}${pack}/portraits/${name}-neutral.webp`};
}

const deadline = name => neutral('deadline-team', name);
const crossroads = name => neutral('conflict-crossroads', name);

// Each lookup uses the scenario ID and the complete authored character name.
const portraits = {
 'l101-01': {
  'Jordan Mitchell': lab(1),
  'Taylor Brooks': lab(0),
  'Supervisor Rivera': lab(5),
  'Morgan Ellis': crossroads('morgan'),
  'Elena Cruz': atlas('a', 0),
  'Marcus Bell': atlas('a', 1),
  'Priya Nair': atlas('a', 2)
 },
 'l101-02': {
  'Malik Thompson': deadline('malik'),
  'Hannah Lee': deadline('hannah'),
  'Nora Patel': deadline('nora'),
  'Cameron Brooks': deadline('cameron')
 },
 'l101-03': {
  'Sofia Martinez': crossroads('sofia'),
  'Daniel Park': crossroads('daniel'),
  'Rae Johnson': crossroads('rae'),
  'Morgan Ellis': crossroads('morgan')
 },
 'l101-04': {
  'Aisha Okafor': atlas('a', 3),
  'Grant Cooper': atlas('a', 4),
  'Naomi Rivera': atlas('a', 5),
  'Oscar Chen': atlas('a', 6)
 },
 'l101-05': {
  'Amira Hassan': atlas('a', 7),
  'Wei Chen': atlas('a', 8),
  'Robert King': atlas('b', 0),
  'Tessa Brooks': atlas('b', 1)
 },
 'l101-06': {
  'Andre Lewis': atlas('b', 2),
  'Dev Patel': atlas('b', 3),
  'Nina Foster': atlas('b', 4),
  'Olivia Reed': atlas('b', 5)
 },
 'l101-07': {
  'Angela Ortiz': atlas('b', 6),
  'Kai Nguyen': atlas('b', 7),
  'Leah Brooks': atlas('b', 8),
  'Omar Hassan': atlas('c', 0)
 },
 'l101-08': {
  'Evelyn Shaw': atlas('c', 1),
  'Fatima Noor': atlas('c', 2),
  'Taylor Morgan': atlas('c', 3),
  'Vince Hart': atlas('c', 4)
 },
 'l101-09': {
  'Ben Wallace': atlas('c', 5),
  'Grace Kim': atlas('c', 6),
  'Nadia Roberts': atlas('c', 7),
  'Omar Haddad': atlas('c', 8)
 }
};

const portraitIndex = new Map(Object.entries(portraits).map(([scenarioId, cast]) => [
 scenarioId, new Map(Object.entries(cast).map(([name, portrait]) => [normalizeName(name), portrait]))
]));

export function scenarioPortrait(scenarioId, speaker) {
 return portraitIndex.get(scenarioId)?.get(normalizeName(speaker));
}

export function scenarioPeople(payload) {
 const people = new Map();
 const add = (name, role = '') => {
  const key = normalizeName(name);
  if (isScenarioSpeaker(name) && !people.has(key)) people.set(key, {name, role});
 };
 for (const character of payload?.characters || []) add(character.name, character.role);
 for (const moment of payload?.moments || []) add(moment.trainee);
 for (const node of Object.values(payload?.story?.nodes || {})) add(node.speaker, node.role);
 return Array.from(people.values());
}

export function openingScenarioSpeaker(payload) {
 const first = payload?.story?.nodes?.[payload.story.start]?.speaker;
 return [first, payload?.moments?.[0]?.trainee, payload?.characters?.[0]?.name].find(isScenarioSpeaker);
}
