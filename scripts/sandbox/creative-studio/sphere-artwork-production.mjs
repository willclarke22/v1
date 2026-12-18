// Optional sphere work piggybacks on the live cinematic B production loop.
// Inputs are host-selected, not learner evidence. No separate provider request.
import {createHash} from 'node:crypto';
import {surfacePrompt} from '../../../public/myway-sphere-lab/surface.mjs';
import {validateArtwork} from '../learning-intelligence/r681/creator-artwork.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const keys=(x,list)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===list.slice().sort().join(',');
const validVersion=s=>typeof s==='string'&&/^(?:t[0-9]+-bx|film-[a-f0-9]{32})-[a-f0-9]{16}$/.test(s);
export const SPHERE_PROMPT='\n\nOPTIONAL LIVE TOPIC SPHERE (independent of the film):\n'+surfacePrompt.slice(surfacePrompt.indexOf('Create beautiful'),surfacePrompt.indexOf('## Output'))+'\nSubmit exactly one deliberate set_sphere_artwork action in an existing action batch, preferably alongside early production work. For a new topic without verified art, create an original surface. For existing art, retain it unless meaningful evolution is warranted; if useful inspect exact previous source via read_previous_sphere_artwork. Use decision create, evolve, or unchanged. For unchanged send empty name, description and code. For create/evolve provide complete synchronous Canvas 2D function body (compact, up to 30000 characters), name and description. No extra model call is required solely for artwork; never compromise the teaching experience or repeat artwork on every model turn. Rendering and publication are handled independently by the host. No inferred mastery. The sphere is not a film frame.';
export function sphereRequest(previous,topicId){
 if(typeof topicId!=='string'||!topicId||topicId.length>240)throw Error('Invalid sphere topic');
 let prior=null;
 if(previous!==null){if(!keys(previous,['name','description','code','source_sha256','version_id'])||!validVersion(previous.version_id)||typeof previous.code!=='string'||hash(previous.code)!==previous.source_sha256)throw Error('Invalid prior sphere identity');prior={...validateArtwork({name:previous.name,description:previous.description,code:previous.code},null),source_sha256:previous.source_sha256,version_id:previous.version_id};}
 return {schema:'myway-live-sphere-request-v1',topic_id:topicId,previous:prior};
}
export function verifySphereRequest(req,topicId){if(!keys(req,['schema','topic_id','previous'])||req.schema!=='myway-live-sphere-request-v1'||req.topic_id!==topicId)throw Error('Sphere request scope mismatch');return sphereRequest(req.previous,topicId);}
export function sphereSummary(req,decision){const p=req.previous;return {topic_id:req.topic_id,previous:p?{name:p.name,description:p.description,version_id:p.version_id,source_sha256:p.source_sha256,source_characters:p.code.length}:null,decision:decision?{kind:decision.kind,source_sha256:decision.source_sha256??null,name:decision.artwork?.name??null}:null};}
export function readPreviousSphere(req,offset){if(!req.previous)throw Error('No verified prior sphere artwork');if(!Number.isSafeInteger(offset)||offset<0||offset>req.previous.code.length)throw Error('Invalid source offset');const p=req.previous,end=Math.min(p.code.length,offset+10000);return {version_id:p.version_id,source_sha256:p.source_sha256,text:p.code.slice(offset,end),offset,next:end<p.code.length?end:null,reference_only:true};}
export function sphereDecision(args,req){
 if(!keys(args,['decision','name','description','code']))throw Error('Invalid sphere action');
 const kind=args.decision;
 if(kind==='unchanged'){if(!req.previous||args.name!==''||args.description!==''||args.code!=='')throw Error('Unchanged requires existing art and empty source fields');return {schema:'myway-live-sphere-decision-v1',topic_id:req.topic_id,kind,previous_version_id:req.previous.version_id};}
 if(kind!==(req.previous?'evolve':'create'))throw Error('Choose create for a new sphere or evolve for an existing sphere');
 const artwork=validateArtwork({name:args.name,description:args.description,code:args.code},null),source_sha256=hash(artwork.code);
 if(req.previous&&source_sha256===req.previous.source_sha256)throw Error('Use unchanged if the source is identical');
 return {schema:'myway-live-sphere-decision-v1',topic_id:req.topic_id,kind,previous_version_id:req.previous?.version_id??null,artwork,source_sha256};
}
export function verifySphereDecision(saved,req){
 if(!saved||saved.topic_id!==req.topic_id)throw Error('Sphere decision scope mismatch');
 const check=sphereDecision({decision:saved.kind,name:saved.artwork?.name??'',description:saved.artwork?.description??'',code:saved.artwork?.code??''},req);
 if(JSON.stringify(check)!==JSON.stringify(saved))throw Error('Sphere decision integrity mismatch');return check;
}
