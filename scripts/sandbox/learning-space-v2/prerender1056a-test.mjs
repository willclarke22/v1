import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
const read=f=>fs.readFileSync(new URL('../../../'+f,import.meta.url),'utf8');
const code=stripTypeScriptTypes(read('lib/supabase/client.ts')).replace(/^import .*?;\s*/,'').replace('export function','function');
assert(!code.includes('SERVICE_ROLE'));
for(const [browser,url,key,expected] of [[false,'u','k',0],[true,'u',undefined,0],[true,'u','  ',0],[true,undefined,'k',0],[true,'u','k',1]]){
 let calls=0;
 const env={NEXT_PUBLIC_SUPABASE_URL:url,NEXT_PUBLIC_SUPABASE_ANON_KEY:key};
 const get=vm.runInNewContext(code+'\ngetBrowserSupabase',{process:{env},...(browser?{window:{}}:{}),createClient:(u,k)=>{calls++;assert.equal(u,'u');assert.equal(k,'k');return {}}});
 assert.equal(calls,0);
 const a=get();assert.equal(a,get());assert.equal(calls,expected);assert.equal(!!a,!!expected);
}
const page=read('app/page.tsx');
assert(page.includes('const supabase = getBrowserSupabase();')&&page.includes('supabase?.channel('));
assert(page.includes('if (supabase && channel)')&&page.includes('runTopicStateRefresh("fallback_poll")'));
console.log('PASS 6351056a prerender isolation, missing public config, browser singleton, cleanup and polling wiring');
