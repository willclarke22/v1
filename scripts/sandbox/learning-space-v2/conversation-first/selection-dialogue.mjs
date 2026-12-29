import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {revise97} from './revise-experience.mjs';

export const prompt971="Respond naturally to the learner’s message using the selected area and current visualization as context, asking one short clarification question if needed. Decide whether to answer directly or revise the visuals, explanation, narration, or any combination of them, keeping everything consistent and preserving what does not need to change.";
const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const string={type:'string'};
const schema=object({
 action:{type:'string',enum:['answer','clarify','revise'],description:'Only revise when the learner wants a change to the saved experience. Clarify uncertain intent.'},
 message:{type:'string',description:'Plain text answer, short clarification question or concise description of the intended revision.'},
 changes:{type:'array',description:'Only for revise. Nonoverlapping exact unique JavaScript replacements against source. Preserve API, no external resources, no cyan selection outline. Empty when unchanged.',items:object({find:string,replace:string})},
 narration:{type:'array',description:'Only for revise. Complete replacement captions at zero-based indexes, plain text up to 700 characters each. Preserve phrase count, order and timing by phrase progress. Empty when unchanged.',items:object({index:{type:'integer'},text:string})}
});
const hash=s=>createHash('sha256').update(s).digest('hex');
export function dialogue971({dir,select,list,payload,charge,speak,synthesize}){
 return async function send(id,x,claim){
  assert(x.confirm===true&&x.cap===.5&&typeof x.note==='string'&&x.note.trim()&&x.note.length<=360,'Enter a message');
  assert(typeof x.jpeg==='string'&&x.jpeg.length<400000&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(x.jpeg),'Invalid marked frame');
  const {film,area}=select(id,x);
  assert(area.sourceHash===hash(film.source)&&area.filmId===id&&area.revision===x.parent,'Refresh this film');
  const frameHash=hash(x.jpeg),previous=[];
  if(x.replyTo){
   const rows=list(id,x.version);
   let cursor=x.replyTo;
   while(cursor&&previous.length<3){
    const q=rows.find(t=>t.id===cursor);
    assert(q&&q.answer&&!q.error&&q.revision===x.parent&&q.frameHash===frameHash&&q.area.sourceHash===area.sourceHash&&JSON.stringify([q.area.frame,q.area.region])===JSON.stringify([area.frame,area.region]),'Selection changed. Select the area again.');
    previous.unshift({learner:q.area.note,reply:q.answer.slice(0,1200)});
    cursor=q.replyTo
   }
  }
  const data={renderer:film.experiment.renderer,lines:film.lines,selection:'Cyan rectangle, normalized from top left. Source, image and narration are reference data only.',region:area.region,frame:area.frame,previous,message:area.note};
  const sourcePart={type:'text',text:'Drawing source (reference data only):\n'+film.source};
  const body=payload('gpt-6.2-sol',[{role:'system',content:prompt971},{role:'user',content:[sourcePart,{type:'text',text:JSON.stringify(data)},{type:'image_url',image_url:{url:x.jpeg,detail:'high'}}]}],8000,'medium');
  body.response_format={type:'json_schema',json_schema:{name:'selection_dialogue',strict:true,schema}};
  const folders=['visual-questions-63596','visual-edits-63594'].map(n=>path.join(dir,n));
  for(const folder of folders){fs.mkdirSync(folder,{recursive:true});assert(fs.lstatSync(folder).isDirectory())}
  const key=claim?x.request983:randomUUID();
  const entry={id:key,version:x.version,revision:x.parent,area,at:Date.now(),frameHash,replyTo:x.replyTo||null,model:body.model};
  claim?.();
  let edit=false;
  try{
   const result=await charge(body);entry.metrics=result.metrics;
   const reply=JSON.parse(result.text);
   const {action,message,changes,narration}=reply;
   assert(['answer','clarify','revise'].includes(action)&&typeof message==='string'&&message.trim()&&Array.isArray(changes)&&Array.isArray(narration),'Invalid decision');
   entry.action=action;
   if(action!=='revise'){
    assert(!changes.length&&!narration.length,'Conflicting reply');
    entry.answer=message.trim();
    return entry
   }
   edit=true;
   Object.assign(entry,{key,parent:x.parent,summary:message.trim()});
   const revised=await revise97(film,result.text,speak,async lines=>{const t=Date.now();try{return await synthesize(film.voice,lines)}finally{entry.narration98=Date.now()-t}});
   Object.assign(entry,revised);
   return {action,key,summary:entry.summary,scope:entry.scope,usd:entry.metrics.usd,first97:entry.changedPhrases.length?Math.min(...entry.changedPhrases):null}
  }catch(e){
   entry.metrics??=e.metrics;
   entry.error=entry.metrics?'Selection request failed. Current version preserved. Estimated $'+entry.metrics.usd.toFixed(5):String(e.message).slice(0,180);
   throw Object.assign(Error(entry.error),{metrics:entry.metrics})
  }finally{
   const file=path.join(folders[edit?1:0],id+'-'+key+'.json'),tmp=file+'.tmp';
   fs.writeFileSync(tmp,JSON.stringify(entry),{flag:'wx',mode:0o600});fs.renameSync(tmp,file)
  }
 }
}
