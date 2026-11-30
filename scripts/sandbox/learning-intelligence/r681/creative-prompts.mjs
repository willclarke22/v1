import {nativeEnabled} from './freedom.mjs';
import * as old from './legacy-creative-prompts.mjs';
import {legacyPrompts,promptVersion,B_CORE,B_DELIVERY,X_CORE,X_EVIDENCE} from './role-prompts.mjs';
export const PROMPT_VERSION=promptVersion;
export const B_PROMPT=legacyPrompts?old.B_PROMPT:B_CORE+'\n\n'+B_DELIVERY;
export const X_CREATIVE=legacyPrompts?old.X_CREATIVE:X_CORE;
function runtime(s){return s.replace("Implement Model B's authoritative design",'Realize B’s authoritative narration and educational intention with independent visual judgment').replace("Implement B's authoritative design",'Realize B’s authoritative narration and educational intention with independent visual judgment').replace(/Call window\.mywayRecord\(type, details\) for meaningful learner actions, independent answers, hints and reveals\.[^\n]*?Generated reports are unverified\./,X_EVIDENCE).replace(/Make probes part of the visual world when B provides an evidence opportunity\.[^\n]*?Do not emit repeated start\/submit events on every render\./,X_EVIDENCE);}
export const X_RUNTIME=legacyPrompts?old.X_RUNTIME:runtime(old.X_RUNTIME);
export const NATIVE_RUNTIME=legacyPrompts?old.NATIVE_RUNTIME:runtime(old.NATIVE_RUNTIME);
export const X_PROMPT=X_CREATIVE+'\n\n'+(nativeEnabled?NATIVE_RUNTIME:X_RUNTIME);
