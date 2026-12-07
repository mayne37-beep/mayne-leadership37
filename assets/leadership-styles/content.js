export const styles = {
  transformational: {
    name: 'Transformational',
    summary: 'Build commitment to a shared purpose and help people reimagine what is possible.',
    strengths: 'You can connect routine work to a purpose people care about and create momentum for change. Inviting new ideas helps the team see options it might otherwise miss.',
    limitations: 'An ambitious vision can outpace the team’s time, resources, or readiness. If priorities keep shifting, people may struggle to tell what matters most this week.',
    development: 'Choose one idea you want the team to try. Agree on a two-week test, give it an owner, and ask the team what evidence would justify continuing.',
    resources: [
      {
        title: 'Transformational, Visionary, and Charismatic Leadership',
        source: 'OpenStax · Organizational Behavior',
        url: 'https://openstax.org/books/organizational-behavior/pages/12-8-transformational-visionary-and-charismatic-leadership',
      },
    ],
  },
  transactional: {
    name: 'Transactional',
    summary: 'Set clear expectations and connect recognition or corrective feedback to performance.',
    strengths: 'You can make standards, responsibilities, and consequences predictable. Tying recognition to agreed results can help people see what good performance looks like.',
    limitations: 'People may focus narrowly on what gets measured or rewarded. A heavy emphasis on correction can make it harder for them to raise emerging problems or try a new approach.',
    development: 'Pick one recurring assignment. Agree on what good work looks like, schedule a short check-in, and give specific feedback about the behavior and its impact.',
    resources: [
      {
        title: 'Give feedback with Situation–Behavior–Impact',
        source: 'Center for Creative Leadership · Practice guide',
        url: 'https://www.ccl.org/wp-content/uploads/2024/12/leadership-models-for-development-by-center-for-creative-leadership-ccl.pdf#page=27',
      },
    ],
  },
  servant: {
    name: 'Servant',
    summary: 'Listen to people, remove barriers, and make their growth part of the work.',
    strengths: 'You can build trust by listening, giving others a voice, and making their development a priority. Removing barriers helps people build confidence and capacity.',
    limitations: 'Stepping in too quickly can take ownership away from the person you want to help. Trying to meet every need can also delay a difficult decision or obscure a performance standard.',
    development: 'At your next check-in, ask what the person wants to handle and what support they need from you. Agree on one action each and a time to follow up.',
    resources: [
      {
        title: 'What Is Servant Leadership?',
        source: 'Robert K. Greenleaf Center for Servant Leadership',
        url: 'https://greenleaf.org/what-is-servant-leadership/',
      },
    ],
  },
  laissezFaire: {
    name: 'Laissez-faire',
    summary: 'Take a hands-off approach that can leave people without direction or timely support.',
    strengths: 'Stepping back can give experienced team members room to use their judgment when they have clear authority and access to support. Their initiative is a strength you can build on.',
    limitations: 'Waiting too long to make a decision, resolve a dispute, or offer feedback can leave people guessing. A new team or high-stakes assignment may need you to be more present.',
    development: 'Before handing off an assignment, agree on who decides, what boundaries apply, when to check in, and what should be escalated. Keep the first check-in and respond promptly when needed.',
    resources: [
      {
        title: 'The harmful side of absent leaders',
        source: 'Cambridge University Press · Research article',
        url: 'https://www.cambridge.org/core/journals/journal-of-management-and-organization/article/harmful-side-of-absent-leaders-multifactor-leadership-and-employees-jobstressrelated-presenteeism/BE5FCA764F1E447ECBE522051E7F5E05',
      },
      {
        title: 'The Delegation Cycle',
        source: 'Center for Creative Leadership · Practice guide',
        url: 'https://www.ccl.org/wp-content/uploads/2024/12/leadership-models-for-development-by-center-for-creative-leadership-ccl.pdf#page=38',
      },
    ],
  },
};

export const statements = [
  ['transformational', 'I connect the team’s work to a larger purpose.'],
  ['servant', 'I ask people what is getting in their way before I suggest a solution.'],
  ['transactional', 'I explain how I will judge whether an assignment meets the standard.'],
  ['laissezFaire', 'I wait for the team to resolve a decision even when I am the person expected to make it.'],
  ['laissezFaire', 'I step back before the team knows when to bring a problem to me.'],
  ['transactional', 'I recognize people for meeting the specific expectations we agreed on.'],
  ['transformational', 'I describe what success could look like after a meaningful change.'],
  ['servant', 'I remove barriers that team members cannot readily remove themselves.'],
  ['transactional', 'I check progress against agreed milestones.'],
  ['laissezFaire', 'I let unresolved disagreements continue after the team needs my help.'],
  ['servant', 'I offer assignments that help people build skills they want to develop.'],
  ['transformational', 'I invite the team to question assumptions behind the way we work.'],
  ['servant', 'I seek input from people who will be affected and are often left out of the discussion.'],
  ['transformational', 'I model the behavior I ask the team to adopt during a change.'],
  ['laissezFaire', 'I leave people to work out who has authority after I hand off a task.'],
  ['transactional', 'I address missed expectations by referring to the agreed standard.'],
  ['transformational', 'I invite people to help shape a better way of working when our current approach falls short.'],
  ['transactional', 'I tell people what recognition follows when they achieve an agreed result.'],
  ['laissezFaire', 'I let requests for my feedback sit while the team waits to move forward.'],
  ['servant', 'I follow up to find out whether the support I offered helped the person become more independent.'],
];

export const responseOptions = ['Never', 'Rarely', 'Sometimes', 'Often', 'Almost always'];

export function isResponse(value) {
  return Number.isInteger(value) && value >= 1 && value <= responseOptions.length;
}

export function scoreAssessment(answers) {
  if (answers.length !== statements.length || !statements.every((_, index) => isResponse(answers[index]))) {
    return null;
  }

  return Object.keys(styles).map(id => {
    const ratings = answers.filter((_, index) => statements[index][0] === id);
    const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
    return { id, average };
  }).sort((first, second) => second.average - first.average);
}

export const classNameLimit = 48;

export function normalizeClass(id, name) {
  if (typeof id !== 'string' || typeof name !== 'string') return null;

  const trimmedName = name.trim();
  const validId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id);
  if (!validId || !trimmedName || trimmedName.length > classNameLimit) return null;

  return { id: id.toLowerCase(), name: trimmedName };
}

export function assessmentLink(origin, classroom) {
  const url = new URL('/leadership-styles.html', origin);
  url.search = new URLSearchParams({ class: classroom.id, name: classroom.name }).toString();
  return url.href;
}
