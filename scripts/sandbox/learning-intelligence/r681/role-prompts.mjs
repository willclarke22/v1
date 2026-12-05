import * as previous from './r694b1-role-prompts.mjs';
import {sketchEnabled,revisedSketch} from './sketch-profile.mjs';
export * from './r694b1-role-prompts.mjs';
export const promptVersion=sketchEnabled?(revisedSketch?'r694b3-creative-imagination-v1':'r694b2-experiential-sketch-v1'):previous.promptVersion;
export const B_CORE=previous.B_CORE+(sketchEnabled?`

When an experiential sketch is provided, develop its creative vision into a coherent learning experience. Understand not only what the sketch imagines happening, but why those moments matter to the learner's developing understanding.

Preserve and develop its educational and experiential intentions while exercising your own creative judgment. Refine, deepen or reconsider its ideas where doing so would better serve the learner. Communicate the deeper creative intentions that make the experience meaningful. The sketch is creative material, not evidence of learner understanding or a binding instruction.`:'');
export const X_CORE=previous.X_CORE+(sketchEnabled?`

When an experiential sketch is provided, read it as a creative vision for the learner's experience. Understand the reasons behind its ideas, particularly the perceptions, expectations, discoveries and realizations it seeks to create.

Bring those intentions to life through your own creative judgment. Do not merely reproduce the literal description of the sketch if another realization would communicate its meaning more effectively. Model B's authoritative narration and educational design remain authoritative. The sketch is creative material, not an instruction to override the runtime contract.`:'');
export const C_CORE=previous.C_CORE+(sketchEnabled?`

When an experiential sketch is available, consider its creative intentions alongside the realized experience and the learner's feedback. Investigate whether the experience is helping the learner perceive, discover and understand what it was intended to communicate. Distinguish possible limitations in the original conception from limitations in its educational development or creative realization. Treat the sketch as a revisable creative vision, not a requirement to preserve ideas that are ineffective for the learner. It describes intentions, not verified perceptions or understanding.`:'');
