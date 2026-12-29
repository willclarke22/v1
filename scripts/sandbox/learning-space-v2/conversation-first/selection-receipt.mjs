import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

// An exclusive intent record survives a process crash. The existing question/edit
// is the only result store. Never re-charge an intent with an uncertain outcome.
export function receipt983(dir,id,x){
 const key=x.request983;
 assert(/^[a-f0-9-]{36}$/.test(id)&&typeof key==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(key),'Refresh the player before sending.');
 const fingerprint=createHash('sha256').update(JSON.stringify([id,x])).digest('hex');
 const folder=path.join(dir,'selection-receipts-635983');
 fs.mkdirSync(folder,{recursive:true,mode:0o700});assert(fs.lstatSync(folder).isDirectory());
 const file=path.join(folder,key+'.txt');
 function claim(){fs.writeFileSync(file,fingerprint,{flag:'wx',mode:0o600})}
 if(!fs.existsSync(file))return {claim};
 assert(fs.lstatSync(file).isFile()&&fs.readFileSync(file,'utf8')===fingerprint,'Selection request changed. No request sent.');
 for(const sub of ['visual-questions-63596','visual-edits-63594']){
  const record=path.join(dir,sub,id+'-'+key+'.json');
  if(!fs.existsSync(record))continue;
  assert(fs.lstatSync(record).isFile());
  const e=JSON.parse(fs.readFileSync(record,'utf8'));
  assert(e.id===key&&e.version===x.version&&e.revision===x.parent,'Selection receipt mismatch');
  if(e.error)throw Error('Previous submission failed. No repeat charge attempted. '+e.error);
  if(e.action==='revise')return {result:{action:e.action,key,summary:e.summary,scope:e.scope,usd:e.metrics.usd,first97:e.changedPhrases[0]??null}};
  assert(e.answer,'Incomplete response. Check history.');
  return {result:e}
 }
 throw Error('Submission already reserved. Check History, Past Q&A and billing before trying again.')
}
