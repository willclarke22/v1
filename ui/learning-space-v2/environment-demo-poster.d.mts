export function originalPosterSource(reply:unknown):string;
export function createEnvironmentDemoPosterLoader(request:(slug:string)=>Promise<unknown>,options?:{maxEntries?:number}):(slug:string)=>Promise<string>;
