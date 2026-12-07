export async function reportRequest(action,payload={}){
 const response=await fetch('/api/leadership-styles-report',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,payload}),signal:AbortSignal.timeout(25000)});
 let data;try{data=await response.json();}catch{throw Error('Class reporting is temporarily unavailable.');}
 if(!response.ok)throw Error(data.error||'Class reporting is temporarily unavailable.');
 return data;
}
