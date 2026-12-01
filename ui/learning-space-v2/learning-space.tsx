'use client';
import { Component, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { demoTopics, demoRoots, embeddingText, placeFresh, placeTopic, projectRootEdges, normalizeEmbedding, nearestNeighbors, FIXTURE_MODEL, MINILM_MODEL, type LearningTopic, type TopicEmbedding, type DataSource } from '@/lib/learning-space-v2/space-core.mjs';
import type { CameraCommand, SceneQuality } from './space-scene';
import styles from './space.module.css';
import SavedExperience, { SAVED_REPLAY_ID } from './saved-experience';
// A local saved replay reference, not an imported learner record or semantic embedding.
const savedTopic=():LearningTopic=>({id:'local-learning01-replay',title:'Upper and Lower Motor Neurons',semanticDescription:'Facial motor pathways, bilateral cortical innervation and the distinction between upper and lower motor neuron lesions.',position:[0,0,0],embedding:null,activeExperienceId:SAVED_REPLAY_ID,source:'learner'});
const Scene=dynamic(()=>import('./space-scene').then(m=>m.SpaceScene),{ssr:false,loading:()=> <div className={styles.sceneLoading}>Opening the 3D space…</div>});

class SceneBoundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<div className={styles.sceneLoading}>3D rendering is unavailable. You can still use the topic list and enter topics. Select List mode and then 3D view to retry.</div>:this.props.children;}
}
export default function LearningSpace({allowLocalEmbeddings}:{allowLocalEmbeddings:boolean}){
  const [source,setSource]=useState<DataSource>('learner'),[topics,setTopics]=useState<LearningTopic[]>(()=>[savedTopic()]);
  const [selected,setSelected]=useState<string|null>(null),[rootId,setRootId]=useState<string|null>(null),[showRoots,setShowRoots]=useState(true);
  const [focused,setFocused]=useState<string|null>(null),preEntryFocus=useRef<string|null>(null),preEntrySelection=useRef<string|null>(null);
  const [quality,setQuality]=useState<SceneQuality>('balanced'),[ambient,setAmbient]=useState(false),[fadeBackground,setFadeBackground]=useState(true);
  const [chapterTitle,setChapterTitle]=useState('Why the whole face is affected');
  const [entry,setEntry]=useState<string|null>(null),[cameraArrived,setCameraArrived]=useState(false),[moving,setMoving]=useState(false);
  const [warm,setWarm]=useState(false),[replayState,setReplayState]=useState<'loading'|'ready'|'error'>('loading'),[warmAttempt,setWarmAttempt]=useState(0);
  const [command,setCommand]=useState<CameraCommand>({seq:0,kind:'overview'}),seq=useRef(0);
  const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[neighbor,setNeighbor]=useState('');
  const [mode,setMode]=useState<'fixture'|'minilm'>('fixture'),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const [draft,setDraft]=useState('');
  const [showScene,setShowScene]=useState(true);
  const [leftOpen,setLeftOpen]=useState(true),[rightOpen,setRightOpen]=useState(true);
  const roots=useMemo(()=>source==='demo'?demoRoots():[],[source]);
  const edges=useMemo(()=>showRoots?projectRootEdges(topics,roots,source):[],[topics,roots,source,showRoots]);
  const selectedTopic=topics.find(t=>t.id===selected),enteredTopic=topics.find(t=>t.id===entry),activeRoot=roots.find(r=>r.rootId===rootId);
  const neighbors=useMemo(()=>selectedTopic?nearestNeighbors(selectedTopic,topics).filter(n=>n.similarity>=.30):[],[selectedTopic,topics]);
  const replayTopic=enteredTopic??topics.find(t=>t.activeExperienceId===SAVED_REPLAY_ID);
  const immersive=cameraArrived&&!!enteredTopic&&(enteredTopic.activeExperienceId!==SAVED_REPLAY_ID||replayState!=='loading');
  // Preload the sole local saved replay after the space has settled, not during initial camera work or exit.
  // This is one silent frame, never a model request. Selection/entry can still warm it immediately.
  useEffect(()=>{if(source!=='learner'||warm||entry||moving||busy||!topics.some(t=>t.activeExperienceId===SAVED_REPLAY_ID))return;
    const timer=window.setTimeout(()=>{setReplayState('loading');setWarm(true);},900);return()=>window.clearTimeout(timer);
  },[source,warm,entry,moving,busy,topics]);
  // Only entry/experience locks the space. Outward movement never locks navigation.
  const locked=busy||entry!==null;
  const issue=useCallback((kind:CameraCommand['kind'],topicId?:string)=>{if(kind==='overview'){setFocused(null);setSelected(null);}const cmd={seq:++seq.current,kind,topicId};setCommand(cmd);setMoving(showScene&&kind!=='select');if(!showScene&&kind==='enter')setCameraArrived(true);},[showScene]);
  const done=useCallback((cmd:CameraCommand)=>{if(cmd.seq!==seq.current)return;setMoving(false);if(cmd.kind==='enter')setCameraArrived(true);},[]);
  // If WebGL is unavailable or the animation cannot complete, the accessible list remains usable.
  useEffect(()=>{if(!moving)return;const timeout=setTimeout(()=>{if(command.seq!==seq.current)return;setMoving(false);if(command.kind==='enter')setCameraArrived(true);},8000);return()=>clearTimeout(timeout);},[moving,command]);
  const action=useCallback((id:string,kind:'select'|'focus'|'enter')=>{if(locked)return;
    const hasReplay=topics.some(t=>t.id===id&&t.activeExperienceId===SAVED_REPLAY_ID);
    if(hasReplay&&(!warm||(kind==='enter'&&replayState==='error'))){setReplayState('loading');setWarm(true);if(warm)setWarmAttempt(n=>n+1);}else if(!hasReplay&&warm){setWarm(false);setReplayState('loading');}
    if(kind==='enter'){preEntryFocus.current=focused;preEntrySelection.current=selected;setChapterTitle('Why the whole face is affected');}
    setSelected(id);setRootId(null);setRightOpen(true);
    // Match the original: single click retargets the camera in overview; while
    // focused, single click inspects another topic without abandoning the focused orbit.
    if(kind==='select'&&!focused)issue('select',id);
    if(kind==='focus'){if(focused===id){setFocused(null);issue('unfocus',id);}else{setFocused(id);issue('focus',id);}}
    if(kind==='enter'){setFocused(id);setEntry(id);issue('enter',id);}
  },[locked,issue,focused,selected,topics,warm,replayState]);
  const exit=useCallback(()=>{setCameraArrived(false);setWarm(false);setReplayState('loading');setFocused(preEntryFocus.current);setSelected(preEntrySelection.current);setEntry(null);if(showScene)issue('exit');else setMoving(false);},[issue,showScene]);
  const chooseRoot=useCallback((id:string)=>{if(!locked){setRootId(id);setSelected(null);setRightOpen(true);}},[locked]);
  useEffect(()=>{if(!entry)return;const handle=(e:KeyboardEvent)=>{if(e.key==='Escape')exit();};window.addEventListener('keydown',handle);return()=>window.removeEventListener('keydown',handle);},[entry,exit]);
  useEffect(()=>{if(immersive)document.querySelector<HTMLButtonElement>('[data-replay-exit]')?.focus({preventScroll:true});},[immersive]);
  function switchData(next:DataSource){if(locked)return;setWarm(false);setReplayState('loading');setSource(next);setTopics(next==='demo'?demoTopics():[savedTopic()]);setSelected(null);setRootId(null);setEntry(null);setMode('fixture');setNeighbor('');setTitle('');setDescription('');setNotice(next==='demo'?'Synthetic demo data loaded. No learner evidence or database records.':'Local saved journey. No legacy data loaded.');issue('overview');}
  async function embed(list:Pick<LearningTopic,'title'|'semanticDescription'>[]):Promise<TopicEmbedding[]>{
    const res=await fetch('/api/learning-space-v2/embeddings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({texts:list.map(embeddingText)}),signal:AbortSignal.timeout(16000)});
    const body=await res.json();if(!res.ok)throw new Error(body.error||'Local embedding request failed.');
    if(body.model!==MINILM_MODEL||!Array.isArray(body.embeddings)||body.embeddings.length!==list.length)throw new Error('Unexpected embedding response.');
    return body.embeddings.map((e:TopicEmbedding)=>{if(e.model!==MINILM_MODEL)throw new Error('Embedding model mismatch.');return normalizeEmbedding(e.model,e.values);});
  }
  async function realLayout(){if(source!=='demo'||locked||!allowLocalEmbeddings||!topics.length)return;setBusy(true);setNotice('Requesting local MiniLM vectors for demo descriptions…');try{const embeddings=await embed(topics);setTopics(placeFresh(topics.map((t,i)=>({...t,embedding:embeddings[i]}))));setMode('minilm');setNeighbor('');setNotice('Real local MiniLM vectors used for this demo layout. This explicit re-layout moves all demo spheres.');if(!focused&&!selected)issue('overview');}catch(e){setNotice(e instanceof Error?e.message:'Local embedding failed.');}finally{setBusy(false);}}
  async function addDemo(e:FormEvent<HTMLFormElement>){e.preventDefault();if(source!=='demo'||locked||topics.length>=16)return;const name=title.trim(),desc=description.trim();if(!name||!desc)return;
    setBusy(true);try{
      let embedding:TopicEmbedding|null=null;
      if(mode==='minilm')embedding=(await embed([{title:name,semanticDescription:desc}]))[0];
      else if(neighbor){const chosen=topics.find(t=>t.id===neighbor);if(chosen?.embedding?.model===FIXTURE_MODEL)embedding=normalizeEmbedding(FIXTURE_MODEL,[...chosen.embedding.values]);}
      const newTopic:LearningTopic={id:`demo-${crypto.randomUUID()}`,title:name,semanticDescription:desc,position:[0,0,0],activeExperienceId:null,source:'demo',embedding};
      newTopic.position=placeTopic(newTopic,topics);setTopics([...topics,newTopic]);setSelected(newTopic.id);setRootId(null);setTitle('');setDescription('');setNeighbor('');setNotice(embedding?'Development topic placed using compatible vectors. Existing sphere coordinates preserved.':'Development topic placed without semantic classification. Existing sphere coordinates preserved.');setFocused(null);issue('select',newTopic.id);
    }catch(e){setNotice(e instanceof Error?e.message:'Could not add topic.');}finally{setBusy(false);}
  }
  return <main className={styles.space}>
    <header className={styles.header} inert={immersive}><span className={styles.version}>R6.9.2A.4 · saved replay</span><div className={styles.topRight}><span>{source==='demo'?'Demo · not learner data':'Learning Space'}</span><a href="/sandbox/probe-lab/learning-space">Original space</a></div></header>
    <div className={`${styles.shell} ${leftOpen?'':styles.leftClosed} ${rightOpen?'':styles.rightClosed}`} inert={immersive}>
      <aside className={styles.sidebar} aria-label='MyWay conversation and topics' hidden={!leftOpen}>
        <div className={styles.intro}><h1>MyWay</h1><p>Your personal learning space.</p></div>
        {source==='demo'&&<div className={styles.modeBar}><span className={styles.demoBadge}>Demo · not learner data</span><button disabled={locked} onClick={()=>switchData('learner')}>Exit demo</button></div>}
        <section className={styles.topicSection}><div className={styles.sectionTitle}><h2>Topics</h2><span>{topics.length}</span></div>
          {topics.length===0?<p className={styles.emptyText}>No active topics yet.</p>:<div className={styles.topicList}>{topics.map(t=><button key={t.id} disabled={locked} className={selected===t.id?styles.topicSelected:styles.topicButton} onClick={()=>action(t.id,'select')} aria-pressed={selected===t.id}><span className={styles.topicDot}/><span>{t.title}</span><span className={styles.smallArrow}>›</span></button>)}</div>}
        </section>
        <section className={styles.conversation}><div className={styles.sectionTitle}><h2>MyWay response</h2><span>Not connected</span></div><p className={styles.emptyText}>Open the saved topic to continue exploring. Live conversations will be connected in a later patch.</p></section>
      </aside>
      <button className={styles.leftToggle} aria-label={leftOpen?'Collapse MyWay panel':'Expand MyWay panel'} aria-expanded={leftOpen} onClick={()=>setLeftOpen(!leftOpen)}>{leftOpen?'‹':'›'}</button>
      <section className={styles.world} aria-label='Topic sphere space'>
        {showScene?<SceneBoundary><Scene topics={topics} edges={edges} selectedId={selected} focusedId={focused} selectedRootId={rootId} paused={immersive} quality={quality} ambient={ambient} fadeBackground={fadeBackground} command={command} locked={locked} onAction={action} onChooseRoot={chooseRoot} onDone={done}/></SceneBoundary>:<div className={styles.sceneLoading}>3D view paused. Select topics from the sidebar.</div>}
        <div className={styles.worldHeader}><span>{source==='demo'?'DEMO CONSTELLATION':'LEARNING SPACE'}</span><div><button disabled={locked} onClick={()=>issue('overview')}>Overview</button><button disabled={locked} onClick={()=>{setShowScene(!showScene);if(showScene){setMoving(false);seq.current++;}if(!showScene){setFocused(null);setSelected(null);const cmd:CameraCommand={seq:++seq.current,kind:'overview'};setCommand(cmd);setMoving(true);}}}>{showScene?'List mode':'3D view'}</button></div></div>
        {!topics.length&&<div className={styles.worldEmpty}><div className={styles.orb}/><h2>Your space starts here.</h2><p>New topics will appear when the learning engine is connected.</p><button disabled={locked} className={styles.primary} onClick={()=>switchData('learner')}>Return to saved journey</button></div>}
        <div className={styles.worldFooter}><div><span className={styles.legendDot}/> Topic <span className={styles.legendLine}/> Provisional shared root</div><span>Drag to rotate · scroll to zoom · click / double / triple-click</span></div>
      </section>
      <aside className={styles.details} aria-label='Selected topic and development controls' hidden={!rightOpen}>
        <section><p className={styles.kicker}>SELECTION</p>{selectedTopic?<><h2>{selectedTopic.title}</h2><p>{selectedTopic.semanticDescription}</p><div className={styles.actionRow}><button disabled={locked} onClick={()=>action(selectedTopic.id,'focus')}>{focused===selectedTopic.id?'Unfocus':'Focus'}</button><button className={styles.primary} disabled={locked} onClick={()=>action(selectedTopic.id,'enter')}>Enter topic</button></div><p className={styles.statusText}>{selectedTopic.activeExperienceId?'Saved experience ready':'No saved experience connected'}</p>{neighbors.length>0&&<><h3>Nearby concepts</h3><p className={styles.smallText}>{mode==='fixture'?'Synthetic vector neighbors — demo only.':'Local MiniLM similarity — navigation only.'}</p><div className={styles.neighborList}>{neighbors.map(n=><button disabled={locked} key={n.id} onClick={()=>action(n.id,'select')}>{topics.find(t=>t.id===n.id)?.title}</button>)}</div></>}</>:activeRoot?<><h2>Shared root</h2><p>{activeRoot.summary}</p><span className={styles.demoBadge}>Illustrative only</span><p className={styles.smallText}>No Model A assessment or real learner evidence is asserted.</p></>:<p>Select a sphere or relationship line to inspect it.</p>}</section>
        <section><div className={styles.sectionTitle}><h2>Connections</h2><label className={styles.toggle}><input type='checkbox' checked={showRoots} onChange={e=>{setShowRoots(e.target.checked);if(!e.target.checked)setRootId(null);}} disabled={locked}/> Show</label></div><p className={styles.smallText}>Positions represent subject matter. Lines represent shared-root records, not embedding similarity.</p>{source==='demo'&&showRoots&&roots.map(r=><button key={r.rootId} disabled={locked} className={styles.rootButton} onClick={()=>chooseRoot(r.rootId)}>Illustrative shared root <span>›</span></button>)}{source==='learner'&&<p className={styles.statusText}>No verified shared roots.</p>}</section>
        <details className={styles.dev}><summary>Graphics &amp; laptop performance</summary><label>Rendering detail<select value={quality} onChange={e=>setQuality(e.target.value as SceneQuality)} disabled={locked}><option value='battery'>Battery saver</option><option value='balanced'>Balanced (default)</option><option value='original'>Original detail</option></select></label><label className={styles.toggle}><input type='checkbox' checked={ambient} onChange={e=>setAmbient(e.target.checked)} disabled={locked}/> Ambient star &amp; sphere motion</label><label className={styles.toggle}><input type='checkbox' checked={fadeBackground} onChange={e=>setFadeBackground(e.target.checked)} disabled={locked}/> Fade other spheres in focus</label><p className={styles.smallText}>Spheres are solid in overview. Disable focus fading for all-solid spheres. With ambient motion off, the scene renders on demand and rests when settled. List mode releases the 3D scene.</p>{source==='learner'&&<button disabled={locked} onClick={()=>switchData('demo')}>Developer: isolated demo</button>}</details>
        {source==='demo'&&<details className={styles.dev}><summary>Demo tools · Test sphere placement</summary><p className={styles.smallText}>{mode==='fixture'?'Using synthetic geometry vectors, not real embeddings.':'Using real local MiniLM embeddings.'} Adding a topic preserves existing sphere coordinates.</p>{allowLocalEmbeddings&&mode==='fixture'&&<button className={styles.secondary} onClick={realLayout} disabled={locked}>Re-layout with local MiniLM</button>}{!allowLocalEmbeddings&&<p className={styles.statusText}>Optional local MiniLM preview is disabled.</p>}
          <form onSubmit={addDemo}><label>Development topic<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={80} required placeholder='e.g. Ion channels'/></label><label>Semantic description<textarea value={description} onChange={e=>setDescription(e.target.value)} required maxLength={1000} rows={3} placeholder='Describe the concepts in this topic.'/></label>{mode==='fixture'&&<label>Fixture neighbor (optional)<select value={neighbor} onChange={e=>setNeighbor(e.target.value)}><option value=''>Unclassified</option>{topics.filter(t=>t.embedding?.model===FIXTURE_MODEL).map(t=><option value={t.id} key={t.id}>{t.title}</option>)}</select></label>}<button type='submit' className={styles.secondary} disabled={locked||topics.length>=16||!title.trim()||!description.trim()}>{busy?'Working…':'Add demo sphere'}</button></form>{topics.length>=16&&<p className={styles.smallText}>Demo limit reached (16).</p>}</details>}
        {notice&&<div className={styles.notice} role='status'>{notice}</div>}
      </aside>
      <button className={styles.rightToggle} aria-label={rightOpen?'Collapse topic panel':'Expand topic panel'} aria-expanded={rightOpen} onClick={()=>setRightOpen(!rightOpen)}>{rightOpen?'›':'‹'}</button>
      <div className={styles.bottomComposer}><form onSubmit={e=>{e.preventDefault();setNotice('Message not sent: live Route / A / B / X is not connected in this saved replay preview.');setRightOpen(true);}}><textarea aria-label='Draft message to MyWay' value={draft} onChange={e=>setDraft(e.target.value)} placeholder='Ask MyWay something…' rows={3} maxLength={4000}/><button type='submit' disabled={!draft.trim()||locked}>Send</button></form><p>Saved replay preview · new messages are not sent</p></div>
    </div>
    {(warm||immersive)&&replayTopic&&<div className={styles.immersive} data-active={immersive} inert={!immersive} aria-hidden={!immersive} role={immersive?'dialog':undefined} aria-modal={immersive?true:undefined} aria-label={`Inside ${replayTopic.title}`}><header className={styles.replayHeader}><button onClick={exit} data-replay-exit>‹ Learning Space</button><div className={styles.replayHeading}><span>{replayTopic.title}</span>{replayTopic.activeExperienceId===SAVED_REPLAY_ID&&<span className={styles.replaySubtitle}>{chapterTitle}</span>}</div><span className={styles.replayHeaderEnd}/></header>{replayTopic.activeExperienceId===SAVED_REPLAY_ID?<SavedExperience onExit={exit} active={immersive} onState={setReplayState} onChapter={setChapterTitle} key={warmAttempt}/>:<div className={styles.innerStage}><h1>{replayTopic.title}</h1><p>No saved experience is connected to this topic yet.</p><button className={styles.primary} onClick={exit}>Return to the space</button></div>}</div>}
  </main>;
}
