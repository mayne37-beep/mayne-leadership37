export const styleIds=['transformational','transactional','servant','laissezFaire'];
export const styleNames=['Transformational','Transactional','Servant','Laissez-faire'];
export function visualSummary(data){
 const count=data.count;
 const categories=styleIds.map((id,i)=>({id,label:styleNames[i],count:data.leaders[id]||0}));
 categories.push({id:'tied',label:'Tied highest scores',count:data.tied||0},{id:'provisional',label:'Provisional results',count:data.provisional||0});
 return {averages:styleIds.map((id,i)=>({id,label:styleNames[i],score:data.means[id],width:data.means[id]===null?0:Math.max(0,Math.min(100,(data.means[id]-1)*25))})),categories:categories.map(c=>({...c,percent:count?c.count/count*100:0})),count};
}
