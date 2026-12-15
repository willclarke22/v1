// Pure shared cinematic capability contract. No worker, credentials or filesystem imports.
import {LIVE_MODELS,LIVE_SETTINGS} from './config.mjs';
export const kokoroVoiceLabels=Object.freeze({af_heart:'Heart (US)',af_bella:'Bella (US)',am_michael:'Michael (US)',am_fenrir:'Fenrir (US)',bm_george:'George (UK)',bf_emma:'Emma (UK)'});
export const kokoroVoices=Object.freeze(Object.keys(kokoroVoiceLabels));
export const isKokoro=v=>typeof v==='string'&&v.startsWith('kokoro:')&&kokoroVoices.includes(v.slice(7));
export const artisticVoiceAllowed=v=>v==='local'||v==='captions'||isKokoro(v);
export const cinematicCapabilities=Object.freeze({model:LIVE_MODELS.B_CREATE,effort:LIVE_SETTINGS.creator_effort,automatic:false,kokoroVoices:Object.freeze(Object.entries(kokoroVoiceLabels).map(([id,label])=>Object.freeze({id,label})))});
export function cinematicSettings(p,voice,available){if(!artisticVoiceAllowed(voice))throw Error('Paid Realtime narration is unavailable for cinematic production; select Local, Kokoro or Captions');if(voice.startsWith('kokoro:')&&!available)throw Error('Kokoro requires prepared Voice Lab');if((p.models?.B_CREATE??p.models?.B_DESIGN??LIVE_MODELS.B_CREATE)!==cinematicCapabilities.model||(p.creator_effort??cinematicCapabilities.effort)!==cinematicCapabilities.effort)throw Error('Cinematic production requires Sol with High reasoning');return {voice,adaptive_auto:false};}
