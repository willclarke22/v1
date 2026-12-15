// Host-owned narrative clock and exploration lifecycle. No network or storage.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createInteractiveClock(cues){
 if(!Array.isArray(cues)||!cues.length||cues.some(c=>!Number.isFinite(c.duration)||c.duration<=0))throw Error('Invalid cues');
 const starts=cues.map((_,i)=>cues.slice(0,i).reduce((n,c)=>n+c.duration,0)),total=cues.reduce((n,c)=>n+c.duration,0);
 let state={phase:'ready',cue:0,offset:0,world:0,epoch:1,pending:false,transition:'reset'};
 const view=()=>({...state,time:starts[state.cue]+state.offset,total,progress:clamp(state.offset/cues[state.cue].duration,0,1),cueId:cues[state.cue].id,allowed:!!cues[state.cue].explore});
 function play(){if(['ready','paused'].includes(state.phase))state.phase='playing';return view();}
 function pause(){if(state.phase==='playing')state.phase='paused';return view();}
 function advanceWorld(dt){if(['playing','exploring'].includes(state.phase)&&Number.isFinite(dt))state.world+=clamp(dt,0,.1);return view();}
 function audioAt(t){if(state.phase==='playing'&&Number.isFinite(t))state.offset=clamp(t,0,cues[state.cue].duration);return view();}
 function next(){if(state.cue===cues.length-1){state.phase='ended';state.offset=cues[state.cue].duration;}else{state.cue++;state.offset=0;state.phase='playing';state.transition='resume';}state.pending=false;return view();}
 function boundary(){if(state.phase!=='playing')return view();state.offset=cues[state.cue].duration;if(cues[state.cue].explore){state.phase='exploring';state.pending=false;return view();}return next();}
 function hold({id,epoch,cueId}={}){if(state.phase!=='playing'||epoch!==state.epoch||cueId!==cues[state.cue].id||id!==cues[state.cue].explore)return false;state.pending=true;return true;}
 function release({id,epoch,cueId}={}){if(state.phase!=='exploring'||epoch!==state.epoch||cueId!==cues[state.cue].id||id!==cues[state.cue].explore)return false;next();return true;}
 function seek(t){if(!Number.isFinite(t))return view();t=clamp(t,0,total);let i=starts.findLastIndex(n=>n<=t);state={phase:t===total?'ended':'paused',cue:i,offset:t-starts[i],world:t,epoch:state.epoch+1,pending:false,transition:'reset'};return view();}
 return {view,play,pause,advanceWorld,audioAt,boundary,hold,release,seek};
}
// Only exact fixture events are accepted; the untrusted child cannot set host identity.
export function validateFixtureAction(m,s){
 if(s.phase!=='exploring'||m?.type!=='scene_action')return null;
 const d=m.details;if(!d||d.kind!=='magnet_move'||d.epoch!==s.epoch||d.cueId!==s.cueId||!['pointer','keyboard'].includes(d.input)||![d.from,d.to,d.peak].every(Number.isFinite)||d.from<0||d.from>1||d.to<0||d.to>1||d.peak<0||d.peak>1||Math.abs(d.to-d.from)<.001&&d.peak===0)return null;
 return {kind:d.kind,input:d.input,from:d.from,to:d.to,peak:d.peak};
}
export function validateFixtureSnapshot(d){if(!d||![d.position,d.meter,d.worldTime,d.narrativeTime].every(Number.isFinite)||d.position<0||d.position>1||Math.abs(d.meter)>1||d.worldTime<0||d.narrativeTime<0)return null;return {position:d.position,meter:d.meter,worldTime:d.worldTime,narrativeTime:d.narrativeTime};}
export function acceptFrameMessage(e,frame,channel,last){const m=e?.data;return e?.source===frame&&e.origin==='null'&&m?.channel===channel&&Number.isSafeInteger(m.seq)&&m.seq>last&&m.seq-last<=1000&&['ready','render_ack','exploration_control','action','snapshot','error'].includes(m.kind)?m:null;}
