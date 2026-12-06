// Selected chapter retains legacy replay paths. Other chapters get bounded sampled coverage.
export async function addJourneyReplays({state,root,selectedReplay,entries,render,maxBytes=138*1024*1024,maxChapters=12}){
 const roots=state.turns.filter(t=>t.topic_id===root.topic_id).map(t=>state.artifacts[t.variants?.bx]).filter(a=>a&&!a.parent_id&&a.variant==='bx');
 const rows=[];let attempted=0;
 for(const a of roots){
  if(a.id===root.id){rows.push({root:a.id,path:'replay/manifest.json',status:selectedReplay.status,selected:true});continue;}
  const prefix='replay/chapters/'+a.id+'/';let report;
  try{
   if(!/^t[0-9]+-bx$/.test(a.id))throw Error('Unexpected chapter identity');
   if(attempted>=maxChapters)throw Error('Chapter render limit reached');
   if(entries.reduce((n,[,v])=>n+Buffer.byteLength(v),0)>=maxBytes)throw Error('ZIP media budget reached');
   attempted++;const {timeline,result}=await render(a);const used=()=>entries.reduce((n,[,v])=>n+Buffer.byteLength(v),0);
   const included=[];const timelineText=JSON.stringify(timeline,null,2);
   if(used()+Buffer.byteLength(timelineText)<=maxBytes)entries.push([prefix+'composition.json',timelineText]);
   for(const shot of result.screenshots??[]){if(!/^frame-\d{3}\.png$/.test(shot.file)||included.includes(shot.file)||!Buffer.isBuffer(shot.bytes)||shot.bytes.length>4*1024*1024||used()+shot.bytes.length>maxBytes)continue;entries.push([prefix+'screenshots/'+shot.file,shot.bytes]);included.push(shot.file);}
   report={...result.manifest,status:included.length?'screenshots_only':'omitted',video_sha256:null,bytes:0,screenshots:(result.manifest.screenshots??[]).filter(s=>included.includes(s.file)),screenshots_omitted:(result.manifest.screenshots??[]).length-included.length,limitation:'Sampled independent replay; no live interaction reconstruction.'};
  }catch(e){report={status:'unavailable',reason:String(e.message).slice(0,500)};}
  entries.push([prefix+'manifest.json',JSON.stringify(report,null,2)]);rows.push({root:a.id,path:prefix+'manifest.json',status:report.status,reason:report.reason??null});
 }
 entries.push(['replay/journey-manifest.json',JSON.stringify({schema:'myway-journey-replay-v1',topic_id:root.topic_id,selected_root:root.id,chapters:rows,limitations:['Selected chapter attempts full replay; other chapters use bounded screenshot sampling.','Actual learner events remain in session state.','Unrendered chapters are explicitly listed.']},null,2)]);
 return rows;
}
