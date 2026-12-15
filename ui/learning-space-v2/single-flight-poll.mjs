// One request in flight per poller. Stopping invalidates a late result, not a paid operation.
export function singleFlightPoll(task){let active=true,busy=false;return {async run(){if(!active||busy)return false;busy=true;try{await task(()=>active);return true;}finally{busy=false;}},stop(){active=false;}};}
