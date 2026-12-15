// Receipt-based detached learning operation. A lost response never authorizes another submission.
const key='myway-browser-operation';
export function readOperationReceipt(){try{return sessionStorage.getItem(key);}catch{return null;}}
export function rememberOperationReceipt(id){try{sessionStorage.setItem(key,id);}catch{}}
export function forgetOperationReceipt(){try{sessionStorage.removeItem(key);}catch{}}
export async function awaitLearningOperation(route,body,{call,loadCatalog,onCatalog,wait=ms=>new Promise(r=>setTimeout(r,ms)),remember=rememberOperationReceipt,forget=forgetOperationReceipt}){
 let receipt=null;remember(body.request_id);
 try{receipt=(await call(route,{...body,detached:true})).operation;}
 catch(e){if(e instanceof Error&&'httpStatus' in e&&Number(e.httpStatus)<500){forget();throw e;}/* A lost acknowledgement is not permission to submit again. */}
 let misses=0;
 for(;;){
  if(receipt?.status==='complete'){forget();const c=await loadCatalog().catch(()=>null);return {...receipt.result,experiences:c?.experiences};}
  if(receipt?.status==='uncertain')throw Error(receipt.error??'Operation outcome uncertain');
  await wait(1200);
  try{const j=await call('operation-status',{request_id:body.request_id});receipt=j.operation;if(Array.isArray(j.experiences))onCatalog(j.experiences);misses=receipt?0:misses+1;}catch{misses++;}
  if(misses>=12)throw Error('Connection interrupted. Saved results will appear in the catalog when available; no automatic resubmission.');
 }
}
