'use client';
import {shortTopicTitle} from './topic-labels.mjs';
import DiscoveryScene,{type Scene} from './a2-scene';
import {useState} from 'react';
type Activity={kind:'choice'|'order'|'trend'|'scale';labels:string[]};
export type Probe={activity?:Activity|Scene|null;turn?:string;sourceTurn?:string;id:string;revision:number;title:string;question:string;state:'later'|'open'};
export default function A2Sidebar({item,respond}:{item:Probe;respond:(action:string,answer?:string,selection?:number[])=>Promise<void>}){
 const [text,write]=useState(''),[saving,wait]=useState(false),[error,fail]=useState('');
 const [picked,pick]=useState<number[]>([]);
 const a=item.activity;
 const complete=!picked.length||a?.kind!=='order'||picked.length===a.labels.length;
 const limit=picked.length?800:1200;
 const valid=complete&&(picked.length>0||!!text.trim())&&text.length<=limit;
 async function save(action:string){
  if(saving||(action==='answer'&&!valid))return;
  wait(true);fail('');
  try{await respond(action,action==='answer'?text.trim():undefined,action==='answer'&&picked.length?picked:undefined)}
  catch{fail('Could not confirm the save. Check the A2 tab.')}
  finally{wait(false)}
 }
 const pill={border:0,borderRadius:16,padding:'6px 11px',background:'#515569',color:'#ebedff',fontSize:12,cursor:'pointer'};
 return <section aria-label="Optional discovery" style={{borderRadius:16,background:'linear-gradient(120deg,#344156,#403b55)',border:'1px solid #69718b',boxShadow:'0 6px 16px #0e102033',color:'#f2f3ff',padding:14,marginBottom:12,overflowWrap:'anywhere'}} onKeyDown={e=>e.stopPropagation()}>
 <div style={{fontSize:11,fontWeight:700,letterSpacing:1,color:'#c6ceff'}}>{item.sourceTurn?'REVISIT':'DISCOVERY'} · {shortTopicTitle(item.title||'')}</div>
 {item.state==='later'?<button type="button" disabled={saving} style={{...pill,marginTop:8}} onClick={()=>save('resume')}>Resume question</button>:<>
 <p style={{color:'#f2f3ff',fontSize:15,lineHeight:1.45,margin:'9px 0'}}>{item.question}</p>
 {a&&'layers' in a&&<DiscoveryScene scene={a} picked={picked} select={pick} disabled={saving}/>}
 {a&&'layers' in a&&text.length>limit&&<p>Shorten your explanation or clear your selection.</p>}
 {a&&!('layers' in a)&&<div role="group"  aria-label={item.question} style={{marginBottom:10}}>
 <small style={{color:'#c6ceff'}}>{a.kind==='order'?'Tap in order · tap again to remove':a.kind==='scale'?'Pick a position':a.kind==='trend'?'Choose the shape you expect':'Choose one'}</small>
 {a.kind==='scale'&&<div style={{display:'flex',justifyContent:'space-between',gap:12,fontSize:12,marginTop:6}}><span>{a.labels[0]}</span><span style={{textAlign:'right'}}>{a.labels[1]}</span></div>}
 <div style={{display:'grid',gridTemplateColumns:a.kind==='scale'?'repeat(5,minmax(0,1fr))':a.kind==='trend'?'repeat(2,minmax(0,1fr))':'minmax(0,1fr)',gap:5,marginTop:6}}>
 {(a.kind==='scale'?['1','2','3','4','5']:a.labels).map((label,i)=>{
 const rank=picked.indexOf(i),on=rank>=0;
 return <button key={i} type="button" disabled={saving} aria-pressed={on}
 onClick={()=>pick(old=>a.kind==='order'?(old.includes(i)?old.filter(v=>v!==i):[...old,i]):old[0]===i?[]:[i])}
 style={{...pill,borderRadius:10,padding:'8px 5px',minHeight:38,minWidth:0,whiteSpace:'normal',overflowWrap:'anywhere',background:on?'#524d85':'#242a40',border:on?'1px solid #c6bcff':'1px solid #626984',color:'#f0f2ff'}}>
 {a.kind==='trend'&&<svg aria-hidden="true" viewBox="0 0 96 50" style={{display:'block',width:'100%',height:48}}>
 <path d="M9 4V44H91 M10 24H91" stroke="#79849e" strokeWidth="1" fill="none"/>
 <path d={['M13 39L86 9','M13 9L86 39','M13 24H86','M13 39Q49 -23 86 39','M13 9Q49 71 86 9'][i]} fill="none" stroke={on?'#e1daff':'#98caff'} strokeWidth="3.4" strokeLinecap="round"/>
 </svg>}
 {on&&a.kind!=='scale'&&(a.kind==='order'?(rank+1)+'. ':'✓ ')}{label}</button>;
 })}
 </div>
 <div aria-live="polite" style={{fontSize:12,color:'#d8dafa',marginTop:5}}>
 {a.kind==='order'&&picked.length>0&&<p style={{margin:'5px 0'}}>{picked.map(i=>a.labels[i]).join(' → ')}{!complete?' · Choose the remaining steps':''}</p>}
 {picked.length>0&&<button type="button" style={pill} disabled={saving} onClick={()=>pick([])}>Clear selection</button>}
 {text.length>limit&&<p>Shorten your explanation to {limit} characters or clear the selection.</p>}
 </div></div>}
 <textarea aria-label="Your discovery response" rows={2} maxLength={limit} disabled={saving} value={text} onChange={e=>write(e.target.value)} placeholder={picked.length?"Explain your thinking (optional)":"Or answer in your own words"} style={{width:'100%',boxSizing:'border-box',borderRadius:10,padding:9,resize:'vertical',background:'#242937',border:'1px solid #79819a',color:'#f1f2ff'}}/>
 <div style={{display:'flex',flexWrap:'wrap',gap:6,marginTop:6}}>
 <button type="button" style={{...pill,background:'#aebafa',color:'#191b32',fontWeight:600}} disabled={saving||!valid} onClick={()=>save('answer')}>Save answer</button>
 <button type="button" style={pill} disabled={saving} onClick={()=>save('later')}>Later</button>
 <button type="button" style={pill} disabled={saving} onClick={()=>save('skip')}>Skip</button></div>
 <small style={{color:'#cbd0e6'}}>Optional · Saved answers can guide future teaching and discovery.</small></>}
 {error&&<p role="status">{error}</p>}</section>
}
