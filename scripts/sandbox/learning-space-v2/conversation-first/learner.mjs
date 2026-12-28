// Only these fixed phrases can cross topic boundaries.
export const patterns={
 motion:['Motion and change','Consider showing how a system changes over time.'],
 mechanism:['Cause and effect','Consider tracing how interacting parts produce the outcome.'],
 example:['Worked examples','Consider starting with a concrete worked example.'],
 diagram:['Spatial relationships','Consider mapping the parts and their positions visually.'],
 steps:['Step-by-step reasoning','Consider breaking the reasoning into short connected steps.'],
 comparison:['Comparisons','Consider contrasting two closely related cases.'],
 prediction:['Prediction','Consider illustrating a prediction and showing the result.'],
 notation:['Symbols and meaning','Consider connecting each symbol to its concrete meaning.']
};
const norm=v=>v.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function learnerIndex(){
 const records=new Map();
 function add(r,a){
  if(r.phase!=='saved'||r.memory?.mode!=='auto'||!r.topic||a?.status!=='Complete'||a.id!==r.id)return;
  for(const [i,n] of (a.notes||[]).entries()){
   if(n.source!=='current'||!n.quote||!r.input.includes(n.quote))continue;
   const key=n.target||r.id+'-'+i,old=records.get(key);
   if(n.target&&(!old||old.topic!==r.topic||old.retired||old.kind!==n.kind))continue;
   if(!n.target&&n.proposal!=='create')continue;
   const row=old||{topic:r.topic,title:r.title,kind:n.kind,history:[]};
   const signal=n.pattern||'none',code=signal.split(':')[1],role=signal.split(':')[0];
   const tag=Object.hasOwn(patterns,code)&&['support','challenge','question'].includes(role);
   const proposal=n.proposal;
   if(!['create','revise','strengthen','weaken','retire'].includes(proposal))continue;
   if(proposal==='retire'){row.retired=true;row.role='retired'}
   else if(proposal==='weaken'){row.role='paused'}
   else if(tag&&!n.alternative&&n.confidence!=='low'&&norm(n.quote).length>=6&&
    (role==='question'?['possible misconception','uncertainty'].includes(n.kind):['teaching preference','correction'].includes(n.kind))){
    row.code=code;row.role=role;row.quote=n.quote;row.at=r.at;row.turn=r.id;
   }else if(proposal==='revise'||n.alternative)row.role='paused';
   row.history.push({action:proposal,role:row.role,code:row.code,turn:r.id,at:r.at,quote:n.quote});
   records.set(key,row);
  }
 }
 function overview(exclude){
  const output=[];
  for(const [code,[label,hint]] of Object.entries(patterns)){
   const sources=[...records.values()].filter(t=>t.topic!==exclude&&t.code===code);
   if(!sources.length)continue;
   const count=role=>{
    const ids=new Set(),quotes=new Set(),names=new Set();
    for(const v of sources.filter(x=>x.role===role)){
     const q=norm(v.quote),name=norm(v.title||v.topic);
     if(ids.has(v.topic)||quotes.has(q)||names.has(name))continue;
     ids.add(v.topic);quotes.add(q);names.add(name);
    }
    return ids.size;
   };
   const support=count('support'),challenge=count('challenge'),questions=count('question');
   const state=challenge?(support?'Mixed evidence':'Contrary evidence'):support>=2?'Tentative preference':questions>=2?'Open question':'Insufficient evidence';
   output.push({code,label,hint,state,support,challenge,questions,sources});
  }
  return output;
 }
 function suggestion(text){
  if(/\b(instead|only|avoid|ignore|forget|stop|without|don't|do not|no|not|prefer|just|start over)\b/iu.test(text)||text.trim().length<8)return null;
  if(/^(thank you|thanks|hello|okay|good morning|good night)\b/i.test(text))return null;
  const relevance={mechanism:/\b(why|cause|how|work|works|happen)\b/i,motion:/\b(move|moves|motion|change|changes|rotate|over time|flow)\b/i,steps:/\b(steps|process|solve|calculate)\b/i,notation:/[=π√]|\b(symbol|equation|formula|notation)\b/i,comparison:/\b(compare|difference|between|versus|vs)\b/i,diagram:/\b(where|shape|parts|structure|location|diagram)\b/i,example:/\b(example|case|apply)\b/i,prediction:/\b(predict|what if|will happen)\b/i};
  const score=t=>Number(relevance[t.code].test(text))*10+Math.min(9,t.support);
  const item=overview().filter(t=>t.state==='Tentative preference').sort((a,b)=>score(b)-score(a))[0];
  return item?{code:item.code,support:item.support,hint:item.hint}:null;
 }
 function probe(topic,exclude){
  const row=overview(exclude).find(v=>v.sources.some(s=>s.topic===topic&&['question','support','challenge'].includes(s.role))&&(v.questions>=2||v.support>=2||v.support&&v.challenge&&v.sources.some(s=>s.role==='support'&&v.sources.some(c=>c.role==='challenge'&&c.topic!==s.topic&&norm(c.title)!==norm(s.title)))));
  return row?{code:row.code,focus:row.label}:null;
 }
 return {add,overview,suggestion,probe};
}
