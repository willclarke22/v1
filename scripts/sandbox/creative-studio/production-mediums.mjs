// Reviewed source bundle; exact historical text and explicitly adapted classic scripts.
import fs from 'node:fs';
import {loadAdditionalMediums} from './production-mediums-r697d4.mjs';
import {loadFurtherMediums} from './production-mediums-r697d5.mjs';
import {loadFinalMediums} from './production-mediums-r697d6.mjs';
import {createHash} from 'node:crypto';
const PIN='8814b84c4e0f2c02884ea815eb43b67334aedeb1';
const HASH='2ac10999bccf0a5820444b074967d040224d7cd7cbd2f6bee74a9f18386c82d8';
const sha=b=>createHash('sha256').update(b).digest('hex');
let cached;
export function loadMediums(){if(cached)return cached;const raw=fs.readFileSync(new URL('./production-mediums.json',import.meta.url),'utf8').replace(/\r\n/g,'\n');if(sha(raw)!==HASH)throw Error('Production medium bundle hash mismatch');const b=JSON.parse(raw);if(b.commit!==PIN||b.license_sha256!==sha(b.originals.LICENSE.text))throw Error('Medium provenance mismatch');for(const [p,f] of Object.entries(b.originals)){const bytes=Buffer.from(f.text);if(sha(bytes)!==f.sha256||createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')!==f.oid)throw Error('Medium original hash mismatch: '+p);}return cached=b;}
export function mediumRecipe(slug,lib){if(slug==='living-screencast')return null;const existing=loadMediums();const additional=Object.hasOwn(existing.recipes,slug)?existing:loadAdditionalMediums();const further=Object.hasOwn(additional.recipes,slug)?additional:loadFurtherMediums();const b=Object.hasOwn(further.recipes,slug)?further:loadFinalMediums();if(!Object.hasOwn(b.recipes,slug))return null;const r=b.recipes[slug];if(lib.commit!==b.commit||lib.license_sha256!==b.license_sha256)throw Error('Production medium historical library mismatch');return {description:r.description,duration:r.duration,demonstrated:false,build:()=>({files:r.files,order:r.order,provenance:{commit:b.commit,files:r.source_paths.map(p=>({path:p,sha256:b.originals[p].sha256,oid:b.originals[p].oid})),credits:r.credits_path?{path:r.credits_path,sha256:b.originals[r.credits_path].sha256,text:b.originals[r.credits_path].text}:undefined,reference:r.description+' No original audio, fonts, media or external assets. Historical source retained; module bindings adapted to the existing classic-script runtime.'}})};}
