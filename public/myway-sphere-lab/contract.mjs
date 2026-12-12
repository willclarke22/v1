// Pure data contract. A design describes imagery, not learner understanding.
export const schema='myway-sphere-design-v1';
export const types=['sphere','box','torus','cylinder','plane','path','mesh'];
const num=(x,min,max,d)=>{if(x===undefined)return d;if(typeof x!=='number'||!Number.isFinite(x)||x<min||x>max)throw Error(`Expected number in [${min}, ${max}]`);return x;};
const str=(x,max,d='')=>{if(x===undefined)return d;if(typeof x!=='string'||x.length>max)throw Error('Invalid string');return x;};
const color=(x,d)=>{x=x??d;if(!/^#[0-9a-f]{6}$/i.test(x))throw Error('Expected six-digit hex color');return x;};
const vec=(x,min,max,d)=>{if(x===undefined)return [...d];if(!Array.isArray(x)||x.length!==3)throw Error('Expected 3-vector');return x.map(v=>num(v,min,max));};
export function validateDesign(d){
 if(!d||d.schema!==schema)throw Error('Expected '+schema);const m=d.material??{},objects=d.objects??[];
 if(!Array.isArray(objects)||objects.length>48)throw Error('Maximum 48 internal objects');const ids=new Set();let vertices=0;
 if(d.source_chapters!==undefined&&(!Array.isArray(d.source_chapters)||d.source_chapters.length>24))throw Error('Invalid chapter references');
 const result={schema,image_ref:str(d.image_ref,160),name:str(d.name,100,'Untitled'),description:str(d.description,1200),source_chapters:(d.source_chapters??[]).slice(0,24).map(x=>str(x,100)),material:{color:color(m.color,'#889cc7'),accent:color(m.accent,'#95e3d8'),opacity:num(m.opacity,0,1,.36),roughness:num(m.roughness,0,1,.28),metalness:num(m.metalness,0,1,.25),pattern:num(m.pattern,0,4,1),strength:num(m.strength,0,1,.35),image:num(m.image,0,1,0),glow:num(m.glow,0,1,.25)},objects:[]};
 for(const o of objects){if(!types.includes(o.type)||typeof o.id!=='string'||!o.id||o.id.length>80||ids.has(o.id))throw Error('Invalid or duplicate object id/type');ids.add(o.id);
 const q={id:o.id,type:o.type,color:color(o.color,'#c7e9ee'),position:vec(o.position,-.9,.9,[0,0,0]),rotation:vec(o.rotation,-20,20,[0,0,0]),scale:vec(o.scale,.001,1.8,[.3,.3,.3]),opacity:num(o.opacity,0,1,1),emission:num(o.emission,0,1,.1),motion:{spin:num(o.motion?.spin,-2,2,0),float:num(o.motion?.float,0,.15,0)},image:num(o.image,0,1,0)};
 if(o.type==='path'){if(!Array.isArray(o.points)||o.points.length<2||o.points.length>128)throw Error('Path needs 2–128 points');q.points=o.points.map(p=>vec(p,-1,1,[0,0,0]));q.width=num(o.width,.003,.1,.018);}
 if(o.type==='mesh'){if(!Array.isArray(o.vertices)||o.vertices.length<3||o.vertices.length>12000||o.vertices.length%3)throw Error('Mesh requires up to 12000 triangle vertices');q.vertices=o.vertices.map(p=>vec(p,-1,1,[0,0,0]));vertices+=q.vertices.length;if(vertices>36000)throw Error('Mesh vertex budget exceeded');}
 result.objects.push(q);}
 return result;
}
const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
export {rgb};
const lerp=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,t)=>'#'+rgb(a).map((v,i)=>Math.round(255*lerp(v,rgb(b)[i],t)).toString(16).padStart(2,'0')).join('');
export function interpolate(a,b,t){t=Math.max(0,Math.min(1,t));const m={};for(const k of Object.keys(b.material))m[k]=typeof b.material[k]==='number'?lerp(a.material[k],b.material[k],t):blend(a.material[k],b.material[k],t);const objects=[];const ids=new Set([...a.objects,...b.objects].map(x=>x.id));for(const id of ids){const x=a.objects.find(o=>o.id===id),y=b.objects.find(o=>o.id===id);if(x&&y&&x.type===y.type&&JSON.stringify(x.points??x.vertices??null)===JSON.stringify(y.points??y.vertices??null)){objects.push({...y,color:blend(x.color,y.color,t),position:x.position.map((v,i)=>lerp(v,y.position[i],t)),rotation:x.rotation.map((v,i)=>lerp(v,y.rotation[i],t)),scale:x.scale.map((v,i)=>lerp(v,y.scale[i],t)),opacity:lerp(x.opacity,y.opacity,t),emission:lerp(x.emission,y.emission,t)});}else{if(x&&t<1)objects.push({...x,id:x.id+'-old',opacity:x.opacity*(1-t)});if(y&&t>0)objects.push({...y,id:y.id+'-new',opacity:y.opacity*t});}}return {...b,material:m,objects};}
const o=(id,type,position,scale,color,extra={})=>({id,type,position,scale,color,...extra});
const path=(id,points,color,width=.017)=>o(id,'path',[0,0,0],[1,1,1],color,{points,width,emission:.3});
const ring=(id,rot,color,scale=[.62,.62,.62])=>o(id,'torus',[0,0,0],scale,color,{rotation:rot,emission:.35,motion:{spin:.12}});
const base={schema,name:'',description:'',material:{color:'#748fc6',accent:'#97e7d7',opacity:.26,roughness:.2,metalness:.4,pattern:1,strength:.28,glow:.4},objects:[]};
// Authored example fixtures only, not Model B outputs or actual learner evidence.
const axis=[path('axes',[[-.57,.52,0],[-.57,-.5,0],[.59,-.5,0]],'#a3c5df',.011),path('slope',[[-.57,-.39,0],[.58,.5,0]],'#8fe8ff',.023)];
const graph=[...axis,path('comparison',[[-.57,.03,0],[.58,.03,0]],'#f4c985'),path('viewfinder',[[.04,-.5,0],[.04,.03,0],[-.57,.03,0]],'#a4f5d1',.012),o('pin','sphere',[.04,.03,0],[.065,.065,.065],'#e3fff6',{emission:.8})];
export const presets={
 'Mathematical Intuition':{...base,name:'The viewfinder',description:'Illustrative graph relationships suspended in glass. Stable axes, evolving comparison and orientation.',objects:graph},
 'Parsing Complex Spanish Sentences':{...base,name:'Threads of reference',material:{...base.material,color:'#7a619e',accent:'#f5cf9c',pattern:2},objects:[o('ana','sphere',[-.45,.24,.04],[.14,.14,.14],'#ffcf9c'),o('luis','sphere',[.38,.19,.03],[.14,.14,.14],'#b5a8fa'),o('object','box',[.06,-.35,.15],[.18,.13,.09],'#8de3d5',{rotation:[.1,.3,.1]}),path('thread',[[-.45,.24,.04],[-.25,.1,.24],[.06,-.35,.15],[.26,-.06,.26],[.38,.19,.03]],'#f9daa9',.025),ring('context',[.6,.6,0],'#a78bfa',[.7,.7,.7])]},
 'Facial Motor Pathways':{...base,name:'Convergent pathways',material:{...base.material,color:'#547a91',accent:'#bdecdc'},objects:[o('left','sphere',[-.29,.43,0],[.19,.14,.12],'#b8dce8'),o('right','sphere',[.29,.43,0],[.19,.14,.12],'#b8dce8'),path('l',[[-.29,.43,0],[-.2,.18,.1],[0,-.06,0]],'#e6dfb3',.026),path('r',[[.29,.43,0],[.2,.18,-.1],[0,-.06,0]],'#b1eadc',.026),o('relay','sphere',[0,-.06,0],[.1,.1,.1],'#faf0bd'),path('output',[[0,-.06,0],[0,-.45,0],[-.3,-.6,.12]],'#ffd7a2',.026)]},
 'Laryngeal Anatomy':{...base,name:'Moving structures',material:{...base.material,color:'#9e6f83',accent:'#ffd4ae'},objects:[o('shell','torus',[0,-.14,0],[.46,.46,.46],'#ebc8b5',{rotation:[Math.PI/2,0,0]}),o('fold-l','box',[-.14,.12,0],[.09,.04,.43],'#f3c7d5',{rotation:[0,.34,0]}),o('fold-r','box',[.14,.12,0],[.09,.04,.43],'#f3c7d5',{rotation:[0,-.34,0]}),o('air','cylinder',[0,-.32,0],[.12,.45,.12],'#a0e3e4',{opacity:.55,motion:{float:.1}})]},
 'Cash Flow':{...base,name:'Flow and accumulation',material:{...base.material,color:'#587b70',accent:'#f6ce89',pattern:3},objects:[o('reservoir','cylinder',[0,-.22,0],[.29,.45,.29],'#83cbb5',{opacity:.75}),path('inflow',[[-.64,.32,0],[-.15,.32,0],[-.15,.02,0]],'#f6d39c',.035),path('outflow',[[.15,-.36,0],[.55,-.36,0],[.63,-.51,0]],'#ffb894',.028),ring('cycle',[1.4,.2,0],'#d3eac5')]},
 'Power Query Transformations':{...base,name:'Transformation lattice',material:{...base.material,color:'#777d9e',accent:'#d4efaf',pattern:4},objects:Array.from({length:12},(_,i)=>o('cell'+i,'box',[(i%4-1.5)*.22,(Math.floor(i/4)-1)*.23,Math.sin(i*.8)*.18],[.085,.075,.06],i%3?'#b4c8e7':'#cce9a6'))}
};
export function example(topic,mode='hybrid'){const d=validateDesign(presets[topic]??{...base,name:'New topic',objects:[]});if(mode==='surface'){d.material.opacity=1;d.material.image=.85;d.material.strength=.75;d.objects=[];}if(mode==='glass'){d.material.opacity=.12;d.material.pattern=0;d.material.strength=0;d.material.image=0;}return d;}
export function exampleVersions(topic){const d=example(topic),empty={...d,name:'New topic',description:'Undeveloped sphere',material:{...d.material,opacity:1,strength:0,image:0},objects:[]};return [validateDesign(empty),validateDesign({...d,name:'First experience',objects:topic==='Mathematical Intuition'?axis:d.objects.slice(0,Math.max(1,Math.ceil(d.objects.length/2)))}),validateDesign(d),validateDesign({...d,name:'Evolved study',material:{...d.material,pattern:2,strength:.48},objects:[...d.objects,ring('evolved-orbit',[.7,1.1,0],d.material.accent,[.73,.73,.73])]})];}
