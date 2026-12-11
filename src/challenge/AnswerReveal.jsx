import React from 'react';
import {revealDetails,responseCounts,personalFeedback} from './reveal-model.js';
const shapes=['▲','●','■','◆','✦','⬟'];
export function AnswerReveal({question:q,settings={},responses,counts:providedCounts,submission,showCounts=false}){
 if(!q)return null;
 const info=revealDetails(q,settings);
 const counts=providedCounts||responseCounts(q,responses);
 const selected=new Set(Array.isArray(submission?.answer)?submission.answer:[submission?.answer]);
 const title=info.answer?(q.type==='order'?'Correct sequence':q.type==='text'?'Accepted answer':info.choices.filter(c=>c.status==='correct').length>1?'Correct answers':'Correct answer'):q.type==='poll'?'Poll results':info.allowed?'Answer review':'Responses closed';
 return <section className="reveal-board" aria-label="Answer reveal">
 <div className="reveal-heading"><span className="reveal-kicker">ANSWER REVEAL</span><h2>{title}</h2></div>
 {info.answer&&<div className="reveal-key"><span aria-hidden="true" className="reveal-key-icon">✓</span><div><span className="reveal-kicker">{title}</span><strong>{info.answer}</strong></div></div>}
 {info.choices.length>0&&<div className="reveal-choices">{info.choices.map((c,i)=><article key={c.id} className={'reveal-choice is-'+c.status}><span className="reveal-symbol" aria-hidden="true">{shapes[i%6]} {c.letter}</span><div className="reveal-choice-copy">{c.image&&<img src={c.image} alt=""/>}<strong>{c.label}</strong><div className="reveal-tags">{c.status==='correct'&&<span>✓ Correct answer</span>}{c.status==='incorrect'&&<span>× Incorrect answer</span>}{selected.has(c.id)&&<span className="reveal-selected">Your answer</span>}</div></div>{showCounts&&<div className="reveal-count"><strong>{counts[c.id]||0}</strong><small>{(counts[c.id]||0)===1?'response':'responses'}</small></div>}</article>)}</div>}
 {info.explanation&&<div className="reveal-teaching"><span className="reveal-kicker">WHY THIS MATTERS</span><p>{info.explanation}</p></div>}
 {!info.allowed&&<p className="reveal-note">The instructor has not enabled correct-answer display.</p>}
 </section>;
}
export function StudentRevealFeedback({submission,score,rank,leaderboard}){
 const f=personalFeedback(submission);
 return <section className={'reveal-feedback is-'+f.kind} role="status"><span className="reveal-feedback-icon" aria-hidden="true">{f.icon}</span><div><h2>{f.title}</h2><p>{submission&&<>+{submission.points||0} points · </>}Total {score??0}{leaderboard&&rank!=null?' · Rank '+rank:''}</p></div></section>;
}
