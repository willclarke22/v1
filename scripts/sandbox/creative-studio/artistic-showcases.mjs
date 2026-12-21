// Private, original showcase sequences. Distinct from qualified learning/calibration recipes.
import {posterRecipe,slugs} from './original-engine-posters.mjs';
import {digest} from './production-environments.mjs';
import {artworkTools,threeTools,compositions} from './artistic-showcase-scenes.mjs';
export const SHOWCASE_DIR='.myway-patch-backups/artistic-showcase-posters-v1';
export const SHOWCASE_DURATION=7.2;
export const SHOWCASE_PLAN=Object.freeze({
 'brick-toy':[3.5,'Miniature street'], 'briefing-board':[4.8,'Coastal dossier'], 'caption-news':[3.6,'Reading the wind'],
 'city-symphony':[3.6,'Rain after dusk'],'countdown':[3.9,'Sequence clock'],'data-physical':[4.1,'Sculptural data'],
 'desktop-flythrough':[3.8,'Floating research workspace'],'game-show':[3.7,'Quick Think studio'],'glass-product':[3.7,'Optical instrument'],
 'hologram-hud':[4.1,'Orbital system'],'kino-montage':[3.5,'Age of motion'],'microscope':[3.1,'Synthetic tissue'],
 'news-package':[3.9,'The daily motion brief'],'newsreel':[3.6,'The working harbor'],'scifi-toon':[3.4,'Alien scout'],
 'telestrator':[4.5,'Passing lanes'],'visual-investigation':[4.0,'Material analysis']
});
const excerpts={
 'caption-news':['ctx','{lowerThird,capCard}'],'countdown':['g','{slots,fmtT}'],
 'kino-montage':['cx','{band,withClip,slant}'],'microscope':['g','{camAt}'],
 'news-package':['ctx','{studioBg,flipTile,F,C}'],'newsreel':['P','{filmLook}'],
 'telestrator':['X','{ring,marker,wob,bez}'],'visual-investigation':['x','{ring,wave}']
};
const webgl=new Set(['brick-toy','data-physical','desktop-flythrough','glass-product']);
const exactReplace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Showcase source anchor mismatch');return s.replace(a,b);};
export function showcaseRecipe(slug,lib){
 if(!slugs.includes(slug)||!Object.hasOwn(SHOWCASE_PLAN,slug))throw Error('Unknown showcase');
 const p=posterRecipe(slug,lib),[time,title]=SHOWCASE_PLAN[slug],scene=compositions[slug];
 // The exact production package and calibration receipt are unchanged. Only a new private source
 // projection replaces its authored calibration body, keeping original engine modules and notices.
 let src=p.source;
 const helper='<script>window.__mywayShowcaseTools=('+artworkTools.toString()+');'+(webgl.has(slug)?'window.__mywayThreeSetup=('+threeTools.toString()+');':'')+'window.__mywayScene=('+scene.toString()+');</script>';
 src=helper+'\n'+src;
 if(Object.hasOwn(excerpts,slug)){
  const excerpt=p.b.files['excerpt-engine.js'],at=excerpt.lastIndexOf('window.render=t=>{');
  if(at<0||!excerpt.trimEnd().endsWith('};\n};'))throw Error('Excerpt showcase anchor mismatch: '+slug);
  const [g,h]=excerpts[slug],next=excerpt.slice(0,at)+'window.render=t=>window.__mywayScene('+g+',t,'+h+');\n};\n';
  src=exactReplace(src,excerpt,next);
 }else if(slug==='city-symphony'){
  const start=src.indexOf("window.render=t=>{c.fillStyle='#565966';"),end=src.indexOf('const im=c.getImageData(0,0,1920,1080)',start);
  if(start<0||end<start)throw Error('City grading anchor mismatch');
  src=src.slice(0,start)+'window.render=t=>{window.__mywayScene(c,t);'+src.slice(end);
 }else{
  const old=webgl.has(slug)?p.b.files['original-film.js'].replace('r.setPixelRatio(1)','r.setPixelRatio(2)'):p.b.files['original-film.js'];
  src=exactReplace(src,old,'window.__mywayScene(document.getElementById("stage"));');
 }
 return {b:p.b,source:src,source_sha256:digest(src),time,title,duration:SHOWCASE_DURATION};
}
