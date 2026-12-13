import type {LearningTopic,Position3D} from '../../lib/learning-space-v2/space-core.mjs';
export type PendingTopic={id:string;experienceId:string;title:string};
export function pendingFromProgress(p:unknown,requestId:string):PendingTopic|null;
export function appendPending(topics:LearningTopic[],pending:PendingTopic|null,previous:LearningTopic[],place:(t:LearningTopic,others:LearningTopic[])=>Position3D,title:(s:string)=>string):LearningTopic[];
