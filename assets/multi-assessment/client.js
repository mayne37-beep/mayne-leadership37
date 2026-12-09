export async function request(action,payload={}){
 const r=await fetch('/api/multi-assessment-report',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,payload}),signal:AbortSignal.timeout(25000)});let d;try{d=await r.json()}catch{throw Error('Reporting temporarily unavailable.')}
 if(!r.ok){const e=Error(d.error||'Reporting unavailable.');e.status=r.status;throw e;}return d;
}