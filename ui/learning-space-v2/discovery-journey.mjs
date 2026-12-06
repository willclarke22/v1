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
