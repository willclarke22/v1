// A visual estimate only. The service owns all terminal transitions.
export function generation104(preparing,active,latest,receipt){
 if(preparing)return preparing;
 if(!active)return null;
 if(latest?.id===active&&latest.topic){
  if(!['teacher','painting'].includes(latest.phase))return null;
  return {id:active,topic:latest.topic,title:latest.title,started104:latest.started104,expected104:latest.expected104,description:latest.question||'',phase:latest.phase}
 }
 if(receipt?.id!==active)return null;
 return route104(active,receipt.route,'teacher')
}
export function route104(id,route,phase='routing'){
 return {id,topic:route.topic||'cf-'+id,title:route.title||'New topic',description:'',phase}
}
export function reveal104(phase,ms,expected=75000){
 if(!phase)return 1;
 if(phase!=='painting')return 0;
 return .93*(1-Math.exp(-Math.max(0,ms)/(expected*.56)))
}

// Catalog topics are already named. New destinations require the answer's validated label.
export function visible104(work,items){
 if(!work)return null;
 if(items.some(t=>t.id===work.topic))return work;
 return work.phase==='painting'&&work.title?.trim()&&work.title!=='Untitled topic'?work:null
}
