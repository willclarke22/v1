// Local diagnostic capture only: no model calls, no learner evidence inference.
export function exportDiagnostics(entry,p){
 const ch=entry.chapters.find(c=>c.id===p?.root);if(!ch)throw Error('Unknown export chapter');
 const finite=(v,max=1000000)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max?v:null;
 const dims=o=>Object.fromEntries(['width','height','scrollWidth','scrollHeight','left','top','scale','dpr','backingWidth','backingHeight'].map(k=>[k,finite(o?.[k])]));
 const samples=(Array.isArray(p.samples)?p.samples:[]).slice(-32).flatMap(s=>{if(!entry.scenes.has(s?.artifactId))return [];return [{artifactId:s.artifactId,cueId:typeof s.cueId==='string'?s.cueId.slice(0,80):null,time:finite(s.time),viewport:dims(s.viewport),content:dims(s.content),canvases:(Array.isArray(s.canvases)?s.canvases:[]).slice(0,8).map(dims),mode:['authored','fit','legacy','canvas-native','overflow','unknown'].includes(s.mode)?s.mode:'unknown'}];});
 const errors=(Array.isArray(p.errors)?p.errors:[]).slice(-20).map(e=>({artifactId:entry.scenes.has(e?.artifactId)?e.artifactId:null,message:typeof e?.message==='string'?e.message.slice(0,300):'Unknown error'}));
 return {schema:'myway-immersive-diagnostics-v1',at:new Date().toISOString(),experienceId:entry.id,root:ch.id,position:finite(p.position,ch.total),player:dims(p.player),stage:dims(p.stage),samples,errors,limitations:['Frame metrics are browser-reported, not trusted learner evidence.','Offline replay is not a recording of the actual visit.','No exact screen capture or live interaction video is provided.']};
}
