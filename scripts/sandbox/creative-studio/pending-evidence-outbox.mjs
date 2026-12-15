// Browser-side recovery only. No bearer tokens, no automatic replay under a new visit.
export function createPendingEvidenceOutbox(storage,artifactId,artifactHash){
 const prefix='myway-artistic-pending-v1:'+artifactId+':'+artifactHash+':';
 const valid=e=>e?.schema==='myway-artistic-observation-v1'&&e.artifact_id===artifactId&&e.artifact_sha256===artifactHash&&typeof e.client_event_id==='string'&&/^[a-f0-9-]{36}$/i.test(e.client_event_id);
 function list(){const rows=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(prefix))continue;try{const raw=storage.getItem(key);if(raw===null||raw.length>40000)continue;const e=JSON.parse(raw);if(valid(e)&&key===prefix+e.client_event_id)rows.push(e);}catch{}}return rows;}
 function put(e){if(!valid(e))throw Error('Wrong observation outbox scope');const key=prefix+e.client_event_id,text=JSON.stringify(e);if(text.length>40000)throw Error('Observation too large for browser recovery');const prior=storage.getItem(key);if(prior!==null&&prior!==text)throw Error('Conflicting browser observation');if(prior===null&&list().length>=200)throw Error('Browser recovery outbox full');storage.setItem(key,text);}
 function acknowledge(e){if(!valid(e))throw Error('Wrong observation outbox scope');const key=prefix+e.client_event_id;if(storage.getItem(key)===JSON.stringify(e))storage.removeItem(key);}
 return {list,put,acknowledge};
}
