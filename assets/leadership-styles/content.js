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
  [
    "transformational",
    "I connect the team's work to a shared purpose.",
    false,
    "t1"
  ],
  [
    "servant",
    "I ask people what is getting in their way before suggesting a solution.",
    false,
    "s1"
  ],
  [
    "transactional",
    "I explain how I will judge whether an assignment meets the standard.",
    false,
    "r1"
  ],
  [
    "laissezFaire",
    "I wait for others to make a decision even when I am expected to make it.",
    false,
    "l1"
  ],
  [
    "transactional",
    "I recognize people for meeting specific agreed expectations.",
    false,
    "r2"
  ],
  [
    "transformational",
    "I focus on immediate tasks without explaining how they connect to a larger purpose.",
    true,
    "t1"
  ],
  [
    "laissezFaire",
    "I respond promptly when a decision requires my authority.",
    true,
    "l1"
  ],
  [
    "servant",
    "I suggest solutions before asking what support people need.",
    true,
    "s1"
  ],
  [
    "transformational",
    "I invite the team to question assumptions behind the way we work.",
    false,
    "t2"
  ],
  [
    "laissezFaire",
    "I let requests for my feedback sit while the team waits to move forward.",
    false,
    "l2"
  ],
  [
    "transactional",
    "I leave the criteria for evaluating an assignment unstated.",
    true,
    "r1"
  ],
  [
    "servant",
    "I create opportunities for people to develop skills they want to build.",
    false,
    "s2"
  ],
  [
    "laissezFaire",
    "I leave unresolved disputes to continue after the team requests my intervention.",
    false
  ],
  [
    "transformational",
    "I discourage people from questioning established methods even when improvements are possible.",
    true,
    "t2"
  ],
  [
    "servant",
    "I prioritize completing the work over making time for someone's agreed development goal.",
    true,
    "s2"
  ],
  [
    "transactional",
    "I check progress against agreed milestones.",
    false
  ],
  [
    "transformational",
    "I describe what success could look like after a meaningful change.",
    false
  ],
  [
    "servant",
    "I remove barriers that team members cannot readily remove themselves.",
    false
  ],
  [
    "laissezFaire",
    "I provide timely feedback when my input is needed for work to continue.",
    true,
    "l2"
  ],
  [
    "transactional",
    "I overlook opportunities to recognize employees for meeting agreed expectations.",
    true,
    "r2"
  ],
  [
    "servant",
    "I seek input from people affected by decisions who are often left out.",
    false
  ],
  [
    "transformational",
    "I model the behavior I ask others to adopt during a change.",
    false
  ],
  [
    "transactional",
    "I address missed expectations by referring to the agreed standard.",
    false
  ],
  [
    "laissezFaire",
    "I hand off work without clarifying who can make important decisions.",
    false
  ]
];

export const scenarios = [
  [
    "Team performance has declined and deadlines are slipping. What would you do first?",
    "Reconnect the team to its purpose and build a renewed vision for success.",
    "Clarify performance expectations and set measurable milestones.",
    "Meet with employees to identify barriers and support needs.",
    "Give the team more time to address the decline before intervening."
  ],
  [
    "A new process is being introduced and employees are hesitant. What is your first move?",
    "Explain the future benefits and invite employees to help shape the change.",
    "Define the implementation requirements and track completion.",
    "Listen to concerns and identify support people need to adapt.",
    "Let employees determine how to respond without your involvement for now."
  ],
  [
    "An experienced employee asks for a new challenge. How would you respond?",
    "Invite them to champion an improvement aligned with the team's mission.",
    "Agree on a stretch assignment with specific deliverables and evaluation criteria.",
    "Discuss their aspirations and arrange a developmental opportunity.",
    "Leave them to find an opportunity independently without arranging a follow-up."
  ],
  [
    "Two employees disagree about how to complete an important task. What would you prioritize?",
    "Bring them together around the shared outcome and invite a new approach.",
    "Refer to the agreed procedures and clarify decision responsibilities.",
    "Hear both perspectives and help them identify what each needs.",
    "Allow the disagreement to continue without stepping in yet."
  ],
  [
    "Your team is starting a project with an unfamiliar outcome. How would you begin?",
    "Describe a compelling picture of success and invite creative ideas.",
    "Set deliverables, deadlines and accountability expectations.",
    "Ask what resources and coaching the team needs.",
    "Let the team set direction without clarifying your expectations."
  ],
  [
    "An employee meets all requirements but seems disengaged. What would you do first?",
    "Connect their work to a meaningful contribution and future opportunities.",
    "Discuss their performance against expectations and recognize the results.",
    "Ask what is affecting their engagement and listen to their needs.",
    "Wait to see whether they raise the issue themselves."
  ],
  [
    "A team proposes an unconventional improvement. What would you do first?",
    "Explore how the idea could advance the team's shared vision.",
    "Define success criteria and a measurable trial period.",
    "Ask what support the team needs to test the idea.",
    "Let the team proceed without clarifying approval or follow-up."
  ],
  [
    "A new employee is struggling to find their footing. What would you emphasize?",
    "Help them understand the mission and the contribution they can make.",
    "Clarify standards, milestones and how progress will be evaluated.",
    "Find out what they need and arrange coaching or mentoring.",
    "Wait for them to settle in without initiating a check-in."
  ],
  [
    "Your team achieves a significant milestone. How would you respond?",
    "Connect the achievement to the larger mission and future possibilities.",
    "Recognize the achievement against the agreed performance targets.",
    "Ask team members what they learned and how you can support further growth.",
    "Leave recognition to the team without offering your own feedback."
  ],
  [
    "Workload increases unexpectedly. What would you prioritize?",
    "Rally the team around a shared purpose and invite creative approaches.",
    "Reprioritize deliverables and clarify responsibilities and deadlines.",
    "Ask employees about capacity and remove barriers to their work.",
    "Allow employees to decide how to handle competing priorities without guidance."
  ],
  [
    "A team member makes a mistake on a routine assignment. What is your first response?",
    "Use the incident to encourage learning and rethink the team's approach.",
    "Review the agreed standard and clarify the corrective expectation.",
    "Ask what happened and what support would help them improve.",
    "Wait for the employee to resolve it without providing feedback."
  ],
  [
    "Your team has become comfortable with outdated routines. What would you do first?",
    "Challenge assumptions and describe a better future state.",
    "Set improvement targets and establish a review schedule.",
    "Ask team members what difficulties they face with current routines.",
    "Leave the routines in place until someone else initiates a change."
  ],
  [
    "A capable team requests a decision that only you are authorized to make. How would you respond?",
    "Frame the decision around the mission and use it to reinforce shared direction.",
    "Make the decision using agreed criteria and communicate expectations.",
    "Listen to the team's concerns and make a decision that addresses their needs.",
    "Defer the decision and let the team work around it for now."
  ],
  [
    "You are preparing for individual development conversations. What would you emphasize?",
    "Explore how each person can contribute to the team's future direction.",
    "Review goals and agree on measurable performance and development targets.",
    "Listen to aspirations and identify ways to support each person's growth.",
    "Leave development discussions to employees to initiate when they are ready."
  ],
  [
    "A cross-functional project has unclear ownership. What is your first step?",
    "Create a shared vision that helps the groups work toward a common goal.",
    "Clarify roles, decision rights, milestones and accountability.",
    "Listen to each group's concerns and identify barriers to collaboration.",
    "Wait for the groups to negotiate ownership without your involvement."
  ],
  [
    "Your team is preparing for the next quarter. What would you focus on first?",
    "Build a shared vision and invite ideas for meaningful improvements.",
    "Agree on priorities, measurable goals and performance checkpoints.",
    "Learn what team members need to succeed and develop.",
    "Let the team plan without providing direction unless they ask."
  ]
];

const ids = ["transformational","transactional","servant","laissezFaire"];
export const questions = [...statements, ...scenarios];
export const responseOptions = ["Never","Rarely","Sometimes","Often","Almost always"];

export function isResponse(value,index=0){return Number.isInteger(value)&&value>=1&&value<=(index<statements.length?5:4);}

export function optionOrder(scenarioIndex,base=[1,2,3,4]){return base.map((_,i)=>base[(i+scenarioIndex)%4]);}

export function scoreAssessment(answers,options={}){
 if(!Array.isArray(answers)||answers.length!==questions.length||!questions.every((_,i)=>isResponse(answers[i],i)))return null;
 const scores=ids.map((id,j)=>{
   const ratings=statements.flatMap(([style,,reverse],i)=>style===id?[reverse?6-answers[i]:answers[i]]:[]);
   const average=ratings.reduce((a,b)=>a+b,0)/ratings.length;
   const count=answers.slice(statements.length).filter(v=>v===j+1).length;
   return {id,average,count,share:count/scenarios.length};
 }).sort((a,b)=>b.average-a.average);
 const flags=[];
 const ratings=answers.slice(0,statements.length);
 if(new Set(ratings).size===1)flags.push("All behavior ratings are identical. Review whether each statement reflects your actual behavior; these ratings do not differentiate styles.");
 const pairs={};
 statements.forEach(([, ,reverse,pair],i)=>{if(pair)(pairs[pair]??=[]).push(reverse?6-ratings[i]:ratings[i]);});
 const conflicts=Object.values(pairs).filter(p=>Math.abs(p[0]-p[1])>=3).length;
 if(conflicts>=2)flags.push("Several related statements received contrasting ratings after reverse scoring. Different contexts can explain this; review those responses before drawing conclusions.");
 if(Array.isArray(options.order)){
   const positions=answers.slice(statements.length).map((v,i)=>optionOrder(i,options.order).indexOf(v));
   if(new Set(positions).size===1)flags.push("The same answer position was selected in every scenario. Review each choice before interpreting the preference profile.");
 }
 if(Number.isFinite(options.elapsed)&&options.elapsed>=0&&options.elapsed<90000)flags.push("Completion was unusually fast (under 90 seconds). Consider reviewing your answers; speed alone does not establish response quality.");
 return {scores,flags};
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
