import {blank,question,category} from './model.js';
const catalog=[
 ['course','Course evaluation','Training','survey',['How relevant was the course to your work?','How clear was the instruction?','How useful were the learning activities?','How confident are you applying the material?'],['What should we keep?','What should we improve?']],
 ['needs','Training needs analysis','Training','survey',['How confident are you performing your current duties?','How accessible is development support?'],['Which skills would you like to develop?','What barriers prevent you from learning?']],
 ['instructor','Instructor feedback','Training','survey',['The instructor explained concepts clearly.','The instructor encouraged participation.','The instructor provided useful feedback.'],['What teaching approach was most effective?']],
 ['onboard','Onboarding check-in','Teams','survey',['I understand my responsibilities.','I know where to find support.','I have access to the resources I need.'],['What is still unclear?']],
 ['team','Team climate pulse','Teams','survey',['Team members share relevant information.','I can raise concerns respectfully.','Workload expectations are clear.'],['What would improve team effectiveness?']],
 ['change','Change readiness','Teams','survey',['I understand the reason for the change.','I understand how my role will be affected.','I have the support needed to adapt.'],['What concerns or suggestions do you have?']],
 ['coaching','Coaching conversation','Development','form',[],['What goal do you want to achieve?','What is happening now?','What options have you considered?','What action will you take?','How will you measure progress?']],
 ['idp','Individual development plan','Development','form',[],['What capability will you develop?','What learning activities will support your goal?','What support or resources are needed?','What evidence will demonstrate progress?']],
 ['aar','After-action review','Development','form',[],['What was expected to happen?','What actually happened?','What contributed to the outcome?','What should be sustained?','What should change next time?']],
 ['event','Event feedback','Events','survey',['How useful was the event?','How effective was the organization?'],['What was most valuable?','What would improve future events?']],
 ['meeting','Meeting effectiveness','Teams','survey',['The purpose of the meeting was clear.','Participants had an opportunity to contribute.','Next steps were clearly identified.'],['What could make the next meeting more productive?']],
 ['leadership','Leadership competency reflection','Development','assessment',[],[]]
];
const instructorCatalog=[
 {id:'pre-course',title:'Pre-Course Survey',group:'Priority instructor toolkit',kind:'survey',description:'Identify learner experience, needs, expectations and barriers before class.',featured:true},
 {id:'end-course',title:'End-of-Course Evaluation',group:'Priority instructor toolkit',kind:'survey',description:'Separate course quality, instructor effectiveness, learning transfer and actionable comments.',featured:true},
 {id:'pre-post-knowledge',title:'Pre/Post Course Knowledge Assessment',group:'Priority instructor toolkit',kind:'quiz',description:'Ten scored leadership scenarios; publish the SAME project twice for a valid class-level comparison of identical items.',featured:true},
 {id:'pre-post-confidence',title:'Pre/Post Learning Confidence Assessment',group:'Priority instructor toolkit',kind:'assessment',description:'Five developmental competencies; use the same project for both administrations.',featured:true},
 {id:'transfer',title:'30/60-Day Learning Transfer Follow-Up',group:'Priority instructor toolkit',kind:'survey',description:'Determine how participants applied learning and what support is needed.',featured:true},
 {id:'exit-ticket',title:'Classroom Exit Ticket',group:'Facilitation',kind:'survey',description:'Quick feedback on understanding, application and remaining questions.'},
 {id:'mid-course',title:'Mid-Course Pulse Check',group:'Facilitation',kind:'survey',description:'Adjust pacing, activities and explanations while the course is underway.'},
 {id:'observation',title:'Instructor Observation & Feedback',group:'Instructor development',kind:'survey',description:'Behavior-anchored observation of facilitation, communication and assessment.'},
 {id:'roleplay',title:'Leadership Role-Play Observation',group:'Instructor development',kind:'survey',description:'Observe communication, judgment, mentorship, integrity and leading by example.'},
 {id:'fto-progress',title:'FTO Trainee Progress Review',group:'Instructor development',kind:'survey',description:'Structured developmental observations across six FTO competencies; not an official agency evaluation.'},
 {id:'action-plan',title:'Post-Course Leadership Action Plan',group:'Development',kind:'form',description:'Convert course takeaways into specific workplace actions and follow-up.'},
 {id:'presentation-review',title:'Student Presentation Feedback',group:'Instructor development',kind:'survey',description:'Structured feedback on content, delivery, evidence and audience engagement.'}
];
export const templates=[...instructorCatalog,...catalog.map(([id,title,group,kind])=>({id,title,group,kind}))];
const choice=(text,options,required=true)=>({...question('choice'),text,options,required});
const long=(text,required=false)=>({...question('long'),text,required});
const short=(text,required=false)=>({...question('short'),text,required});
const agreement=text=>({...question('likert'),text,required:false});
const section=(title,questions)=>questions.map((q,i)=>({...q,section:i===0?title:''}));
const confidenceScale=['Not yet confident','Slightly confident','Moderately confident','Very confident','Highly confident'];
const observationScale=['Not observed / not applicable','Needs substantial development','Developing','Meets expectations','Exceeds expectations'];
const development=['Communication','Mentorship','Judgment','Integrity','Leading by example'];
const skills=['communicate clear expectations and check understanding','coach an employee toward their own solution','evaluate alternatives before making decisions','address ethical concerns through appropriate channels','model the standards I expect from others'];
function instructorTemplate(t){
 const f={...blank(t.kind),title:t.title,folder:t.group,description:t.description,questions:[],sessions:[],liveSessions:[],delivery:{theme:'navy',banner:'',shuffleQuestions:false,shuffleOptions:false,timerMinutes:0,practice:false}};
 const add=(title,qs)=>f.questions.push(...section(title,qs));
 switch(t.id){
 case 'pre-course':
 f.description='Please complete this before class to help the instructor tailor instruction. No name is required. Skip optional questions you prefer not to answer. Do not include sensitive workplace or personal information.';
 add('Your background',[choice('How much experience do you have with this course topic?',['No prior experience','Limited experience','Some practical experience','Extensive practical experience']),choice('Which best describes your current role?',['Individual contributor','Team lead or aspiring supervisor','Supervisor or manager','Senior leader','Other / prefer not to say'],false),choice('Have you received formal training on this topic before?',['Yes','No','Not sure'],false)]);
 add('Readiness and expectations',[choice('How confident are you applying the course topic in your work?',confidenceScale),long('What are your two most important learning goals?',true),long('What workplace challenge or scenario would you like addressed?'),choice('Which learning activity would help you most?',['Discussion','Case studies','Hands-on practice','Demonstrations','Individual reflection','A combination'],false),long('What would help you participate effectively? Please avoid medical or other sensitive details.')]);
 break;
 case 'end-course':
 f.description='Help improve this course and the instruction. No name is required; do not include identifying or sensitive details. Rate the statements from strongly disagree to strongly agree. Leave an item blank if you cannot evaluate it. Course and instructor feedback are separate so we can make specific improvements.';
 add('Course design and content',[
 'The course objectives were clear.','The content was relevant to my work.','The course was logically organized.','The learning materials supported the objectives.','The pace and amount of content were appropriate.','The activities provided useful opportunities to practice.','The course made effective use of the available time.'
 ].map(agreement));
 add('Instructor effectiveness',[
 'The instructor explained concepts clearly.','The instructor demonstrated knowledge of the subject.','The instructor encouraged participation from different perspectives.','The instructor created a respectful learning environment.','The instructor responded effectively to questions.','The instructor connected concepts to realistic workplace situations.','The instructor provided useful feedback during learning activities.'
 ].map(agreement));
 add('Learning and application',[
 'I can explain the main concepts covered in the course.','I feel more confident applying what I learned.','I can identify specific actions I will take in my work.','I would recommend this course to a colleague with similar learning needs.'
 ].map(agreement).concat([choice('Overall, how would you rate the course?',['Very poor','Poor','Fair','Good','Excellent']),choice('Overall, how would you rate the instructor’s effectiveness?',['Very poor','Poor','Fair','Good','Excellent'])]));
 add('Help us improve',[long('What was the most useful part of the course, and why?'),long('What should be improved about the course content, activities or pacing?'),long('What should the instructor continue doing?'),long('What could the instructor do differently to help you learn?'),long('What specific action will you take as a result of this course?')]);
 break;
 case 'pre-post-knowledge': {
 f.description='Sample scored leadership knowledge assessment. The instructor must align questions and answer keys with actual course objectives before publishing. Select the best answer. For pre/post comparison, publish this SAME unchanged project as separate Pre-Course and End-of-Course sessions; do not create a separate copy. Answer keys are not released automatically.';
 const items=[
 ['A team member misunderstood your instructions. What should you do first?',['Repeat the same instructions more firmly','Ask them to explain their understanding and clarify the gap','Send the issue to their supervisor','Assume they will learn from the mistake'],1,'Checking understanding identifies the communication gap before deciding how to address it.'],
 ['An employee is struggling with a new task. What approach best supports development?',['Complete the task for them','Wait until the next annual review','Ask guiding questions, demonstrate as needed and allow practice','Assign it permanently to someone else'],2,'Coaching combines appropriate support with opportunities for independent practice.'],
 ['You have conflicting information before a time-sensitive decision. What is the best next step?',['Identify critical information gaps and evaluate risks before deciding','Choose the first explanation','Avoid making a decision regardless of the deadline','Follow the most senior person’s opinion without inquiry'],0,'Sound judgment balances evidence, risk and available time.'],
 ['You discover a reporting error that favors your team. What should you do?',['Leave the report unchanged','Wait to see whether anyone notices','Change only future reports','Verify and correct the error through appropriate channels'],3,'Integrity requires accurate reporting and appropriate correction.'],
 ['Your team is frustrated by a new requirement you also dislike. What is the best leadership response?',['Ignore the requirement','Raise constructive concerns through appropriate channels while modeling the requirement','Tell the team to decide individually whether to comply','Publicly blame management and disengage'],1,'Leaders model expected conduct while using appropriate channels to raise concerns.'],
 ['Two employees disagree about how to complete a shared task. What is your best initial approach?',['Choose a winner immediately','Tell them to resolve it without discussion','Clarify interests, facts and the shared objective','Reassign both without understanding the issue'],2,'Clarifying facts and shared goals supports constructive resolution.'],
 ['An employee’s performance is falling below an established standard. What is the best initial response?',['Discuss specific observations, clarify expectations and explore contributing factors','Label the employee as unmotivated','Wait until the annual evaluation','Give only general encouragement'],0,'Specific observations and clarified expectations support fair performance coaching.'],
 ['A team member makes a reasonable suggestion that challenges your approach. What response supports effective followership?',['Dismiss the suggestion because you are in charge','Accept it without evaluating it','Discourage future disagreement','Invite evidence and evaluate the suggestion respectfully'],3,'Constructive dissent can improve decisions when evaluated on its merits.'],
 ['A project is behind schedule. What approach best supports accountability?',['Focus on blaming individuals','Clarify responsibilities, identify barriers and agree on realistic next steps','Increase demands without checking resources','Stop communicating until the deadline'],1,'Accountability requires clear responsibilities, support and follow-through.'],
 ['At the end of a coaching conversation, what most helps turn learning into action?',['A general statement to do better','A promise to revisit the issue someday','A specific action, success measure and follow-up date','An immediate unrelated assignment'],2,'Specific actions and follow-up make progress observable.']
 ];
 f.questions=items.map(([text,options,key,explanation])=>({...choice(text,options),correct:[options[key]],points:1,explanation}));f.thanks='Your assessment has been submitted. Your instructor will review the results.';break;}
 case 'pre-post-confidence':
 f.description='Rate your current confidence in performing each behavior, not your ideal behavior. This is a developmental self-report, not a validated personnel assessment or a knowledge test. Use the SAME unchanged project for baseline and follow-up sessions.';
 f.categories=development.map(name=>({...category(),name,low:40,high:75,feedback:['Identify a practice opportunity and seek support.','Continue practicing and request feedback.','Maintain the behavior and look for opportunities to support others.']}));
 f.questions=skills.flatMap((skill,i)=>[
 {...choice('How confident are you that you can '+skill+'?',confidenceScale),scoring:[{category:f.categories[i].id,weight:1,reverse:false,values:[0,25,50,75,100]}]},
 {...choice(['How confident are you that you can adapt your message when someone misunderstands it?','How confident are you that you can provide developmental feedback that leads to action?','How confident are you that you can assess risk when important information is incomplete?','How confident are you that you can acknowledge and correct your own mistakes?','How confident are you that you can maintain professional standards under pressure?'][i],confidenceScale),scoring:[{category:f.categories[i].id,weight:1,reverse:false,values:[0,25,50,75,100]}]}
 ]);break;
 case 'transfer':
 f.description='Administer 30 or 60 days after training. Report application and barriers, not sensitive case details. No name is required.';
 add('Application',[choice('How long has it been since training?',['About 30 days','About 60 days','Other']),choice('How often have you used the course concepts at work?',['Never','Once','A few times','Weekly','Most workdays']),long('Describe one situation where you applied the learning.'),...['I have had opportunities to apply what I learned.','My work environment supports application of the learning.','The learning has helped me improve how I perform my work.'].map(agreement)]);
 add('Barriers and support',[{...question('multi'),text:'What has limited your ability to apply the training?',options:['Time or workload','Limited opportunity','Lack of resources','Unclear expectations','Need additional practice','No barriers','Other'],required:false},long('What additional support or practice would help?'),long('What outcome or change have you observed?'),long('What is your next development action?')]);break;
 case 'exit-ticket':
 f.description='Use at the end of a session. Do not collect names unless needed.';f.questions=[choice('How confident are you in applying today’s main concept?',confidenceScale),long('What is your most important takeaway?',true),long('What question remains unanswered?'),long('How will you apply today’s learning?')];break;
 case 'mid-course':
 f.description='Use during a multi-session course to adjust instruction. No name is required.';f.questions=[choice('How is the pace?',['Much too slow','Slightly too slow','About right','Slightly too fast','Much too fast']),...['The explanations are clear.','I have enough opportunity to participate.','The activities help me understand the concepts.','I feel comfortable asking questions.'].map(agreement),long('What should we revisit before moving forward?'),long('What adjustment would help you learn more effectively?')];break;
 case 'observation':
 case 'roleplay':
 case 'fto-progress':
 case 'presentation-review': {
 const map={
 observation:['States clear learning objectives','Explains content accurately and clearly','Uses questions to check understanding','Facilitates inclusive and respectful discussion','Connects instruction to application','Provides actionable feedback','Manages time and learning activities effectively'],
 roleplay:['Communicates expectations and listens actively','Coaches or mentors toward a solution','Evaluates facts, risks and alternatives','Demonstrates integrity and respectful conduct','Models expected behavior and accountability'],
 'fto-progress':['Leading by example: models expected professional standards','Mentorship: supports learning and accepts developmental feedback','Communication: conveys information clearly and checks understanding','Competence: performs assigned learning tasks within authorized scope','Judgment: evaluates information and seeks guidance appropriately','Integrity: acts consistently with ethical and professional standards'],
 'presentation-review':['Communicates a clear purpose','Organizes content logically','Uses relevant evidence and examples','Explains concepts clearly','Engages the audience appropriately','Responds effectively to questions','Uses available time effectively']
 };
 f.description='Developmental observation tool. Select Not observed / not applicable when there is insufficient evidence. Use specific observable behaviors, avoid unsupported conclusions, and follow applicable organizational requirements. Not a validated or official personnel evaluation.';
 add('Observation context',[short('Course, activity or observation reference (avoid unnecessary identifying information)'),{...question('date'),text:'Observation date',required:false}]);
 add('Observable behaviors',map[t.id].map(text=>choice(text,observationScale,false)));
 add('Developmental feedback',[long('Describe specific observed strengths.'),long('Describe specific behaviors to develop.'),long('What practice, coaching or resources are recommended?'),long('What follow-up action and success measure should be agreed upon?')]);break;}
 case 'action-plan':
 f.description='Translate learning into a manageable workplace development commitment.';f.questions=[long('What behavior or skill will you develop?',true),long('What specific action will you take?',true),long('What resources or support will you need?'),long('How will you measure success?',true),{...question('date'),text:'Target completion date',required:true},{...question('date'),text:'Follow-up review date',required:false},long('What barriers might arise and how will you address them?')];break;
 }
 return f;
}
export function makeTemplate(id){
 const instructor=instructorCatalog.find(t=>t.id===id);if(instructor)return instructorTemplate(instructor);
 const t=catalog.find(x=>x[0]===id);if(!t)throw Error('Unknown template.');
 const [,title,group,kind,ratings,comments]=t,f=blank(kind);f.title=title;f.folder=group;f.description='Use these prompts for reflection and improvement. Review and adapt them to your audience before publishing.';f.questions=[];
 if(kind==='assessment'){
 const items=[['Communication','I check that others understand my expectations.','I assume people understand my instructions without checking.'],['Mentorship','I create opportunities for others to practice new skills.','I postpone coaching when work becomes demanding.'],['Judgment','I consider alternatives before making decisions.','I rely on my first interpretation without testing it.'],['Integrity','I acknowledge mistakes even when doing so is difficult.','I overlook minor standards violations by high performers.'],['Leading by example','I model the standards I expect from others.','I make exceptions for myself when work becomes demanding.']];
 f.categories=items.map(([name])=>({...category(),name}));for(let i=0;i<items.length;i++){const c=f.categories[i];for(let j=1;j<=2;j++)f.questions.push({...question('likert'),text:items[i][j],scoring:[{category:c.id,weight:1,reverse:j===2,values:[]}]});}
 f.description='Reflect on your leadership behavior. This is a developmental exercise, not a validated personnel assessment.';
 }else{for(const text of ratings)f.questions.push({...question(text.startsWith('How')?'rating':'likert'),text});for(const text of comments)f.questions.push({...question('long'),text,required:false});}
 return {...f,sessions:[],liveSessions:[]};
}
