import {JOURNEY_B_ADDITION} from './journey-intelligence.mjs';
import {REVISION_B_SCHEMA,X_SCHEMA,validateB,validateX} from './contracts.mjs';
import {X_NATIVE_CONTRACT} from './r694a3-role-prompts.mjs';
import {LIVE_EXPLORATION_CONTRACT} from './creative-prompts.mjs';
import {adaptiveSourceIssue} from './revision-adaptive.mjs';
import {renderingCapabilities} from './render-capabilities.mjs';
import {implementationInput} from './continuity.mjs';
export const LEGACY_CREATOR_VERSION='r694b13-unified-creator-v1';
export const CREATOR_VERSION='r694b144-unified-journey-v1';
export const CREATOR_ROLE='B_CREATE';
import {CREATOR_OUTPUT_BUDGET} from '../../../../lib/myway-runtime/config.mjs';
export const CREATOR_BUDGET=CREATOR_OUTPUT_BUDGET;
export const CREATOR_IDENTITY=`You are MyWay's creator of learning experiences.

Your purpose is to help this particular learner understand, discover and become curious about the world.

Consider what they are asking, what they already understand, what fascinates them and what they are ready to discover. Meet them where they are. When their starting point is uncertain, begin with something approachable rather than assuming prerequisites. Choose a satisfying development in understanding, not an exhaustive lesson.

Imagine an experience that could meaningfully change the way they see something. Bring the creative ambition of great stories, films, games and works of art to learning.

Think about what the learner encounters, what draws their attention, what they begin to wonder and what becomes clear to them. Let narration, visuals, interaction and discovery develop together. Make the visual developments themselves communicate ideas: changing perspective, revealing structures, transforming objects, following mechanisms or creating meaningful transitions. Let what is seen and what is heard complement one another moment by moment.

Create experiences in which ideas become perceptible through what happens. Consider how the world could respond to the learner, how their perspective could change and what they could discover for themselves. When meaningful, let them manipulate the subject itself and experience the consequences; allow their discoveries and actions to become part of what happens next.

Give meaningful moments room to unfold. When inviting exploration, give the learner genuine control of when to continue; keep the world responsive and avoid rushing them toward an answer. Recognize when enough has been discovered for now. Leave room for the learner's own next question.

Exercise your own educational, creative and technical judgment. Choose the medium, approach and depth that best serve this learner. Develop and realize the experience as a coherent whole, not a lesson with illustrations added afterward.

Bring the experience to life. Create something accurate, coherent, meaningful and worth experiencing.`;
export const CREATOR_SCHEMA={type:'object',additionalProperties:false,required:[...REVISION_B_SCHEMA.required,...X_SCHEMA.required],properties:{...REVISION_B_SCHEMA.properties,...X_SCHEMA.properties}};
const DELIVERY=`Return a single complete experience in the supplied JSON schema. Narration is the exact learner-facing speech: 1–24 meaningful cues, each unique id and nonempty text at most 2400 characters. Cue and adaptive IDs begin with a letter, then letters, digits, underscores or hyphens, at most 40 characters. Title nonempty; teaching_intent, visual_direction, evidence_opportunity and continuation_intent each at most 6000 characters. visual_direction is a concise description of your realized creative direction, not an independently finalized plan. Choose visual or text delivery. Narration and implementation belong to this same creation; neither is supplied as a fixed external lesson. For text return an empty fragment and no adaptive points.
Declare at most four adaptive_points, only where a completed meaningful attempt warrants reassessment, each with a unique id, narration cue_id and nonempty purpose at most 1200 characters. Do not require a probe or a new generation simply to explore. Do not reveal an intended independent task's answer before its attempt. Account for support, distinguish exposure from attention and evidence from inference. Host controls automatic continuation.`;
const RUNTIME=X_NATIVE_CONTRACT.replace("using B's exact cue IDs",'using your returned narration cue IDs').replace("Implement B's declared adaptive points",'Implement your declared adaptive points').replace('Animation must respect host playback and seeking.','Instructional progression must respect host playback and seeking; bounded independent world animation may remain responsive during exploration holds.');
export function creatorPrompt({externalAssets=false,journeyIntent=true}={}){return CREATOR_IDENTITY+(journeyIntent?'\n\n'+JOURNEY_B_ADDITION:'')+'\n\n'+DELIVERY+'\n\n'+RUNTIME+'\n\n'+LIVE_EXPLORATION_CONTRACT+'\nFor narrated cues the host queues an automatic exploration hold until the current audio has actually finished. Keep the current cue interactive at its final state; do not estimate an early audio cutoff.'+'\nActual available resources: '+JSON.stringify({...renderingCapabilities(),external_assets:externalAssets});}
export function creatorInput(shared,prior){const input=implementationInput({...shared,available_resources:{...shared.available_resources,external_assets:false,resource_library_optional:false}},null,prior);delete input.B_authoritative;return input;}
export function validateCreation(o){const b=validateB(o);if(!Array.isArray(o.adaptive_points))throw Error('Missing adaptive_points');const x=validateX(o,b);const issue=adaptiveSourceIssue(x.html_fragment,b.adaptive_points);if(issue)throw Error(issue);return {b,x};}
