import fs from 'node:fs';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const point=p=>Array.isArray(p)&&p.length===3&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6);
function read(f){
 try{
  if(!fs.lstatSync(f).isFile())return null;
  const data=JSON.parse(fs.readFileSync(f,'utf8'));
  return data&&typeof data==='object'&&!Array.isArray(data)?data:null
 }catch{return null}
}
function write(f,value){
 const tmp=f+'.'+randomUUID()+'.tmp';
 try{
  fs.writeFileSync(tmp,JSON.stringify(value),{flag:'wx',mode:0o600});
  fs.renameSync(tmp,f)
 }finally{try{fs.unlinkSync(tmp)}catch{}}
}
export function pins10(file){
 const current=read(file),backup=read(file+'.bak'),pins=Object.create(null);
 for(const source of [backup,current])for(const [id,p] of Object.entries(source||{})){
  if(/^[a-zA-Z0-9_-]+$/.test(id)&&point(p))pins[id]=p
 }
 return {pins,save(changed){
  if(!changed&&current&&Object.keys(pins).every(id=>point(current[id]))&&backup)return;
  if(!Object.keys(pins).length)return;
  if(!current&&fs.existsSync(file))fs.copyFileSync(file,file+'.invalid-'+randomUUID(),fs.constants.COPYFILE_EXCL);
  write(file,pins);write(file+'.bak',pins)
 }}
}
export function vectorStore10(file,model,normalize){
 const data=read(file)||{},rows=new Map();
 return {
  get(text){
   const key=hash([model,text]),values=data[key];
   if(!Array.isArray(values))return null;
   try{const v=normalize(model,values);rows.set(key,values);return v}catch{return null}
  },
  save(texts,vectors){
   let dirty=false;
   texts.forEach((text,i)=>{
    const key=hash([model,text]);
    if(!rows.has(key)&&vectors[i]?.values){rows.set(key,vectors[i].values);dirty=true}
   });
   if(dirty)try{write(file,Object.fromEntries(rows))}catch{console.warn('Layout vector cache unavailable. Coordinates retained.')}
  }
 }
}
