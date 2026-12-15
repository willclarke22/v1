// Creative Studio HTTP adapter. Generation, accounting, storage and qualification live in one service.
import {createArtisticProductionService} from './artistic-production-service.mjs';
export * from './artistic-production-service.mjs';
export function createFilmAgent({token,host,...options}){
 const service=createArtisticProductionService(options);
 async function handle(req,u,send,reply){
   const pathname=u.pathname;if(!pathname.startsWith('/film-agent/api/'))return false;const method=req.method;
   if(method==='GET'&&pathname==='/film-agent/api/production-catalog'){try{reply(200,{styles:service.catalog()});}catch(e){reply(400,{error:String(e.message).slice(0,400)});}return true;}
   if(method==='GET'&&pathname==='/film-agent/api/status'){reply(200,{token,...service.status()});return true;}
   if(method==='POST'){
     if(req.headers.origin!=='http://'+host||req.headers['x-studio-token']!==token||req.headers['content-type']!=='application/json'){reply(403,{error:'Film authorization refused'});return true;}
     let size=0,b=[];for await(const c of req){if((size+=c.length)>20000)throw Error('Request too large');b.push(c);}const x=JSON.parse(Buffer.concat(b).toString());
     if(pathname==='/film-agent/api/render-video'){const result=service.startVideo(x);reply(result.ready?200:202,result);return true;}
     if(pathname==='/film-agent/api/start'){reply(202,service.start(x));return true;}
     if(pathname==='/film-agent/api/resume'){reply(202,service.resume(x));return true;}
     if(pathname==='/film-agent/api/review-billing'){reply(200,service.reviewBilling(x));return true;}
     if(pathname==='/film-agent/api/stop'){reply(200,service.requestStop(x));return true;}
   }
   const match=/^\/film-agent\/api\/(detail|export|play|frame|sheet|audio|video)\/(film-[a-f0-9]{32})$/.exec(pathname);
   if(method==='GET'&&match){const [,op,id]=match;
     if(op==='detail')reply(200,service.details(id));
     else if(op==='export')send(200,'application/zip',service.exportZip(id),{'Content-Disposition':`attachment; filename="MyWay-FilmAgent-${id}.zip"`});
     else if(op==='video')send(200,'video/mp4',service.video(id),{'Content-Disposition':`attachment; filename="MyWay-${id}.mp4"`});
     else if(op==='frame'){const f=service.frame(id,u.searchParams.get('channel'));send(200,'text/html; charset=utf-8',f.html,{'Content-Security-Policy':f.csp});}
     else if(op==='play'){const data=service.playback(id);reply(200,{frame:'/film-agent/api/frame/'+id+'?channel='+data.channel,...data});}
     else if(op==='sheet')send(200,'image/jpeg',service.sheet(id,u.searchParams.get('name')));
     else if(op==='audio')send(200,'audio/wav',service.audio(id,u.searchParams.get('line')));
     return true;
   }
   reply(404,{error:'Unknown film endpoint'});return true;
 }
 return {handle,busy:service.busy,locked:service.locked,get jobs(){return service.jobs;}};
}
