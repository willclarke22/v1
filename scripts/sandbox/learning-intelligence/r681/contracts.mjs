import vm from 'node:vm';import {nativeEnabled,nativeSourceLimit} from './freedom.mjs';
import {validateX as oldX} from '../r62c/contracts.mjs';
import {A_PROMPT as OLD_A,B_SCHEMA as OLD_B,validateB as oldB} from '../r62c/contracts.mjs';
import {legacyPrompts,A_CORE} from './role-prompts.mjs';
export {X_SCHEMA} from '../r62c/contracts.mjs';
export const A_PROMPT=legacyPrompts?OLD_A:A_CORE;
export const B_SCHEMA=OLD_B; // revision and historical resource schema
const point={type:'object',additionalProperties:false,required:['id','cue_id','purpose'],properties:{id:{type:'string'},cue_id:{type:'string'},purpose:{type:'string'}}};
export const REVISION_B_SCHEMA={...OLD_B,required:[...OLD_B.required,'adaptive_points'],properties:{...OLD_B.properties,adaptive_points:{type:'array',items:point}}};
export const LEARNING_B_SCHEMA=legacyPrompts?OLD_B:REVISION_B_SCHEMA;
export function validateB(b){oldB(b);const p=b.adaptive_points??[];if(!Array.isArray(p)||p.length>4||(b.delivery==='text'&&p.length)||new Set(p.map(x=>x?.id)).size!==p.length||p.some(x=>!x||typeof x.id!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(x.id)||!b.narration.some(n=>n.id===x.cue_id)||typeof x.purpose!=='string'||!x.purpose.trim()||x.purpose.length>1200))throw Error('Invalid adaptive points');return b;}

export function validateX(x,b){if(!nativeEnabled||x?.html_fragment?.length<=90000)return oldX(x,b);for(const k of ['html_fragment','visual_summary','continuation_notes','limitations'])if(typeof x?.[k]!=='string')throw Error('Invalid '+k);if(x.html_fragment.length>nativeSourceLimit||b.delivery!=='visual'||!/mywayRender/.test(x.html_fragment)||/<(?:iframe|object|embed|base|link|meta)\b|<script\b[^>]*\bsrc\s*=|\bdata-myway-moment\s*=/i.test(x.html_fragment))throw Error('Invalid native visual contract');for(const m of x.html_fragment.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi))new vm.Script(m[1]);return x;}
