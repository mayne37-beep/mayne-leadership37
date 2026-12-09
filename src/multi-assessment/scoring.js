import {definitions,families} from '../../assets/multi-assessment/catalog.js';
const QUESTIONS={"kelley":[{"dim":"thinking","facet":"evidence","reverse":false},{"dim":"engagement","facet":"ownership","reverse":true},{"dim":"thinking","facet":"options","reverse":true},{"dim":"engagement","facet":"initiative","reverse":false},{"dim":"thinking","facet":"revisions","reverse":false},{"dim":"engagement","facet":"obstacles","reverse":true},{"dim":"thinking","facet":"assumptions","reverse":true},{"dim":"engagement","facet":"updates","reverse":false},{"dim":"thinking","facet":"rationale","reverse":false},{"dim":"engagement","facet":"participation","reverse":true},{"dim":"thinking","facet":"evidence","reverse":true},{"dim":"engagement","facet":"ownership","reverse":false},{"dim":"thinking","facet":"options","reverse":false},{"dim":"engagement","facet":"initiative","reverse":true},{"dim":"thinking","facet":"revisions","reverse":true},{"dim":"engagement","facet":"obstacles","reverse":false},{"dim":"thinking","facet":"assumptions","reverse":false},{"dim":"engagement","facet":"updates","reverse":true},{"dim":"thinking","facet":"rationale","reverse":true},{"dim":"engagement","facet":"participation","reverse":false}],"chaleff":[{"dim":"support","facet":"transparency","reverse":false},{"dim":"challenge","facet":"voice","reverse":true},{"dim":"support","facet":"adaptability","reverse":true},{"dim":"challenge","facet":"alternatives","reverse":false},{"dim":"support","facet":"execution","reverse":false},{"dim":"challenge","facet":"risk","reverse":true},{"dim":"support","facet":"interdependence","reverse":true},{"dim":"challenge","facet":"integrity","reverse":false},{"dim":"support","facet":"contribution","reverse":false},{"dim":"challenge","facet":"reassessment","reverse":true},{"dim":"support","facet":"transparency","reverse":true},{"dim":"challenge","facet":"voice","reverse":false},{"dim":"support","facet":"adaptability","reverse":false},{"dim":"challenge","facet":"alternatives","reverse":true},{"dim":"support","facet":"execution","reverse":true},{"dim":"challenge","facet":"risk","reverse":false},{"dim":"support","facet":"interdependence","reverse":false},{"dim":"challenge","facet":"integrity","reverse":true},{"dim":"support","facet":"contribution","reverse":true},{"dim":"challenge","facet":"reassessment","reverse":false}],"mbti":[["E","I"],["E","I"],["E","I"],["E","I"],["E","I"],["E","I"],["E","I"],["E","I"],["E","I"],["E","I"],["S","N"],["S","N"],["S","N"],["S","N"],["S","N"],["S","N"],["S","N"],["S","N"],["S","N"],["S","N"],["T","F"],["T","F"],["T","F"],["T","F"],["T","F"],["T","F"],["T","F"],["T","F"],["T","F"],["T","F"],["J","P"],["J","P"],["J","P"],["J","P"],["J","P"],["J","P"],["J","P"],["J","P"],["J","P"],["J","P"],["J","P"],["J","P"],["J","P"],["S","N"],["S","N"],["S","N"],["T","F"],["T","F"],["T","F"],["E","I"]],"ennea":["1","1","1","2","2","2","3","3","3","4","4","4","5","5","5","6","6","6","7","7","7","8","8","8","9","9","9"],"genius":["W","W","W","I","I","I","D","D","D","G","G","G","E","E","E","T","T","T"],"strength":["E","E","E","E","E","E","I","I","I","I","I","I","R","R","R","R","R","R","S","S","S","S","S","S"],"disc":[["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"],["D","I","S","C"]],"kolb":["CE","CE","CE","CE","CE","CE","RO","RO","RO","RO","RO","RO","AC","AC","AC","AC","AC","AC","AE","AE","AE","AE","AE","AE"],"tki":["Competing","Competing","Competing","Collaborating","Collaborating","Collaborating","Compromising","Compromising","Compromising","Avoiding","Avoiding","Avoiding","Accommodating","Accommodating","Accommodating"],"eq":["SA","SA","SA","SA","SA","SM","SM","SM","SM","SM","SOA","SOA","SOA","SOA","SOA","RM","RM","RM","RM","RM"]};
function scoreResponses(which,answers){
 const dims=which==='kelley'?['thinking','engagement']:['support','challenge'];
 const sum={}; const count={}; const scores={}; const flags=[];
 for(const d of dims){sum[d]=0;count[d]=0;}
 QUESTIONS[which].forEach((q,i)=>{
  const a=answers[i];if(a===null||a==='na')return;
  sum[q.dim]+=q.reverse?6-a:a;count[q.dim]++;
 });
 dims.forEach(d=>scores[d]=count[d]?Math.round(sum[d]/count[d]*10*10)/10:null);
 const insufficient=dims.some(d=>count[d]<8);
 const observed=answers.filter(a=>typeof a==='number');
 const uniform=observed.length>=16&&observed.every(a=>a===observed[0]);
 if(uniform)flags.push('The same frequency was selected for every observed statement. Review the item meanings rather than relying on one preferred number.');
 const extreme=observed.length>=16&&observed.filter(a=>a===0||a===6).length/observed.length>=.85;
 if(extreme&&!uniform)flags.push('Most observed responses use one of the scale endpoints. This may be genuine, but check that each frequency fits the past three months.');
 let mismatches=0; let pairs=0;
 for(const d of dims){
  const facetMap={};
  QUESTIONS[which].forEach((q,i)=>{
   if(q.dim!==d||typeof answers[i]!=='number')return;
   (facetMap[q.facet]??=[]).push({reverse:q.reverse,value:answers[i]});
  });
  for(const pair of Object.values(facetMap)){
   if(pair.length!==2)continue;
   pairs++;
   const a=pair[0].reverse?6-pair[0].value:pair[0].value;
   const b=pair[1].reverse?6-pair[1].value:pair[1].value;
   if(Math.abs(a-b)>=5)mismatches++;
  }
 }
 if(pairs>=6&&mismatches>=4)flags.push('Several related statements received very different scores after reversing their direction. Differences in context can explain this; you may want to review these answers.');
 if(insufficient)flags.push('Fewer than 8 of the 10 questions on at least one dimension were observed. There is not enough information to place a marker reliably.');
 return {dims,scores,count,insufficient,uniform,flags,pairs,mismatches};
}
export function score(model,answers){
 if(!Object.hasOwn(definitions,model)||!Array.isArray(answers)||answers.length!==definitions[model].questions)return null;
 const qs=QUESTIONS[model],d=definitions[model];
 if(families.followership.includes(model)){
  if(!answers.every(a=>a==='na'||Number.isInteger(a)&&a>=0&&a<=6))return null;
  const which=model,r=scoreResponses(which,answers),scores=r.scores;
  const x=which==='kelley'?scores.thinking:scores.challenge;
 const y=which==='kelley'?scores.engagement:scores.support;
 let style='';
 if(!r.insufficient){
  if(which==='kelley'){
   if(x>=20&&x<=40&&y>=20&&y<=40)style='Pragmatist';
   else if(x>30&&y>30)style='Exemplary';
   else if(x<=30&&y>30)style='Conformist';
   else if(x>30&&y<=30)style='Alienated';
   else style='Passive';
  }else{
   if(x===30||y===30)style='On a quadrant boundary';
   else if(x>30&&y>30)style='Partner';
   else if(x<=30&&y>30)style='Implementer';
   else if(x>30&&y<=30)style='Individualist';
   else style='Resource';
  }
 }
 const ambiguous=style==='On a quadrant boundary';
  return {scores,category:r.insufficient?'Insufficient observations':r.uniform?'Responses need review':ambiguous?'Between followership styles':style+'-leaning pattern',quality:r.insufficient||r.uniform?'provisional':r.flags.length?'review':'normal',observed:r.count};
 }
 const choices=model==='mbti'||model==='disc';
 if(!answers.every((a,i)=>choices?qs[i].includes(a):Number.isInteger(a)&&a>=1&&a<=5))return null;
 const scores=Object.fromEntries(Object.keys(d.labels).map(k=>[k,0]));
 answers.forEach((a,i)=>{if(choices)scores[a]++;else scores[qs[i]]+=a});
 const ranked=Object.keys(scores).sort((a,b)=>scores[b]-scores[a]),top=ranked.filter(k=>scores[k]===scores[ranked[0]]);
 let category,quality='normal';
 if(model==='mbti'){category=(scores.E>=scores.I?'E':'I')+(scores.S>=scores.N?'S':'N')+(scores.T>=scores.F?'T':'F')+(scores.J>=scores.P?'J':'P');if([['E','I'],['S','N'],['T','F'],['J','P']].some(([a,b])=>scores[a]===scores[b]))quality='tie'}
 else if(model==='ennea'||model==='eq'){const k=Object.keys(scores).reduce((a,b)=>scores[a]>scores[b]?a:b);category=d.labels[k];if(top.length>1)quality='tie'}
 else if(model==='genius'){category=ranked.slice(0,2).map(k=>d.labels[k]).join(' & ');if(scores[ranked[1]]===scores[ranked[2]])quality='tie'}
 else if(model==='kolb'){const x=scores.RO-scores.AE,y=scores.CE-scores.AC;category=x===0&&y===0?'Balanced preferences':x>=0&&y>=0?'Diverging style':x<0&&y>=0?'Accommodating style':x>=0&&y<0?'Assimilating style':'Converging style';if(x===0||y===0)quality='tie'}
 else {category=Object.keys(scores).filter(k=>top.includes(k)).map(k=>d.labels[k]).join(' & ');if(top.length>1)quality='tie'}
 return {scores,category,quality};
}