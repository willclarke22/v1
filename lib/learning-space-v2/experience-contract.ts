// Future shared-engine interface, intentionally not a fake implementation.
export type ExperienceKey = { topicId:string; journeyId:string; artifactId:string; revisionId:string|null };
export type ExperienceSummary = { key:ExperienceKey; status:'generating'|'ready'|'failed'; title:string; playbackSeconds:number; updatedAt:string };
export type ExperienceEvent = { key:ExperienceKey; clientEventId:string; kind:'scene_action'|'probe_start'|'probe_submit'|'hint'|'reveal'|'feedback'; timeSeconds:number; details:unknown };
export type JourneyCommand = {kind:'message'; text:string; selectedTopicId:string|null; requestId:string} | {kind:'continue'; savedEventId:string; requestId:string} | {kind:'revise'; savedFeedbackId:string; requestId:string};
// No provider/adapter implementation in R6.9.1. Future adapters must own authorization and persistence.
export interface LearningEnginePort {
  getExperience(key:ExperienceKey):Promise<ExperienceSummary|null>;
  execute(command:JourneyCommand):Promise<void>;
  saveEvent(event:ExperienceEvent):Promise<{eventId:string}>;
}
