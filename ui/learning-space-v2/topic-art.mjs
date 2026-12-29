// Only the design identifier and resolution are sent to the local renderer.
const styles=[
 [/magnet|electric|induct|voltage|current|circuit|charge/i,'Aurora Fields'],
 [/synap|neuro|aprax|ataxia|brain|btsp|motor neuron|axon|memory/i,'Synaptic Bloom'],
 [/black hole|gravity|cosmo|planet|astro|galax|spacetime|eclipse/i,'Event Horizon'],
 [/sine|cosine|trigon|math|equation|calculus|\bpi\b|π|geometry|algebra/i,'Harmonic Silk'],
 [/laryn|anatom|vocal|muscle|phonat|speech|heart|physiolog/i,'Coral Resonance'],
 [/piston|engine|machine|gear|mechanic|motor|hydraulic/i,'Copper Escapement'],
 [/probab|determin|statistic|random|quantum|chance/i,'Scatterlight'],
 [/spanish|language|sentence|grammar|syntax|verb|linguist/i,'Woven Lexicon'],
 [/cash|financ|power query|data|excel|table|account|software/i,'Jade Terraces'],
 [/.*/,'Opal Archipelago']
];
function seed(text){
 let h=2166136261;
 for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
 return (h>>>0).toString(16).padStart(8,'0')
}
export function fill102(items,library){
 const result=Object.assign(Object.create(null),library);
 for(const t of items){
  if(!t.id||result[t.id])continue;
  const pick=s=>styles.findIndex(([re])=>re.test(s));
  let family=pick(t.title||'');
  if(family===styles.length-1)family=pick(t.description||'');
  const id='surface102-'+family+'-'+seed(t.id)+'-'+seed(t.title+' '+(t.description||'').slice(0,240));
  result[t.id]={id,name:styles[family][1],kind:'local102',widths:[256,512,1024,2048,4096]}
 }
 return result
}
export function paint102(id,width,signal){
 return new Promise((resolve,reject)=>{
  signal.throwIfAborted();
  const worker=new Worker('/myway-sphere-lab/topic-surface-635102.mjs',{type:'module'});
  const timer=setTimeout(()=>stop(Error('Artwork timeout')),60000);
  function abort(){stop(signal.reason||Error('Cancelled'))}
  function stop(error,blob){
   clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();
   if(error)reject(error);else resolve(blob)
  }
  worker.onerror=()=>stop(Error('Local artwork unavailable'));
  worker.onmessage=({data})=>data instanceof Blob&&data.type==='image/jpeg'?stop(null,data):stop(Error('Invalid surface'));
  signal.addEventListener('abort',abort,{once:true});
  worker.postMessage({id,width})
 })
}
