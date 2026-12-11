import {newGame,newQuestion,DEFAULTS} from './model.js';

export const ENGAGE_PRESETS=Object.freeze([
 {id:'professional',title:'Professional accuracy',description:'Correctness first, quiet visuals and optional discussion.',settings:{mode:'accuracy',speed:false,streak:false,leaderboard:false,music:false,sound:false,animations:false,explanations:true,autoProgress:false}},
 {id:'discussion',title:'Facilitated learning',description:'Reveal explanations together, without a public ranking.',settings:{mode:'discussion',speed:false,streak:false,leaderboard:false,music:false,sound:false,animations:false,explanations:true,autoProgress:false}},
 {id:'competition',title:'Friendly competition',description:'Individual scores, streaks and a visible leaderboard.',settings:{mode:'classic',speed:true,streak:true,leaderboard:true,music:false,sound:false,animations:true,explanations:true,autoProgress:false}},
 {id:'team',title:'Team challenge',description:'Group scores and discussion with accuracy prioritized.',settings:{mode:'team',speed:false,streak:false,leaderboard:true,teamScoring:'average',music:false,sound:false,explanations:true,autoProgress:false}}
]);
export const STARTERS=[
 {id:'leadership',title:'Leadership fundamentals',description:'Apply leadership principles to everyday work situations.',folder:'Leadership 101',questions:[
 ['A new team member is struggling with a task. What is the best initial response?',['Take the task away permanently','Ask what is difficult and coach the next step','Wait until the annual review','Compare them publicly with a stronger employee'],1,'Coaching begins by identifying the obstacle and building capability.','Mentorship'],
 ['Your team receives competing priorities. What should you clarify first?',['Who is most senior','Which task looks easiest','The required outcomes, deadlines and constraints','Who should be blamed if work slips'],2,'Clear outcomes and constraints provide a basis for prioritizing.','Decision-making'],
 ['Which action best demonstrates leading by example?',['Follow the standards you expect of others','Ask others to follow standards you routinely ignore','Avoid explaining your decisions','Reserve accountability for junior staff'],0,'Consistent behavior makes expectations credible.','Integrity'],
 ['A team member offers evidence that challenges your plan. What is the best response?',['Dismiss it to preserve authority','Ask them to raise it after the decision is final','Require agreement before discussion','Examine the evidence and update the plan if warranted'],3,'Seeking contrary evidence supports sound judgment.','Judgment'],
 ['A delegate understands the task but lacks authority to complete it. What should you do?',['Monitor every action','Clarify decision authority and available support','Assign more tasks without guidance','Take credit for the result'],1,'Effective delegation aligns responsibility with authority.','Empowerment']
 ]},
 {id:'communication',title:'Communication and conflict',description:'Practice active listening, feedback and constructive disagreement.',folder:'Communication',questions:[
 ['A colleague sounds frustrated about a change. What should you do first?',['Ask them to explain their concern and listen','Defend the change immediately','Tell them to calm down','Assume they oppose all change'],0,'Understanding the concern before responding reduces assumptions.','Active listening'],
 ['Which feedback is most actionable?',['Be more professional','Everyone thinks you need to improve','You interrupted twice during the briefing; allow speakers to finish next time','You always make meetings difficult'],2,'Specific behavior and a concrete next step make feedback usable.','Feedback'],
 ['Two colleagues disagree about how to complete a shared task. What should you clarify?',['Who won their last argument','Which person is more popular','Who can speak loudest','Their shared outcome and the reasons behind each approach'],3,'Shared goals and underlying interests help identify workable options.','Conflict resolution'],
 ['You receive an unclear instruction. Which response reduces misunderstanding?',['Guess the intended result','Paraphrase your understanding and ask for clarification','Wait until someone notices','Repeat the instruction word for word without checking meaning'],1,'Paraphrasing and checking understanding close the communication loop.','Communication'],
 ['When is private corrective feedback generally more appropriate than public criticism?',['When addressing an individual performance issue without an immediate public safety need','Whenever a group needs an urgent safety warning','Only after a formal complaint','Never'],0,'Private feedback protects dignity and focuses attention on improvement.','Feedback']
 ]},
 {id:'ethics',title:'Ethics and decision-making',description:'Evaluate evidence, accountability and professional judgment.',folder:'Leadership 101',questions:[
 ['A preferred option depends on an unverified assumption. What is the strongest next step?',['Treat the assumption as fact','Find relevant evidence and identify uncertainty','Ask only supporters for input','Hide the uncertainty in the briefing'],1,'Making uncertainty explicit supports better decisions.','Critical thinking'],
 ['You discover an error in a report you approved. What is the appropriate response?',['Wait to see if anyone notices','Blame the person who prepared it','Correct it and notify the appropriate people','Delete the original record without explanation'],2,'Accountability includes transparent correction through appropriate channels.','Integrity'],
 ['A personal relationship could affect an impartial decision. What is the best response?',['Disclose the potential conflict and follow applicable procedures','Keep the relationship private and decide alone','Favor the person if their work seems good','Ask them not to tell others'],0,'Disclosure and appropriate safeguards help protect impartiality.','Ethics'],
 ['A deadline is near and information is incomplete. What should the decision maker communicate?',['Only the preferred outcome','That uncertainty has disappeared','That the deadline prevents any decision','The available evidence, assumptions, risks and decision rationale'],3,'A transparent rationale supports review and adjustment.','Judgment'],
 ['What is the strongest reason to invite respectful disagreement?',['It guarantees consensus','It can uncover overlooked evidence and risks','It removes the leader’s responsibility','It makes every alternative equally sound'],1,'Constructive dissent improves scrutiny; accountability remains with the decision maker.','Critical thinking']
 ]},
 {id:'mentoring',title:'Field training and mentorship',description:'Practice coaching, communication and judgment in a professional training context.',folder:'Instructor Development',questions:[
 ['A trainee repeatedly misunderstands unfamiliar acronyms. What is the best first step?',['Assume they lack motivation','Use more acronyms to increase exposure','Explain the terms in plain language and check understanding','Avoid assigning any work'],2,'Clear language and a comprehension check address the learning barrier.','Communication'],
 ['A trainee says their previous organization handled a task differently. How should the trainer respond?',['Ask about the prior approach, explain current expectations and clarify the reason','Dismiss all prior experience','Allow prior practices to override current requirements','End the discussion immediately'],0,'Respect prior experience while clarifying current standards and expectations.','Mentorship'],
 ['A trainee is not yet qualified for an independent task. What is the appropriate training approach?',['Assign the independent task anyway','Ask a peer to certify them informally','Avoid all developmental activity','Use authorized supervised practice within applicable requirements'],3,'Training must remain within qualification and supervision requirements.','Judgment'],
 ['Which observation provides the best basis for developmental feedback?',['A rumor about the trainee','A specific observed behavior and its impact','A personality label','A comparison with the trainer’s own career'],1,'Observable behavior supports fair and actionable feedback.','Leading by example'],
 ['A trainer does not know the answer to a trainee’s question. What should the trainer do?',['Invent an answer to appear competent','Change the subject','Acknowledge the gap and verify the answer using an appropriate source','Tell the trainee never to question the trainer'],2,'Acknowledging uncertainty and verifying information models integrity.','Integrity']
 ]}
];
export function makeStarter(starterId,presetId='professional',preferences={}){
 const source=STARTERS.find(s=>s.id===starterId);
 const preset=ENGAGE_PRESETS.find(p=>p.id===presetId);
 if(!source||!preset)throw Error('Choose a valid starter game and learning preset.');
 const game=newGame();
 Object.assign(game,{title:source.title,description:source.description,folder:source.folder,tags:['Mayne Engage','Starter'],settings:{...DEFAULTS,...preferences,...preset.settings}});
 game.questions=source.questions.map(([text,labels,answer,explanation,tag])=>{
  const q=newQuestion('choice');
  q.text=text;q.choices=q.choices.map((c,i)=>({...c,label:labels[i]}));q.correct=[q.choices[answer].id];q.explanation=explanation;q.tags=[tag];q.timer=45;
  return q;
 });
 return game;
}
