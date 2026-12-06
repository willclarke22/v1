import * as previous from './r694b9b1-role-prompts.mjs';
import {unifiedPrompts} from './sketch-profile.mjs';
import * as core from './r694b10-identity-prompts.mjs';
export * from './r694b9b1-role-prompts.mjs';
export const promptVersion=unifiedPrompts?'r694b10-unified-experience-v1':previous.promptVersion;
export const ROUTE_CORE=unifiedPrompts?core.ROUTE_IDENTITY+'\n\n'+core.ROUTE_CONTRACT:previous.ROUTE_CORE;
export const A_CORE=unifiedPrompts?core.A_IDENTITY+'\n\n'+core.A_CONTRACT:previous.A_CORE;
export const B_CORE=unifiedPrompts?core.B_IDENTITY:previous.B_CORE;
export const X_CORE=unifiedPrompts?core.X_IDENTITY:previous.X_CORE;
export const C_CORE=unifiedPrompts?core.C_IDENTITY:previous.C_CORE;
export const B_DELIVERY=unifiedPrompts?previous.B_DELIVERY+'\n\n'+core.SKETCH_STATUS:previous.B_DELIVERY;
export const C_CONTRACT=unifiedPrompts?previous.C_CONTRACT+'\n\n'+core.SKETCH_STATUS+' Distinguish limitations of the original conception, educational development and realization. Leave persistent learner assessment and memory decisions outside this investigation.':previous.C_CONTRACT;
export const B_REVISION=unifiedPrompts?previous.B_REVISION.replace("Model C's investigation","The supplied investigation"):previous.B_REVISION;
// Preserve the exact APIs, event semantics, security limits and adaptive IDs.
export const X_NATIVE_CONTRACT=unifiedPrompts?previous.X_NATIVE_CONTRACT
 .replace("using B's exact cue IDs","using the authoritative narration's exact cue IDs")
 .replace('Animation must respect host playback and seeking.','Instructional developments must respect host playback and seeking; the interactive world may remain responsive during pauses through local interaction and bounded independent animation.')
 .replace("Implement B's declared adaptive points","Implement the declared adaptive points")
 +'\n\n'+core.SKETCH_STATUS:previous.X_NATIVE_CONTRACT;
