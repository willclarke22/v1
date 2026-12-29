export const stats101:{renders:number;renderMs:number;hits:number;fetches:number;loaded:number;failed:number;firstMs:number|null;decodeMs:number;storageErrors:number};
export function enabled101():boolean;
export function toggle101(on:boolean):Promise<void>;
export function jpeg101(hash:string|undefined,signal:AbortSignal,fetchImage:()=>Promise<Blob>):Promise<Blob>;
export function local102(key:string,signal:AbortSignal,render:()=>Promise<Blob>):Promise<Blob>;

export function forget103(topic:string,id?:string):Promise<void>;
