type Point10=[number,number,number];
export type View10={eye:Point10;target:Point10;up:Point10;zoom:number;id:string|null;focus:boolean;prior:{distance:number;zoom:number}|null};
export function read10(key:string):unknown;
export function write10(key:string,value:unknown):void;
export function view10(value?:unknown):View10|null;
export function positions10():Record<string,Point10>;
