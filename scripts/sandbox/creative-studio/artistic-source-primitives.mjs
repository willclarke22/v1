// Private production projections from exact pinned source, with independently authored generic interfaces.
// No historical bundle, archive or source receipt is rewritten.
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<=i)throw Error('Projection anchor mismatch: '+a);return s.slice(i,j);};
const notice=(s,anchor)=>part(s,'/*\nMIT License',anchor);

export function islandTiming(old){
 return notice(old,'(()=>{')+String.raw`/* MyWay: generic clip timing, replaces fixed story, score, narration and shot schedule. */
(()=>{const M=window.productionMedium;
function rhythm({bpm=90,beatsPerBar=4,origin=0}={}){
 if(!Number.isFinite(bpm)||bpm<=0||!Number.isInteger(beatsPerBar)||beatsPerBar<1||!Number.isFinite(origin))throw Error('Invalid rhythm');
 const seconds=60/bpm;return {seconds,beat:k=>origin+k*seconds,bar:k=>origin+k*seconds*beatsPerBar,phase:t=>(t-origin)/seconds};
}
function progress(t,start,duration){return M.lib.clamp((t-start)/Math.max(Number.EPSILON,duration));}
function motion(t,start,duration,ease=M.lib.eio){return ease(progress(t,start,duration));}
function sequence(items,{start=0,interval=.35}={}){return items.map((item,i)=>({item,at:start+i*interval}));}
M.story={rhythm,progress,motion,sequence};})();`;
}
export function islandWorld(old){
 const head=notice(old,'(()=>{');
 const geometry=part(old,'function hexPrism(','function makeHouse(');
 const beam=part(old,'function beamMats()','function buildWorld(');
 return head+String.raw`/* MyWay: independently composed props and generic 3D placement; no fixed layout, choreography, characters or score. */
(()=>{const __mywayReviewedModules=window.productionMedium,THREE=window.THREE;
const SQ3=Math.sqrt(3),hex2w=(q,r)=>[SQ3*(q+r/2),1.5*r],hdist=(q,r)=>Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
const cache=new Map();
function mat(color,o={}){const k=JSON.stringify([color,o]);if(!cache.has(k))cache.set(k,new THREE.MeshStandardMaterial({color,flatShading:true,roughness:.88,metalness:0,...o}));return cache.get(k);}
function M(geometry,material,cast=true){const m=new THREE.Mesh(geometry,material);m.castShadow=cast;m.receiveShadow=true;return m;}
function mesh(geometry,color,cast=true){return M(geometry,typeof color==='string'?mat(color):color,cast);}
function place(parent,o,x=0,y=0,z=0,angle=0){o.position.set(x,y,z);o.rotation.y=angle;parent.add(o);return o;}
`+geometry+String.raw`
function tile({q=0,r=0,radius=1,height=.8,top='#739c74',side='#a78969',bottom=-1}={}){
 const g=hexPrism(radius,height,top,side,bottom),[x,z]=hex2w(q,r);g.position.set(x,0,z);return g;
}
function floorBlock({width=1,depth=1,height=.65,color='#cbd9c5',windowColor='#395d70',windows=2}={}){
 const g=new THREE.Group();place(g,mesh(new THREE.BoxGeometry(width,height,depth),color),0,height/2);
 for(let i=0;i<windows;i++){const x=(i+1)*width/(windows+1)-width/2;place(g,mesh(new THREE.PlaneGeometry(width/(windows+2)*.5,height*.4),windowColor,false),x,height*.55,depth/2+.005);}
 return g;
}
function house({width=1.25,depth=.95,floors=2,floorHeight=.65,wall='#cfb895',roof='#526e79',windowColor='#54788a'}={}){
 const root=new THREE.Group(),parts=[];
 for(let i=0;i<floors;i++){const obj=floorBlock({width,depth,height:floorHeight,color:wall,windowColor});place(root,obj,0,i*floorHeight);parts.push({obj,y:i*floorHeight});}
 const cap=new THREE.Group();cap.add(mesh(gable(width,depth,.43,.05),roof),mesh(gableEnds(width,depth,.43),wall));
 place(root,cap,0,floors*floorHeight);parts.push({obj:cap,y:floors*floorHeight});return {root,parts,top:floors*floorHeight+.43};
}
function tree({height=1.4,spread=.55,kind='conifer',trunk='#926948',leaf='#47776a'}={}){
 const g=new THREE.Group(),h=height*.48;
 place(g,mesh(new THREE.CylinderGeometry(spread*.09,spread*.13,h,5),trunk),0,h/2);
 if(kind==='round')place(g,mesh(new THREE.IcosahedronGeometry(spread,0),leaf),0,height-spread*.55);
 else if(kind==='fan'){for(let i=0;i<5;i++){const a=i*Math.PI*2/5,o=place(g,mesh(new THREE.ConeGeometry(spread*.19,spread*1.6,3),leaf),Math.cos(a)*spread*.35,h,Math.sin(a)*spread*.35);o.rotation.set(Math.sin(a)*1.1,0,-Math.cos(a)*1.1);}}
 else for(let i=0;i<3;i++)place(g,mesh(new THREE.ConeGeometry(spread*(1-i*.23),height*.48,5),leaf),0,h+i*height*.16);
 return g;
}
function rotor({height=2,radius=.75,blades=3,body='#bdc9cf',blade='#e0a953'}={}){
 const root=new THREE.Group(),hub=new THREE.Group();
 place(root,mesh(new THREE.CylinderGeometry(.12,.22,height,7),body),0,height*.5);
 place(root,hub,0,height,.20);place(hub,mesh(new THREE.SphereGeometry(.15,8,6),body),0,0,0);
 for(let i=0;i<blades;i++){const arm=new THREE.Group();arm.rotation.z=i*Math.PI*2/blades;hub.add(arm);place(arm,mesh(new THREE.BoxGeometry(radius*.18,radius,.065),blade),0,radius*.58);}
 return {root,hub};
}
function vessel({length=1.6,width=.7,color='#447e88',sail='#e5cc9f'}={}){
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);
 const hull=mesh(new THREE.CylinderGeometry(1,.66,.25,6),color);hull.scale.set(length*.5,1,width*.5);place(body,hull,0,.13);
 place(body,mesh(new THREE.CylinderGeometry(.025,.035,1.15,5),'#705d4e'),0,.76);
 const flag=mesh(new THREE.ConeGeometry(.48,.95,3),mat(sail,{side:THREE.DoubleSide}));flag.scale.z=.17;place(body,flag,.12,.83);
 return {root,body,flag};
}
function beacon({height=2.4,radius=.33,body='#74878a',light='#ffdc7f'}={}){
 const root=new THREE.Group();place(root,mesh(new THREE.CylinderGeometry(radius*.75,radius,height,8),body),0,height/2);
 const lampMaterial=new THREE.MeshStandardMaterial({color:light,emissive:light,emissiveIntensity:1.2,flatShading:true}),lamp=place(root,mesh(new THREE.OctahedronGeometry(radius*.92,0),lampMaterial),0,height+radius*.55);
 const pivot=new THREE.Group();place(root,pivot,0,height+radius*.55);return {root,lamp,lampMaterial,pivot};
}
function orbit(camera,t,{radius=30,elevation=18,rate=.2,angle=0,target=[0,0,0]}={}){const a=angle+t*rate;camera.position.set(target[0]+Math.cos(a)*radius,target[1]+elevation,target[2]+Math.sin(a)*radius);camera.lookAt(...target);}
function reveal(parts,t,{start=0,interval=.18,duration=.5,drop=1}={}){const L=__mywayReviewedModules.lib;parts.forEach(({obj,y},i)=>{const p=L.eo(L.clamp((t-start-i*interval)/duration));obj.visible=p>0;obj.position.y=y+drop*(1-p);obj.scale.setScalar(Math.max(.001,p));});}
`+beam+String.raw`
__mywayReviewedModules.world={hex2w,hdist,mat,mesh,place,hexPrism,gable,gableEnds,tile,floorBlock,house,tree,rotor,vessel,beacon,orbit,reveal,beamMats};})();`;
}
export function hoseParts(old){
 let prefix=part(old,'/*\nMIT License','// ———————————————————— Mug');
 prefix=prefix.replace('// chars.js — rubber-hose characters: the mug (lead), the sugar cube, and shared parts (pie-cut eyes, mouths, white gloves, big round-toed shoes, rubber-hose limbs, steam)','// Shared rubber-hose drawing parts; exact historical notice retained.').replace(' (the mug is about 280 tall)','');
 return prefix+String.raw`
/* MyWay: original callback-based pose rig. No fixed character artwork. */
function drawRig({x=0,y=0,k=1,sx=1,sy=1,lean=0,mirror=false,legs=[],arms=[],body=()=>{},face=()=>{},accessory=()=>{}}={}){
 push();try{translate(x,y);scale(k*(mirror?-1:1)*sx,k*sy);rotate(lean);
 const limb=(d)=>hose(d.from,d.to,d.bend??0,d.width??12,d.color??P.ink);
 for(const d of legs){limb(d);if(d.shoe!==false)shoe(d.to[0],d.to[1],d.dir??1,d.size??1,d.angle??0);}
 const arm=d=>{limb(d);if(d.hand!==false)glove(d.to[0],d.to[1],d.angle??0,d.hand??'open',d.size??1,{flip:d.flip??false});};
 arms.filter(d=>!d.front).forEach(arm);body();face();arms.filter(d=>d.front).forEach(arm);accessory();
 }finally{pop();}
}
function stride(t,{speed=2,reach=24,lift=14,stance=35,ground=0}={}){
 const phase=t*speed*TAU;return [-1,1].map((side,i)=>{const a=phase+i*Math.PI;return [stance*side+Math.sin(a)*reach,ground-Math.max(0,Math.cos(a))*lift];});
}
__M.chars={P,ribbon,union,roundPoly,hull,pieEye,brow,mouth,glove,shoe,hose,steam,drawRig,stride};})();`;
}
export function gameShowParts(old){
 let text=part(old,'/*\nMIT License',"el('rect',{width:1920,height:1080");
 text=text.replace('window.__drawStudy=(stage)=>{','(()=>{').replace(/skin: '#FFD1A8', gpt: '#19B388', claude: '#D97757', gem1: '#4E7CF6', gem2: '#9B6CF0', llama: '#F4E9D8',\s*seek: '#5A78E8',/,'skin: \'#FFD1A8\', coral: \'#e47a68\', violet: \'#8063d6\', mint: \'#76cba7\',');
 if(/\b(?:gpt|claude|gem1|gem2|llama|seek):/.test(text))throw Error('Brand palette cleanup failed');
 return text+"\nwindow.GameShow={el,op,tf,E,K,OW,SO,stripes,dots,raysEl,starPath,burst};})();";
}
export function gameShowScene(old){return "(()=>{const stage=document.getElementById('stage'),{el,tf,K,SO,stripes,dots,starPath,burst}=window.GameShow;\n"+part(old,"el('rect',{width:1920,height:1080",'\n};')+'\nwindow.render(0);})();';}
export function pixelParts(old){
 // Remove separately credited color list from active production. Existing drawing algorithms and indexed semantics remain.
 const palette="const HEX = [\n  '#a54b41','#cd8361','#f0d7a5','#dea06b','#986044','#634a47','#412f45','#993d56',\n  '#d95764','#ef9361','#f4ba58','#f4e58a','#83ca7b','#4b9881','#35685e','#234650',\n  '#344e79','#4d86ae','#79cbd3','#fff7e5','#c9d6d8','#9caabb','#717e9b','#485d83',\n  '#303950','#201e34','#ff6e8b','#83527d','#b66f9f','#e7a2b1','#e4bc94','#aa7d6d',\n  '#faaa65','#945a4d','#f5d59c','#91dfdb','#418caa','#f7fbde','#3a586c'\n];\n";
 let text=old.replace(part(old,'// —— Main palette:', 'const C ='), '// MyWay authored color ramps; 0–31 semantic colors plus seven neutral protected accent channels.\n'+palette);
 text=text.replace('scarf: 32, scarfD: 33, scarfL: 34, xc: 35, xb: 36, xw: 37, xd: 38,','accent1: 32, accent2: 33, accent3: 34, accent4: 35, accent5: 36, accent6: 37, accent7: 38,');
 text=text.replace('// Present: the faded world after the loss — 7 blue-grey steps, only the scarf and the crystal keep their colour','// Selective-color mode: protected indices stay saturated.').replace('// Earliest memory: 4-colour monochrome (olive-leaning old handheld colours, custom values)','// Four-level olive monochrome.').replace('// 8-bit: 13-colour restricted palette (custom, close to the "few but saturated" look of early consoles)','// Restricted 15-color palette.');
 text=text.replace("const FADED_RAMP = ['#0e0d17', '#1d2031', '#2d3349', '#434c66', '#646e8a', '#8f99b0', '#c3c9d6'];","const FADED_RAMP = ['#151b2b','#27334b','#3e4c64','#56627a','#788597','#a2adba','#d1dade'];").replace("const GB4 = ['#1f2a1c', '#4b5e3a', '#93a263', '#d6dba6'];","const GB4 = ['#26382e','#566f49','#95b178','#e2eabd'];").replace("const NES = ['#000000', '#fcfcfc', '#a4a4b8', '#58587c', '#1c2c8c', '#3c7cfc', '#94e0fc', '#b8141c', '#fc7454', '#fcb81c', '#8c4c1c', '#2c9c2c', '#fcd8a8', '#0c4c18', '#4c2410'];","const NES = ['#211d2c','#fff3df','#b3c5cf','#647793','#354c9b','#5297d9','#a0e6e1','#ae4259','#f18b72','#eac15d','#985c45','#54a76c','#e9c19d','#315e50','#634358'];").replace("['#16152a', '#3a3f60', '#7c86a8', '#c9cfe4']","['#242538','#465a70','#8b9fb6','#d8e3df']").replace("['#1b1d2c', '#565f77']","['#243443','#8b9fa5']");
 text=text.replace('__M.px={','function customLUT(colors){if(!Array.isArray(colors)||colors.length!==NPAL||colors.some(c=>typeof c!==\'string\'||!/^#[0-9a-fA-F]{6}$/.test(c)))throw Error(\'Provide 39 RGB colors\');return lutFrom(i=>rgb(colors[i]));}\n__M.px={get customLUT(){return customLUT;},get palette(){return [...HEX];},');
 if(text.includes('ENDESGA-32')||text.includes('scarf:')||text.includes('crystal keep'))throw Error('Historical palette projection failed');
 return text;
}
