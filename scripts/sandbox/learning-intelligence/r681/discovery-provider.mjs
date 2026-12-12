import {createCall,MODELS} from './provider.mjs';
import {DISCOVERY_VERSION,DISCOVERY_MAX_TOKENS} from './discovery-contract.mjs';
// Dedicated provider instance with its own billing lock. Reuse the existing bounded
// JSON transport, not the teaching pipeline or its reservation. The mapped wire
// role is preserved for audit; A_DISCOVERY is the operation/trace identity.
export function createDiscoveryCall({key,model,reasoning='none',fetchFn=fetch,onAccounting=()=>{}}){
 if(typeof key!=='string'||!key.trim()||!Object.hasOwn(MODELS,model)||!['none','low','medium'].includes(reasoning))throw Error('Explicit discovery model and credentials required');
 const transport=createCall({key,discoveryOnly:true,models:{A:model},efforts:{A:reasoning},fetchFn,onAccounting:r=>onAccounting({...r,provider_role:r.role,role:'A_DISCOVERY',discovery_prompt_version:DISCOVERY_VERSION})});
 return async request=>{if(request.role!=='A_DISCOVERY'||request.prompt_version!==DISCOVERY_VERSION||request.maxTokens!==DISCOVERY_MAX_TOKENS)throw Error('Invalid discovery request');const r=await transport({...request,role:'A'});return {...r,provider_role:r.role,role:'A_DISCOVERY'};};
}
