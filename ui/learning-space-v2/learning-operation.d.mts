export function readOperationReceipt():string|null;
export function rememberOperationReceipt(id:string):void;
export function forgetOperationReceipt():void;
export function awaitLearningOperation<T>(route:string,body:{request_id:string},options:{call:(route:string,body:unknown)=>Promise<any>;loadCatalog:()=>Promise<{experiences?:T[]}|null>;onCatalog:(items:T[])=>void;wait?:(ms:number)=>Promise<unknown>;remember?:(id:string)=>void;forget?:()=>void}):Promise<any>;
