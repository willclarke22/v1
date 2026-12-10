// Defense in depth for selected Node fixture suites; not an OS network sandbox.
const original=globalThis.fetch;
globalThis.fetch=(input,options)=>{
 const u=new URL(typeof input==='string'||input instanceof URL?input:input.url);
 if(u.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||['8001','3001','8880'].includes(u.port)||!u.port)throw Error('Offline regression refused non-fixture fetch: '+u.origin);
 return original(input,options);
};
