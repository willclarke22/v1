'use client';
import {visible104} from './reveal104.mjs';
import {fill102} from './topic-art.mjs';
import {forget103} from './texture-cache.mjs';
import {positions10,read10,view10,write10} from './spatial-view.mjs';
import A2Sidebar from './a2-sidebar';
import {JourneyCost98,inConversation,useConversationFirst,ConversationPlayer} from './unified-first';
import {pendingFromProgress,appendPending,type PendingTopic} from './pending-topic.mjs';
import {TextureStats101} from './texture-cache-panel';
import type {ArtworkCatalog} from './artwork-textures';
import { Component, useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import TurnPerformance,{type TurnMeasurements,type DiscoveryMeasurements,type BridgeCompletion} from './turn-performance';
import GenerationSettings,{NarrationSettings,type CinematicCapabilities} from './generation-settings';
import {singleFlightPoll} from './single-flight-poll.mjs';
import {awaitLearningOperation,readOperationReceipt,forgetOperationReceipt} from './learning-operation.mjs';
import { demoTopics, demoRoots, embeddingText, placeFresh, placeTopic, projectRootEdges, normalizeEmbedding, nearestNeighbors, FIXTURE_MODEL, MINILM_MODEL, type LearningTopic, type TopicEmbedding, type DataSource, type Position3D, type SharedRootProjection } from '@/lib/learning-space-v2/space-core.mjs';
import type { CameraCommand, SceneQuality } from './space-scene';
import styles from './space.module.css';
import {observeComposerClearance} from './composer-clearance.mjs';
import ClarificationChoices, {type ClarificationQuestion,type ClarificationSelection} from './clarification-choices';
import DiscoveryChoices, {type DiscoveryStatus,type DiscoverySelection,type DiscoveryVisual,type DiscoveryPresentation} from './discovery-choices';
import type {DiscoveryInteraction,DiscoverySceneRun} from './discovery-scene';
import JourneyPanel from './journey-panel';
import ModelAPanel from './model-a-panel';
import ModelA2Panel from './model-a2-panel';
import ModelBPanel from './model-b-panel';
import {shortTopicTitle} from './topic-labels.mjs';
import EnvironmentPanel, {type EnvironmentRow} from './environment-panel';
import {createEnvironmentDemoPosterLoader} from './environment-demo-poster.mjs';
import SavedExperience, { SAVED_REPLAY_ID, type FollowupRequest } from './saved-experience';
import {updateReadyChapters,consumeReadyChapter,discoveryOpportunity,discoveryMatches,discoveryPresentation,planDiscoveryTravel,travelActive,travelDestination,travelEvent,type DiscoveryTravel} from './discovery-journey.mjs';
// A local saved replay reference, not an imported learner record or semantic embedding.
const savedTopic=():LearningTopic=>({id:'local-learning01-replay',title:'Upper and Lower Motor Neurons',semanticDescription:'Facial motor pathways, bilateral cortical innervation and the distinction between upper and lower motor neuron lesions.',position:[0,0,0],embedding:null,activeExperienceId:SAVED_REPLAY_ID,source:'learner'});
type ArtisticVersion={id:string;turn_id:string;title:string;environment:string|null;alternative_of:string|null};
type CatalogItem={artisticVersions?:ArtisticVersion[];id:string;title:string;description:string;chapterTitle:string;chapterCount:number;topicId?:string|null;artifactIds?:string[];live?:boolean;latestArtifactId?:string|null};
type SpatialTopic=LearningTopic&{identity:string;latestArtifactId:string;latestArtifactHash:string;manual:boolean};
type SpatialRoot=SharedRootProjection&{uncertainty?:string};
type SpatialState={topics:SpatialTopic[];roots:SpatialRoot[];withheld:number;ready:Record<string,string>;embeddingStatus:'empty'|'partial'|'ready'};
type AssessmentCost={calls:number;known_usd:number;unknown:number};
type GenerationCost={id:string;kind:"generation"|"revision";known_usd:number;incomplete:boolean;a1_initial?:AssessmentCost;a1_memory?:AssessmentCost;a1_other?:AssessmentCost;artistic_b?:AssessmentCost;performance?:TurnMeasurements;discovery_performance?:DiscoveryMeasurements;bridge_completion?:BridgeCompletion};
type LiveStatus={unifiedCreator?:boolean;artisticDeliveryEnabled?:boolean;artisticVoice?:string;kokoroPrepared?:boolean;cinematicCapabilities?:CinematicCapabilities|null;artisticEvidenceEnabled?:boolean;artisticFollowupEnabled?:boolean;explicitOnly?:boolean;latestGeneration?:GenerationCost|null;enabled:boolean;token:string;models:string[];defaults:Record<string,string>;minimumReserve:number;openLive?:boolean;billingSummary?:{spent:number;unknown:number}|null;authorization?:{limit:number|null;unlimited?:boolean;spent:number;reserve:number;adaptive_auto?:boolean;recovery_reserved_usd?:number}|null;pending?:boolean;billingLock?:string|null;busy?:boolean;adaptive?:{waiting:{root:string;eventId:string;reason:string}[];active?:{root:string;eventId:string}|null;error?:string|null}};
// Decide before the first hook effect. cf.enabled is still false on first paint.
function legacyRuntime1054(){
 return !inConversation()&&window.location.origin==='http://127.0.0.1:3001'&&new URLSearchParams(window.location.search).get('legacy')==='1';
}
const liveBase='http://127.0.0.1:8880/live/';
const phaseLabels:Record<string,string>={ROUTE:'Finding the topic',A:'Understanding your question',A_FOCUSED:'Reviewing learning history',clarification:'A question before we explore',B_CREATE:'Creating your learning experience',creator_preview:'Inspecting the visual experience',creator_refine:'Refining your learning experience',B_SKETCH:'Imagining your learning experience',B_DESIGN:'Designing your learning experience',X_IMPLEMENT:'Preparing the visualization',narration:'Preparing narration',saving:'Saving your experience'};
// Only known public production stages are shown; never display provider reasoning.
function artisticPhaseLabel(phase:string){const p=phase.slice('artistic_production: '.length).toLowerCase();if(/inspect|render|qualif|preflight/.test(p))return 'Inspecting your cinematic experience';if(/narrat|speech|audio/.test(p))return 'Preparing narration';if(/failed|interrupt|limit|stopped/.test(p))return 'Production stopped · saving diagnostics';if(p==='complete')return 'Saving your cinematic experience';return 'Creating your cinematic experience';}
const defaultCatalog:CatalogItem[]=[];
function catalogTopics(items:CatalogItem[],previous:LearningTopic[]=[],projected:SpatialTopic[]=[],pins?:Record<string,Position3D>):LearningTopic[]{
 const placed:LearningTopic[]=[],unplaced:LearningTopic[]=[];
 for(const item of items){const id=item.id===SAVED_REPLAY_ID?savedTopic().id:'local-'+item.id;const real=item.live?projected.find(t=>t.id===id&&t.activeExperienceId===item.id):null;const old=previous.find(t=>t.id===id&&t.source==='learner');const pin=pins&&Object.hasOwn(pins,item.id)?pins[item.id]:undefined;const t:LearningTopic={id,title:shortTopicTitle(item.title),semanticDescription:item.description,position:real?.position??pin??old?.position??[0,0,0],embedding:real?.embedding??null,activeExperienceId:item.id,source:'learner'};if(real||old||pin)placed.push(t);else unplaced.push(t);}
 for(const t of unplaced){t.position=placeTopic(t,placed);placed.push(t);}return items.map(item=>placed.find(t=>t.activeExperienceId===item.id)!);
}
const Scene=dynamic(()=>import('./space-scene').then(m=>m.SpaceScene),{ssr:false,loading:()=> <div className={styles.sceneLoading}>Opening the 3D space…</div>});

class SceneBoundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<div className={styles.sceneLoading}>3D rendering is unavailable. You can still use the topic list and enter topics. Select List mode and then 3D view to retry.</div>:this.props.children;}
}
export default function LearningSpace({allowLocalEmbeddings}:{allowLocalEmbeddings:boolean}){
  const shellRef=useRef<HTMLDivElement>(null),composerRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{const shell=shellRef.current,composer=composerRef.current;if(!shell||!composer)return;return observeComposerClearance(shell,composer);},[]);
  const [pendingTopic,setPendingTopic]=useState<PendingTopic|null>(null);
  const [live,setLive]=useState<LiveStatus|null>(null),[liveBusy,setLiveBusy]=useState(false),[livePhase,setLivePhase]=useState(''),[liveError,setLiveError]=useState(''),[lastQuestion,setLastQuestion]=useState(''),[liveReply,setLiveReply]=useState('');
  const [legacyCatalog,setCatalog]=useState<CatalogItem[]>(defaultCatalog);
  const cf=useConversationFirst();
  // The service already normalizes migrated IDs and counts only independent chapters.
  const catalog:CatalogItem[]=cf.enabled?cf.items:legacyCatalog;
  const catalogRef=useRef<CatalogItem[]|null>(null),[readyChapters,setReadyChapters]=useState<Record<string,string>>({});
  const openingReady=useRef<{id:string;artifact:string}|null>(null),playerReadyArtifact=useRef<{id:string;hash:string|null}|null>(null);
  const [spatial,setSpatial]=useState<SpatialState|null>(null),spatialEpoch=useRef(0),spatialMutating=useRef(false),[spatialBusy,setSpatialBusy]=useState(false),[spatialError,setSpatialError]=useState('');
  const applySpatial=useCallback((next:SpatialState)=>{if(!next||!Array.isArray(next.topics)||!Array.isArray(next.roots)||!next.ready||typeof next.ready!=='object')throw Error('Spatial projection unavailable');setSpatial(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);setReadyChapters(old=>{const ready:Record<string,string>={};for(const c of catalogRef.current??[]){if(!c.live||!c.latestArtifactId)continue;const t=next.topics.find(t=>t.activeExperienceId===c.id);if(t?.latestArtifactId===c.latestArtifactId){if(next.ready[c.id]===c.latestArtifactId)ready[c.id]=c.latestArtifactId;}else if(old[c.id]===c.latestArtifactId)ready[c.id]=c.latestArtifactId;}return JSON.stringify(old)===JSON.stringify(ready)?old:ready;});},[]);
  const rememberPlayerReady=useCallback((id:string|null,hash:string|null)=>{playerReadyArtifact.current=id?{id,hash}:null;setDisplayedVersion(id);},[]);
  const applyCatalog=useCallback((items:CatalogItem[])=>{const previous=catalogRef.current;catalogRef.current=items;setReadyChapters(old=>updateReadyChapters(previous,items,old));setCatalog(old=>JSON.stringify(old)===JSON.stringify(items)?old:items);},[]);
  const [source,setSource]=useState<DataSource>('learner'),[topics,setTopics]=useState<LearningTopic[]>([]);
  const [selected,setSelected]=useState<string|null>(null),[rootId,setRootId]=useState<string|null>(null);
  const [focused,setFocused]=useState<string|null>(null),preEntryFocus=useRef<string|null>(null),preEntrySelection=useRef<string|null>(null);
  const [quality,setQuality]=useState<SceneQuality>('balanced'),[ambient,setAmbient]=useState(false),[fadeBackground,setFadeBackground]=useState(true);
  const [fillLight,setFillLight]=useState(25),[rimLight,setRimLight]=useState(50),[backgroundOpacity,setBackgroundOpacity]=useState(85);
  const [environmentMode,setEnvironmentMode]=useState<'auto'|'manual'>('auto'),[requestedEnvironment,setRequestedEnvironment]=useState<string|null>(null),[environmentRows,setEnvironmentRows]=useState<EnvironmentRow[]>([]),[environmentLoading,setEnvironmentLoading]=useState(false),[environmentError,setEnvironmentError]=useState(''),[reimagineOpen,setReimagineOpen]=useState(false),[alternativeEnvironment,setAlternativeEnvironment]=useState<string|null>(null),[reimagineNotice,setReimagineNotice]=useState(''),[displayedVersion,setDisplayedVersion]=useState<string|null>(null);
  const [chapterTitle,setChapterTitle]=useState('');const [reviewChapter,setReviewChapter]=useState<string|null>(null);
  const [entry,setEntry]=useState<string|null>(null),[cameraArrived,setCameraArrived]=useState(false),[moving,setMoving]=useState(false);
  const [warm,setWarm]=useState<string|null>(null),[replayState,setReplayState]=useState<'loading'|'ready'|'error'>('loading'),[warmAttempt,setWarmAttempt]=useState(0);
  const [command,setCommand]=useState<CameraCommand>({seq:0,kind:'overview'}),seq=useRef(0);
  const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[neighbor,setNeighbor]=useState('');
  const [mode,setMode]=useState<'fixture'|'minilm'>('fixture'),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const [draft,setDraft]=useState('');
  // Older browsers without native content sizing need a new measurement on wrapping and reset.
  const resizeDraft=useCallback(()=>{
    if(window.CSS?.supports?.('field-sizing','content'))return;
    const box=composerRef.current?.querySelector('textarea');
    if(!box)return;
    const top=box.scrollTop;
    box.style.height='auto';
    box.style.height=box.scrollHeight+'px';
    box.scrollTop=top;
  },[]);
  useEffect(()=>{resizeDraft()},[draft,resizeDraft]);
  useEffect(()=>{
    const box=composerRef.current?.querySelector('textarea');
    if(!box||window.CSS?.supports?.('field-sizing','content'))return;
    let width=-1;
    const observer=new ResizeObserver(()=>{
      if(box.clientWidth!==width){width=box.clientWidth;resizeDraft()}
    });
    observer.observe(box);
    return ()=>observer.disconnect();
  },[resizeDraft]);

  const [limit,setLimit]=useState('5'),[voice,setVoice]=useState('local'),[effort,setEffort]=useState('none'),[creatorEffort,setCreatorEffort]=useState('high'),[adaptiveAuto,setAdaptiveAuto]=useState(true),[models,setModels]=useState<Record<string,string>>({});
  const activeRequest=useRef(false),statusEpoch=useRef(0);
  const [discovery,setDiscovery]=useState<DiscoveryStatus|null>(null),[discoveryBusy,setDiscoveryBusy]=useState(false),[discoveryOpen,setDiscoveryOpen]=useState(false),[discoveryError,setDiscoveryError]=useState('');
  const [clarification,setClarification]=useState<ClarificationQuestion|null>(null),[preCreation,setPreCreation]=useState(false),[clarificationBusy,setClarificationBusy]=useState(false),[clarificationError,setClarificationError]=useState('');
  const [engagedDiscovery,setEngagedDiscovery]=useState<string|null>(null),[preferClarification,setPreferClarification]=useState(false);
  const clarificationInFlight=useRef(false),clarificationEpoch=useRef(0),lastClarificationFocus=useRef('');
  const discoveryMediaPresentation=useRef<{questionId:string;rows:DiscoveryPresentation[]}|null>(null);
  const discoveryInteraction=useRef<{questionId:string;value:DiscoveryInteraction}|null>(null);
  const discoveryInFlight=useRef(false),discoveryEpoch=useRef(0);
  const [discoveryTravel,setDiscoveryTravel]=useState<DiscoveryTravel|null>(null),travelRef=useRef<DiscoveryTravel|null>(null);
  const discoveryViewTopic=useRef<string|null>(null);
  const updateTravel=useCallback((next:DiscoveryTravel|null)=>{travelRef.current=next;setDiscoveryTravel(next);},[]);
  const cancelTravel=useCallback(()=>{const t=travelRef.current;if(t&&travelActive(t))updateTravel(travelEvent(t,{kind:'cancel',questionId:t.questionId}));},[updateTravel]);
  const expectedDiscoveryActivity=useRef<string|null>(null),pendingDiscovery=useRef<string|null>(null);
  const [discoveryRequest,setDiscoveryRequest]=useState<string|null>(null);
  function cancelDiscoveryOpportunity(){pendingDiscovery.current=null;setDiscoveryRequest(null);}
  const [discoveryTransition,setDiscoveryTransition]=useState('');
  const discoveryOpenRef=useRef(discoveryOpen);discoveryOpenRef.current=discoveryOpen;
  useEffect(()=>{if(cf.enabled||!live?.openLive||!live.token)return;let stopped=false,checking=false;const refresh=async()=>{if(checking||discoveryInFlight.current)return;checking=true;const epoch=discoveryEpoch.current;try{const r=await fetch(liveBase+'discovery',{method:'POST',headers:{'content-type':'application/json','x-myway-live-token':live.token},body:JSON.stringify({kind:'status'})});const j:DiscoveryStatus=await r.json();if(stopped||!r.ok||discoveryInFlight.current||epoch!==discoveryEpoch.current)return;if(!discoveryMatches(expectedDiscoveryActivity.current,j)){if(activeRequest.current||j.activity_id!==null||j.busy)return;expectedDiscoveryActivity.current=null;cancelDiscoveryOpportunity();}setDiscovery(j);const id=pendingDiscovery.current;const decision=discoveryOpportunity(id,j,discoveryOpenRef.current,discoveryInFlight.current);if(decision==='handled')cancelDiscoveryOpportunity();else if(decision==='start'&&id){cancelDiscoveryOpportunity();void discoveryAction('start',undefined,undefined,id);}}catch{}finally{checking=false;}};void refresh();const timer=window.setInterval(refresh,discoveryRequest?850:2500);return()=>{stopped=true;window.clearInterval(timer);};},[cf.enabled,live?.openLive,live?.token,discoveryRequest]);
  useEffect(()=>{if(cf.enabled||!live?.openLive||!live.token)return;let stopped=false,checking=false;const refresh=async()=>{if(checking||clarificationInFlight.current)return;checking=true;const epoch=clarificationEpoch.current;try{const j=await liveCall('clarification',{kind:'status'});if(!stopped&&epoch===clarificationEpoch.current&&!clarificationInFlight.current){setClarification(j.question);setPreCreation(j.pre_creation===true);}}catch{}finally{checking=false;}};void refresh();const timer=window.setInterval(refresh,750);return()=>{stopped=true;window.clearInterval(timer);};},[cf.enabled,live?.openLive,live?.token]);
  async function answerClarification(selection:ClarificationSelection,text?:string){if(!clarification||clarificationInFlight.current)return;clarificationInFlight.current=true;clarificationEpoch.current++;setClarificationBusy(true);setClarificationError('');try{await liveCall('clarification',{kind:'answer',question_id:clarification.id,question_sha256:clarification.sha256,selection,...(text===undefined?{}:{text})});setClarification(null);setDiscovery(old=>old?{...old,clarification_pending:false}:old);setPreferClarification(false);}catch(e){setClarificationError(e instanceof Error?e.message:'Unable to send response');}finally{clarificationInFlight.current=false;setClarificationBusy(false);}}
  async function discoveryAction(kind:'start'|'answer'|'dismiss',selection?:DiscoverySelection,text?:string,activityRequestId?:string){if(discoveryInFlight.current||!live?.openLive||(!activityRequestId&&kind==='start'&&(clarification||discovery?.clarification_pending||preCreation)))return;const expected=expectedDiscoveryActivity.current;discoveryInFlight.current=true;discoveryEpoch.current++;setDiscoveryBusy(true);setDiscoveryError('');try{const q=discovery?.question;if(kind==='answer'||kind==='dismiss')setEngagedDiscovery(null);if(kind==='start'&&!activityRequestId){const current:DiscoveryStatus=await liveCall('discovery',{kind:'status'});if(!discoveryMatches(expectedDiscoveryActivity.current,current))return;setDiscovery(current);if(current.question||current.busy||current.clarification_pending||!discoveryOpenRef.current)return;}if(expected!==expectedDiscoveryActivity.current)return;const next:DiscoveryStatus=await liveCall('discovery',{kind,request_id:crypto.randomUUID(),...(kind!=='dismiss'&&discoveryViewTopic.current?{view_topic_id:discoveryViewTopic.current}:{}),...(kind==='start'?{confirm:true,...(activityRequestId?{automatic:true,activity_request_id:activityRequestId}:{})}:{}),...(kind==='answer'?{question_id:q?.id,question_sha256:q?.sha256,selection,...(text===undefined?{}:{text}),...(q&&discoveryMediaPresentation.current?.questionId===q.id?{presentation:discoveryMediaPresentation.current.rows}:{}),...(q&&discoveryInteraction.current?.questionId===q.id?{interaction:discoveryInteraction.current.value}:{})}:{}),...(kind==='dismiss'&&q?{question_id:q.id,question_sha256:q.sha256}:{})});if(expected!==expectedDiscoveryActivity.current||!discoveryMatches(expectedDiscoveryActivity.current,next))return;setDiscovery(next);if(kind==='dismiss'||selection==='skip'){discoveryOpenRef.current=false;setDiscoveryOpen(false);cancelDiscoveryOpportunity();}}catch(e){if(expected===expectedDiscoveryActivity.current)setDiscoveryError(e instanceof Error?e.message:'Discovery unavailable');}finally{discoveryInFlight.current=false;setDiscoveryBusy(false);}}

  const [published102,setArtwork]=useState<ArtworkCatalog>({}),[artworkKnown,setArtworkKnown]=useState(false);
  const work104=source==='learner'&&cf.enabled?visible104(cf.work104,catalog):null;
  const temporary104=useMemo<CatalogItem|null>(()=>{
   if(!work104||catalog.some(t=>t.id===work104.topic))return null;
   return {id:work104.topic,title:work104.title||'New topic',description:work104.description,chapterCount:0,chapterTitle:''}
  },[catalog,work104?.topic,work104?.title,work104?.description]);
  const artwork=useMemo<ArtworkCatalog>(()=>artworkKnown&&source==='learner'&&!cf.solo?fill102(temporary104&&work104?.phase==="painting"?[...catalog,temporary104]:catalog,published102):published102,[temporary104,work104?.phase,artworkKnown,source,cf.solo,catalog,published102]);
  const [artworkPublication,setArtworkPublication]=useState<Record<string,{status:string;widths:number[]}>>({}),[artworkLibraryStatus,setArtworkLibraryStatus]=useState('');
  function spherePublicationLabel(id:string){
    if(artwork[id]?.kind==='local102')return 'Local sphere design · replaces only missing artwork';
    const p=artworkPublication[id],status=p?.status;
    if(status==='complete')return 'Artwork ready';
    if(status==='retained'||status==='unchanged_or_not_requested')return 'Existing artwork retained';
    if(status==='not_requested_by_model')return 'No new artwork requested';
    if(status==='detail_failed')return 'Artwork ready; higher detail unavailable';
    if(status==='preview_failed'||status==='publication_unavailable'||status==='publication_failed'||status==='stream_mismatch'||status==='chapter_identity_mismatch'||status==='unavailable')return 'New artwork unavailable; prior artwork preserved';
    if(status==='published'||status==='details_queued'||status==='rendering_details')return 'Artwork ready; improving detail locally';
    if(status==='awaiting_preview'||status==='preview_ready'||status==='publishing'||status==='staged')return 'Preparing artwork locally';
    if(artworkLibraryStatus==='unavailable'||artworkLibraryStatus==='retained_last_verified_catalog')return 'Artwork library unavailable; saved artwork preserved';
    if(artworkLibraryStatus==='ready_with_excluded_entries')return 'Some saved artwork could not be verified';
    return '';
  }
  const independent1052=cf.enabled&&!cf.solo;
  const [roots1054,setRoots1054]=useState<SpatialRoot[]>([]);
  const service1052=independent1052?cf.serviceToken:undefined;
  useEffect(()=>{
   if(!service1052)return;
   const ctrl=new AbortController();
   let retry=0;
   async function refresh(){
    try{
     const r=await fetch('http://127.0.0.1:3006/cf/artwork-catalog',{headers:{'X-MyWay':service1052!},signal:ctrl.signal,cache:'no-store'});
     if(!r.ok)throw Error();
     const j=await r.json();
     if(ctrl.signal.aborted)return;
     setRoots1054(Array.isArray(j.roots1054)?j.roots1054:[]);setArtwork(j.artwork);setArtworkPublication({});setArtworkKnown(true);setArtworkLibraryStatus(j.library_status)
    }catch{
     if(ctrl.signal.aborted)return;
     setArtworkKnown(true);setArtworkLibraryStatus('unavailable');
     retry=window.setTimeout(refresh,15000)
    }
   }
   void refresh();
   return ()=>{ctrl.abort();window.clearTimeout(retry)}
  },[service1052]);
  useEffect(()=>{if(independent1052)return;if(!live?.enabled||!live.token){setArtwork({});setArtworkKnown(false);setArtworkPublication({});setArtworkLibraryStatus('');return;}const ctrl=new AbortController();const poll=singleFlightPoll(()=>fetch(liveBase+'artwork-catalog',{headers:{'x-myway-live-token':live.token},signal:ctrl.signal,cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Artwork catalog unavailable');return r.json();}).then(j=>{if(!ctrl.signal.aborted&&j.artwork){setArtwork(old=>JSON.stringify(old)===JSON.stringify(j.artwork)?old:j.artwork);setArtworkKnown(true);setArtworkPublication(old=>JSON.stringify(old)===JSON.stringify(j.publication??{})?old:j.publication??{});setArtworkLibraryStatus(typeof j.library_status==='string'?j.library_status:'');}}).catch(()=>{}));void poll.run();const interval=window.setInterval(poll.run,2500);return()=>{poll.stop();ctrl.abort();clearInterval(interval);};},[independent1052,live?.enabled,live?.token,catalog]);
  useEffect(()=>{if(!legacyRuntime1054())return;const ctrl=new AbortController();fetch(liveBase+'status',{signal:ctrl.signal}).then(r=>r.json()).then((j:LiveStatus)=>{if(j.enabled){setLive(j);setModels(j.defaults);if(j.openLive){setVoice(j.artisticDeliveryEnabled?(j.artisticVoice??"local"):"realtime-mini");setEffort("medium");if(j.cinematicCapabilities){setCreatorEffort(j.cinematicCapabilities.effort);setAdaptiveAuto(false);}}}}).catch(()=>{});return()=>ctrl.abort();},[]);
  useEffect(()=>{if(cf.enabled||!live?.enabled)return;let cancelled=false,checking=false;const refresh=async()=>{if(activeRequest.current||checking)return;checking=true;const epoch=statusEpoch.current;try{const r=await fetch(liveBase+'status');if(!r.ok)return;const j=await r.json();if(cancelled||!j.enabled||activeRequest.current||epoch!==statusEpoch.current)return;setLive(old=>JSON.stringify(old)===JSON.stringify(j)?old:j);const receiptId=readOperationReceipt();if(receiptId){try{const q=await fetch(liveBase+'operation-status',{method:'POST',headers:{'content-type':'application/json','x-myway-live-token':j.token},body:JSON.stringify({request_id:receiptId})}).then(r=>{if(!r.ok)throw Error('Status unavailable');return r.json();});if(!cancelled&&!activeRequest.current&&epoch===statusEpoch.current){const o=q.operation;if(o?.status==='complete'){forgetOperationReceipt();setLiveError('');setLivePhase(o.result?.delivered?'Experience ready':'Delivery incomplete');setLiveReply(o.result?.delivered?'Your saved experience is ready. Open its sphere.':'The operation finished without playable delivery.');}else if(o?.status==='running'){setLivePhase('Reconnected to your learning operation…');}else if(!o&&!j.busy){forgetOperationReceipt();}}}catch{}}const c=await(await fetch('http://127.0.0.1:8880/catalog')).json();if(cancelled||!Array.isArray(c.experiences)||activeRequest.current||epoch!==statusEpoch.current)return;applyCatalog(c.experiences);}catch{}finally{checking=false;}};const timer=window.setInterval(refresh,2500);return()=>{cancelled=true;clearInterval(timer);};},[live?.enabled,cf.enabled]);
  // Presentation-only state is authenticated and independently persisted by the bridge.
  useEffect(()=>{if(independent1052||!live?.enabled||!live.token)return;let stopped=false,checking=false;const refresh=async()=>{if(checking||spatialMutating.current)return;checking=true;const epoch=spatialEpoch.current;try{const r=await fetch(liveBase+'spatial',{method:'POST',headers:{'content-type':'application/json','x-myway-live-token':live.token},body:JSON.stringify({kind:'status'})});const j=await r.json();if(!stopped&&epoch===spatialEpoch.current&&!spatialMutating.current){if(!r.ok)throw Error(j.error||'Spatial state unavailable');applySpatial(j);setSpatialError('');}}catch(e){if(!stopped&&epoch===spatialEpoch.current)setSpatialError(e instanceof Error?e.message:'Spatial state unavailable');}finally{checking=false;}};void refresh();const timer=window.setInterval(refresh,3500);return()=>{stopped=true;window.clearInterval(timer);};},[live?.enabled,live?.token,applySpatial,independent1052]);
  async function spatialAction(body:unknown){if(spatialMutating.current)return false;spatialMutating.current=true;spatialEpoch.current++;setSpatialBusy(true);setSpatialError('');try{const j=await liveCall('spatial',body);applySpatial(j);return true;}catch(e){setSpatialError(e instanceof Error?e.message:'Spatial update unavailable');return false;}finally{spatialMutating.current=false;setSpatialBusy(false);}}
  const [move1052,setMove1052]=useState(0);
  async function moveSphere(id:string,delta:Position3D){if(source!=='learner'||locked||moving||spatialBusy)return;
   const target=topics.find(t=>t.id===id),key=target?.activeExperienceId;
   if(target&&key&&cf.serviceToken&&!cf.solo&&cf.items.some(c=>c.id===key&&!c.linked)){
    if(spatialMutating.current)return;
    spatialMutating.current=true;setSpatialBusy(true);setSpatialError('');
    try{
     const position=target.position.map((v,i)=>v+delta[i]) as Position3D;
     const res=await fetch('http://127.0.0.1:3006/cf/move1052',{method:'POST',headers:{'Content-Type':'application/json','X-MyWay':cf.serviceToken},body:JSON.stringify({id:key,expected:target.position,position})});
     const j=await res.json();
     if(!res.ok||j.id!==key)throw Error(j.error||'Position unavailable');
     pins10.current={...(pins10.current??positions10()),[key]:position};write10('positions',pins10.current);
     setLayout55(old=>({...old,[key]:{position,embedding:old[key]?.embedding??null}}));
     setMove1052(n=>n+1)
    }catch(e){setSpatialError(e instanceof Error?e.message:'Position unavailable')}
    finally{spatialMutating.current=false;setSpatialBusy(false)}
    return
   }
   if(cf.enabled)return;
   const t=spatial?.topics.find(t=>t.id===id);if(!t)return;const position=t.position.map((v,i)=>v+delta[i]) as Position3D;await spatialAction({kind:'move',topicId:t.id,identity:t.identity,expectedPosition:t.position,position});}
  const liveCall=useCallback(async function(action:string,body:unknown){if(!legacyRuntime1054()||!live?.enabled)throw Error('Live launcher is not enabled.');const r=await fetch(liveBase+action,{method:'POST',headers:{'content-type':'application/json','x-myway-live-token':live.token},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw Object.assign(Error(j.error||'Learning request failed'),{httpStatus:r.status});return j;},[live?.enabled,live?.token]);
  const loadDemoPoster=useMemo(()=>createEnvironmentDemoPosterLoader(slug=>liveCall('environment-media',{slug})),[liveCall]);
  async function authorize(){if(activeRequest.current||live?.busy||!live?.enabled)return;const n=Number(limit);if(!live.openLive&&(!Number.isFinite(n)||n<.1||n>10)){setLiveError('Enter a session limit between $0.10 and $10 USD.');return;}if(!live.openLive&&!window.confirm(`Authorize live learning, requested revisions (Model C/B/X), and selected narration within the estimated $${n.toFixed(2)} USD session limit?${adaptiveAuto?' This includes automatic continuation after declared activity completions, including eligible previously saved activities.':' Automatic continuation is off.'}`))return;statusEpoch.current++;activeRequest.current=true;setLiveBusy(true);setLiveError('');setLivePhase('Checking model access and local embeddings…');try{const j=await liveCall('authorize',{confirm:true,limit:n,models,narration:voice,creative_effort:effort,creator_effort:live.cinematicCapabilities?.effort??creatorEffort,adaptive_auto:live.cinematicCapabilities?false:adaptiveAuto});setLive(old=>old?{...old,authorization:j.authorization,artisticVoice:j.artisticVoice??old.artisticVoice}:old);setLivePhase('Ready to learn');}catch(e){setLiveError(e instanceof Error?e.message:'Authorization failed');}finally{activeRequest.current=false;setLiveBusy(false);}}
  async function pauseLive(){if(activeRequest.current||live?.busy)return;statusEpoch.current++;activeRequest.current=true;setLiveBusy(true);setLivePhase('Pausing paid generation…');try{await liveCall('pause',{});setLive(old=>old?{...old,authorization:null}:old);}catch(e){setLiveError(e instanceof Error?e.message:'Unable to pause');}finally{activeRequest.current=false;setLiveBusy(false);}}
  function sendLearning(e:FormEvent<HTMLFormElement>){e.preventDefault();
    if(cf.enabled){if(canSendLearning){setLeftOpen(true);setLeftTab('myway');void cf.send(draft,()=>setDraft(old=>old===draft?'':old))}return;}
    if(activeRequest.current||liveBusy||live?.busy||!draft.trim()||source!=='learner'||locked||(cinematicEnvironments&&environmentMode==='manual'&&!requestedEnvironment))return;if(!live?.openLive&&!live?.authorization){setLeftOpen(true);setLeftTab('cost');setLiveError('Authorize the live learning session first.');return;}void runLearning('turn',{text:draft.trim(),request_id:crypto.randomUUID(),...(cinematicEnvironments&&environmentMode==='manual'?{environment:requestedEnvironment!}:{})});}
  async function runLearning(route:'turn'|'followup',request:FollowupRequest|{text:string;request_id:string;environment?:string},experienceId?:string){
    if(activeRequest.current)return;statusEpoch.current++;activeRequest.current=true;const epoch=statusEpoch.current;const {text,request_id}=request;const explore=!!live?.openLive;setPreCreation(!!live?.openLive&&!!live?.unifiedCreator);setLiveBusy(true);setLiveError('');setLivePhase(route==='followup'?'Preparing your follow-up…':'Finding the topic…');setLastQuestion(text);setLiveReply('');setLeftOpen(true);setLeftTab('myway');
    if(explore){setEngagedDiscovery(null);setPreferClarification(false);discoveryEpoch.current++;expectedDiscoveryActivity.current=request_id;pendingDiscovery.current=request_id;setDiscoveryRequest(request_id);setDiscovery(null);stopTravel();discoveryOpenRef.current=true;setDiscoveryOpen(true);setDiscoveryError('');setDiscoveryTransition(route==='followup'?'Your follow-up is being prepared. Let’s explore while it takes shape.':'Your experience is being prepared. Let’s explore while it takes shape.');if(route==='followup')exit();}
    const progressPoll=singleFlightPoll(async(isCurrent)=>{try{const j=await liveCall('progress',{request_id});if(!isCurrent()||!activeRequest.current||epoch!==statusEpoch.current||!j.progress)return;const p=j.progress;if(route==='turn'){const next=pendingFromProgress(p,request_id);if(next)setPendingTopic(old=>old?.id===next.id?old:next);}const role=p.calls?.find((c:{status:string})=>c.status==='started')?.role;setLivePhase(typeof p.phase==='string'&&p.phase.startsWith('artistic_production: ')?artisticPhaseLabel(p.phase):phaseLabels[role==='B_CREATE'&&p.calls?.filter((c:{role:string})=>c.role==='B_CREATE').length>1?'creator_refine':role??p.phase]??'Preparing your learning experience…');}catch{}});const timer=window.setInterval(progressPoll.run,850);
    try{const j=await awaitLearningOperation(route,{...request,...(experienceId?{experience_id:experienceId}:{})},{call:liveCall,loadCatalog:()=>fetch('http://127.0.0.1:8880/catalog').then(r=>{if(!r.ok)throw Error('Catalog unavailable');return r.json();}),onCatalog:applyCatalog});setLive(old=>old?{...old,authorization:j.authorization,latestGeneration:j.latestGeneration??old.latestGeneration}:old);if(Array.isArray(j.experiences))applyCatalog(j.experiences);if(route==='turn'){setDraft('');setEnvironmentMode('auto');setRequestedEnvironment(null);}if(!j.delivered){setLiveError('The turn was saved but no playable experience was delivered. Inspect the local research trace before trying again.');setLivePhase('Delivery incomplete');return;}
      if(j.experienceId&&j.artifactId)setReadyChapters(old=>({...old,[j.experienceId]:j.artifactId}));
      if(typeof j.visualIssue==='string'&&j.visualIssue){setLiveError('Visualization blocked by the local renderer: '+j.visualIssue.slice(0,300)+'. The experience is saved; text/audio fallback is available. Do not regenerate just to recover it.');setLivePhase('Visual delivery incomplete');setLiveReply(`${j.topicTitle??'Your topic'} is saved. Open its sphere for the available fallback.`);}else{setLiveReply(`${j.topicTitle??'Your topic'} is ready. Enter whenever you are ready.`);setLivePhase('Experience ready');}setDiscoveryTransition('');
    }catch(e){if(pendingDiscovery.current===request_id)cancelDiscoveryOpportunity();setLiveError((e instanceof Error?e.message:'Generation failed')+' No automatic retry. Check the saved operation before sending again.');setLivePhase('Generation stopped');try{const r=await fetch(liveBase+'status');const j=await r.json();if(j.enabled)setLive(j);}catch{}}finally{progressPoll.stop();window.clearInterval(timer);activeRequest.current=false;setPendingTopic(null);setLiveBusy(false);setDiscoveryTransition('');setPreCreation(false);setClarification(null);}}
  function receiveFollowup(experienceId:string,request:FollowupRequest){if(activeRequest.current||liveBusy||live?.busy||!live?.enabled||(!live.openLive&&!live.authorization)||source!=='learner'||enteredTopic?.activeExperienceId!==experienceId)return false;if(cinematicEnvironments&&environmentMode==='manual'&&!requestedEnvironment)return false;void runLearning('followup',{...request,...(cinematicEnvironments&&environmentMode==='manual'?{environment:requestedEnvironment!}:{})},experienceId);return true;}

  const [showScene,setShowScene]=useState(true);
  const [leftOpen,setLeftOpen]=useState(true),[rightOpen,setRightOpen]=useState(true);
  const environmentTabRef=useRef<HTMLButtonElement>(null),[environmentRefresh,setEnvironmentRefresh]=useState(0);
  const [leftTab,setLeftTab]=useState<'myway'|'topics'|'journey'|'model-a'|'model-a2'|'model-b'|'cost'|'performance'|'environments'>('topics');
  const cinematicEnvironments=(independent1052||!!live?.artisticDeliveryEnabled)&&source==='learner';
  const pilot1054=independent1052?(service1052?'cf1054:'+service1052:undefined):live?.token;
  useEffect(()=>{if(!cinematicEnvironments)return;
    if(independent1052){
      setEnvironmentRows(['hd-2d','blueprint','impasto','newsreel'].map(slug=>({
        slug,name:slug==='hd-2d'?'Pixel Grove':slug[0].toUpperCase()+slug.slice(1),
        category:'MyWay original',capability:'Select this environment',poster:true,state:'available'
      })));
      setEnvironmentLoading(false);setEnvironmentError('');return;
    }
    let stopped=false;setEnvironmentLoading(true);setEnvironmentError('');void liveCall('environments',{}).then(j=>{if(!stopped&&Array.isArray(j.environments)){setEnvironmentRows(j.environments.filter((r:EnvironmentRow)=>['hd-2d','blueprint','impasto','newsreel'].includes(r.slug)).map((r:EnvironmentRow)=>({...r,name:r.slug==='hd-2d'?'Pixel Grove':r.slug[0].toUpperCase()+r.slug.slice(1),category:'MyWay original',demo:null,poster_attribution:null})));if(j.preview_status==='unavailable')setEnvironmentError('Style previews unavailable: '+(j.preview_error??'local preparation required')+'. You can still select environments.');}}).catch(e=>{if(!stopped)setEnvironmentError(String(e.message));}).finally(()=>{if(!stopped)setEnvironmentLoading(false);});return()=>{stopped=true;};},[cinematicEnvironments,environmentRefresh,liveCall,independent1052]);
  const openEnvironmentSelection=()=>{setEnvironmentMode('manual');setLeftOpen(true);setLeftTab('environments');if(environmentError&&!environmentRows.length&&!environmentLoading){setEnvironmentError('');setEnvironmentRefresh(n=>n+1);}};
  useEffect(()=>{if(leftOpen&&leftTab==='environments'){const tab=environmentTabRef.current,rail=tab?.parentElement;if(tab&&rail)rail.scrollLeft=Math.max(0,tab.offsetLeft-rail.offsetLeft-8);}},[leftOpen,leftTab]);
  async function reimagine(experienceId:string,version:ArtisticVersion){if(!alternativeEnvironment||alternativeEnvironment===version.environment||activeRequest.current||liveBusy||live?.busy||live?.billingLock||live?.pending)return;const environment=alternativeEnvironment;if(!window.confirm('Generate an alternative artistic version of this chapter? Model B may use up to $2 USD estimated production budget. Your original will remain available.'))return;activeRequest.current=true;statusEpoch.current++;setLiveBusy(true);setReimagineNotice('Creating the alternative version. Your original is unchanged.');try{const submission={request_id:crypto.randomUUID(),experience_id:experienceId,source_project_id:version.id,environment,confirm:true};const result=await awaitLearningOperation('reimagine',submission,{call:liveCall,loadCatalog:()=>fetch('http://127.0.0.1:8880/catalog').then(r=>r.json()),onCatalog:applyCatalog});if(Array.isArray(result.experiences))applyCatalog(result.experiences);if(result.delivered&&result.artifactId){setReviewChapter(result.artifactId);setReimagineNotice('Alternative ready. Original retained.'+(typeof result.alternativeCost?.known_usd==='number'?' Estimated $'+result.alternativeCost.known_usd.toFixed(4)+' USD.':''));setAlternativeEnvironment(null);}else setReimagineNotice(result.visualIssue??'Alternative creation stopped. Original retained. No automatic retry.');}catch(e){setReimagineNotice((e instanceof Error?e.message:'Alternative creation stopped')+' Original retained; no automatic retry.');}finally{activeRequest.current=false;setLiveBusy(false);}}

  const roots=useMemo(()=>{
    if(source==='demo')return demoRoots();
    const available=spatial?.roots??[];
    if(!cf.enabled)return available;
    const visible=new Set(topics.map(t=>t.id));
    return roots1054.filter(r=>r.topicIds.every(id=>visible.has(id)));
  },[source,spatial,topics,cf.enabled,roots1054]);
  const edges=useMemo(()=>projectRootEdges(topics,roots,source),[topics,roots,source]);
  const selectedTopic=topics.find(t=>t.id===selected),enteredTopic=topics.find(t=>t.id===entry),activeRoot=roots.find(r=>r.rootId===rootId);
  discoveryViewTopic.current=source==='learner'&&!moving?catalog.find(c=>c.live&&c.id===selectedTopic?.activeExperienceId)?.topicId??null:null;
  const neighbors=useMemo(()=>selectedTopic?nearestNeighbors(selectedTopic,topics).filter(n=>n.similarity>=.30):[],[selectedTopic,topics]);
  const replayTopic=enteredTopic??topics.find(t=>t.activeExperienceId===warm);
  const chapterFor=(id:string|null|undefined)=>catalog.find(c=>c.id===id)?.chapterTitle??'';
  const cfTopic=cf.items.find(t=>t.id===replayTopic?.activeExperienceId);
  const useFilm=!!cfTopic&&(!reviewChapter||cfTopic.chapters.some(c=>c.id===reviewChapter));
  const selectedFilm=cf.items.find(t=>t.id===selectedTopic?.activeExperienceId);
  const immersive=cameraArrived&&!!enteredTopic&&(useFilm||!enteredTopic.activeExperienceId||(warm===enteredTopic.activeExperienceId&&replayState!=='loading'));
  useEffect(()=>{const target=openingReady.current,shown=playerReadyArtifact.current;if(immersive&&replayState==='ready'&&target&&enteredTopic?.activeExperienceId===target.id&&shown?.id===target.artifact){const t=spatial?.topics.find(t=>t.activeExperienceId===target.id&&t.latestArtifactId===target.artifact&&t.latestArtifactHash===shown.hash);if(t&&!spatialMutating.current){openingReady.current=null;void spatialAction({kind:'ack',topicId:t.id,identity:t.identity,artifactId:t.latestArtifactId,artifactHash:t.latestArtifactHash});}else if(!live?.enabled){setReadyChapters(old=>consumeReadyChapter(old,target.id,target.artifact));openingReady.current=null;}}},[immersive,replayState,enteredTopic?.activeExperienceId,spatial,spatialBusy,live?.enabled]);
  // Replay access requires the explicit local legacy URL.
  useEffect(()=>{if(!legacyRuntime1054())return;const ctrl=new AbortController();const epoch=statusEpoch.current;fetch('http://127.0.0.1:8880/catalog',{signal:ctrl.signal}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(j=>{if(ctrl.signal.aborted||activeRequest.current||epoch!==statusEpoch.current||!Array.isArray(j.experiences))return;const items=j.experiences.filter((x:CatalogItem)=>typeof x.id==='string'&&/^[A-Za-z0-9_-]+$/.test(x.id)&&typeof x.title==='string'&&typeof x.description==='string'&&typeof x.chapterTitle==='string'&&Number.isInteger(x.chapterCount)&&x.chapterCount>0);applyCatalog(items);}).catch(()=>{});return()=>ctrl.abort();},[]);
  const pins10=useRef<Record<string,Position3D>|null>(null);
  const restored10=useRef(false);
  useEffect(()=>{
   if(source!=='learner'||cf.solo||restored10.current||seq.current!==0||!topics.length)return;
   const v=view10();
   if(v?.id&&topics.some(t=>t.id===v.id)){
    setSelected(v.id);if(v.focus)setFocused(v.id);restored10.current=true
   }
  },[source,cf.solo,topics]);
  const [layout55,setLayout55]=useState<Record<string,{position:Position3D;embedding:TopicEmbedding|null}>>({});
  const vectorKey=JSON.stringify(catalog.map(c=>[c.id,c.title,c.description,c.chapterTitle]));
  const spaceKey=JSON.stringify(spatial?.topics.map(t=>[t.id,t.position]));
  useEffect(()=>{
   if(!cf.enabled||cf.solo||!cf.serviceToken||source!=='learner'||!catalog.length)return;

   const local=catalogTopics(catalog,[],spatial?.topics,(pins10.current??=positions10()));
   const items=catalog.map((c,i)=>({id:c.id,title:c.title,description:c.description.slice(0,480),chapterTitle:c.chapterTitle.slice(0,160),position:local[i].position}));
   let alive=true,timer=0;
   const serviceToken=cf.serviceToken;
   async function refresh(quick10=false){
    try{

     const res=await fetch('http://127.0.0.1:3006/cf/layout',{method:'POST',headers:{'Content-Type':'application/json','X-MyWay':serviceToken},body:JSON.stringify({items,quick10}),signal:AbortSignal.timeout(25000)});
     if(!res.ok)throw Error();
     const rows:{id:string;position:Position3D;embedding:TopicEmbedding|null}[]=await res.json();
     if(!alive||spatialMutating.current)return;
     const owned=new Set(cf.items.filter(t=>!t.linked).map(t=>t.id));
     const updated=Object.fromEntries(rows.filter(r=>owned.has(r.id)).map(r=>[r.id,r.position] as const));
     pins10.current={...(pins10.current??positions10()),...updated};
     if(!quick10)write10('positions',pins10.current);
     setLayout55(Object.fromEntries(rows.map(r=>[r.id,r])));
     if(quick10){void refresh();return}
     if(rows.some(r=>!r.embedding))timer=window.setTimeout(()=>void refresh(),45000);
    }catch{if(alive)timer=window.setTimeout(()=>void refresh(),45000)}
   }
   void refresh(true);
   return ()=>{alive=false;clearTimeout(timer)};
  },[cf.enabled,cf.solo,cf.serviceToken,source,vectorKey,spaceKey,move1052]);
  useEffect(()=>{if(source==='learner')setTopics(old=>{const saved10=cf.enabled&&!cf.solo?(pins10.current??=positions10()):undefined;
   const next=catalogTopics(catalog,old,spatial?.topics,saved10);
   if(cf.enabled&&!cf.solo)for(const t of next){
    const id=t.activeExperienceId;
    if(!id||!Object.hasOwn(layout55,id))continue;
    const row=layout55[id];
    if(!t.embedding&&row.embedding)t.embedding=row.embedding;
    if(cf.items.some(c=>c.id===id&&!c.linked))t.position=row.position;
   }
   if(temporary104){
    const t:LearningTopic={id:'local-'+temporary104.id,title:shortTopicTitle(temporary104.title),semanticDescription:'Preparing your learning experience…',position:[0,0,0],embedding:null,activeExperienceId:null,source:'learner'};
    t.position=old.find(row=>row.id===t.id)?.position??placeTopic(t,next);
    next.push(t)
   }
   const projected=appendPending(next,pendingTopic,old,placeTopic,shortTopicTitle);return JSON.stringify(old)===JSON.stringify(projected)?old:projected;});},[temporary104,catalog,source,spatial,pendingTopic,layout55,cf.enabled,cf.solo,cf.items]);
  useEffect(()=>{if(selected&&!topics.some(t=>t.id===selected)){setSelected(null);setFocused(null);}},[topics,selected]);
  // Warm just one selected experience; never keep a collection of active scenes.
  useEffect(()=>{const id=(selected?selectedTopic:topics[0])?.activeExperienceId;if(!selected&&cf.items.some(t=>t.id===id))return;if(source!=='learner'||warm||entry||moving||busy||liveBusy||!id)return;
    const timer=window.setTimeout(()=>{setReplayState('loading');setChapterTitle(chapterFor(id));setWarm(id);},900);return()=>window.clearTimeout(timer);
  },[source,warm,entry,moving,busy,liveBusy,topics,selected,selectedTopic,catalog,cf.items]);
  // Only entry/experience locks the space. Outward movement never locks navigation.
  const locked=busy||entry!==null;
  const canSendLearning=cf.enabled?source==='learner'&&!locked&&!!draft.trim()&&cf.canSend:(!cinematicEnvironments||environmentMode!=='manual'||!!requestedEnvironment)&&!!draft.trim()&&!locked&&!liveBusy&&source==='learner'&&!!live?.enabled&&!live.busy;
  const issue=useCallback((kind:CameraCommand['kind'],topicId?:string,discoveryOwned=false)=>{if(!discoveryOwned)cancelTravel();if(kind==='overview'){setFocused(null);setSelected(null);}const cmd={seq:++seq.current,kind,topicId};setCommand(cmd);setMoving(showScene);if(!showScene&&kind==='enter')setCameraArrived(true);return cmd.seq;},[showScene,cancelTravel]);
  const stopTravel=useCallback((questionId?:string)=>{const t=travelRef.current;if(t&&travelActive(t)){cancelTravel();if(t.phase==='moving'&&t.commandSeq===seq.current){setFocused(null);setSelected(null);issue('hold');}}if(questionId&&t?.questionId!==questionId)updateTravel({...planDiscoveryTravel(questionId,[],false),phase:'cancelled'});},[cancelTravel,issue,updateTravel]);
  const done=useCallback((cmd:CameraCommand)=>{if(cmd.seq!==seq.current)return;setMoving(false);if(cmd.kind==='enter')setCameraArrived(true);const t=travelRef.current;if(t?.phase==='moving'&&t.commandSeq===cmd.seq)updateTravel(travelEvent(t,{kind:'arrive',questionId:t.questionId,seq:cmd.seq}));},[updateTravel]);
  // If WebGL is unavailable or the animation cannot complete, the accessible list remains usable.
  useEffect(()=>{if(!moving)return;const timeout=setTimeout(()=>{if(command.seq!==seq.current)return;const t=travelRef.current;if(t?.phase==='moving'&&t.commandSeq===command.seq)cancelTravel();setMoving(false);if(command.kind==='enter')setCameraArrived(true);},8000);return()=>clearTimeout(timeout);},[moving,command,cancelTravel]);
  const action=useCallback((id:string,kind:'select'|'focus'|'enter',review:string|null=null)=>{if(locked)return;stopTravel();if(kind==='enter'&&source==='learner'&&(pendingTopic?.id===id||!topics.find(t=>t.id===id)?.activeExperienceId)){setSelected(id);setRightOpen(true);return;}setReviewChapter(review);
    const replayId=topics.find(t=>t.id===id)?.activeExperienceId??null;
    if(replayId&&(review||warm!==replayId||(kind==='enter'&&(replayState==='error'||!!readyChapters[replayId])))){setReplayState('loading');setChapterTitle(chapterFor(replayId));setWarm(replayId);setWarmAttempt(n=>n+1);}else if(!replayId&&warm){setWarm(null);setReplayState('loading');}
    if(kind==='enter'){cancelDiscoveryOpportunity();discoveryOpenRef.current=false;preEntryFocus.current=focused;preEntrySelection.current=selected;setDiscoveryOpen(false);openingReady.current=!review&&replayId&&readyChapters[replayId]?{id:replayId,artifact:readyChapters[replayId]}:null;}
    setSelected(id);setRootId(null);if(kind!=='enter')setRightOpen(true);
    // Single-click transfer preserves the current orbit offset at any zoom.
    if(kind==='select'){if(focused&&focused!==id)setFocused(id);issue('select',id);}
    if(kind==='focus'){if(focused===id){setFocused(null);issue('unfocus',id);}else{setFocused(id);issue('focus',id);}}
    if(kind==='enter'){
      setFocused(id);setEntry(id);issue('enter',id);}
  },[locked,issue,focused,selected,topics,warm,replayState,catalog,readyChapters,source,pendingTopic,stopTravel]);
  const dq=discovery?.question;
  const discoveryTopicIds=(dq?.focus_topic_ids??[]).map(id=>catalog.find(c=>c.live&&c.topicId===id)?.id).map(id=>topics.find(t=>t.activeExperienceId===id)?.id).filter((id):id is string=>!!id);
  const presentation=discoveryPresentation({questionId:dq?.id??null,engagedId:engagedDiscovery,open:discoveryOpen,clarificationPending:!!clarification||!!discovery?.clarification_pending,answeringClarification:preferClarification});
   const discoveryObscured=presentation.showClarification;
  const canPresentDiscovery=presentation.showDiscovery&&source==='learner'&&!entry;
  const routeKey=JSON.stringify(discoveryTopicIds);
  // Initialize exactly once per question; polling and catalog refresh cannot restart it.
  useEffect(()=>{
    if(!canPresentDiscovery||!dq){stopTravel();return;}
    if(travelRef.current?.questionId===dq.id)return;
    stopTravel();
    updateTravel(planDiscoveryTravel(dq.id,JSON.parse(routeKey),showScene&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches));
  },[canPresentDiscovery,dq?.id,routeKey,showScene,stopTravel,updateTravel]);
  useEffect(()=>{
    const t=travelRef.current;if(!canPresentDiscovery||!dq||!t||t.questionId!==dq.id||!travelActive(t))return;
    if(!showScene||locked||!discoveryOpenRef.current||document.hidden){stopTravel();return;}
    if(t.phase==='dwell'){
      const timer=window.setTimeout(()=>{if(travelRef.current===t&&discoveryOpenRef.current)updateTravel(travelEvent(t,{kind:'next',questionId:t.questionId}));},750);
      return()=>window.clearTimeout(timer);
    }
    if(t.phase!=='ready'||moving)return;
    const id=travelDestination(t);
    if(!id||!topics.some(topic=>topic.id===id)){stopTravel();return;}
    if((focused??selected)===id){updateTravel(travelEvent(t,{kind:'already_here',questionId:t.questionId}));return;}
    // Same distance-preserving translation as an ordinary single click, not an entry.
    setSelected(id);if(focused)setFocused(id);setRootId(null);
    const commandSeq=issue('select',id,true);
    updateTravel(travelEvent(t,{kind:'depart',questionId:t.questionId,seq:commandSeq}));
  },[discoveryTravel,canPresentDiscovery,dq?.id,showScene,locked,moving,selected,focused,topics,issue,stopTravel,updateTravel]);
  useEffect(()=>{const hidden=()=>{if(document.hidden)stopTravel();};document.addEventListener('visibilitychange',hidden);return()=>document.removeEventListener('visibilitychange',hidden);},[stopTravel]);
  const discoveryTravelling=canPresentDiscovery&&!!dq&&((discoveryTravel?.questionId!==dq.id&&discoveryTopicIds.length>0)||travelActive(discoveryTravel)&&discoveryTravel?.questionId===dq.id);
  function discoveryPreview(v:DiscoveryVisual){if(v.kind!=='scene'||!v.artifact_id||!v.artifact_sha256||!v.cue_id)return null;const id=v.artifact_id;const mapped=catalog.find(c=>c.live&&c.artifactIds?.includes(id));if(!mapped)return null;const query=new URLSearchParams({artifact:id,sha:v.artifact_sha256,cue:v.cue_id});return 'http://127.0.0.1:8880/experience/'+encodeURIComponent(mapped.id)+'/discovery-preview?'+query;}
  function recordDiscoveryRun(run:DiscoverySceneRun){if(!dq?.executable_scene)return;const scene=dq.executable_scene;const prior=discoveryInteraction.current?.questionId===dq.id?discoveryInteraction.current.value.runs:[];const runs=[...prior.filter(r=>r.run_id!==run.run_id),run].slice(-3);discoveryInteraction.current={questionId:dq.id,value:{scene_sha256:scene.sha256,runs}};}
  const showDiscovery=canPresentDiscovery&&!discoveryTravelling;
   const mountDiscovery=source==='learner'&&!!dq;
  const discoveryNode=mountDiscovery&&dq?<DiscoveryChoices key={dq.id} question={dq} active={showDiscovery&&!entry} mediaToken={live?.token} onPresentation={r=>{const rows=discoveryMediaPresentation.current?.questionId===dq.id?discoveryMediaPresentation.current.rows:[];discoveryMediaPresentation.current={questionId:dq.id,rows:[...rows.filter(x=>x.option_id!==r.option_id),r]};}} focusCount={discoveryTopicIds.length} focusIndex={Math.max(0,discoveryTopicIds.indexOf(focused??selected??''))} interaction={discoveryInteraction.current?.questionId===dq.id?discoveryInteraction.current.value:null} onRun={recordDiscoveryRun} onEngage={()=>{if(!discoveryInFlight.current&&!presentation.showClarification)setEngagedDiscovery(dq.id);}} busy={discoveryBusy||!!discovery?.busy} onAnswer={(selection,text)=>void discoveryAction('answer',selection,text)} onHide={()=>{stopTravel();cancelDiscoveryOpportunity();discoveryOpenRef.current=false;setDiscoveryOpen(false);setDiscoveryTransition('');}} onFocus={discoveryTopicIds.length>1?()=>{if(moving||locked||entry)return;const id=discoveryTopicIds[(discoveryTopicIds.indexOf(focused??selected??'')+1)%discoveryTopicIds.length];setSelected(id);if(focused)setFocused(id);setRootId(null);issue('select',id);}:undefined} focusLabel={discoveryTopicIds.map(id=>topics.find(t=>t.id===id)?.title).filter(Boolean).join(' / ')} previewUrl={discoveryPreview}/>:null;
  const [readyFilm,setReadyFilm]=useState<{id:string;topic:string;title:string}|null>(null);
  const seenReady=useRef('');
  const completed=cf.completed;
  const [prepared941,setPrepared941]=useState('');
  const seenProbe941=useRef('');
  useEffect(()=>{const id=read10('probe');if(typeof id==='string')seenProbe941.current=id},[]);
  useEffect(()=>{
    if(!completed||entry||source!=='learner'||completed.id===seenReady.current||cf.busy)return;
    if(cf.items.some(t=>t.id===completed.topic&&t.latestArtifactId===completed.id)){
      setReviewChapter(null);setWarm(completed.topic);
    }
  },[completed,entry,source,cf.busy,cf.items]);
  const travelled104=useRef('');
  useEffect(()=>{
   if(!work104||travelled104.current===work104.id||locked||moving||discoveryTravelling||showDiscovery||discoveryBusy||clarification)return;
   const target=topics.find(t=>t.activeExperienceId===work104.topic||t.id==='local-'+work104.topic);
   if(!target)return;
   travelled104.current=work104.id;
   setReadyFilm(null);setSelected(target.id);setRootId(null);
   if(showScene&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    setFocused(old=>old?target.id:null);issue('select',target.id)
   }
  },[work104,locked,moving,discoveryTravelling,showDiscovery,discoveryBusy,clarification,topics,showScene,issue]);
  const probe941=cf.a2Card;
  useEffect(()=>{
    if(source!=='learner'||locked||moving||discoveryTravelling||showDiscovery||discoveryBusy||clarification)return;
    const fresh=completed&&completed.id!==seenReady.current&&!cf.busy?completed:null;
    const probe=probe941?.state==='open'&&probe941.id!==seenProbe941.current?probe941:null;
    if(!fresh&&!probe)return;
    const destination=fresh?.topic??probe?.topic;
    if(!destination)return;
    const target=topics.find(t=>t.activeExperienceId===destination);
    if(!target)return;
    if(fresh){
      if(!cf.items.some(t=>t.id===fresh.topic&&t.chapters.some(c=>c.id===fresh.id)))return;
      seenReady.current=fresh.id;
      setReadyFilm(fresh);
      // If both land in one poll, keep the completed film in view.
      if(probe){seenProbe941.current=probe.id;write10('probe',probe.id)}
      setReviewChapter(null);setWarm(fresh.topic);
    }else if(probe){
      seenProbe941.current=probe.id;write10('probe',probe.id);
    }
    setRootId(null);setSelected(target.id);setRightOpen(true);
    if(showScene&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      setFocused(current=>current?target.id:null);
      issue('select',target.id);
    }
  },[probe941,completed,source,locked,moving,discoveryTravelling,showDiscovery,discoveryBusy,clarification,cf.busy,topics,cf.items,showScene,issue]);
  useEffect(()=>{if(entry||cf.runningId)setReadyFilm(null)},[entry,cf.runningId]);
  const exit=useCallback(()=>{setReimagineOpen(false);setAlternativeEnvironment(null);setReimagineNotice('');setDisplayedVersion(null);setReviewChapter(null);openingReady.current=null;setCameraArrived(false);setWarm(null);setReplayState('loading');setFocused(preEntryFocus.current);setSelected(preEntrySelection.current);setEntry(null);if(showScene)issue('exit');else setMoving(false);},[issue,showScene]);
  useEffect(()=>{if(!clarification||!presentation.showClarification||source!=='learner'||entry)return;if(moving||lastClarificationFocus.current===clarification.id)return;lastClarificationFocus.current=clarification.id;setClarificationError('');const ids=[...clarification.focus_topic_ids,clarification.topic.id];const mapped=ids.map(id=>catalog.find(c=>c.live&&c.topicId===id)?.id).map(id=>topics.find(t=>t.activeExperienceId===id)?.id).find(Boolean);if(mapped){setSelected(mapped);setFocused(mapped);setRootId(null);issue(focused?'select':'focus',mapped);}},[clarification,presentation.showClarification,source,entry,moving,exit,catalog,topics,focused,issue]);
  const chooseRoot=useCallback((id:string)=>{if(!locked){stopTravel();setRootId(id);setSelected(null);setRightOpen(true);}},[locked,stopTravel]);
  useEffect(()=>{if(!entry)return;const handle=(e:KeyboardEvent)=>{if(e.key==='Escape')exit();};window.addEventListener('keydown',handle);return()=>window.removeEventListener('keydown',handle);},[entry,exit]);
  useEffect(()=>{if(immersive&&!useFilm)document.querySelector<HTMLButtonElement>('[data-replay-exit]')?.focus({preventScroll:true});},[immersive,useFilm]);
  function switchData(next:DataSource){if(locked||liveBusy||live?.busy)return;setWarm(null);setReplayState('loading');setSource(next);setTopics(next==='demo'?demoTopics():catalogTopics(catalog,[],spatial?.topics));setSelected(null);setRootId(null);setEntry(null);setMode('fixture');setNeighbor('');setTitle('');setDescription('');setNotice(next==='demo'?'Synthetic demo data loaded. No learner evidence or database records.':'Local saved journey. No legacy data loaded.');issue('overview');}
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
  useEffect(()=>{if(cf.enabled){setLeftOpen(true);setLeftTab('myway')}},[cf.enabled]);
  const [menu103,setMenu103]=useState<{id:string,title:string,x:number,y:number,confirm:boolean,snapshot?:string}|null>(null);
  const [error103,setError103]=useState(''),[working103,setWorking103]=useState(false);
  const dialog103=useRef<HTMLDialogElement>(null);
  const item103=cf.items.find(t=>t.id===menu103?.id&&!t.linked&&t.id.startsWith("cf-"));
  const snapshot103=JSON.stringify([item103?.title,item103?.chapters.map(c=>c.id)]);
  const changed103=menu103?.confirm&&menu103.snapshot!==snapshot103;
  const blocked103=changed103||locked||liveBusy||live?.busy||cf.busy||!!cf.observing||!!draft.trim();
  function show103(id:string,x:number,y:number){
   const t=topics.find(t=>t.id===id);
   if(!t?.activeExperienceId||source!=='learner'||immersive||working103)return;
   setError103('');
   setMenu103({id:t.activeExperienceId,title:t.title,x,y,confirm:false})
  }
  useEffect(()=>{if(menu103&&!dialog103.current?.open)dialog103.current?.showModal()},[menu103]);
  async function delete103(){
   if(!menu103?.confirm||!item103||blocked103||working103||!cf.serviceToken)return;
   const {id,title,chapters}=item103;
   setWorking103(true);setError103('');
   try{
    const response=await fetch('http://127.0.0.1:3006/cf/delete-topic',{method:'POST',headers:{'X-MyWay':cf.serviceToken,'Content-Type':'application/json'},body:JSON.stringify({topic:id,title,chapters:chapters.map(c=>c.id),confirm:true})});
    const data=await response.json();
    if(!response.ok||data.deleted!==id)throw Error(data.error||'Refresh to verify the topic before retrying.');
    const pins=positions10();delete pins[id];write10('positions',pins);
    if(pins10.current)delete pins10.current[id];
    const cam=view10();if(cam&&(cam.id===id||cam.id==='local-'+id))write10('camera',{...cam,id:null,focus:false,prior:null});
    const art=artwork[id];
    try{await Promise.race([forget103(id,art?.kind==="local102"?art.id:undefined),new Promise((_,reject)=>setTimeout(reject,1800))])}catch{window.alert('Topic deleted. Browser artwork may remain cached. Turn off artwork caching to clear it.')}
    if(data.cleanupPending)window.alert('Topic removed. Restart the service to finish removing temporary files.');
    window.location.reload()
   }catch(e){setError103(e instanceof Error?e.message:'Refresh to check the topic.');setWorking103(false)}
  }
  return <main className={styles.space} data-entering={!!entry}>
    {menu103&&<dialog ref={dialog103} aria-label="Topic actions" onCancel={e=>{e.preventDefault();if(!working103)setMenu103(null)}} onClick={e=>{if(e.target===e.currentTarget&&!working103)setMenu103(null)}} style={{position:'fixed',padding:0,border:'1px solid #8688b8',borderRadius:16,background:'#23233c',color:'#f1f0ff',boxShadow:'0 16px 48px #090a254d',maxWidth:'92vw',...(!menu103.confirm?{margin:0,top:Math.max(4,Math.min(menu103.y,window.innerHeight-230)),left:Math.max(4,Math.min(menu103.x,window.innerWidth-300)),width:280}:{width:420})}}>
     <div style={{padding:18,fontSize:14,lineHeight:1.55,overflowWrap:'anywhere'}}>
      <strong>{menu103.confirm?'Delete “'+(item103?.title||menu103.title)+'”?':menu103.title}</strong>
      {!item103?<p>Only standalone Conversation First topics can be deleted here.</p>:changed103?<p>Topic changed. Cancel and review it again.</p>:blocked103?<p>Finish active work and clear any unsent draft before deleting.</p>:menu103.confirm?<><p>Permanently delete {item103.chapters.length} saved chapter(s), conversations, visualizations, revisions, notes, playback and discovery history for this topic?</p><p>Other topics, exports, backups and shared caches stay intact. The space will reload. This cannot be undone.</p></>:null}
      {error103&&<p role="alert">{error103}</p>}
      <div style={{display:'flex',justifyContent:'flex-end',gap:8,marginTop:14}}>
       <button type="button" autoFocus disabled={working103} style={{background:'#414364',color:'white',border:0,borderRadius:9,padding:'8px 14px'}} onClick={()=>setMenu103(null)}>Cancel</button>
       {item103&&!blocked103&&<button key={String(menu103.confirm)} type="button" disabled={working103||!cf.serviceToken} style={{background:menu103.confirm?'#ac304c':'#483146',color:'#ffe1e7',border:0,borderRadius:9,padding:'8px 14px'}} onClick={()=>menu103.confirm?void delete103():setMenu103({...menu103,confirm:true,snapshot:snapshot103})}>{working103?'Deleting…':menu103.confirm?'Delete permanently':'Delete Topic'}</button>}
      </div>
     </div>
    </dialog>}

    {cf.enabled&&cf.webglCheck}
    <header className={styles.header} inert={!!entry}><span className={styles.version}>{cf.enabled?(cf.solo?'635.2 · Conversation First':'635.10.5.6 · Conversation First'):'R6.9.3A · local learning'}</span><div className={styles.topRight}><span>{source==='demo'?'Demo · not learner data':'Learning Space'}</span></div></header>
    <div ref={shellRef} className={`${styles.shell} ${leftOpen?'':styles.leftClosed} ${rightOpen?'':styles.rightClosed}`} inert={!!entry}>
      <aside className={styles.sidebar} aria-label='MyWay conversation and topics' hidden={!leftOpen}>
        <div className={styles.intro}><h1>MyWay</h1><p>Your personal learning space.</p></div>
        {source==='demo'&&<div className={styles.modeBar}><span className={styles.demoBadge}>Demo · not learner data</span><button disabled={locked} onClick={()=>switchData('learner')}>Exit demo</button></div>}
        <div className={styles.modelATabs} role='group' aria-label='Learning Space sidebar view'>{([{id:'myway',label:'MyWay'},{id:'topics',label:'Topics'},{id:'journey',label:'Journey'},{id:'environments',label:'Environments'},{id:'model-a',label:'Model A1'},{id:'model-a2',label:'Model A2'},{id:'model-b',label:'Model B'},{id:'cost',label:'Cost'},{id:'performance',label:'Performance'}] as const).filter(tab=>cf.solo?['myway','topics','journey','performance'].includes(tab.id):tab.id!=='environments'||cinematicEnvironments).map(tab=><button key={tab.id} ref={tab.id==='environments'?environmentTabRef:undefined} type='button' aria-pressed={leftTab===tab.id} onClick={e=>{setLeftTab(tab.id);e.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'});}}>{tab.label}</button>)}</div>
        {leftTab==='performance'?<section className={styles.conversation}><h2>Performance</h2>{source==='learner'&&artworkKnown&&<TextureStats101 local={catalog.filter(c=>artwork[c.id]?.kind==='local102').length} total={catalog.length} assigned={catalog.filter(c=>!!artwork[c.id]).length}/>}<details open className={styles.dev}><summary>Graphics &amp; laptop performance</summary><label>Rendering detail<select value={quality} onChange={e=>setQuality(e.target.value as SceneQuality)} disabled={locked}><option value='battery'>Battery saver</option><option value='balanced'>Balanced (default)</option><option value='original'>Original detail</option></select></label><label className={styles.toggle}><input type='checkbox' checked={ambient} onChange={e=>setAmbient(e.target.checked)} disabled={locked}/> Ambient star &amp; sphere motion</label><p className={styles.smallText}>Surface textures adapt to view size and GPU limits. Original detail allows up to 4K; balanced up to 2K; battery saver up to 1K.</p><label className={styles.toggle}><input type='checkbox' checked={fadeBackground} onChange={e=>setFadeBackground(e.target.checked)} disabled={locked}/> Fade other spheres in focus</label><label>Unfocused sphere opacity · {backgroundOpacity}%<input type='range' min={45} max={100} step={5} value={backgroundOpacity} onChange={e=>setBackgroundOpacity(Number(e.target.value))} disabled={locked||!fadeBackground}/></label><label>Adaptive surface fill · {fillLight}%<input type='range' min={0} max={100} step={5} value={fillLight} onChange={e=>setFillLight(Number(e.target.value))} disabled={locked}/></label><label>Surface rim light · {rimLight}%<input type='range' min={0} max={100} step={5} value={rimLight} onChange={e=>setRimLight(Number(e.target.value))} disabled={locked}/></label><button disabled={locked} onClick={()=>{setFillLight(25);setRimLight(50);setBackgroundOpacity(85);}}>Reset surface lighting</button><p className={styles.smallText}>Neutral light adapts to artwork brightness without changing the saved texture. Lighting adjustments apply to textured spheres.</p><p className={styles.smallText}>Spheres are solid in overview. Disable focus fading for all-solid spheres. With ambient motion off, the scene renders on demand and rests when settled. List mode releases the 3D scene.</p>{source==='learner'&&<button disabled={locked} onClick={()=>switchData('demo')}>Developer: isolated demo</button>}</details>{source==='learner'&&spatial?.embeddingStatus==='partial'&&<p className={styles.smallText}>Some topics are temporarily unclassified. Local MiniLM placement will resume when available.</p>}{source==='learner'&&spatialError&&<p className={styles.smallText} role='status'>Spatial state: {spatialError}</p>}</section>:leftTab==='environments'?<EnvironmentPanel pilotToken={pilot1054} loadDemoPoster={loadDemoPoster} rows={environmentRows} loading={environmentLoading} error={environmentError} selected={cf.enabled&&!cf.solo?cf.currentEnvironment:requestedEnvironment} onSelect={slug=>{if(cf.enabled&&!cf.solo)cf.chooseEnvironment(slug);else{setRequestedEnvironment(slug);setEnvironmentMode('manual');}}} disabled={liveBusy||cf.enabled&&cf.environmentLocked}/>:leftTab==='topics'?
        <section className={styles.topicSection}><div className={styles.sectionTitle}><h2>Topics</h2><span>{topics.length}</span></div>
          {topics.length===0?<p className={styles.emptyText}>No active topics yet.</p>:<div className={styles.topicList}>{topics.map(t=><button key={t.id} onContextMenu={e=>{if(source==='learner'){e.preventDefault();show103(t.id,e.clientX,e.clientY)}}} disabled={locked} className={selected===t.id?styles.topicSelected:styles.topicButton} onClick={()=>action(t.id,'select')} aria-pressed={selected===t.id}><span className={styles.topicDot}/><span title={catalog.find(c=>c.id===t.activeExperienceId)?.title??t.title}>{shortTopicTitle(t.title||'')}</span><span className={styles.smallArrow}>{t.activeExperienceId&&readyChapters[t.activeExperienceId]?'✦':'›'}</span></button>)}</div>}
        </section>:leftTab==='journey'&&cf.enabled?<>{selectedFilm&&<section className={styles.conversation}><h2>Conversation First</h2>{selectedFilm.chapters.map((c,i)=><button key={c.id} disabled={locked} onClick={()=>{if(selectedTopic)action(selectedTopic.id,'enter',c.id)}}>{i+1} · {c.format} · {c.question}</button>)}</section>}{!selectedFilm&&<p>Select a sphere to see its chapters.</p>}</>:leftTab==='myway'&&cf.enabled?<>{cf.panel}</>:leftTab==='journey'?<JourneyPanel enabled={!!live?.enabled&&source==='learner'} token={live?.token} base={liveBase} experienceId={selectedTopic?.activeExperienceId} refreshKey={catalog.find(c=>c.id===selectedTopic?.activeExperienceId)?.latestArtifactId} canReplay={!locked} onReplay={id=>{if(selectedTopic)action(selectedTopic.id,'enter',id);}}/>:leftTab==='myway'?
        <section className={styles.conversation}><div className={styles.sectionTitle}><h2>MyWay</h2><span>{live?.enabled?'Live research':'Replay only'}</span></div>{lastQuestion&&<p>{lastQuestion}</p>}{liveReply&&<p role='status'>{liveReply}</p>}{liveBusy&&<p>{livePhase||'Updating learning session…'}</p>}{liveError&&<p role='alert'>{liveError}</p>}{live?.adaptive?.active&&<p>Preparing the next part of your learning journey…</p>}{!!live?.adaptive?.waiting?.length&&!live.adaptive.active&&<p role='status'>{live.adaptive.waiting.length} saved learning activity waiting · {({'authorization-required':'authorize to continue','automatic-off':'automatic continuation off','allowance-required':'allowance needed','pending-operation':'inspect unresolved operation',failed:'continuation stopped',busy:'waiting for another operation',queued:'preparing'} as Record<string,string>)[live.adaptive.waiting[0].reason]??'waiting'}</p>}{live?.adaptive?.error&&<p role='alert'>{live.adaptive.error}</p>}</section>:leftTab==='cost'?<section className={styles.conversation}><div className={styles.sectionTitle}><h2>Cost</h2><span>Estimated USD</span></div>
 <JourneyCost98/><section className={styles.modelAOverview}><h3>A1 · Learner assessment</h3>
 <p>Conversation First · Sol</p>
 {cf.a1Usage?<p><strong>${cf.a1Usage.usd.toFixed(5)}</strong> · {cf.a1Usage.calls} recorded calls across saved topics{cf.a1Usage.unknown?' · incomplete accounting':''}</p>:<p>Usage unavailable</p>}
 {cf.observing&&<small>Assessment running…</small>}</section>
 {!cf.enabled&&<><section className={styles.modelAOverview}><h3>A2 · Discovery</h3>
 <p>{live?.defaults?.A2??'gpt-6-luna'} · current model</p>
 {discovery?<p><strong>${discovery.spent_usd.toFixed(5)}</strong> · discovery session{discovery.unknown_costs?' + unknown charges':''}</p>:<p>Usage unavailable</p>}</section>
 <h3>Legacy learning session</h3>{liveError&&<p role='alert'>{liveError}</p>}{live?.latestGeneration&&<div className={styles.generationCost} title='Estimated USD for the last completed generation or revision only; the session allowance is tracked separately.'><span>{liveBusy||live.busy?'Previous': 'Latest'} {live.latestGeneration.kind}</span><strong>{live.latestGeneration.incomplete?'≥ ':''}${live.latestGeneration.known_usd.toFixed(4)} USD</strong>{live.latestGeneration.incomplete&&<small>Partial accounting</small>}{live.latestGeneration.kind==='generation'&&([ ['A1 initial assessment',live.latestGeneration.a1_initial],['A1 memory investigation',live.latestGeneration.a1_memory],['A1 other follow-up',live.latestGeneration.a1_other],['Artistic Model B',live.latestGeneration.artistic_b] ] as const).map(([label,cost])=>cost&&<small key={label}>{label}: ${cost.known_usd.toFixed(4)} · {cost.calls} recorded call(s){cost.unknown?' + unknown charges':''}</small>)}</div>}{live?.latestGeneration?.performance&&<TurnPerformance data={live.latestGeneration.performance} discovery={live.latestGeneration.discovery_performance} completion={live.latestGeneration.bridge_completion}/>} {live?.enabled?(live.openLive?<><div className={styles.sessionStatus}><p>Live learning · no session spending cap</p>{live.artisticDeliveryEnabled&&<p>Cinematic learning · {live.artisticEvidenceEnabled?'evidence on':'evidence off'} · {live.artisticFollowupEnabled?'follow-ups on':'follow-ups off'}</p>}{live.explicitOnly&&<p>Automatic legacy continuation disabled for this launch.</p>}<p>Known estimated usage (teaching + discovery): ${(live.billingSummary?.spent??live.authorization?.spent??0).toFixed(3)} USD{live.billingSummary?.unknown?` · ${live.billingSummary.unknown} unknown charge(s)`:''}</p>{live.pending||live.billingLock?<p role='alert'>{live.billingLock??'Previous operation unresolved. Inspect or recover its saved trace before generating.'}</p>:null}</div><GenerationSettings live={live} voice={voice} setVoice={setVoice} liveBusy={liveBusy} models={models} setModels={setModels} creatorEffort={creatorEffort} setCreatorEffort={setCreatorEffort} effort={effort} setEffort={setEffort} adaptiveAuto={adaptiveAuto} setAdaptiveAuto={setAdaptiveAuto} authorize={authorize}/></>:!live.busy&&!liveBusy&&(live.pending||live.billingLock)?<p role='alert'>Paid generation paused. {live.pending?'A previous paid operation is unresolved. For an interrupted revision, enter its topic and open Revisions to review recovery. Otherwise export its trace.':live.billingLock}</p>:live.authorization?<div className={styles.sessionStatus}><p>Session authorized · ${live.authorization.spent.toFixed(3)} / ${(live.authorization.limit??0).toFixed(2)} USD allowance used</p>{!!live.authorization.recovery_reserved_usd&&<p>${live.authorization.recovery_reserved_usd.toFixed(2)} reserved for earlier unknown charges (not confirmed billing).</p>}<p>{live.authorization.adaptive_auto?'Automatic continuation enabled':'Automatic continuation off'}</p><button disabled={liveBusy||live.busy} onClick={pauseLive}>Pause paid generation</button></div>:live.busy||liveBusy?<p role='status'>Learning session updating…</p>:<details className={styles.dev} open><summary>Learning session · authorization</summary><><p>Approve once for this running session, including revisions you request. Paid calls stop if the allowance is insufficient or billing is unresolved.</p><label>Session limit (USD)<input type='number' min='.1' max='10' step='.1' value={limit} onChange={e=>setLimit(e.target.value)} disabled={liveBusy}/></label>{['ROUTE','A','B_DESIGN','X_IMPLEMENT'].map(role=><label key={role}>{role==='A'?'A1 · Assessment':role}<select value={models[role]??''} disabled={liveBusy} onChange={e=>setModels(old=>({...old,[role]:e.target.value}))}>{live.models.map(m=><option key={m}>{m}</option>)}</select></label>)}<NarrationSettings live={live} voice={voice} setVoice={setVoice} liveBusy={liveBusy}/><label>Reasoning<select value={effort} onChange={e=>setEffort(e.target.value)} disabled={liveBusy}><option value='none'>None</option><option value='low'>Low</option><option value='medium'>Medium</option></select></label><label className={styles.toggle}><input type='checkbox' checked={adaptiveAuto} onChange={e=>setAdaptiveAuto(e.target.checked)} disabled={liveBusy||!!live.authorization}/><span>Automatically continue after learning activities</span></label><button disabled={liveBusy||live.pending||live.busy} onClick={authorize}>Authorize learning session</button></></details>):<p className={styles.emptyText}>Launch with -Live to enable new learning messages.</p>}</>}</section>
        :leftTab==='model-a2'?<ModelA2Panel independent={independent1052} sphere={selectedTopic?.activeExperienceId ?? undefined} sphereTitle={selectedTopic?.title} spheres={cf.enabled&&!cf.solo?cf.items:[]} enabled={(independent1052||!!live?.enabled)&&source==='learner'} token={live?.token} base={liveBase}/>:leftTab==='model-b'&&independent1052?<SavedAnswers1054 token={service1052} items={cf.items} selected={selectedFilm?.id}/>:leftTab==='model-b'?<ModelBPanel enabled={!!live?.enabled&&source==='learner'} token={live?.token} selectedExperienceId={selectedTopic?.activeExperienceId} base={liveBase}/>:leftTab==='model-a'&&cf.enabled&&!cf.solo?<>{cf.observations(selectedTopic?.activeExperienceId ?? undefined,selectedTopic?.title)}</>:leftOpen&&!entry&&source==='learner'?<><ModelAPanel enabled={!!live?.enabled} token={live?.token} selectedExperienceId={selectedTopic?.activeExperienceId} base={liveBase}/></>:source==='demo'?<p className={styles.smallText}>Demo data is not live learner evidence.</p>:null}
      </aside>
      <button className={styles.leftToggle} aria-label={leftOpen?'Collapse MyWay panel':'Expand MyWay panel'} aria-expanded={leftOpen} onClick={()=>setLeftOpen(!leftOpen)}>{leftOpen?'‹':'›'}</button>
      <section className={styles.world} aria-label='Topic sphere space' onPointerDownCapture={e=>{if(e.target instanceof HTMLCanvasElement)stopTravel(dq?.id);}} onWheelCapture={e=>{if(e.target instanceof HTMLCanvasElement)stopTravel(dq?.id);}}>
        {showScene?<SceneBoundary><Scene generation104={work104??undefined} context103={source==='learner'?show103:undefined} persist10={source==='learner'&&!cf.solo} artworkKnown={cf.solo||source!=='learner'||artworkKnown} artwork={source==='learner'?artwork:{}} artworkToken={source==='learner'?(independent1052?(service1052?'cf1052:'+service1052:undefined):live?.token):undefined} topics={topics} edges={edges} selectedId={selected} focusedId={focused} selectedRootId={rootId} paused={immersive} quality={quality} ambient={ambient} fadeBackground={fadeBackground} fillLight={fillLight} rimLight={rimLight} backgroundOpacity={backgroundOpacity} command={command} locked={locked} onAction={action} onChooseRoot={chooseRoot} onDone={done} readyTopicIds={topics.filter(t=>t.activeExperienceId&&readyChapters[t.activeExperienceId]).map(t=>t.id)} onReadyTopic={id=>action(id,'enter')}/></SceneBoundary>:<div className={styles.sceneLoading}>3D view paused. Select topics from the sidebar.</div>}
        {cf.thought&&source==='learner'&&!entry&&!showDiscovery&&!discoveryTravelling&&<div aria-hidden="true" style={{position:'absolute',top:'18%',left:'50%',transform:'translateX(-50%)',pointerEvents:'none',zIndex:8,borderRadius:22,padding:'9px 16px',background:'#17172ded',border:'1px solid #acb8ff5c',boxShadow:'0 6px 22px #08082066',color:'#d4ddff',fontSize:13,width:'max-content',maxWidth:'88%'}}><span className={styles.discoveryTwinkle}>✦</span> {cf.thought}<span style={{position:'absolute',width:8,height:8,borderRadius:8,background:'#999bdb',bottom:-10,left:25,boxShadow:'-7px 9px 0 -2px #a4d4ff'}}/></div>}
        <div className={styles.worldHeader}><span>{source==='demo'?'DEMO CONSTELLATION':'LEARNING SPACE'}</span><div><button disabled={locked} onClick={()=>issue('overview')}>{source==='learner'?'Reset view':'Overview'}</button><button disabled={locked} onClick={()=>{stopTravel(dq?.id);setShowScene(!showScene);if(showScene){setMoving(false);seq.current++;}if(!showScene){setFocused(null);setSelected(null);const cmd:CameraCommand={seq:++seq.current,kind:'overview'};setCommand(cmd);setMoving(true);}}}>{showScene?'List mode':'3D view'}</button></div></div>
        {!cf.enabled&&source==='learner'&&live?.openLive&&!entry&&!discoveryObscured&&<div className={styles.discoveryLaunch}>
          {discoveryTravelling&&dq&&<div className={styles.discoveryRibbon} role='status'><span className={styles.discoveryTwinkle} aria-hidden='true'>✦</span><span>{topics.find(t=>t.id===travelDestination(discoveryTravel))?.title?'Exploring '+topics.find(t=>t.id===travelDestination(discoveryTravel))?.title:'Exploring your space…'}</span><button type='button' onClick={()=>stopTravel(dq.id)}>Stop travel</button></div>}
          {discoveryOpen&&!dq&&(discoveryRequest||discoveryTransition||discoveryBusy||discovery?.busy||discoveryError||!dq)&&<div className={styles.discoveryRibbon} role='status'><span className={styles.discoveryTwinkle} aria-hidden='true'>✦</span><span>{discoveryError||((discoveryBusy||discovery?.busy)?'Discovering something worth exploring…':discovery?.reply?.text||discoveryTransition||(discovery?.status==='failed'?'Discovery stopped · no automatic retry':discovery?.status==='concluded'?'Discovery complete':'Exploring together'))}</span><button aria-label='Hide discovery' onClick={()=>{cancelDiscoveryOpportunity();discoveryOpenRef.current=false;setDiscoveryOpen(false);setDiscoveryTransition('');}}>×</button></div>}
          {!dq&&!discoveryBusy&&!discovery?.busy&&!discoveryRequest&&!liveBusy&&!live?.busy&&!preCreation&&<button onClick={()=>{discoveryOpenRef.current=true;setDiscoveryOpen(true);void discoveryAction('start');}}>✦ Explore together</button>}
          {!discoveryOpen&&dq&&<button onClick={()=>{discoveryOpenRef.current=true;setDiscoveryOpen(true);}}>✦ Resume discovery</button>}
        </div>}
        {mountDiscovery&&<div className={`${styles.discoveryThumbnail} ${dq?.options.some(o=>o.visual.media)?styles.discoveryMediaPanel:""}`} style={showDiscovery?undefined:{display:'none'}} inert={!showDiscovery}>{presentation.notifyClarification&&clarification&&<div className={styles.discoveryClarificationNotice} role='status'><span>A quick clarification is ready. Finish this interaction or answer now.</span><button onClick={()=>setPreferClarification(true)}>Answer</button></div>}{discoveryNode}</div>}
        {source==='learner'&&!entry&&clarification&&presentation.showClarification&&<div className={styles.clarificationOverlay}><ClarificationChoices key={clarification.id} question={clarification} busy={clarificationBusy} error={clarificationError} onAnswer={(choice,text)=>void answerClarification(choice,text)} previewUrl={discoveryPreview}/></div>}
        {!topics.length&&!discoveryOpen&&!clarification&&<div className={styles.worldEmpty}><div className={styles.orb}/><h2>Your space starts here.</h2><p>New topics appear when a learning experience is delivered.</p>{source==='demo'&&<button disabled={locked} className={styles.primary} onClick={()=>switchData('learner')}>Return to learning space</button>}</div>}
        {!useFilm&&entry&&cameraArrived&&replayState==='loading'&&<div className={`${styles.motionNotice} ${styles.thinking}`} role='status'>Preparing visualization…</div>}
        <div className={styles.worldFooter}><div><span className={styles.legendDot}/> Topic <span className={styles.legendLine}/> Provisional shared root</div><span>Drag to rotate · scroll to zoom · click to select · double-click to enter</span></div>
      </section>
      <aside className={styles.details} aria-label='Selected topic and development controls' hidden={!rightOpen}>
        {readyFilm&&selectedTopic?.activeExperienceId===readyFilm.topic&&<section role="status" style={{padding:15,marginBottom:12,borderRadius:16,color:'#15162c',background:'linear-gradient(112deg,#a8dcff,#c3adff)',boxShadow:'0 6px 24px #9585ff22'}}>
          <strong>{prepared941===readyFilm.id&&cfTopic?.latestArtifactId===readyFilm.id?'✦ Visualization ready':'Visualization saved · Preparing playback…'}</strong><div style={{fontSize:13,marginTop:5,overflowWrap:'anywhere'}}>{shortTopicTitle(readyFilm.title||'')}</div>
          <button type="button" style={{marginTop:10,padding:'7px 14px',borderRadius:18,border:0,background:'#191831',color:'#fff'}} onClick={()=>action(selectedTopic.id,'enter',readyFilm.id)}>Watch now</button>
        </section>}
        {cf.enabled&&source==='learner'&&cf.a2Card&&<div hidden={!!entry||showDiscovery||discoveryTravelling}><A2Sidebar key={'a2:'+cf.a2Card.id} item={cf.a2Card} respond={cf.respondA2}/></div>}
        <section className={styles.selectionCard}><p className={styles.kicker}>SELECTION</p>{selectedTopic?<><h2 title={catalog.find(c=>c.id===selectedTopic.activeExperienceId)?.title??selectedTopic.title}>{selectedTopic.title}</h2><p>{selectedTopic.semanticDescription}</p><div className={styles.actionRow}><button disabled={locked} onClick={()=>action(selectedTopic.id,'focus')}>{focused===selectedTopic.id?'Unfocus':'Focus'}</button><button className={styles.primary} disabled={locked||(source==='learner'&&(pendingTopic?.id===selectedTopic.id||!selectedTopic.activeExperienceId))} onClick={()=>action(selectedTopic.id,'enter')}>Enter topic</button></div><p className={styles.statusText}>{work104&&(selectedTopic.activeExperienceId===work104.topic||selectedTopic.id==='local-'+work104.topic)?(work104.phase==='painting'?'Creating visualization and narration…':'Preparing your answer…'):pendingTopic?.id===selectedTopic.id?'Preparing your learning experience…':selectedTopic.activeExperienceId?'Experience ready':'No saved experience connected'}</p>{source==='learner'&&selectedTopic.activeExperienceId&&artwork[selectedTopic.activeExperienceId]&&<p className={styles.smallText}>Artwork: {artwork[selectedTopic.activeExperienceId].name} · {artwork[selectedTopic.activeExperienceId].kind==='model-b'?'Personalized':artwork[selectedTopic.activeExperienceId].kind==='local102'?'Local design':'Reusable study'}</p>}{source==='learner'&&selectedTopic.activeExperienceId&&spherePublicationLabel(selectedTopic.activeExperienceId)&&<p className={styles.smallText} role='status'>{spherePublicationLabel(selectedTopic.activeExperienceId)}</p>}{source==='learner'&&((!cf.enabled&&spatial?.topics.some(t=>t.id===selectedTopic.id))||(!cf.solo&&cf.items.some(c=>!c.linked&&c.id===selectedTopic.activeExperienceId)))&&<details className={styles.dev}><summary>Adjust sphere position</summary><p className={styles.smallText}>Move in world coordinates. Adjustments are saved locally and do not change Model A evidence.</p><div className={styles.actionRow}>{([{label:'←',name:'Move left',delta:[-1.5,0,0]},{label:'→',name:'Move right',delta:[1.5,0,0]},{label:'↑',name:'Move up',delta:[0,1.5,0]},{label:'↓',name:'Move down',delta:[0,-1.5,0]},{label:'Forward',name:'Move forward',delta:[0,0,1.5]},{label:'Back',name:'Move back',delta:[0,0,-1.5]}] as {label:string;name:string;delta:Position3D}[]).map(v=><button key={v.name} aria-label={v.name} disabled={locked||moving||spatialBusy} onClick={()=>void moveSphere(selectedTopic.id,v.delta)}>{v.label}</button>)}</div></details>}{neighbors.length>0&&<><h3>Nearby concepts</h3><p className={styles.smallText}>{source==='demo'&&mode==='fixture'?'Synthetic vector neighbors — demo only.':'Local MiniLM similarity — navigation only.'}</p><div className={styles.neighborList}>{neighbors.map(n=><button disabled={locked} key={n.id} onClick={()=>action(n.id,'select')}>{topics.find(t=>t.id===n.id)?.title}</button>)}</div></>}</>:activeRoot?<><h2>Shared root</h2><p>{activeRoot.summary}</p>{source==='demo'?<><span className={styles.demoBadge}>Illustrative only</span><p className={styles.smallText}>No Model A assessment or real learner evidence is asserted.</p></>:<><p className={styles.statusText}>{activeRoot.status==='provisional'?'Provisional shared-root hypothesis':'Supported shared-root record'} · {activeRoot.evidenceIds.length} supporting observations</p><p className={styles.smallText}>A learner-specific hypothesis, not a diagnosis or established fact. See A1 for its evidence and uncertainty.</p><div className={styles.neighborList}>{activeRoot.topicIds.map(id=><button key={id} disabled={locked} onClick={()=>action(id,'select')}>{topics.find(t=>t.id===id)?.title}</button>)}</div></>}</>:<p>Select a sphere or relationship line to inspect it.</p>}</section>
        {source==='learner'&&(liveBusy||live?.busy||Object.keys(readyChapters).length>0)&&<section className={styles.journeyUpdates} aria-label='Learning journey updates'><p className={styles.kicker}>YOUR JOURNEY</p>
          {(liveBusy||live?.busy)&&<div className={styles.journeyProgress} role='status'><span className={styles.thinking}/><div><strong>Creating your experience</strong><p>{livePhase||'Preparing the next part…'}</p></div></div>}
          <div aria-live='polite'>{catalog.filter(c=>readyChapters[c.id]).map(c=><button type='button' key={c.id} className={styles.readyCard} onClick={()=>{const id=topics.find(t=>t.activeExperienceId===c.id)?.id;if(id)action(id,'enter');}} disabled={locked||!topics.some(t=>t.activeExperienceId===c.id)}><span aria-hidden='true'>✦</span><span><strong>{shortTopicTitle(c.title)}</strong><small>New chapter ready · Open</small></span><span aria-hidden='true'>›</span></button>)}</div>
        </section>}


        {source==='demo'&&<details className={styles.dev}><summary>Demo tools · Test sphere placement</summary><p className={styles.smallText}>{mode==='fixture'?'Using synthetic geometry vectors, not real embeddings.':'Using real local MiniLM embeddings.'} Adding a topic preserves existing sphere coordinates.</p>{allowLocalEmbeddings&&mode==='fixture'&&<button className={styles.secondary} onClick={realLayout} disabled={locked}>Re-layout with local MiniLM</button>}{!allowLocalEmbeddings&&<p className={styles.statusText}>Optional local MiniLM preview is disabled.</p>}
          <form onSubmit={addDemo}><label>Development topic<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={80} required placeholder='e.g. Ion channels'/></label><label>Semantic description<textarea value={description} onChange={e=>setDescription(e.target.value)} required maxLength={1000} rows={3} placeholder='Describe the concepts in this topic.'/></label>{mode==='fixture'&&<label>Fixture neighbor (optional)<select value={neighbor} onChange={e=>setNeighbor(e.target.value)}><option value=''>Unclassified</option>{topics.filter(t=>t.embedding?.model===FIXTURE_MODEL).map(t=><option value={t.id} key={t.id}>{shortTopicTitle(t.title||'')}</option>)}</select></label>}<button type='submit' className={styles.secondary} disabled={locked||topics.length>=16||!title.trim()||!description.trim()}>{busy?'Working…':'Add demo sphere'}</button></form>{topics.length>=16&&<p className={styles.smallText}>Demo limit reached (16).</p>}</details>}
        {notice&&<div className={styles.notice} role='status'>{notice}</div>}
      </aside>
      <button className={styles.rightToggle} aria-label={rightOpen?'Collapse topic panel':'Expand topic panel'} aria-expanded={rightOpen} onClick={()=>setRightOpen(!rightOpen)}>{!rightOpen&&Object.keys(readyChapters).length>0?<span title='New experience ready'>✦</span>:rightOpen?'›':'‹'}</button>
      <div ref={composerRef} className={styles.bottomComposer}><form onSubmit={sendLearning}><textarea aria-label='Draft message to MyWay' value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key!=='Enter'||e.shiftKey||e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)return;e.preventDefault();if(!e.repeat&&canSendLearning)e.currentTarget.form?.requestSubmit();}} placeholder='Ask MyWay something…' rows={1} maxLength={4000}/>{cf.composerEnvironment}{!cf.enabled&&cinematicEnvironments&&<div className={styles.environmentComposer} role='group' aria-label='Artistic environment'><button type='button' aria-pressed={environmentMode==='auto'} onClick={()=>{setEnvironmentMode('auto');setRequestedEnvironment(null);}} disabled={liveBusy}>Auto</button><button type='button' aria-pressed={environmentMode==='manual'} onClick={openEnvironmentSelection} disabled={liveBusy} title={requestedEnvironment?environmentRows.find(r=>r.slug===requestedEnvironment)?.name??requestedEnvironment:'Open environments'}><span>Choose{environmentMode==='manual'&&requestedEnvironment?' · '+(environmentRows.find(r=>r.slug===requestedEnvironment)?.name??requestedEnvironment):''}</span><svg aria-hidden='true' width='13' height='13' viewBox='0 0 16 16' fill='none' stroke='currentColor' strokeWidth='1.6'><path d='m4 6 4 4 4-4'/></svg></button></div>}<button type='submit' disabled={!canSendLearning} aria-label={liveBusy?'Preparing message':'Send message'} title={cf.enabled?'Send and generate · US$0.50 estimated limit':liveBusy?'Preparing…':'Send message'}><svg aria-hidden='true' width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M12 19V5M5 12l7-7 7 7'/></svg></button></form><p role='status' aria-live='polite' className={liveBusy||live?.adaptive?.active?styles.thinking:undefined}>{cf.enabled?cf.phase:liveBusy?(livePhase||'Updating learning session…'):live?.adaptive?.active?'Preparing the next part…':live?.enabled?(live.openLive?'Live learning · API usage billed by provider':live.authorization?'Live learning · local research':'Authorize a learning session to begin'):'Saved replay · launch with -Live for new questions'}</p></div>
    </div>
    {(warm||immersive)&&replayTopic&&<div className={styles.immersive} data-active={immersive} data-environments={reimagineOpen&&cinematicEnvironments} inert={!immersive} aria-hidden={!immersive} role={immersive?'dialog':undefined} aria-modal={immersive?true:undefined} aria-label={`Inside ${replayTopic.title}`}><header className={styles.replayHeader}><button onClick={exit} data-replay-exit>‹ Learning Space</button><div className={styles.replayHeading}><span>{replayTopic.title}</span>{!!replayTopic.activeExperienceId&&<span className={styles.replaySubtitle}>{reviewChapter?'Review · ':''}{useFilm&&cfTopic?(cfTopic.chapters.find(c=>c.id===reviewChapter)?.format??cfTopic.chapterTitle):chapterTitle}</span>}</div><span className={styles.replayHeaderEnd}>{!useFilm&&cinematicEnvironments&&catalog.find(c=>c.id===replayTopic.activeExperienceId)?.artisticVersions?.some(v=>v.id===displayedVersion)&&<button type='button' onClick={()=>{setReimagineOpen(v=>!v);setAlternativeEnvironment(null);setReimagineNotice('');setLeftTab('environments');}}>{reimagineOpen?'Close environments':'Change environment'}</button>}{liveBusy?'Preparing next chapter…':liveError?<span role='alert' title={liveError}>Follow-up stopped · return to space for details</span>:null}</span></header>{reimagineOpen&&cinematicEnvironments&&(()=>{const c=catalog.find(c=>c.id===replayTopic.activeExperienceId),version=c?.artisticVersions?.find(v=>v.id===displayedVersion);if(!version||!c)return null;const versions=c.artisticVersions!.filter(v=>v.turn_id===version.turn_id);return <aside className={styles.environmentReplaySidebar} aria-label="Chapter environments"><div className={styles.modelATabs}><button type="button" aria-pressed="true">Environments</button></div><div className={styles.environmentVersions}><label>Saved versions</label>{versions.map(v=><button type="button" key={v.id} aria-pressed={v.id===version.id} disabled={liveBusy} onClick={()=>{setReviewChapter(!v.alternative_of&&v.id===c.latestArtifactId?null:v.id);setAlternativeEnvironment(null);}}>{v.alternative_of?'Alternative':'Original'} · {environmentRows.find(r=>r.slug===v.environment)?.name??v.environment??v.title}</button>)}</div><EnvironmentPanel pilotToken={pilot1054} loadDemoPoster={loadDemoPoster} rows={environmentRows} loading={environmentLoading} error={environmentError} selected={alternativeEnvironment} exclude={version.environment} onSelect={setAlternativeEnvironment} disabled={liveBusy}/><button type="button" className={styles.primary} disabled={!alternativeEnvironment||liveBusy||!!live?.busy||!!live?.pending||!!live?.billingLock||alternativeEnvironment===version.environment} onClick={()=>void reimagine(c.id,version)}>Reimagine in {environmentRows.find(r=>r.slug===alternativeEnvironment)?.name??'selected environment'}</button><p role="status">{reimagineNotice||'Creates a new version of this chapter. Original stays saved.'}</p></aside>;})()}{useFilm?(cfTopic&&(!cf.solo||immersive)?<ConversationPlayer key={reviewChapter??cfTopic.latestArtifactId} onPrepared={setPrepared941} active={immersive} id={reviewChapter??cfTopic.latestArtifactId} exit={exit}/>:null):!cf.enabled&&!!replayTopic.activeExperienceId?<SavedExperience experienceId={replayTopic.activeExperienceId!} reviewChapter={reviewChapter==='__original__'?null:reviewChapter} title={replayTopic.title} onExit={exit} active={immersive} onState={setReplayState} onReadyArtifact={rememberPlayerReady} onChapter={setChapterTitle} onFollowup={receiveFollowup} key={`${replayTopic.activeExperienceId}:${warmAttempt}:${reviewChapter??'live'}`}/>:<div className={styles.innerStage}><h1>{replayTopic.title}</h1><p>No saved experience is connected to this topic yet.</p><button className={styles.primary} onClick={exit}>Return to the space</button></div>}</div>}
  </main>;
}

function SavedAnswers1054({items,selected,token}:{items:CatalogItem[];selected?:string;token?:string}){
 const [choice,setChoice]=useState('');
 useEffect(()=>setChoice(''),[selected]);
 const item=items.find(t=>t.id===(choice||selected))??items[0];
 const id=item?.id,revision=item?.latestArtifactId;
 const [record,setRecord]=useState<{id:string;error?:boolean;rows:{id:string;question:string;answer:string}[]}>();
 useEffect(()=>{
  setRecord(undefined);
  if(!id||!token)return;
  const ctrl=new AbortController();
  void fetch('http://127.0.0.1:3006/cf/history?topic='+encodeURIComponent(id),{
   headers:{'X-MyWay':token},cache:'no-store',redirect:'error',signal:ctrl.signal
  }).then(async r=>{
   if(!r.ok)throw Error();
   const rows=await r.json();
   if(!Array.isArray(rows))throw Error();
   if(!ctrl.signal.aborted)setRecord({id,rows});
  }).catch(()=>{if(!ctrl.signal.aborted)setRecord({id,rows:[],error:true})});
  return ()=>ctrl.abort();
 },[id,revision,token]);
 return <section className={styles.modelAPanel}><h2>Model B</h2>
 {!item?<p>No saved topics yet.</p>:<><label>Saved answers<select value={id} onChange={e=>setChoice(e.target.value)}>
 {items.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
 {!record||record.id!==id?<p>Loading answers…</p>:record.error?<p role="status">Answers unavailable. Check the local service.</p>:!record.rows.length?<p>No answers saved yet.</p>:
 record.rows.slice().reverse().map(row=><details className={styles.modelADetail} key={row.id}><summary>{row.question}</summary><p style={{whiteSpace:'pre-wrap'}}>{row.answer}</p></details>)}</>}
 </section>
}
