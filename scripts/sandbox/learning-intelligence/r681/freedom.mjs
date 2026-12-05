import {sketchEnabled} from './sketch-profile.mjs';
// Bounded opt-in research profile. Existing worker profile remains an independent fallback.
export const expanded=process.env.MYWAY_R68_FREEDOM==='1';
export const nativeEnabled=expanded&&process.env.MYWAY_R68_NATIVE==='1';
export const profile=nativeEnabled?'native-browser-pilot':'worker';
export const budgets=Object.freeze(expanded?{ROUTE:1200,A:4800,A_FOCUSED:4800,C:4800,...(sketchEnabled?{B_SKETCH:4000}:{}),B_DESIGN:8000,X_IMPLEMENT:24000}:{ROUTE:800,A:2400,A_FOCUSED:2400,C:2400,...(sketchEnabled?{B_SKETCH:2000}:{}),B_DESIGN:4000,X_IMPLEMENT:12000});
export const inputLimit=expanded?160000:56000,sourceInputLimit=expanded?150000:54000,providerBytes=expanded?190000:98000,providerTokens=expanded?190000:100000;
export const nativeSourceLimit=160000;
export const runtimeProfile=a=>a?.resource_manifest?.length?'worker':a?.runtime_profile??(nativeEnabled?'native-browser-pilot':'worker');
