// Keep the routing decision independent of learner memory and answer generation.
const noise=new Set(('the a an of to in is am i it its this that these those my me we our what how does do will would could should did are you can when where why which who and or but so with between from for at by if on into about as than was were have had has them they their your again back return go revisit yesterday earlier previously previous last talk talked discuss discussed please explain tell give show example examples important relationship relation related difference differences understand want know really just happen happens more then there another one lets let topic sphere question work works affect affects different such using use mean means same').split(' '));
function terms(text){
 const raw=text.normalize('NFKC').replace(/π/giu,' pi ').replace(/[’']s\b/gi,' ').match(/[\p{L}\p{N}]+/gu)||[];
 return new Set(raw.map(t=>t.toLowerCase()).filter(t=>!noise.has(t)&&t.length>1).map(t=>{
  if(t==='cos')return 'cosine';
  if(t==='sin')return 'sine';
  return t.replace(/(.{4})(ism|ing)$/u,'$1').replace(/(.{3}[^sui])s$/u,'$1');
 }));
}
const intersect=(q,t)=>[...q].filter(k=>t.has(k)).length;
const direct=/^(?:(?:and|but|so) )?(?:why|how|why not|why is that|why does that happen|how so|can you explain that differently|can you show me that visually|what if (?:it|that) (?:gets |moves )?(?:faster|slower|increases|decreases|doubles|stops)|how would that change|what do you mean by that|go on|continue|tell me more|please continue|what next|can you elaborate|what do you mean|explain further|what about (?:it|that|the (?:other|first|second) one)|(?:can you )?(?:explain|show|repeat|simplify|expand on|go over) (?:that|it|this|the last part)(?: again| more simply)?|(?:can you )?give me another example|another example|how does (?:it|that|this) work|why (?:does|is) (?:it|that|this)(?: happen)?|what happens next|what if we reverse it|what if it doubles|(?:replay|show|repeat) (?:the |that )?(?:last |previous )?(?:visualization|animation|diagram|part|scene)(?: again)?)$/iu;
const dated=/\byesterday\b/i;
const recall=/\b(?:discussed|talked about|back to|revisit|return to|continue|previous|pick up|covered|learned|left off|discuss|learn|talk about|cover)\b/i;
const plainDate=/^(?:(?:can we|let'?s) )?(?:go back to|return to|continue from|revisit|pick up from) yesterday(?:'s (?:topic|lesson|discussion|conversation))?$|^what did we (?:discuss|learn|talk about|cover) yesterday$/i;
export function needsDate(text){return dated.test(text)&&recall.test(text)}
const canon=s=>s.toLowerCase().trim().replace(/[?!.]+$/u,'').replace(/\s+/gu,' ').trim();
export async function chooseRoute(x,{dates,vectors,cosine}){
 const start=performance.now(),text=x.text.trim(),phrase=canon(text);
 const label=text.replace(/^(?:can you |could you |please )?(?:explain |tell me about |what (?:is|are) |how (?:does|do) |why (?:does|do) )/i,'').replace(/[?!]+$/,'').trim()||text;
 let ranked=[],engine='Local wording',margin=0;
 function result(d,reason,rule){
  return {version:'6358',rule,topic:d?.id||'',title:d?.title||label.split(/\s+/).slice(0,5).join(' ').slice(0,56),reason,engine,ms:Math.round(performance.now()-start),margin,
   signals:ranked.slice(0,3).map(({d,anchors,hits,similarity,score})=>({title:d.title,anchors,hits,similarity,score})),
   related:ranked.filter(v=>v.d!==d&&v.similarity>=.30).slice(0,3).map(v=>v.d.id)};
 }
 if(x.newTopic)return result(null,'New sphere requested','forced');
 if(!x.items.length)return result(null,'First topic','empty');
 const current=x.items.find(d=>d.id===x.current);
 const yesterday=needsDate(text);
 let candidates=x.items;
 if(yesterday||(!current&&direct.test(phrase))){
  const day=new Date();day.setDate(day.getDate()-1);
  const stamp=t=>Number.isFinite(t)&&(!yesterday||new Date(t).toDateString()===day.toDateString())?t:0;
  const table=dates(stamp);
  const timed=candidates.map(d=>({d,at:Math.max(stamp(d.recentAt),table.get(d.id)||0)})).filter(t=>t.at>0).sort((a,b)=>b.at-a.at);
  if(!timed.length)return result(null,'No matching recent activity','no-date');
  if(!yesterday||plainDate.test(phrase))return result(timed[0].d,yesterday?'Most recent sphere from yesterday':'Continuing the last saved topic','recent');
  candidates=timed.map(t=>t.d);
 }
 if(current&&direct.test(phrase))return result(current,'Direct follow-up in the selected sphere','follow-up');
 const q=terms(text);
 if(yesterday)for(const term of ['pick','up','left','off','covered','learned','continue','discussion','lesson'])q.delete(term);
 if(!q.size)return result(null,'No clear subject or follow-up','unclear');
 const docs=candidates.map(d=>{
  const title=terms(d.title),desc=terms(String(d.description||'').slice(0,480));
  const anchors=intersect(q,title),linked=intersect(title,desc)>0;
  // Short catalog descriptions can supply a concrete object in an action follow-up.
  const action=desc.size<=5&&/\b(?:move|reverse|increase|decrease|faster|slower)\b/i.test(text)&&intersect(q,desc)<q.size;
  const hits=linked||action?intersect(q,desc):0;
  const exact=canon(d.title)===phrase;
  return {d,anchors,hits,exact,coverage:anchors/Math.max(1,title.size)};
 }).sort((a,b)=>Number(b.exact)-Number(a.exact)||b.anchors-a.anchors||b.hits-a.hits);
 const exact=docs.filter(d=>d.exact);
 if(exact.length===1)return result(exact[0].d,'Exact sphere title','exact');
 if(exact.length>1)return result(null,'Multiple spheres have that title','ambiguous');
 // Only sphere titles enter the semantic comparison. A misplaced exchange cannot vote.
 const [query,...emb]=await vectors([text,...docs.map(v=>v.d.title)]);
 if(query)engine=emb.every(Boolean)?'MiniLM + words':'MiniLM (partial) + words';
 ranked=docs.map((v,i)=>{
  const similarity=cosine(query,emb[i])??0;
  const score=.53*similarity+.28*v.anchors/q.size+.13*v.coverage+.06*v.hits/q.size;
  return {...v,similarity,score};
 }).sort((a,b)=>b.score-a.score);
 const top=ranked[0];
 margin=top.score-(ranked[1]?.score??0);
 const {anchors,hits,similarity}=top;
 const namesSubject=/^(?:(?:and|but|so) )?(?:what about|how about|tell me about|explain|what (?:is|are))\b/i.test(phrase);
 const partialSwitch=namesSubject&&q.size>anchors&&anchors===1&&hits<2&&similarity<.50;
 const named=!partialSwitch&&(anchors>=2||anchors>=1&&(q.size<=2||top.coverage===1||hits>=2||similarity>=.38));
 const semantic=similarity>=(namesSubject ? .68 : .62);
 const contextual=!partialSwitch&&hits>0&&(similarity>=.42||((!query||similarity>=.25)&&(hits>=2||q.size===1&&[...q][0].length>=5||hits===1&&q.size<=3&&/\b(?:move|reverse|increase|decrease|faster|slower)\b/i.test(text))));
 if(!named&&!semantic&&!contextual)return result(null,'No reliable match to a sphere title','new');
 if(ranked.length>1&&margin<.075&&(ranked[1].anchors||ranked[1].hits||ranked[1].similarity>=.35))return result(null,'Two spheres are close · keeping histories separate','ambiguous');
 if(!anchors&&semantic&&ranked.length>1&&margin<.11)return result(null,'Meaning overlaps several topics','ambiguous');
 return result(top.d,named?'Matched the sphere title':semantic?'Matched the meaning of the sphere title':'Matched the subject and its description',named?'title':semantic?'semantic':'context');
}
