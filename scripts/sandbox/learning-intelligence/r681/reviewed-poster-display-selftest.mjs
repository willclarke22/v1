import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {artisticRightsRegistry,rightsDecision,publicArtisticReleaseCheck} from '../../creative-studio/artistic-rights.mjs';
import {sha,oid} from '../../creative-studio/poster-rights-evidence.mjs';
import {createReviewedPosterAccess,verifiedPoster,posterAttribution,readCurrentComparison} from './reviewed-poster-display.mjs';
import {createDiscoveryResources} from './discovery-resources.mjs';
const reg=artisticRightsRegistry(),all=reg.rows(),rows=all.filter(r=>rightsDecision(r.slug,'original_poster_display',{privateResearch:true}).allowed);
assert.equal(rows.length,49);assert.equal(all.filter(r=>r.poster_visual_review.status==='visual-hold').length,17);assert.equal(all.filter(r=>r.poster_visual_review.status==='changed-version-review').length,0);
assert(all.every(r=>!rightsDecision(r.slug,'original_poster_display').allowed&&!rightsDecision(r.slug,'original_poster_model_input',{privateResearch:true}).allowed&&!rightsDecision(r.slug,'demo_streaming',{privateResearch:true}).allowed));
assert(!publicArtisticReleaseCheck().ready);
for(const slug of ['swiss-motion','whiteboard']){const row=reg.get(slug);assert(rows.includes(row));assert.equal(row.poster_visual_review.hold_followup.decision,'eligible');assert.equal(row.poster_visual_review.comparison,'same-git-blob');}
for(const slug of ['desktop-flythrough','glass-product','hologram-hud','scifi-toon']){const row=reg.get(slug);assert(!rows.includes(row));assert.equal(row.poster_visual_review.hold_followup.decision,'hold');}
assert(!rows.some(r=>['living-screencast','scifi-toon','hologram-hud','glass-product','desktop-flythrough'].includes(r.slug)));
const c=reg.registry.poster_visual_review.publisher_commit;
assert.equal(all.filter(r=>r.poster_visual_review.third_party_followup?.decision==='eligible').length,12);
assert.equal(all.filter(r=>r.poster_visual_review.third_party_followup?.decision==='hold').length,13);
for(const r of all.filter(r=>r.poster_visual_review.third_party_followup?.decision==='hold'))assert(!rows.includes(r));
assert(posterAttribution(reg.get('white-model'),c).third_party.some(x=>x.text.includes('3DBAG')&&x.url==='https://docs.3dbag.nl/en/copyright/'));
const current=rows.filter(r=>r.poster_visual_review.display_source==='current-comparison-archive'),historical=rows.filter(r=>!current.includes(r));
assert.equal(current.length,11);assert.equal(historical.length,38);
for(const r of rows){if(current.includes(r)){assert.notEqual(r.poster_visual_review.current_oid,r.historical_poster.oid);assert.match(r.poster_visual_review.current_sha256,/^[0-9a-f]{64}$/);}else{assert.equal(r.poster_visual_review.current_oid,r.historical_poster.oid);assert.equal(r.poster_visual_review.current_size,r.historical_poster.size);}const a=posterAttribution(r,c);assert(a.credit.includes('LemoLab')&&a.source.endsWith('/'+c+'/'+r.historical_poster.path)&&a.license==='https://creativecommons.org/licenses/by/4.0/');}
assert(posterAttribution(reg.get('memphis-diorama'),c).credit.includes('EianLu'));
assert(posterAttribution(reg.get('crayon-world'),c).credit.includes('2nd1st'));assert(posterAttribution(reg.get('crayon-world'),c).copyright.includes('2nd1st'));
// Valid JPEG marker fixture sized 1920×1080. Synthetic identity only, never promoted to a registry asset.
const jpeg=Buffer.from([255,216,255,192,0,11,8,4,56,7,128,1,1,17,0,255,217]);
const f={slug:'fixture',historical_poster:{oid:oid(jpeg),size:jpeg.length},poster_visual_review:{status:'local-display-eligible',comparison:'same-git-blob',current_oid:oid(jpeg),current_size:jpeg.length,historical_sha256:sha(jpeg),width:1920,height:1080}};
assert.deepEqual(verifiedPoster(f,jpeg),jpeg);const bad=Buffer.from(jpeg);bad[10]^=1;assert.throws(()=>verifiedPoster(f,bad),/identity mismatch/);assert.throws(()=>verifiedPoster({...f,poster_visual_review:{...f.poster_visual_review,status:'visual-hold'}},jpeg),/identity mismatch/);
let requests=0;
const test=createReviewedPosterAccess('/fixture',{read:async(root,sub)=>{requests++;assert(sub.every(r=>rows.includes(r)));return sub.map(()=>jpeg);},readUpdated:(_,subset)=>{assert([4,7].includes(subset.length));return subset.map(()=>jpeg);},thumbnail:()=>{throw Error('unverified bytes must never be resized');}});
assert.equal(test.get('art-deco'),null);const [a,b]=await Promise.all([test.prepare(),test.prepare()]);assert.equal(a.count,0);assert.deepEqual(a,b);assert.equal(requests,7);assert.equal(test.get('living-screencast'),null);
const d=createDiscoveryResources({root:process.cwd(),calibrationReader:()=>null});assert.throws(()=>d.resolve({turns:[],topics:[]},'style:art-deco'),/not exposed/);assert.equal(d.inventory({turns:[],topics:[]},[]).styles.filter(s=>s.poster_candidate).length,0);
const root=process.cwd(),arg=process.argv.indexOf('--actual-dir'),zipArg=process.argv.indexOf('--comparison-zip');
const hasArchive=fs.existsSync(path.join(root,'.myway-patch-backups','cinematic-foundation-v1','historical.git'));
const archive=path.join(root,'.myway-patch-backups','artistic-rights-v1',reg.registry.poster_visual_review.comparison_archive.filename);
const zip=zipArg>=0?process.argv[zipArg+1]:archive;
const remainingArg=process.argv.indexOf('--remaining-zip'),remainingZip=remainingArg>=0?process.argv[remainingArg+1]:path.join(root,'.myway-patch-backups','artistic-rights-v1',reg.registry.poster_visual_review.remaining_comparison_archive.filename);
const first=current.filter(r=>!r.poster_visual_review.comparison_archive_key),second=current.filter(r=>r.poster_visual_review.comparison_archive_key==='remaining_comparison_archive');
assert.equal(first.length,7);assert.equal(second.length,4);
const zipFor=sub=>sub[0].poster_visual_review.comparison_archive_key?remainingZip:zip;
if(arg>=0||hasArchive){
 const dir=arg>=0?process.argv[arg+1]:null;
 const options=dir?{read:(_,subset)=>subset.map(r=>fs.readFileSync(path.join(dir,r.slug+'.jpg'))),readUpdated:(_,subset)=>readCurrentComparison(fs.readFileSync(zipFor(subset)),subset)}:{};
 const access=createReviewedPosterAccess(root,options);
 const result=await access.prepare();assert.equal(result.count,49,'Exact original display preparation failed (check historical Git archive, both comparison ZIPs and sharp)');
 const expected=r=>r.poster_visual_review.current_sha256??r.poster_visual_review.historical_sha256;
 for(const r of rows){const image=access.get(r.slug);assert.equal(sha(image.bytes),expected(r));const thumb=Buffer.from(result.previews[r.slug].split(',')[1],'base64');assert(thumb.length<=32768);assert.equal(image.attribution.source,result.attributions[r.slug].source);const copy=access.get(r.slug);copy.bytes[0]^=1;assert.equal(sha(access.get(r.slug).bytes),expected(r));}
 const raw=fs.readFileSync(zip);const exact=readCurrentComparison(raw,first);assert.equal(exact.length,7);
 const modified=Buffer.from(raw);modified[100]^=1;assert.throws(()=>readCurrentComparison(modified,first),/identity mismatch/);
 assert.throws(()=>readCurrentComparison(raw,[historical[0]]),/Invalid current poster inventory/);
 assert.throws(()=>verifiedPoster({...first[0],poster_visual_review:{...first[0].poster_visual_review,current_sha256:'0'.repeat(64)}},exact[0]),/identity mismatch/);
 const raw2=fs.readFileSync(remainingZip);assert.equal(readCurrentComparison(raw2,second).length,4);assert.throws(()=>readCurrentComparison(raw2,first),/identity mismatch/);assert.throws(()=>readCurrentComparison(raw,[first[0],second[0]]),/Invalid current poster inventory/);
 const altered=Buffer.from(raw2);altered[100]^=1;assert.throws(()=>readCurrentComparison(altered,second),/identity mismatch/);
 const missingSecond=createReviewedPosterAccess(root,{...options,readUpdated:(_,sub)=>{if(sub[0].poster_visual_review.comparison_archive_key)throw Error('Missing second archive');return readCurrentComparison(raw,sub);}});assert.equal((await missingSecond.prepare()).count,45);
 const missingFirst=createReviewedPosterAccess(root,{...options,readUpdated:(_,sub)=>{if(!sub[0].poster_visual_review.comparison_archive_key)throw Error('Missing first archive');return readCurrentComparison(raw2,sub);}});assert.equal((await missingFirst.prepare()).count,42);
 const fallback=createReviewedPosterAccess(root,{...options,readUpdated:()=>{throw Error('Missing archive');}});
 assert.equal((await fallback.prepare()).count,38);for(const r of current)assert.equal(fallback.get(r.slug),null);
 console.log('PASS 49 actual 1920×1080 JPEG identities, bounded sharp thumbnails, exact updated archive, corrupt/missing archive fallback and exact isolated full-resolution display');
}else console.log('NOTE: exact poster archives unavailable in scratch baseline; synthetic runtime safeguards checked.');
const src=fs.readFileSync(new URL('./server.mjs',import.meta.url),'utf8');assert(src.includes('calibrationReader:slug=>calibrationAccess.get(slug)'));assert(src.includes("source_kind:'reviewed-original'"));assert(!src.includes('calibrationReader:slug=>reviewedPosterAccess'));
const bsrc=fs.readFileSync(new URL('../../creative-studio/artistic-production-service.mjs',import.meta.url),'utf8');assert(bsrc.includes("rightsDecision(a.slug,'original_poster_model_input').allowed"));assert(bsrc.includes("if(x.style_mode==='informed')throw Error"));
console.log('PASS 49 display-only candidates / 18 blocked, 17 visually held, no public/model/stream permission, exact local bytes, per-style fallback, single-flight memory cache, Discovery and legacy production separation. Paid calls: 0.');
