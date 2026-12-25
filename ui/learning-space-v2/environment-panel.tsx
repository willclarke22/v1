'use client';
import {useEffect,useRef,useState} from 'react';
import {filmTitle,FilmDialog,FilmPoster} from './pilot-film';
import styles from './space.module.css';
type PublishedDemo={slug:string;url:string;credit:string;repository:string;license:string;credits:string;voice_excluded:boolean;mode:'published-link'};
type PosterAttribution={credit:string;title:string;copyright:string;source:string;repository:string;license:string;credits:string;changes:string;notice:string;third_party?:{text:string;url:string}[]};
export type EnvironmentRow={slug:string;name:string;category:string;capability:string;state:string;origin?:'myway-original'|'historical-reviewed';poster:boolean;preview?:string|null;demo?:PublishedDemo|null;poster_kind?:'myway-calibration'|'reviewed-original'|'myway-engine-poster'|'myway-showcase'|null;poster_attribution?:PosterAttribution|null;rights?:Record<string,string>|null};
function Poster({row,original}:{row:EnvironmentRow;original?:string|null}){
 const src=typeof row.preview==='string'&&row.preview.length<45000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(row.preview)?row.preview:null;
 const display=original??src;
 return <div className={styles.environmentPoster}>{display?<img src={display} alt="" decoding="async"/>:<span aria-hidden="true">◇</span>}</div>;
}
function publishedDemo(row:EnvironmentRow){
 if(filmTitle(row.slug))return null;
 const d=row.demo,repo='https://github.com/lemomo-ai/lemo-opuscar';
 return d&&d.mode==='published-link'&&d.slug===row.slug&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(row.slug)&&d.url==='https://lemomo-ai.github.io/lemo-opuscar/styles/'+row.slug+'/'&&d.repository===repo&&d.license===repo+'/blob/main/LICENSE'&&d.credits===repo+'/blob/main/styles/'+row.slug+'/demo/CREDITS'&&typeof d.credit==='string'&&typeof d.voice_excluded==='boolean'?d:null;
}
function safeSource(url:string){try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
function reviewedAttribution(row:EnvironmentRow){
 const a=row.poster_attribution,repo='https://github.com/lemomo-ai/lemo-opuscar',pin='439b98af08b04400f8fd8a8dd19cd773c0c96532';
 return row.poster_kind==='reviewed-original'&&a&&a.repository===repo&&a.license==='https://creativecommons.org/licenses/by/4.0/'&&a.source===repo+'/blob/'+pin+'/styles/'+row.slug+'/poster.jpg'&&a.credits===repo+'/blob/'+pin+'/styles/'+row.slug+'/demo/CREDITS'?a:null;
}
export default function EnvironmentPanel({pilotToken,rows,loading,error,selected,onSelect,exclude,disabled,loadDemoPoster}:{pilotToken?:string;rows:EnvironmentRow[];loadDemoPoster:(slug:string)=>Promise<string>;loading:boolean;error:string;selected:string|null;onSelect:(slug:string)=>void;exclude?:string|null;disabled?:boolean}){
 const [query,setQuery]=useState(''),[demoSlug,setDemoSlug]=useState<string|null>(null);
 const dialogRef=useRef<HTMLDialogElement>(null);
 const [fullPoster,setFullPoster]=useState<{slug:string;src:string|null;status:'ready'|'unavailable'}|null>(null);
 const demoRow=rows.find(r=>r.slug===demoSlug),demo=demoRow?publishedDemo(demoRow):null,posterCredit=demoRow?reviewedAttribution(demoRow):null;
 useEffect(()=>{const dialog=dialogRef.current;if(demoSlug&&dialog&&!dialog.open)dialog.showModal();},[demoSlug,demo]);
 // Only an open demo dialog requests the full local JPEG. List rows use bounded previews.
 useEffect(()=>{
  if(!demoSlug||!demo)return;
  let stale=false;setFullPoster(null);
  void loadDemoPoster(demoSlug).then(src=>{if(!stale)setFullPoster({slug:demoSlug,src,status:'ready'});}).catch(()=>{if(!stale)setFullPoster({slug:demoSlug,src:null,status:'unavailable'});});
  return ()=>{stale=true;};
 },[demoSlug,demo,loadDemoPoster]);
 const currentFull=fullPoster&&fullPoster.slug===demoSlug?fullPoster:null;
 const closeDemo=()=>{dialogRef.current?.close();setDemoSlug(null);};
 const filtered=rows.filter(r=>(r.name+' '+(filmTitle(r.slug)??'')+' '+r.slug+' '+r.category).toLowerCase().includes(query.trim().toLowerCase()));
 return <section className={styles.environmentPanel} aria-label="Artistic environments">
 <div className={styles.sectionTitle}><h2>Environments</h2><span>{rows.length}</span></div>
 <input aria-label="Search artistic environments" placeholder="Search environments…" value={query} onChange={e=>setQuery(e.target.value)}/>
 {loading?<p role="status">Loading environments…</p>:error?<p role="alert">{error}</p>:!filtered.length?<p>No matching environments.</p>:null}
 <div className={styles.environmentList}>{filtered.map(r=>{
 const local=filmTitle(r.slug),d=local||publishedDemo(r),a=local?null:reviewedAttribution(r);
 return <div key={r.slug} className={styles.environmentRow} onContextMenu={e=>{if(!d)return;e.preventDefault();e.stopPropagation();setDemoSlug(r.slug);}}>
 <button type="button" className={styles.environmentSelect} aria-pressed={selected===r.slug} disabled={disabled||r.state==='unavailable'||r.slug===exclude} onClick={()=>onSelect(r.slug)} onKeyDown={e=>{if(d&&(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))){e.preventDefault();setDemoSlug(r.slug);}}} title={d?r.capability+' · Right-click to preview demo':r.capability}>{local?<FilmPoster slug={r.slug} token={pilotToken}/>:<Poster row={r}/>}<span><strong>{r.name}</strong>{local&&<small>MyWay · {local}</small>}<small>{r.slug===exclude?'Current environment':r.state==='unavailable'?'Unavailable':r.category}</small>{a&&<small title={a.credit}>{r.slug==='memphis-diorama'?'EianLu · LemoLab':r.slug==='crayon-world'?'2nd1st · LemoLab':'LemoLab'} · {a.third_party?.length?'Source credits':'CC BY 4.0'}</small>}</span></button>
 {d&&<button type="button" className={styles.environmentDemoTrigger} aria-label={'Preview '+r.name+' demo'} aria-haspopup="dialog" title={local?"Preview "+local:"Preview published demo"} onClick={()=>setDemoSlug(r.slug)}><span aria-hidden="true">▷</span></button>}
 </div>;})}</div>
 {demoRow&&filmTitle(demoRow.slug)&&<FilmDialog key={demoRow.slug} slug={demoRow.slug} token={pilotToken} close={()=>setDemoSlug(null)}/>}
 {demoRow&&demo&&<dialog ref={dialogRef} aria-label={demoRow.name+' published demo'} className={styles.environmentDemoDialog} onClose={()=>setDemoSlug(null)} onClick={e=>{if(e.target===e.currentTarget)closeDemo();}}>
 <div className={styles.environmentDemoHeader}><h2>{demoRow.name}</h2><button type="button" onClick={closeDemo} aria-label="Close demo preview">×</button></div>
 <a className={styles.environmentDemoPreview} href={demo.url} target="_blank" rel="noopener noreferrer" aria-label={'Watch '+demoRow.name+' on the original gallery'}><Poster row={demoRow} original={currentFull?.src}/><span>{demoRow.origin==='myway-original'?'▶ Watch historical publisher demo ↗':'▶ Watch original demo ↗'}</span></a>
 {!currentFull?<p role="status" className={styles.environmentDemoQuality}>Loading full-size local preview…</p>:currentFull.status==='unavailable'?<p role="status" className={styles.environmentDemoQuality}>Full-size preview unavailable; MyWay calibration or local thumbnail remains if available.</p>:null}
 <p>{posterCredit?'Image: original publisher poster (private display review).':demoRow.poster_kind==='myway-showcase'?'Image: original MyWay artistic showcase (local HD where available); original publisher poster withheld. Private research only.':demoRow.poster_kind==='myway-engine-poster'?'Image: original MyWay engine study (HD where available); original publisher poster withheld. Private research only.':demoRow.poster_kind==='myway-calibration'?'Image: MyWay-authored qualification sample, not the original demo poster.':'Original poster withheld pending rights review.'} {demoRow.origin==='myway-original'?'Signal Desk is MyWay’s original replacement; the historical Living Screencast source remains quarantined. ':demoRow.rights?.local_historical_engine_research==='quarantined'?'Generation is quarantined pending source replacement or clearance. ':''}</p>
 {posterCredit&&<p><strong>{posterCredit.title}</strong> · <a href={posterCredit.repository} target="_blank" rel="noopener noreferrer">{posterCredit.credit}</a> · {posterCredit.copyright} · <a href={posterCredit.license} target="_blank" rel="noopener noreferrer">CC BY 4.0 (publisher contributions)</a> · <a href={posterCredit.source} target="_blank" rel="noopener noreferrer">Exact poster source</a> · <a href={posterCredit.credits} target="_blank" rel="noopener noreferrer">Versioned credits</a>. {posterCredit.changes}</p>}
 {posterCredit?.third_party?.length?<div><strong>Additional image and data credits</strong><ul>{posterCredit.third_party.filter(x=>typeof x.text==='string'&&typeof x.url==='string'&&safeSource(x.url)).map((x,i)=><li key={i}>{x.text} <a href={x.url} target="_blank" rel="noopener noreferrer">Source / terms</a></li>)}</ul></div>:null}
 <p>{demoRow.origin==='myway-original'?'Historical reference only — not a demo of Signal Desk. ':''}Opens the publisher’s current film in a new tab. No video is copied or hosted by MyWay.</p>
 <p><a href={demo.repository} target="_blank" rel="noopener noreferrer">{demo.credit}</a> · <a href={demo.license} target="_blank" rel="noopener noreferrer">License</a> · <a href={demo.credits} target="_blank" rel="noopener noreferrer">Film credits</a></p>
 <p>Original, unmodified publisher film. CC BY 4.0 applies to the publisher’s licensable contributions; third-party rights may differ.{demo.voice_excluded?' This film’s narration is excluded from that license.':''}</p>
 </dialog>}
 </section>;
}
