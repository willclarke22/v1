const point=p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6);
export function read10(key){
 try{return JSON.parse(localStorage.getItem('myway-63510-'+key)||'null')}catch{return null}
}
export function write10(key,value){
 try{localStorage.setItem('myway-63510-'+key,JSON.stringify(value))}catch{}
}
export function view10(v=read10('camera')){
 if(!v||!point(v.eye)||!point(v.target)||!point(v.up)||!Number.isFinite(v.zoom)||v.zoom<.01||v.zoom>100)return null;
 const [x,y,z]=v.eye.map((n,i)=>n-v.target[i]),[a,b,c]=v.up,d=Math.hypot(x,y,z);
 if(d<.059||d>521||Math.hypot(a,b,c)<.9||Math.hypot(a,b,c)>1.1||Math.hypot(y*c-z*b,z*a-x*c,x*b-y*a)<d*.001)return null;
 const id=typeof v.id==='string'&&v.id.length<256?v.id:null;
 const prior=id&&v.focus&&Number.isFinite(v.prior?.distance)&&v.prior.distance>=.06&&v.prior.distance<=520&&Number.isFinite(v.prior.zoom)&&v.prior.zoom>=.01&&v.prior.zoom<=100?{distance:v.prior.distance,zoom:v.prior.zoom}:null;
 return {eye:v.eye,target:v.target,up:v.up,zoom:v.zoom,id,focus:!!id&&v.focus===true,prior}
}
export function positions10(){
 const data=read10('positions');
 return Object.fromEntries(Object.entries(data||{}).filter(([id,p])=>/^[a-zA-Z0-9_-]+$/.test(id)&&point(p)))
}
