import {createHash} from 'node:crypto';
const digest=s=>createHash('sha256').update(s).digest('hex');
const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
export function visualIndex(r){
 const f=r?.film;
 if(r?.phase!=='saved'||r.memory?.mode!=='auto'||!f?.source||typeof f.source!=='string'||!Array.isArray(f.lines)||!f.lines.length)return null;
 const sourceHash=digest(f.source);
 const version=digest(JSON.stringify([sourceHash,f.lines,f.experiment?.coreHash??null,r.format,r.environment]));
 const cues=f.lines.map((line,i)=>{
  const d=f.speech?.clips?.[i]?.duration;
  return {index:i,id:version.slice(0,16)+'-'+i,text:String(line).slice(0,240),seconds:Number.isFinite(d)&&d>0?d:null};
 });
 return {schema:'visual-memory-63591',id:r.id,topic:r.topic,version,sourceHash,renderer:r.format,style:r.environmentLabel||r.environment||f.experiment?.settings?.style||'Unspecified',
  surface:{width:1920,height:1080,origin:'top-left',regionUnits:'normalized 0..1'},
  paletteHints:[...new Set((f.source.slice(0,180000).match(/#(?:[a-f0-9]{8}|[a-f0-9]{6}|[a-f0-9]{3})\b/gi)||[]).map(v=>v.toLowerCase()))].slice(0,12),
  cues};
}
function frame(v,index){
 if(!v||!Number.isSafeInteger(v.i)||!index.cues[v.i]||![v.u,v.t,v.yaw,v.pitch].every(Number.isFinite)||v.u<0||v.u>1||v.t<0||v.t>86400||Math.abs(v.pitch)>1.4)return null;
 const {i,u,t,yaw,pitch}=v;
 return {i,u,t,yaw,pitch,cueId:index.cues[i].id};
}
export function checkpoint(v,index){
 if(!index||v?.version!==index.version||v.sourceHash!==index.sourceHash)return null;
 const last=frame(v.last,index);
 if(!last)return null;
 const shots=[];
 for(const s of (Array.isArray(v.shots)?v.shots:[]).slice(0,3)){
  const point=frame(s,index);
  if(!point||typeof s.jpeg!=='string'||s.jpeg.length>11000||!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(s.jpeg))continue;
  shots.push({...point,jpeg:s.jpeg});
 }
 return {version:index.version,sourceHash:index.sourceHash,last,shots};
}
export function visualRecord(r,playback){
 const index=visualIndex(r);if(!index)return null;
 const rows=(playback||[]).map(p=>({p,c:checkpoint(p.visual,index)})).filter(v=>v.c);
 const latest=rows.at(-1),set=rows.slice().reverse().find(v=>v.c.shots.length);
 return {...index,last:latest?.c.last??null,session:latest?.p.session??null,shots:set?.c.shots??[],shotSession:set?.p.session??null,
  controls:latest?{drags:latest.p.drags,seeks:latest.p.seeks,plays:latest.p.plays}:null,
  status:playback?.at(-1)?.error?'Playback error':latest?'Rendered frame recorded':'Source only'};
}
export function compact(v){
 if(!v)return null;
 const {id,version,renderer,style,paletteHints,last,status}=v;
 return {id,version,renderer,style,paletteHints,last,status,phrases:v.cues.length,frames:v.shots.length,reference:v.cues[last?.i??0]?.text};
}
