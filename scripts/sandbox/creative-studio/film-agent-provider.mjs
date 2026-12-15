// Separate structured-action transport; no change to production B provider.
import {MODELS,credentials,collectXStream} from '../learning-intelligence/r681/provider.mjs';
export function estimateRequest(payload){const rate=MODELS[payload.model];if(!rate)throw Error('Unpriced model');let images=0;const text=JSON.stringify(payload,(k,v)=>{if(k==='image_url'&&v?.url?.startsWith('data:image/jpeg;base64,')){images++;return {detail:v.detail};}return v;});const input=Buffer.byteLength(text)+images*8192+2048;if(input>110000)throw Error('Agent context reservation exceeded; project retained');return {input,output:payload.max_completion_tokens,usd:(input*rate.input+payload.max_completion_tokens*rate.output)/1e6};}
export function estimateUsage(model,usage){if(!Number.isSafeInteger(usage?.prompt_tokens)||usage.prompt_tokens<0||!Number.isSafeInteger(usage?.completion_tokens)||usage.completion_tokens<0)return null;let r=MODELS[model];if(['gpt-6.2-sol','gpt-6.1-terra','gpt-6-luna'].includes(model)&&usage.prompt_tokens>272000)r={input:r.input*2,output:r.output*1.5};return (usage.prompt_tokens*r.input+usage.completion_tokens*r.output)/1e6;}
// Use the same strict structured-output and SSE path as the existing unified creator.
export function actionPayload({model,effort,system,user,tools,stableContext=null}){const names=tools.map(t=>t.function.name);return {model,store:false,...(model==='gpt-6-luna'?{stream:false}:{stream:true,stream_options:{include_usage:true}}),reasoning_effort:effort,max_completion_tokens:10000,messages:[{role:'system',content:system+'\nReturn a JSON action batch. Each action names one allowed tool and supplies its arguments as a JSON-encoded object string. Execute actions in listed order; at most five per turn. Empty arguments use "{}". No prose outside the JSON. The note is an optional concise project status, not private reasoning.\nTool reference: '+JSON.stringify(tools.map(t=>t.function))},...(stableContext===null?[]:[{role:'user',content:stableContext}]),{role:'user',content:stableContext!==null?user:user.length===1&&user[0].type==='text'?user[0].text:user}],response_format:{type:'json_schema',json_schema:{name:'myway_film_actions',strict:true,schema:{type:'object',properties:{note:{type:'string'},actions:{type:'array',items:{type:'object',properties:{name:{type:'string',enum:names},arguments_json:{type:'string'}},required:['name','arguments_json'],additionalProperties:false}}},required:['note','actions'],additionalProperties:false}}}};}
// Only escape literal line breaks or tabs inside a JSON string. Never invent delimiters,
// infer missing values, accept truncated output, or evaluate generated code.
export function parseActionArguments(raw,{recoverControls=false}={}){
 try{return {args:JSON.parse(raw),repaired:0};}catch(original){
  if(!recoverControls)throw original;
  let inside=false,escaped=false,encoded='',count=0;
  for(const c of raw){
   if(inside&&escaped){encoded+=c;escaped=false;continue;}
   if(inside&&c==='\\'){encoded+=c;escaped=true;continue;}
   if(c==='"'){inside=!inside;encoded+=c;continue;}
   if(inside&&(c==='\n'||c==='\r'||c==='\t')){encoded+=c==='\n'?'\\n':c==='\r'?'\\r':'\\t';count++;continue;}
   encoded+=c;
  }
  if(!count||inside||escaped)throw original;
  return {args:JSON.parse(encoded),repaired:count};
 }
}
export function decodeActions(response,tools,{recoverControls=false}={}){const c=response.choices?.[0];if(c?.finish_reason!=='stop'||typeof c.message?.content!=='string')throw Error('Incomplete structured action response; no tools executed');const x=JSON.parse(c.message.content);if(!x||typeof x.note!=='string'||!Array.isArray(x.actions)||x.actions.length>5||Object.keys(x).some(k=>!['note','actions'].includes(k)))throw Error('Invalid action batch');const valid=(v,s)=>{if(s.type==='object')return v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>Object.hasOwn(s.properties,k))&&s.required.every(k=>Object.hasOwn(v,k))&&Object.entries(v).every(([k,w])=>valid(w,s.properties[k]));if(s.type==='array')return Array.isArray(v)&&v.every(w=>valid(w,s.items));if(s.type==='integer')return Number.isSafeInteger(v);if(s.type==='number')return Number.isFinite(v);return typeof v===s.type;};const repairs=[];const actions=x.actions.map((a,i)=>{const schema=tools.find(t=>t.function.name===a?.name)?.function.parameters;if(!schema||typeof a.arguments_json!=='string'||a.arguments_json.length>120000||Object.keys(a).some(k=>!['name','arguments_json'].includes(k)))throw Error('Unknown or invalid action');const {args,repaired}=parseActionArguments(a.arguments_json,{recoverControls});if(repaired)repairs.push({action:i+1,name:a.name,escaped_controls:repaired});if(!valid(args,schema))throw Error('Action arguments do not match schema: '+a.name);return {id:'action-'+(i+1),function:{name:a.name,arguments:JSON.stringify(args)}};});return {note:x.note,actions,...(repairs.length?{repairs}:{})};}
function safeDiagnostic(v,key){let s=String(v??'');if(key)s=s.split(key).join('[redacted]');return s.replace(/sk-[A-Za-z0-9_-]+/g,'[redacted]').slice(0,1500);}
// Luna comparison uses the complete JSON path. Never retry a paid request here.
export async function filmCall(root,payload,{fetchFn=fetch,key=()=>credentials(root)}={}){
 const secret=key(),transport=payload.stream?'sse':'json';let res;
 const diagnostic=(kind,extra={})=>({kind,transport,http_status:res?.status??null,request_id:safeDiagnostic(res?.headers?.get('x-request-id'),secret),...extra});
 const fail=(message,kind,extra={})=>{const e=Error(message);e.diagnostic=diagnostic(kind,extra);return e;};
 try{res=await fetchFn('https://api.openai.com/v1/chat/completions',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(600000)});}catch(e){throw fail('Film provider request failed: '+safeDiagnostic(e.message,secret),'request_failed');}
 if(!res.ok){let body;try{body=JSON.parse(await res.text());}catch{}const err=body?.error??{};throw fail('Film provider HTTP '+res.status+': '+safeDiagnostic(err.message||'No structured error body',secret),'http_error',{type:safeDiagnostic(err.type,secret),code:safeDiagnostic(err.code,secret),param:safeDiagnostic(err.param,secret),message:safeDiagnostic(err.message,secret)});}
 const contentType=res.headers?.get('content-type')??'';
 if(contentType.includes('text/event-stream')){if(!payload.stream)throw fail('Unexpected streamed response to complete JSON request','unexpected_stream');try{return (await collectXStream(res)).body;}catch(e){throw fail(safeDiagnostic(e.message,secret),'stream_incomplete');}}
 let body;try{body=await res.json();}catch(e){throw fail('Film provider returned unreadable complete JSON: '+safeDiagnostic(e.message,secret),'invalid_json');}
 if(!body||typeof body!=='object'||Array.isArray(body))throw fail('Film provider returned invalid response object','invalid_response');
 if(body.error)throw fail('Film provider returned an error object','provider_error',{type:safeDiagnostic(body.error.type,secret),code:safeDiagnostic(body.error.code,secret)});
 // Preserve valid usage even if finish_reason is length or content is absent. The
 // production loop accounts first and refuses to execute incomplete actions.
 return body;
}
