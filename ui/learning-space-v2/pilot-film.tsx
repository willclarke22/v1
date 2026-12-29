'use client';
import {useEffect,useRef,useState} from 'react';
import styles from './space.module.css';

export function filmTitle(slug:string){
 switch(slug){
  case 'blueprint': return 'Blueprint';
  case 'hd-2d': return 'Pixel Grove';
  case 'newsreel': return 'Homeward';
  case 'impasto': return 'The Red Kite';
  default: return null;
 }
}
type Props={slug:string;token?:string};
function usePrivateMedia({slug,token}:Props,kind:'poster'|'movie'){
 const [media,setMedia]=useState<{key:string;url:string}|null>(null);
 const key=slug+'/'+kind;
 useEffect(()=>{
  if(!token||!filmTitle(slug))return;
  const controller=new AbortController();
  let url='';
  setMedia(null);
  async function load(){
   const cf=token!.startsWith('cf1054:');
   const base=cf?'http://127.0.0.1:3006/cf/pilot-':'http://127.0.0.1:8880/live/pilot-';
   const headers:Record<string,string>=cf?{'X-MyWay':token!.slice(7)}:{'x-myway-live-token':token!};
   const response=await fetch(base+kind+'?slug='+encodeURIComponent(slug),{
    headers,cache:'no-store',redirect:'error',credentials:'omit',signal:controller.signal
   });
   if(!response.ok||response.headers.get('content-type')!==(kind==='movie'?'video/mp4':'image/jpeg'))throw Error();
   const data=await response.blob();
   if(controller.signal.aborted)return;
   url=URL.createObjectURL(data);
   setMedia({key,url});
  }
  void load().catch(()=>{if(!controller.signal.aborted)setMedia({key,url:''})});
  return ()=>{controller.abort();if(url)URL.revokeObjectURL(url)};
 },[slug,token,kind,key]);
 return !token?'':media?.key===key?media.url:null;
}
export function FilmPoster(props:Props){
 const src=usePrivateMedia(props,'poster');
 return <div className={styles.environmentPoster}>{src?<img src={src} decoding="async" alt=""/>:<span aria-label={src===null?'Loading poster':'Poster unavailable'}>◇</span>}</div>;
}
export function FilmDialog({slug,token,close}:Props&{close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const player=useRef<HTMLVideoElement>(null);
 const [failed,setFailed]=useState(false);
 const src=usePrivateMedia({slug,token},'movie');
 const title=filmTitle(slug);
 useEffect(()=>{
  const el=dialog.current;
  if(el&&!el.open)el.showModal();
 },[]);
 useEffect(()=>{
  const video=player.current;
  if(video&&src)void video.play().catch(()=>{/* Native play remains available. */});
  return ()=>{video?.pause()};
 },[src]);
 return <dialog ref={dialog} className={styles.environmentDemoDialog} style={{width:'min(1040px,95vw)'}} aria-label={title+' demo'} onClose={close} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
 <div className={styles.environmentDemoHeader}><h2>{title}</h2><button type="button" aria-label="Close demo preview" onClick={()=>dialog.current?.close()}>×</button></div>
 {failed||src===''?<p role="alert">Local film unavailable. Check the private pilot installation and reopen this preview.</p>:src===null?<p role="status">Loading local film…</p>:<video ref={player} aria-label={title||'Original film'} src={src} controls playsInline controlsList="nodownload noremoteplayback" disableRemotePlayback onError={()=>setFailed(true)} style={{display:'block',width:'100%',maxHeight:'70dvh',aspectRatio:'16 / 9',background:'#08080b'}}/>}
 <p>MyWay Original · Private preview · 1080p
 {src&&!failed&&<label style={{float:'right'}}>Speed <select defaultValue="1" style={{background:'#211a30',color:'white'}} onChange={e=>{if(player.current)player.current.playbackRate=Number(e.target.value)}}>{[0.5,0.75,1,1.25,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}</select></label>}</p>
 </dialog>;
}
