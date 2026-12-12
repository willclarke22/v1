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
