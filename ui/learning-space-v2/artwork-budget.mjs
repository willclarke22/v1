// Pure planning and resource lifetime logic; no model calls or storage access.
export const LEVELS=[256,512,1024,2048,4096];
export const textureBytes=w=>Math.ceil(w*w*2*4/3); // RGBA base level + mip chain
export const budgetFor=q=>({battery:32,balanced:64,original:128}[q]??64)*1024*1024;
export function planArtwork(items,quality,maxSize,budget=budgetFor(quality),previous=new Map(),reserved=new Map()){
 const cap=Math.min(maxSize,{battery:1024,balanced:2048,original:4096}[quality]??2048);const ranked=items.filter(x=>x.visible||x.selected).sort((a,b)=>Number(b.selected)-Number(a.selected)||b.pixels-a.pixels||a.topicId.localeCompare(b.topicId));const result=new Map(),keys=new Set([...reserved.values()].map(x=>x.key));let bytes=[...new Map([...reserved.values()].map(x=>[x.key,x.bytes])).values()].reduce((a,b)=>a+b,0);
 for(const x of ranked){const p=Math.max(0,x.pixels);const old=previous.get(x.topicId);const same=old?.id===x.artworkId;const above=(w,threshold)=>p>=threshold*(same&&old.width>=w?.88:1);const ideal=above(4096,650)?4096:above(2048,300)?2048:above(1024,140)?1024:above(512,60)?512:256;const wanted=Math.min(ideal,cap);for(const w of LEVELS.filter(w=>w<=wanted&&x.widths.includes(w)).reverse()){const key=x.artworkId+':'+w,extra=keys.has(key)?0:textureBytes(w);if(bytes+extra>budget)continue;keys.add(key);bytes+=extra;result.set(x.topicId,{key,id:x.artworkId,width:w,bytes:textureBytes(w)});break;}}
 return result;
}
// Each shared texture is fetched once. No more than two in-flight loads; stale results are disposed.
// Failed keys stay failed until the controller is recreated (no repeated requests on every frame).
export class ArtworkPool{
 constructor(load,dispose,wake){this.load=load;this.dispose=dispose;this.wake=wake;this.records=new Map();this.wanted=new Map();this.failed=new Set();this.active=0;this.closed=false;}
 update(plan){if(this.closed)return;this.wanted=new Map([...plan.values()].map(x=>[x.key,x]));for(const [key,r] of this.records){if(!this.wanted.has(key)){this.records.delete(key);r.abort.abort();if(r.value)this.dispose(r.value);}}this.pump();}
 pump(){if(this.closed)return;for(const [key,x] of this.wanted){if(this.active>=2)break;if(this.records.has(key)||this.failed.has(key))continue;const r={abort:new AbortController(),value:null};this.records.set(key,r);this.active++;Promise.resolve().then(()=>this.load(x,r.abort.signal)).then(value=>{if(this.closed||this.records.get(key)!==r){this.dispose(value);return;}r.value=value;this.wake();},()=>{if(this.records.get(key)===r){this.records.delete(key);this.failed.add(key);this.wake();}}).finally(()=>{this.active--;this.pump();});}}
 get(key){return this.records.get(key)?.value??null;}
 close(){this.closed=true;this.wanted.clear();for(const r of this.records.values()){r.abort.abort();if(r.value)this.dispose(r.value);}this.records.clear();}
}

// Reserve a tiny, shared base texture before allocating detail. Base requests are
// retained for up to 24 additional offscreen designs, leaving capacity for visible detail.
export function planContinuity(items,quality,maxSize,budget=budgetFor(quality),previous=new Map()){
 const base=new Map(),unique=new Set();let bytes=0;
 const ranked=[...items].sort((a,b)=>Number(b.selected)-Number(a.selected)||Number(b.visible)-Number(a.visible)||b.pixels-a.pixels||a.topicId.localeCompare(b.topicId));
 let hidden=0;
 for(const x of ranked){const width=LEVELS.find(w=>w<=maxSize&&x.widths.includes(w));if(width===undefined)continue;const key=x.artworkId+':'+width,extra=unique.has(key)?0:textureBytes(width);if(bytes+extra>budget)continue;if(extra&&!x.visible&&!x.selected){if(hidden>=24)continue;hidden++;}unique.add(key);bytes+=extra;base.set(x.topicId,{key,id:x.artworkId,width,bytes:textureBytes(width)});}
 const detail=planArtwork(items,quality,maxSize,budget,previous,base);
 return {base,detail};
}
// Linear luminance is sampled from the original texture; do not alter the artwork.
export function lightingFor(luminance,fill,rim){const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const dark=1-clamp((Number.isFinite(luminance)?luminance:.25)/.40,0,1);return {fill:clamp(fill,0,100)/100*(.32+.88*dark),rim:clamp(rim,0,100)/100*(.09+.24*dark)};}

