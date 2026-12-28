'use client';
import {useState} from 'react';
type Layer={shape:string;color:string;points:number[];end:number[];label:string};
export type Scene={kind:'diagram'|'motion'|'hotspot';labels:string[];description:string;layers:Layer[]};
const colors:Record<string,string>={blue:'#79c6ff',mint:'#61e5ca',violet:'#b6a0ff',gold:'#ffd07b',rose:'#fb91ac',white:'#f1f5ff',slate:'#697eaa'};
export default function DiscoveryScene({scene,picked,select,disabled}:{scene:Scene;picked:number[];select:(v:number[])=>void;disabled:boolean}){
 const [value,setValue]=useState(0);
 const pins=scene.layers.filter(v=>v.shape==='pin');
 const motion=scene.kind==='motion';
 const describe=motion?scene.labels.join(' to '):scene.description;
 const toggle=(i:number)=>{if(!disabled)select(picked[0]===i?[]:[i])};
 const button={color:'#e6e9ff',borderRadius:10,padding:'7px 9px',border:'1px solid #7876a5',background:'#353650',cursor:'pointer',fontSize:12};
 return <div style={{background:'#191f34',borderRadius:13,padding:8,marginBottom:9,border:'1px solid #51577a'}}>
 <svg viewBox="0 0 300 200" aria-label={describe} role="img" style={{display:'block',width:'100%',background:'#141b30',borderRadius:9}}>
 {scene.layers.map(({shape,color,points,end,label},i)=>{
  if(shape==='pin')return null;
  const v=points.map((p,j)=>end.length?p+(end[j]-p)*value/100:p);
  const [x,y,u,w]=v,c=colors[color];
  if(shape==='circle'||shape==='ring')return <circle key={i} cx={x} cy={y} r={u} fill={shape==='ring'?'none':c} fillOpacity={.85} stroke={c} strokeWidth={2.5}/>;
  if(shape==='box')return <rect key={i} x={x} y={y} width={u} height={w} rx={Math.min(5,u/3,w/3)} fill={c} fillOpacity={.72} stroke={c}/>;
  if(shape==='text'){
   const width=Math.min(280,label.length*8.6);
   return <text key={i} x={Math.max(6+width/2,Math.min(x,294-width/2))} y={y+5} textAnchor="middle" fontSize="15" fontWeight="600" fill={c}>{label}</text>;
  }
  if(shape==='polygon')return <polygon key={i} points={v.join(' ')} fill={c} fillOpacity={.55} stroke={c}/>;
  return <g key={i}><polyline points={v.join(' ')} fill="none" stroke={c} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round"/>
   {shape==='arrow'&&<path d="M0 0 L-12 -6 L-12 6Z" fill={c} transform={'translate('+u+' '+w+') rotate('+Math.atan2(w-y,u-x)*180/Math.PI+')'}/>}</g>;
 })}
 {pins.map((p,i)=><g key={i} transform={'translate('+p.points.join(' ')+')'} onClick={()=>toggle(i)} style={{cursor:'pointer'}}>
 <circle r={15} fill={picked[0]===i?'#d2c5ff':'#222945'} stroke={colors[p.color]} strokeWidth={3}/>
 <text y={5} textAnchor="middle" fontSize={16} fontWeight={700} fill={picked[0]===i?'#171a32':'#fff'}>{i+1}</text></g>)}
 </svg>
 {motion?<div style={{paddingTop:8}}>
 <div style={{display:'flex',justifyContent:'space-between',gap:10,fontSize:12}}><span>{scene.labels[0]}</span><span>{scene.labels[1]}</span></div>
 <input aria-label={describe} type="range" min={0} max={100} step={1} value={value} disabled={disabled} style={{width:'100%',margin:'9px 0',accentColor:'#afa2ff'}}
 onChange={e=>{setValue(Number(e.target.value));select([])}}/>
 <button type="button" style={button} disabled={disabled} aria-pressed={picked.length>0} onClick={()=>toggle(value)}>{picked.length?'Selected · ':'Use position · '}{value}%</button>
 <small style={{display:'block',marginTop:6}}>Moving the slider clears your selection.</small></div>:<small style={{display:'block',marginTop:5,color:'#c7cce5'}}>{describe}</small>}
 {pins.length>0&&<div style={{display:'grid',gap:5,marginTop:7}}>{scene.labels.map((label,i)=><button key={i} type="button" aria-pressed={picked[0]===i} disabled={disabled} style={{...button,background:picked[0]===i?'#605593':'#303650'}} onClick={()=>toggle(i)}>{i+1} · {label}</button>)}</div>}
 {picked.length>0&&<button type="button" disabled={disabled} style={{...button,marginTop:7}} onClick={()=>select([])}>Clear selection</button>}
 </div>
}
