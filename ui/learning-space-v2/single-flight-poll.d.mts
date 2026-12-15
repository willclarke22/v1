export function singleFlightPoll(task:(isCurrent:()=>boolean)=>Promise<unknown>):{run:()=>Promise<boolean>;stop:()=>void};
