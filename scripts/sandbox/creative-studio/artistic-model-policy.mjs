// Creative Studio per-project comparison policy. Learning Space keeps its pinned creator.
import {MODELS} from '../learning-intelligence/r681/provider.mjs';
// Per-project comparison only. Do not mutate the shared Learning Space model configuration.
export const MODEL_COMPARISON_REVISION='R698a.3.3.2';
const COMPARISON_IDS=['gpt-6.2-sol','gpt-6.1-terra','gpt-6-luna'];
const MODEL_LABELS={'gpt-6.2-sol':'GPT-6.2 Sol','gpt-6.1-terra':'GPT-6.1 Terra','gpt-6-luna':'GPT-6 Luna'};
// Luna high exhausted 10k reasoning tokens with zero visible output in a live run.
// Scope the medium-effort experiment to interactive production; never change shared defaults.
export function comparisonEffort(selectedModel,configuredEffort){return selectedModel==='gpt-6-luna'&&configuredEffort==='high'?'medium':configuredEffort;}
export function comparisonOptions(defaultModel,effort){return [...new Set([defaultModel,...COMPARISON_IDS])].filter(id=>Object.hasOwn(MODELS,id)&&(id===defaultModel||['high','medium','low'].includes(effort))).map(id=>({id,label:MODEL_LABELS[id]??id,default:id===defaultModel,input_per_million:MODELS[id].input,output_per_million:MODELS[id].output,effort:comparisonEffort(id,effort)}));}
export function selectComparisonModel(request,defaultModel,effort){if(!Object.hasOwn(request,'requested_model'))return defaultModel;if(request.interactive!==true||request.style_mode!=='production'||typeof request.requested_model!=='string'||!comparisonOptions(defaultModel,effort).some(x=>x.id===request.requested_model))throw Error('Unsupported interactive comparison model');return request.requested_model;}
