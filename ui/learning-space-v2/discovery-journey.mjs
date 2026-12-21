// Pure notification reducer, with no model or network authority.
/** @param {Array<{id:string,live?:boolean,latestArtifactId?:string|null}>|null} previous @param {Array<{id:string,live?:boolean,latestArtifactId?:string|null}>} next @param {Record<string,string>} pending @returns {Record<string,string>} */
export function updateReadyChapters(previous,next,pending={}){
 const ready={...pending};
 const live=new Map(next.filter(c=>c.live&&c.latestArtifactId).map(c=>[c.id,c]));
 for(const id of Object.keys(ready))if(!live.has(id))delete ready[id];
 if(previous!==null){const old=new Map(previous.map(c=>[c.id,c.latestArtifactId]));for(const [id,c] of live)if(old.get(id)!==c.latestArtifactId)ready[id]=String(c.latestArtifactId);}
 return ready;
}
/** @param {Record<string,string>} pending @param {string|null|undefined} id @param {string|null|undefined} artifact @returns {Record<string,string>} */
export function consumeReadyChapter(pending,id,artifact){if(!id||pending[id]!==artifact)return pending;const next={...pending};delete next[id];return next;}

/** @param {string|null} requestId @param {{activity_id?:string|null,automatic_ready?:boolean,activity_handled?:boolean,busy?:boolean,clarification_pending?:boolean}|null} status @param {boolean} open @param {boolean} inFlight */
export function discoveryOpportunity(requestId,status,open,inFlight){
 if(!requestId||!open)return 'none';
 if(!status||status.activity_id!==requestId)return 'wait';
 if(status.activity_handled)return 'handled';
 return status.automatic_ready&&!status.busy&&!inFlight?'start':'wait';
}
/** @param {string|null} expected @param {{activity_id?:string|null}} status */
export function discoveryMatches(expected,status){return expected===null||status.activity_id===expected;}
/** @param {string[]} ids @param {string|null} focused */
export function discoveryFocus(ids,focused){return ids.includes(focused??'')?null:ids[0]??null;}

// A1 is urgent only at a natural boundary; the active A2 scene stays mounted.
export function discoveryPresentation({questionId,engagedId,open,clarificationPending,answeringClarification}){const active=!!questionId&&open;const clarificationFirst=!!clarificationPending&&(!active||questionId!==engagedId||answeringClarification);return {showDiscovery:active&&!clarificationFirst,showClarification:clarificationFirst,notifyClarification:!!clarificationPending&&active&&!clarificationFirst};}


// Presentation-only itinerary; no model calls, persistence or learner evidence.
// The camera may be held/interrupted, and a new question owns a distinct itinerary.
export function planDiscoveryTravel(questionId,ids,enabled=true){
 const route=[...new Set(ids)].slice(0,4);
 return {questionId,route,index:0,phase:enabled&&route.length?'ready':'complete',commandSeq:null};
}
export function travelActive(t){return !!t&&['ready','moving','dwell'].includes(t.phase);}
export function travelDestination(t){return travelActive(t)?t.route[t.index]??null:null;}
export function travelEvent(t,event){
 if(!travelActive(t)||event.questionId!==t.questionId)return t;
 if(event.kind==='cancel')return {...t,phase:'cancelled',commandSeq:null};
 if(event.kind==='depart'&&t.phase==='ready'&&Number.isSafeInteger(event.seq))return {...t,phase:'moving',commandSeq:event.seq};
 if((event.kind==='arrive'&&t.phase==='moving'&&event.seq===t.commandSeq)||(event.kind==='already_here'&&t.phase==='ready')){
  return {...t,phase:t.index+1<t.route.length?'dwell':'complete',commandSeq:null};
 }
 if(event.kind==='next'&&t.phase==='dwell')return {...t,index:t.index+1,phase:'ready'};
 return t;
}
