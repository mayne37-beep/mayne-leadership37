import ExcelJS from 'exceljs';
import {summary,quizPercent} from '../../assets/forms-studio/analytics.js';
const value=v=>Array.isArray(v)?v.join(' | '):v??null;
export async function workbookData(event,rows){
 const book=new ExcelJS.Workbook();book.creator='Mayne Forms Studio';book.created=new Date();
 const stats=summary(event.form,rows),cats=event.form.categories||[],qs=event.form.questions;
 const sheet=(name,headers,widths)=>{const s=book.addWorksheet(name,{views:[{state:'frozen',ySplit:1}]});s.addRow(headers);s.columns.forEach((c,i)=>c.width=widths?.[i]||24);const head=s.getRow(1);head.font={bold:true,color:{argb:'FFFFFFFF'}};head.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF132B47'}};head.alignment={vertical:'middle',wrapText:true};head.height=30;return s;};
 const overview=sheet('Overview',['Metric','Value'],[38,70]);overview.addRows([['Form',event.form.title],['Session',event.name],['Status',event.status],['Exported responses',rows.length],['Total submitted responses',event.responses.length],['Average quiz score (%)',stats.average],['Scored responses',stats.scored],['Lowest quiz score (%)',stats.min],['Highest quiz score (%)',stats.max]]);
 const items=sheet('Question analysis',['Question','Type','Applicable','Answered','Skipped','Hidden','Mean','Correct (%)','Discrimination (pp)'],[65,22,14,14,14,14,14,18,23]);for(const q of stats.items)items.addRow([q.text,q.type,q.eligible,q.answered,q.skipped,q.hidden,q.average,q.correctPct,q.discrimination]);
 const breakdown=sheet('Answer breakdown',['Question','Answer','Count','Share (%)'],[65,40,14,18]);for(const q of stats.items)for(const c of q.counts)breakdown.addRow([q.text,String(c.option),c.n,c.pct]);
 if(cats.length){const c=sheet('Competencies',['Competency','Mean score (%)','Mean coverage (%)','Scored responses'],[40,20,22,20]);for(const x of stats.categories)c.addRow([x.name,x.value,x.coverage,x.n]);}
 if(event.form.kind==='quiz'){const d=sheet('Score distribution',['Score band','Responses'],[30,18]);for(const x of stats.distribution)d.addRow([x.label,x.count]);}
 const raw=sheet('Responses',['Submitted (UTC)','Quiz points','Maximum points','Quiz score (%)',...cats.flatMap(c=>[c.name+' (%)',c.name+' coverage (%)']),...qs.map(q=>q.text)],[26,16,16,18,...cats.flatMap(()=>[24,24]),...qs.map(()=>42)]);
 for(const r of rows)raw.addRow([r.at,r.total?r.score:null,r.total||null,quizPercent(r),...cats.flatMap(c=>{const x=r.profile?.find(v=>v.id===c.id);return [x?.value??null,x?.coverage??null]}),...qs.map(q=>value(r.answers[q.id]))]);
 for(const s of book.worksheets){s.autoFilter={from:{row:1,column:1},to:{row:1,column:s.columnCount}};s.eachRow((r,i)=>{if(i>1){r.alignment={vertical:'top',wrapText:true};if(i%2===0)r.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF1F5F9'}};}});}
 return Buffer.from(await book.xlsx.writeBuffer()).toString('base64');
}
