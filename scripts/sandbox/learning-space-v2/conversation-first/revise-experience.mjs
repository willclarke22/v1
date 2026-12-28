import assert from 'node:assert/strict';
import {applyChanges} from './target-edit.mjs';

export async function revise97(film,text,speak,synthesize){
 const data=JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/```$/,''));
 const {changes=[],narration=[]}=data;
 assert(Array.isArray(changes)&&Array.isArray(narration)&&narration.length<=film.lines.length);
 const source=changes.length?applyChanges(film,JSON.stringify({changes})):film.source;
 const lines=film.lines.slice(),changed=new Set();
 for(const item of narration){
  const {index,text}=item;
  assert(Number.isInteger(index)&&index>=0&&index<lines.length&&!changed.has(index),'Invalid phrase index');
  assert(typeof text==='string'&&text.trim()&&text.length<=700&&!text.includes('**'),'Invalid caption');
  const clean=text.replace(/\s+/g,' ').trim();
  if(clean!==lines[index]){changed.add(index);lines[index]=clean}
 }
 assert(changes.length||changed.size,'No usable changes');
 assert(lines.join(' ').length<=Math.max(24000,film.lines.join(' ').length),'Explanation too long');
 const spoken=lines.map((t,i)=>changed.has(i)?speak(t):film.spoken?.[i]||speak(t));
 assert(spoken.every(s=>s.trim()&&s.length<=1000),'Invalid narration');
 let speech=film.speech??null;
 if(film.voice==='off')speech=null;
 else if(changed.size){
  const clips=lines.map((_,i)=>changed.has(i)?null:speech?.clips?.[i]);
  const needed=lines.map((_,i)=>i).filter(i=>!clips[i]);
  const made=await synthesize(needed.map(i=>spoken[i]));
  assert(made?.clips?.length===needed.length,'Incomplete local narration');
  needed.forEach((i,n)=>{clips[i]=made.clips[n]});
  assert(clips.every(c=>c?.url&&Number.isFinite(c.duration)&&c.duration>0),'Missing local audio');
  speech={clips,ms:made.ms}
 }
 const scope=changed.size?(changes.length?'Visuals + explanation':'Explanation'):'Visuals';
 const experience={lines,spoken,speech,recorded:speech?.clips.map(c=>c.duration)??(changed.size?undefined:film.recorded),explanation97:changed.size?lines.join(' '):film.explanation97};
 return {source,experience,scope,changedPhrases:[...changed]}
}
