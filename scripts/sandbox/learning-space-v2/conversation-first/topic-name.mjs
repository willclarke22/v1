// Naming adds one field to the existing reply, never a separate generation.
export const namingInstruction='Give this exploration a subject-centered topicLabel of at most five words, preferably under 40 characters. Use the learner’s language and any clarification. Name the subject without restating the question.';
export function namedSchema(base){
 const {json_schema:spec}=base;
 return {...base,json_schema:{...spec,name:'named_reply',schema:{...spec.schema,
  properties:{...spec.schema.properties,topicLabel:{type:'string'}},
  required:[...spec.schema.required,'topicLabel']}}};
}
export function validLabel(value){
 if(typeof value!=='string'||/[\r\n\x00-\x1f<>\u202a-\u202e\u2066-\u2069]/u.test(value))return '';
 const name=value.trim().replace(/\s+/gu,' ').replace(/^["“]+|["”]+$/gu,'').trim();
 if(!/[\p{L}\p{N}]/u.test(name)||name.split(' ').length>5||Array.from(name).length>56)return '';
 if(/[?!？…]$/u.test(name)||/^(?:topic(?: label)?\s*:|what['’]s |what is |how (?:do|does) |why (?:is|are) |tell me about |explain )/i.test(name)||/\b(and|or|the|of|between|to|with|for|vs|why|what|how|when)\.?$/i.test(name))return '';
 return name;
}
export function fallbackLabel(text){
 const words=String(text||'').replace(/^(?:what(?:['’]s| is| are)|how (?:does|do)|why (?:does|do|is|are)|tell me about|explain)\s+/i,'').replace(/^(?:the )?(?:difference|relationship) between\s+/i,'').replace(/[<>?!？\x00-\x1f]/g,' ').trim().split(/\s+/u).slice(0,5);
 while(words.length){
  const name=validLabel(words.join(' '));
  if(name)return name;
  words.pop();
 }
 return 'New topic';
}
