// Versioned production projection. Historical bundles and archived projects remain immutable.
import {createHash} from 'node:crypto';
import {islandTiming,islandWorld,hoseParts,gameShowParts,gameShowScene,pixelParts} from './artistic-source-primitives.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const SOURCE_SEPARATION_REVISION='myway-artistic-source-separation-v1';
export const SOURCE_SEPARATION_V2='myway-artistic-source-separation-v2';
export function separationRevision(slug){return slug==='swiss-motion'?SOURCE_SEPARATION_REVISION:SOURCE_SEPARATION_V2;}
const previous={"swiss-motion":{"identity":"e9295c7faaf6b587541166a77081c79d34dd5e74a04d347b014f2bd2042f2b4f","files":{"module-2-engine.js":"1c51c1082ff053bd1e6dac73fb052191d7bf880626c1341482687413649dc5a1","original-film.js":"114249a3b5fc415ae597afe90aa62b88e4ab719f02bd2748618453bb6c7cb7bb"}},"lowpoly-island":{"identity":"3b6dae3134900bfa5f26bab95b169c0976d8c9113e62c2e548d272303816e462","files":{"story-engine.js":"20d1d629754f6c42e3aa0d3e5aa8f85b4b37a25fc654e8c2f84c46e1af3d6ed2","world-engine.js":"41f86939b93b5b5b43f413fbf377fbac161f0a016530b734d6c36c812efb2247","original-film.js":"1489a75a7160e367dcdc95eb988c4d778c15ec4f2337fbe5a372b04f48edb7f3"}},"rubber-hose":{"identity":"edb8cbc83dbff7a4f94d408f74090afea8b1159f2dfde7e0f06d259eb9a4fc12","files":{"chars-engine.js":"3648083f0b5ddbb5de9d6c9b0a021ff17030489db64fc5e5b521555efd3d1b50","original-film.js":"93821c9ab811c4d8f9b401ddd076cd5dc10bf6aa3a1b0d0829bec99ae4e7f0d9"}},"game-show":{"identity":"042f879eb8358ee43516447ce005c0c2bcc6e11be6894bbc2488c2844cc9f8ef","files":{"excerpt-engine.js":"cbae392581bf0a7ba1531e16eb390bfc953be1f3e4f0ca215d17ab05934e281d","original-film.js":"afda5dbf124d40f975ceb56f2bdb21a33787adb6610bbe21c938771a927e1b6a"}},"pixel-rpg":{"identity":"4ed95617c0332884390f724011793635217bd5f2c9e0565e9550d45ff307099c","files":{"px-engine.js":"107e95b06f1edbfd48407900972d9df1112bf4bee02a7d68136cdadcaa4351da"}}};
export const separatedSlugs=Object.freeze(Object.keys(previous));
const newIdentities=Object.freeze({'swiss-motion':'294854f425d6404dd36485aad706ecd7e8291d7f01f2faa8208a34babcea3bb8','lowpoly-island':'25aa114c94f6106b93279ad235266e53ed7e4f76018a7db10c4437f1dd5d133c','rubber-hose':'1277593755accd8f8ebff6a9bcb758dff64039186f73f6cc92ca47f628ae9b70','game-show':'b97ac23123de8afe8880191fc1c3b0bd641c391680fa51338f4318319aafff7a','pixel-rpg':'1e22dc32da48a10ceaf7b470f76e112935f72df71bc2824dd9a2b15ed6b12361'});
export function isSeparatedSlug(slug){return Object.hasOwn(previous,slug);}
export function currentSeparatedIdentity(slug){return newIdentities[slug]??null;}
export function separatedReuseAllowed(e){return !isSeparatedSlug(e?.slug)||typeof e.identity==='string'&&e.identity===newIdentities[e.slug]&&e.provenance?.source_separation?.revision===separationRevision(e.slug);}
const attribution={
 'memphis-diorama':{publisher:'Lemomo (LemoLab)',contributor:'EianLu (Eian)',source:'https://github.com/lemomo-ai/lemo-opuscar/tree/8814b84c4e0f2c02884ea815eb43b67334aedeb1/styles/memphis-diorama',scope:'Historical contributor attribution; exact source licence and credits retained. No public clearance.'},
 'crayon-world':{publisher:'Lemomo (LemoLab)',contributor:'2nd1st (LEOYUN)',source:'https://github.com/lemomo-ai/lemo-opuscar/tree/8814b84c4e0f2c02884ea815eb43b67334aedeb1/styles/crayon-world',scope:'Contributor attribution per publisher rights documentation; exact historical source licence and credits retained. No public clearance.'}
};
export function withContributorAttribution(slug,b){return attribution[slug]?{...b,provenance:{...b.provenance,source_attribution:{...attribution[slug]}}}:b;}
function between(text,start,end){const a=text.indexOf(start),z=text.indexOf(end,a+start.length);if(a<0||z<=a||text.indexOf(start,a+start.length)!==-1)throw Error('Swiss projection anchor mismatch: '+start);return text.slice(a,z);}
export function swissProductionEngine(old){
 if(sha(old)!==previous['swiss-motion'].files['module-2-engine.js'])throw Error('Swiss historical engine identity mismatch');
 // Keep the exact MIT notice and source credit. Use only reusable geometry,
 // type reveal and caption primitives, not the publisher's demo renderer,
 // scene-specific timeline, text, music/event schedule, or branded cards.
 const head=between(old,'/*\nMIT License','(()=>{const __reviewed');
 const grid=between(old,'exports.W = 1920, exports.H = 1080, exports.DUR = 44;','const SCORE_B =').replace('exports.W = 1920, exports.H = 1080, exports.DUR = 44;','exports.W = 1920; exports.H = 1080;');
 const type=between(old,'function font(g, weight, size, fam','function wordTimes(L)').replace("fam = 'Archivo'","fam = 'Arial, sans-serif'").replace("fam === 'Archivo'","fam === 'Arial, sans-serif'");
 const caption=between(old,'function captionRow(g, x, p, q, a, b, c)','function drawCaptions(g, t)');
 return head+`/* MyWay production projection: reusable grid, color and typographic primitives; original demo renderer remains in the private historical bundle. */\n(()=>{const __reviewed=window.__reviewed,exports={};\n`+grid+type+caption+String.raw`
function grid(g,{x=0,y=0,width=1920,height=1080,columns=12,rows=8,progress=1,color=exports.C.grid}={}){
 g.save();g.strokeStyle=color;g.lineWidth=1;g.beginPath();
 for(let c=0;c<=columns;c++){const xx=x+c*width/columns;g.moveTo(xx,y);g.lineTo(xx,y+height*progress);}
 for(let r=0;r<=rows;r++){const yy=y+r*height/rows;g.moveTo(x,yy);g.lineTo(x+width*progress,yy);}
 g.stroke();g.restore();
}
function gridBar(g,{column=0,row=0,span=1,progress=1,color=exports.C.ink}={}){
 g.fillStyle=color;g.fillRect(exports.px(column),exports.py(row),exports.CW*span*progress,exports.RH);
}
function cameraMatrix(cx,cy,zoom=1,angle=0,width=exports.PW,height=exports.PH){
 return new DOMMatrix().translate(cx,cy).rotate(angle*180/Math.PI).scale(zoom).translate(-width/2,-height/2);
}
function measureNumeral(g,value='4',height=700){font(g,700,100);const m=g.measureText(String(value));return Math.round(height/Math.max(.01,m.actualBoundingBoxAscent/100));}
Object.assign(exports,{font,textW,revealText,captionRow,grid,gridBar,cameraMatrix,measureNumeral});
__reviewed["styles/swiss-motion/demo/film.js"]=exports;})();
`;
}
// Authored neutral studies, now exercising separated generic production APIs.
const island=String.raw`(()=>{const T=window.THREE,M=window.productionMedium;
const scene=new T.Scene();scene.background=new T.Color('#c2e2e7');scene.fog=new T.Fog('#c2e2e7',58,130);
const r=new T.WebGLRenderer({canvas:document.getElementById('stage'),antialias:true,preserveDrawingBuffer:true});r.setSize(960,540,false);r.setPixelRatio(1);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
const cam=new T.OrthographicCamera(-14,14,7.875,-7.875,.1,250);scene.add(new T.HemisphereLight('#f1fbff','#888d7f',2));
const sun=new T.DirectionalLight('#fff0cb',3);sun.position.set(12,24,15);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.1,far:70});scene.add(sun);
const sea=M.sea.makeSea(scene),land=new T.Group();scene.add(land);
const mat=(c)=>M.world.mat(c);
const sand=mat('#d5b77c'),grass=mat('#639674'),rock=mat('#657c7b'),snow=mat('#e5ece5'),trunk=mat('#916747'),pine=mat('#356e63');
function mesh(g,m,x,y,z){return M.world.place(land,M.world.mesh(g,m),x,y,z);}
const patches=[[-4,0,3.1],[2.1,-1.4,2.8],[5.3,2.3,1.8],[-1,3.6,1.2]];
patches.forEach(([x,z,a],i)=>{
 mesh(new T.CylinderGeometry(a*.92,a*.72,.65,7),sand,x,.12,z).rotation.y=.31*i;
 mesh(new T.CylinderGeometry(a*.83,a*.90,.16,7),grass,x,.52,z).rotation.y=.31*i;
 const h=1.5+a*.55;mesh(new T.ConeGeometry(a*.48,h,5),rock,x-.3,.60+h/2,z-.15).rotation.y=.6*i;
 mesh(new T.ConeGeometry(a*.21,h*.44,5),snow,x-.3,.60+h*.78,z-.15).rotation.y=.6*i;
 for(let j=0;j<3;j++){const ang=j*2.1+i;const tx=x+Math.cos(ang)*a*.63,tz=z+Math.sin(ang)*a*.63;
 mesh(new T.CylinderGeometry(.065,.085,.40,5),trunk,tx,.79,tz);
 mesh(new T.ConeGeometry(.31,.86,5),pine,tx,1.19,tz);}
});
const float=new T.Mesh(new T.DodecahedronGeometry(.32,0),mat('#e2a967'));scene.add(float);
window.render=t=>{const a=.8+t*.24;cam.position.set(Math.cos(a)*31,22,Math.sin(a)*31);cam.lookAt(0,1,0);sea.U.uTime.value=t;sea.U.uAmp.value=.85;sea.U.uFwd.value.set(-Math.cos(a),-Math.sin(a));sea.U.uTgt.value.set(0,0);sea.drawShallow(patches.map(([x,z,s])=>[x,z,s*1.15,1]));float.position.set(-.8+Math.sin(t*1.1)*2,.23+M.sea.waveH(-.8,-2,t,.85),-2.7);float.rotation.y=t*1.2;r.render(scene,cam);};window.render(0);})();`;
const rubber=String.raw`(()=>{const M=window.productionMedium,T=M.toon,C=M.chars,stage=document.getElementById("stage"),g=T.init(stage);
window.render=t=>{T.frame(t);g.fillStyle='#e6d6ad';g.fillRect(0,0,960,540);g.fillStyle='#c2aa7e';g.fillRect(0,420,960,120);
const x=200+t*210,a=t*8,y=388-Math.max(0,Math.sin(a))*21;
T.shape(T.ell(x,423,84,12),{fill:'#9d896a',stroke:false});
const l=[-37+25*Math.sin(a),24-14*Math.max(0,Math.sin(a))],r=[37-25*Math.sin(a),24-14*Math.max(0,-Math.sin(a))];
const al=[-109,-91+31*Math.sin(a)],ar=[109,-91-31*Math.sin(a)];
C.drawRig({x,y,lean:.08*Math.sin(a),legs:[{from:[-31,-41],to:l,bend:-20,width:13,size:.85},{from:[31,-41],to:r,bend:20,width:13,size:.85}],arms:[{from:[-47,-100],to:al,bend:32,width:12,angle:-2.8,size:.62},{from:[47,-100],to:ar,bend:-32,width:12,angle:-.3,size:.62}],body:()=>{
const body=T.spline([[0,-170],[56,-143],[68,-92],[32,-38],[0,-27],[-32,-38],[-68,-92],[-56,-143]],true,8);
T.shape(body,{fill:'#bd8057'});T.shape(T.ell(0,-117,46,39),{fill:'#e9c581',stroke:false});},face:()=>{C.pieEye(-17,-113,12,20,{lx:.28});C.pieEye(17,-113,12,20,{lx:.28});C.mouth(0,-76,34,'smile');},accessory:()=>{T.shape(T.spline([[-10,-170],[-26,-199],[8,-198],[28,-184],[9,-170]],true,5),{fill:'#739079'});}});
};window.render(0);})();`;
const notes={
 'swiss-motion':'The production module exposes the original grid dimensions, palette and easing plus generic font, revealText, captionRow, grid, gridBar, cameraMatrix and measureNumeral helpers. The fixed historical demo renderer, event schedule, concert-poster content and title cards are not available in this production projection. Use original subjects and independently authored layouts.',
 'lowpoly-island':'Original archipelago calibration. Retained sea shader/easing, hexPrism and gable geometry and optical beam materials. New configurable tile, floorBlock, house, tree, rotor, vessel, beacon, orbit, reveal and generic rhythm/progress/motion/sequence APIs. No fixed world, narration, score, shot schedule or demo story. Author original subject geometry and animation.',
 'rubber-hose':'Original seed walker calibration. Retained ink/boil transforms, eyes, brows, mouth, glove, shoe, hose, steam, ribbons and outlines; drawRig accepts custom body, face, accessory callbacks, arbitrary limb anchors, squash/stretch and front/back arm layers; stride supplies phase-based endpoints. No fixed mug or cube character routines. Invent original bodies and poses.',
 'game-show':'Retained SVG stripes, dots, starburst, rays, timed burst, palette and outline helpers via window.GameShow. Brand-specific palette entries removed; original MyWay calibration separated from reusable helper module. Create original questions, boards and icons.',
 'pixel-rpg':'Retained indexed framebuffer, sprites from rows, dither, palette transitions, fades, mosaic and output renderer. MyWay-authored main and limited palettes replace historical color lists; 0–31 semantic colors plus seven generic accent channels. customLUT accepts 39 colors. Create original subjects, sprites and worlds.'
};
export function separateProductionSource(slug,b,oldIdentity){
 if(!isSeparatedSlug(slug))return withContributorAttribution(slug,b);
 const expected=previous[slug];if(oldIdentity!==expected.identity)throw Error('Unexpected historical package for source separation: '+slug);
 for(const [n,h] of Object.entries(expected.files))if(sha(b.files[n])!==h)throw Error('Unexpected historical source file: '+slug+'/'+n);
 const files={...b.files};if(slug==='swiss-motion')files['module-2-engine.js']=swissProductionEngine(files['module-2-engine.js']);
 else if(slug==='lowpoly-island'){files['story-engine.js']=islandTiming(files['story-engine.js']);files['world-engine.js']=islandWorld(files['world-engine.js']);files['original-film.js']=island;}
 else if(slug==='rubber-hose'){files['chars-engine.js']=hoseParts(files['chars-engine.js']);files['original-film.js']=rubber;}
 else if(slug==='game-show'){files['original-film.js']=gameShowScene(files['excerpt-engine.js']);files['excerpt-engine.js']=gameShowParts(files['excerpt-engine.js']);}
 else if(slug==='pixel-rpg')files['px-engine.js']=pixelParts(files['px-engine.js']);
 const changes=Object.keys(expected.files).filter(n=>files[n]!==b.files[n]).map(n=>({name:n,prior_sha256:sha(b.files[n]),sha256:sha(files[n])}));
 return {...b,files,provenance:{...b.provenance,reference:notes[slug],source_attribution:{publisher:'Lemomo (LemoLab)',source_commit:b.provenance.commit,scope:'Historical code retained with exact notices; MyWay authored production separation and calibration. Private research only.'},source_separation:{revision:separationRevision(slug),prior_identity:oldIdentity,changes,reference_kind:'original-calibration',notice:notes[slug]}}};
}
export function productionSeparationGuide(slug,text){return isSeparatedSlug(slug)?'# Current MyWay production package\n'+notes[slug]+'\n\n# Historical style guidance (technique reference, not a demo to reproduce)\n'+(text??''):text;}
export function separatedDescription(slug,description){return isSeparatedSlug(slug)?notes[slug]:description;}
