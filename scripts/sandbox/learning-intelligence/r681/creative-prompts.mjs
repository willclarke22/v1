import {nativeEnabled} from './freedom.mjs';
import * as old from './legacy-creative-prompts.mjs';
import {legacyPrompts,promptVersion,B_CORE,B_DELIVERY,X_CORE,X_EVIDENCE,baselinePrompts,X_NATIVE_CONTRACT} from './role-prompts.mjs';
export const PROMPT_VERSION=promptVersion;
export const B_PROMPT=legacyPrompts?old.B_PROMPT:B_CORE+'\n\n'+B_DELIVERY;
export const X_CREATIVE=legacyPrompts?old.X_CREATIVE:X_CORE;
function runtime(s){return s.replace("Implement Model B's authoritative design",'Realize B’s authoritative narration and educational intention with independent visual judgment').replace("Implement B's authoritative design",'Realize B’s authoritative narration and educational intention with independent visual judgment').replace(/Call window\.mywayRecord\(type, details\) for meaningful learner actions, independent answers, hints and reveals\.[^\n]*?Generated reports are unverified\./,X_EVIDENCE).replace(/Make probes part of the visual world when B provides an evidence opportunity\.[^\n]*?Do not emit repeated start\/submit events on every render\./,X_EVIDENCE);}
export const VIEWPORT_GUIDANCE="Immersive viewport: the host gives you the available teaching area inside a full-screen player; its width and height vary. Use that area purposefully rather than designing a small embedded article or illustration. Let the layout respond to both dimensions, including resizing while paused; if you use a canvas or 3D camera, keep its display size, backing store (within existing pixel limits), aspect and input coordinates consistent. Keep meaningful controls and probes accessible at different sizes; avoid unnecessary page scrolling and clipping. Preserve visual proportions and choose the composition, medium, pacing and interaction design freely. Use scroll where it is genuinely needed for readable content. No required visual structure.";
export const X_RUNTIME=legacyPrompts?old.X_RUNTIME:runtime(old.X_RUNTIME)+'\n'+VIEWPORT_GUIDANCE;
export const NATIVE_RUNTIME=legacyPrompts?old.NATIVE_RUNTIME:baselinePrompts?runtime(old.NATIVE_RUNTIME)+'\n'+VIEWPORT_GUIDANCE:X_NATIVE_CONTRACT;
export const X_PROMPT=X_CREATIVE+'\n\n'+(nativeEnabled?NATIVE_RUNTIME:X_RUNTIME);
