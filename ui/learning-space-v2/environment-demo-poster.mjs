// Local reviewed originals or calibration stills, loaded only on an explicit demo open.
// No external URLs, paid operations, startup requests or persistent copies.
const MAX=2*1024*1024,MAX_BASE64=4*Math.ceil(MAX/3);
const validSlug=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(s);
export function originalPosterSource(reply){
 const b=reply?.base64;if(!['myway-calibration','reviewed-original','myway-engine-poster','myway-showcase'].includes(reply?.source_kind)||reply?.mime!=='image/jpeg'||typeof b!=='string'||b.length>MAX_BASE64||b.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(b))throw Error('Invalid original poster');
 const decoded=atob(b);if(decoded.length<4||decoded.length>MAX||decoded.charCodeAt(0)!==255||decoded.charCodeAt(1)!==216||decoded.charCodeAt(decoded.length-2)!==255||decoded.charCodeAt(decoded.length-1)!==217)throw Error('Invalid original JPEG');
 return 'data:image/jpeg;base64,'+b;
}
export function createEnvironmentDemoPosterLoader(request,{maxEntries=4}={}){
 const cache=new Map(),pending=new Map();
 const limit=Math.min(4,Math.max(1,Number.isInteger(maxEntries)?maxEntries:4));
 return async function load(slug){
  if(!validSlug(slug))throw Error('Invalid environment');
  if(cache.has(slug)){const src=cache.get(slug);cache.delete(slug);cache.set(slug,src);return src;}
  if(pending.has(slug))return pending.get(slug);
  const job=Promise.resolve().then(()=>request(slug)).then(originalPosterSource).then(src=>{cache.set(slug,src);while(cache.size>limit)cache.delete(cache.keys().next().value);return src;}).finally(()=>pending.delete(slug));
  pending.set(slug,job);return job;
 };
}
