import {buildScene} from './scene.mjs';
// A2 supplies short labels only. The host owns every control and its semantics.
const curves=['Rises','Falls','Stays level','Rises then falls','Falls then rises'];
export function activityFor(medium,experience,scene){
 if(['diagram','motion','hotspot'].includes(medium))return buildScene(medium,experience,scene);
 if(medium==='trend')return {kind:'trend',labels:[...curves]};
 if(!['choice','order','scale'].includes(medium)||typeof experience!=='string')return null;
 const labels=experience.split('|').map(x=>x.trim());
 const keys=labels.map(x=>x.normalize('NFKC').toLowerCase().replace(/\s+/gu,' '));
 if(new Set(keys).size!==keys.length||labels.some(x=>!x||x.length>64||/[<>\x00-\x1f\u202a-\u202e\u2066-\u2069]/u.test(x)))return null;
 if(medium==='scale'?labels.length!==2:labels.length<(medium==='order'?3:2)||labels.length>5)return null;
 return {kind:medium,labels};
}
export function responseFor(r,x){
 const text=typeof x.answer==='string'?x.answer.trim():'';
 if(x.selection===undefined){
  if(!text||text.length>1200)throw Error('Invalid written answer');
  return {answer:text};
 }
 const a=r.activity&&activityFor(r.medium,r.experience,r.activity.layers),ids=x.selection;
 if(!a||JSON.stringify(a)!==JSON.stringify(r.activity)||!Array.isArray(ids)||ids.length!==(a.kind==='order'?a.labels.length:1)||
    !ids.every(i=>Number.isInteger(i)&&i>=0&&i<(a.kind==='motion'?101:a.kind==='scale'?5:a.labels.length))||new Set(ids).size!==ids.length)
   throw Error('Invalid discovery selection');
 const value=a.kind==='motion'?ids[0]+'% from '+a.labels[0]+' to '+a.labels[1]:a.kind==='scale'?(ids[0]+1)+'/5 (1 = '+a.labels[0]+', 5 = '+a.labels[1]+')':ids.map(i=>a.labels[i]).join(' → ');
 const answer=({hotspot:'Selected part',motion:'Position',choice:'Selected',trend:'Prediction',order:'My order',scale:'Position'})[a.kind]+': '+value+(text?'\nMy explanation: '+text:'');
 if(answer.length>1200)throw Error('Discovery answer too long');
 return {answer,interaction:{kind:a.kind,selection:[...ids],labels:a.labels,explanation:text}};
}
