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
export const templates=catalog.map(([id,title,group,kind])=>({id,title,group,kind}));
export function makeTemplate(id){
 const t=catalog.find(x=>x[0]===id);if(!t)throw Error('Unknown template.');
 const [,title,group,kind,ratings,comments]=t,f=blank(kind);f.title=title;f.folder=group;f.description='Use these prompts for reflection and improvement. Review and adapt them to your audience before publishing.';f.questions=[];
 if(kind==='assessment'){
 const items=[['Communication','I check that others understand my expectations.','I assume people understand my instructions without checking.'],['Mentorship','I create opportunities for others to practice new skills.','I postpone coaching when work becomes demanding.'],['Judgment','I consider alternatives before making decisions.','I rely on my first interpretation without testing it.'],['Integrity','I acknowledge mistakes even when doing so is difficult.','I overlook minor standards violations by high performers.'],['Leading by example','I model the standards I expect from others.','I make exceptions for myself when work becomes demanding.']];
 f.categories=items.map(([name])=>({...category(),name}));for(let i=0;i<items.length;i++){const c=f.categories[i];for(let j=1;j<=2;j++)f.questions.push({...question('likert'),text:items[i][j],scoring:[{category:c.id,weight:1,reverse:j===2,values:[]}]});}
 f.description='Reflect on your leadership behavior. This is a developmental exercise, not a validated personnel assessment.';
 }else{for(const text of ratings)f.questions.push({...question(text.startsWith('How')?'rating':'likert'),text});for(const text of comments)f.questions.push({...question('long'),text,required:false});}
 return {...f,sessions:[],liveSessions:[]};
}
