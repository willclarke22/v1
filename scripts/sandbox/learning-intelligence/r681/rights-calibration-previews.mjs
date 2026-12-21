// MyWay-authored calibration stills only. No original publisher poster retrieval.
import path from 'node:path';import {createHash} from 'node:crypto';
import {loadProductionLibrary} from '../../creative-studio/production-library.mjs';
import {environment,receiptFor,readLocal} from '../../creative-studio/production-environments.mjs';
import {SIGNAL_DESK_SLUG,SIGNAL_DESK_NAME,isSignalDeskPackage} from '../../creative-studio/signal-desk.mjs';
import {rightsDecision} from '../../creative-studio/artistic-rights.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),jpeg=b=>Buffer.isBuffer(b)&&b.length>=4&&b.length<2*1024*1024&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217;
const dataUri=b=>'data:image/jpeg;base64,'+b.toString('base64');
async function imageTransform(bytes,times){const {default:sharp}=await import('sharp');const opts={limitInputPixels:32_000_000,failOn:'error'};const m=await sharp(bytes,opts).metadata();if(m.width!==960||m.height!==Math.ceil(times.length/2)*294)throw Error('Unexpected qualification sheet layout');const ix=Math.floor(times.length/2),x=ix%2*480,y=Math.floor(ix/2)*294;const full=await sharp(bytes,opts).extract({left:x,top:y,width:480,height:270}).jpeg({quality:94}).toBuffer();const thumb=await sharp(full,opts).resize({width:192,height:120,fit:'cover'}).jpeg({quality:78}).toBuffer();return {full,thumb};}
export function createRightsCalibrationAccess(root,{loader=loadProductionLibrary,recipe=environment,verifyReceipt=receiptFor,read=readLocal,transform=imageTransform}={}){
 const dir=path.join(root,'.myway-patch-backups','artistic-production-v1');let cache=new Map(),inFlight=null,done=false,error=null;
 async function prepare(){if(done)return summary();if(inFlight)return inFlight;inFlight=(async()=>{try{const {data,lib}=loader();for(const style of data.styles){
  if(!rightsDecision(style.slug,'local_calibration_review',{privateResearch:true}).allowed)continue;
  try{const b=recipe(style.slug,lib);if(style.slug===SIGNAL_DESK_SLUG&&!isSignalDeskPackage(b))continue;const receipt=b&&verifyReceipt(dir,style.slug,b);if(!receipt)continue;
   const sheet=read(dir,style.slug+'-'+receipt.sheet_sha256+'.jpg',700000);if(!jpeg(sheet)||sha(sheet)!==receipt.sheet_sha256)continue;
   const {full,thumb}=await transform(sheet,receipt.render.times);if(!jpeg(full)||!jpeg(thumb)||thumb.length>32768)continue;
   cache.set(style.slug,{full,preview:dataUri(thumb),source_sha256:receipt.sheet_sha256,credit:style.slug===SIGNAL_DESK_SLUG?'MyWay original Signal Desk calibration; private research only':'MyWay-authored local calibration using the pinned Lemo-Opuscar engine; private research only',name:style.slug===SIGNAL_DESK_SLUG?SIGNAL_DESK_NAME:style.name,source_commit:b.provenance?.commit});
  }catch{/* fail closed per style; official publisher link still works */}
 }}catch(e){error=String(e.message).slice(0,180);}done=true;return summary();})();try{return await inFlight;}finally{inFlight=null;}}
 function summary(){return {previews:Object.fromEntries([...cache].map(([s,r])=>[s,r.preview])),preview_status:'ready',preview_error:null,calibration_count:cache.size,calibration_error:error};}
 function get(slug){if(!rightsDecision(slug,'local_calibration_review',{privateResearch:true}).allowed)return null;const r=cache.get(slug);return r?{bytes:Buffer.from(r.full),source_sha256:r.source_sha256,credit:r.credit,name:r.name,source_commit:r.source_commit}:null;}
 return {prepare,get};
}
