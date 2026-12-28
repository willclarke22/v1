const shapes=['circle','ring','box','line','arrow','path','polygon','text','pin'];
const colors=['blue','mint','violet','gold','rose','white','slate'];
const coords={type:'array',items:{type:'number'}};
const props={shape:{type:'string',enum:shapes},color:{type:'string',enum:colors},points:coords,end:coords,label:{type:'string'}};
export const sceneSchema={type:'array',items:{type:'object',properties:props,additionalProperties:false,required:Object.keys(props)}};
export const visualRule=' Prefer a custom visual if seeing or manipulating something helps. Use diagram (written answer), hotspot (choose a pin), or motion (scrub between two states). Give a short accessible scene description in experience; for motion use Start label|End label instead. Compose scene on a dark 300 by 200 canvas, origin top left, up to 18 layers. points: circle/ring [cx,cy,r], box [left,top,width,height], line/arrow [x1,y1,x2,y2], path/polygon flat x,y pairs, text/pin [x,y] with short label. Use 2-5 spaced named pins only for hotspot. For motion supply matching end coordinates on moving layers, interpolated linearly. Otherwise end=[], unused label="", nonvisual scene=[]. Keep labels clear, question understandable without graphics.';
const safe=(t,max)=>typeof t==='string'&&t.length<=max&&!/[<>\x00-\x1f\u202a-\u202e\u2066-\u2069]/u.test(t);
function valid(k,v){
 if(!Array.isArray(v)||!v.every(Number.isFinite)||v.length>40)return false;
 if(k==='circle'||k==='ring'){
  const [x,y,r]=v;return v.length===3&&r>=2&&x>=r&&x<=300-r&&y>=r&&y<=200-r;
 }
 if(k==='box'){
  const [x,y,w,h]=v;return v.length===4&&x>=0&&y>=0&&w>=1&&h>=1&&x+w<=300&&y+h<=200;
 }
 if(!v.every((n,i)=>n>=0&&n<=(i%2?200:300)))return false;
 if(k==='text'||k==='pin')return v.length===2&&v[0]>=10&&v[0]<=290&&v[1]>=10&&v[1]<=190;
 if(k==='line'||k==='arrow')return v.length===4;
 return v.length%2===0&&v.length>=(k==='polygon'?6:4);
}
export function buildScene(kind,description,scene){
 if(!Array.isArray(scene)||!scene.length||scene.length>18||!safe(description,180)||!description.trim())return null;
 const pins=[],layers=[];let moving=false;
 for(const item of scene){
  if(!item||typeof item!=='object')return null;
  const {shape,color,points,end,label}=item;
  if(!shapes.includes(shape)||!colors.includes(color)||!valid(shape,points)||!Array.isArray(end)||!safe(label,30))return null;
  if(end.length){
   if(kind!=='motion'||end.length!==points.length||!valid(shape,end))return null;
   moving||=end.some((n,i)=>n!==points[i]);
  }
  if(['text','pin'].includes(shape)&&!label.trim())return null;
  if(shape==='pin'){
   if(kind!=='hotspot'||pins.some(p=>p.label.trim().toLowerCase()===label.trim().toLowerCase()||Math.hypot(points[0]-p.points[0],points[1]-p.points[1])<32))return null;
   pins.push(item);
  }
  layers.push({shape,color,points,end,label});
 }
 let labels=[];
 if(kind==='motion'){
  labels=description.split('|').map(v=>v.trim());
  if(!moving||labels.length!==2||labels.some(t=>!t||t.length>48)||labels[0]===labels[1])return null;
 }else if(kind==='hotspot'){
  if(pins.length<2||pins.length>5)return null;
  labels=pins.map(p=>p.label.trim());
 }else if(kind!=='diagram')return null;
 return {kind,labels,description,layers};
}
