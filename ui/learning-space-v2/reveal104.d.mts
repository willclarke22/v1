export type Generation104={id:string;topic:string;title:string;description:string;started104?:number;expected104?:number;phase:string};
type Route104={topic:string;title:string};
export function route104(id:string,route:Route104,phase?:string):Generation104;
export function generation104(preparing:Generation104|null,active:string|null|undefined,latest:(Route104&{id:string;started104?:number;expected104?:number;phase:string;question?:string})|null|undefined,receipt?:{id:string;route:Route104}):Generation104|null;
export function reveal104(phase:string|undefined,ms:number,expected?:number):number;
export function visible104(work:Generation104|null,items:ReadonlyArray<{id:string}>):Generation104|null;
