export function fetchDiscoveryMedia(base:string,token:string,question:{id:string;sha256:string},option:{id:string;visual:{media?:{id:string;sha256:string;bytes:number;mime:'image/jpeg'}}},signal?:AbortSignal):Promise<string>;
export function observeDiscoveryMedia(image:HTMLImageElement,onVisible:()=>void):()=>void;
