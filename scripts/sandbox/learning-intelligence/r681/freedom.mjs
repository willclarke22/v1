import {sketchEnabled} from './sketch-profile.mjs';
// Bounded opt-in research profile. Existing worker profile remains an independent fallback.
import {generationProfile} from '../../../../lib/myway-runtime/config.mjs';
export const {expanded,nativeEnabled,profile,budgets,inputLimit,sourceInputLimit,providerBytes,providerTokens,nativeSourceLimit}=generationProfile(process.env,sketchEnabled);
export const runtimeProfile=a=>a?.resource_manifest?.length?'worker':a?.runtime_profile??(nativeEnabled?'native-browser-pilot':'worker');
