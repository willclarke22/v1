"""Bounded offline preview of native scene, not actual learner playback or evidence."""
import base64, hashlib, html, json, os, shutil, sys, time
from pathlib import Path

def creative_plan(cues):
    # Preserve every cue and allocate extra samples to the longest under-sampled intervals.
    counts=[3]*len(cues)
    while sum(counts)+2<=96:
        eligible=[i for i,n in enumerate(counts) if n<7 and cues[i]['duration']/(n-1)>2.0]
        if not eligible: break
        i=max(eligible,key=lambda i:(cues[i]['duration']/(counts[i]-1),-i))
        counts[i]+=2
    return [[round(.03+.94*j/(n-1),6) for j in range(n)] for n in counts]

def creative_delta(before,after):
    from PIL import Image, ImageChops, ImageStat
    from io import BytesIO
    def small(b): return Image.open(BytesIO(b)).convert('RGB').resize((160,90),Image.Resampling.BOX)
    diff=ImageChops.difference(small(before),small(after))
    mean=sum(ImageStat.Stat(diff).mean)/3/255
    # max channel avoids missing single-channel motion. Threshold filters compression noise.
    channels=diff.split();peak=ImageChops.lighter(ImageChops.lighter(channels[0],channels[1]),channels[2]);frac=sum(peak.histogram()[13:])/(160*90)
    return {'mean_abs_rgb_fraction':round(mean,5),'changed_pixel_fraction':round(frac,5),'low_change_hint':mean<.005 and frac<.015}

def main(jobfile):
    root=Path(jobfile).resolve().parent
    job=json.loads(Path(jobfile).read_text(encoding='utf-8'))
    creative=job.get('profile')=='creative-v1'
    deadline=time.monotonic()+min(115,job['deadline_seconds'])
    report={'html_sha256':job['html_sha256'],'status':'unavailable','sheets':[], 'samples':[], 'interactions':[], 'issues':[], 'simulated_only':True, 'timing':'Estimated duration, sampled progression with playing true; not final narration audio or full player.', 'network_attempts':0}
    if creative:
        report.update(profile='creative-v1',coverage={'planned_samples':sum(map(len,creative_plan(job['cues']))),'captured_samples':0,'complete':False},cue_development=[],metric_note='Downsampled JPEG pixel differences are descriptive between sampled frames only; low change is not a quality judgment. Changes can reflect text, camera, or rendering noise; motion between samples can be missed. Estimated narration, not generated audio.')
    def save():
        (root/'report.json').write_text(json.dumps(report,ensure_ascii=True),encoding='utf-8')
    def check():
        if time.monotonic()>deadline: raise TimeoutError('Preview deadline exceeded')
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            args=['--disable-dev-shm-usage']
            launch={'headless':True,'args':args,'timeout':15000}
            if sys.platform.startswith('linux') and shutil.which('chromium'):
                launch.update(executable_path=shutil.which('chromium'),args=args+['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
            browser=pw.chromium.launch(**launch)
            try:
                ctx=browser.new_context(viewport={'width':960,'height':540},device_scale_factor=1,offline=True,service_workers='block',accept_downloads=False)
                def block(route):
                    report['network_attempts']+=1
                    route.abort()
                ctx.route('**/*',block)
                page=ctx.new_page();page.set_default_timeout(3500)
                sheet=ctx.new_page();sheet.set_default_timeout(5000)
                frame=(root/'frame.html').read_text(encoding='utf-8')
                parent='''<!doctype html><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden;background:#091320}iframe{display:block;width:960px;height:540px;border:0}</style><script>window.events=[];addEventListener('message',e=>{if(e.source===document.querySelector('iframe')?.contentWindow&&e.data?.channel===window.channel){events.push(e.data);if(events.length>100)events.shift()}})</script>'''
                parent+='<script>window.channel='+json.dumps(job['channel'])+'</script><iframe sandbox="allow-scripts" srcdoc="'+html.escape(frame,quote=True)+'"></iframe>'
                report['status']='scene_failed'
                page.set_content(parent,wait_until='domcontentloaded',timeout=7000)
                page.wait_for_function('events.some(e=>e.kind==="ready"||e.kind==="error")',timeout=7000)
                def errors():
                    e=page.evaluate('events.filter(e=>e.kind==="error").map(e=>String(e.details?.message??"scene error").slice(0,300))')
                    if e: raise RuntimeError('; '.join(e)[:500])
                errors()
                starts={};t=0
                for cue in job['cues']:
                    starts[cue['id']]=t;t+=cue['duration']
                seq=0
                def render(cue,p,playing=False,holding=False,clear=True):
                    nonlocal seq
                    check();seq+=1;time_at=starts[cue['id']]+p*cue['duration']
                    data={'channel':job['channel'],'kind':'render','details':{'cueId':cue['id'],'progress':p,'time':time_at,'playing':playing,'exploration':{'epoch':seq,'allowed':True,'holding':holding}}}
                    page.evaluate('x=>{if(x.clear)events=[];document.querySelector("iframe").contentWindow.postMessage(x.data,"*")}',{'clear':clear,'data':data})
                    page.wait_for_function('x=>events.some(e=>e.kind==="error"||(e.kind==="render_ack"&&e.details.cueId===x.cue&&Math.abs(e.details.time-x.t)<.0001))',arg={'cue':cue['id'],'t':time_at},timeout=4000)
                    errors();page.wait_for_timeout(70)
                    return time_at
                def screenshot():
                    check();return page.screenshot(type='jpeg',quality=67,timeout=4000)
                def contact(items,caption):
                    check();idx=len(report['sheets'])+1
                    cells=''.join('<div><img src="data:image/jpeg;base64,'+base64.b64encode(b).decode()+'"><span>'+html.escape(label)+'</span></div>' for label,b in items)
                    sheet.set_viewport_size({'width':990,'height':max(220,216*((len(items)+2)//3)+14)})
                    sheet.set_content('<!doctype html><meta charset="utf-8"><style>body{margin:6px;background:#101522;color:white;font:13px Arial;display:grid;grid-template-columns:repeat(3,320px);gap:7px}img{width:320px;height:180px;display:block}span{display:block;padding:4px;overflow:hidden;white-space:nowrap}div{background:#252c3b}</style>'+cells,wait_until='load',timeout=5000)
                    b=sheet.screenshot(type='jpeg',quality=66,timeout=5000);name=f'sheet-{idx}.jpg';(root/name).write_bytes(b)
                    report['sheets'].append({'file':name,'sha256':hashlib.sha256(b).hexdigest(),'caption':caption})
                items=[]
                if creative:
                    plan=creative_plan(job['cues']);prev_global=None;prev_global_at=None
                    for i,cue in enumerate(job['cues']):
                        prev=None;prev_at=None;intervals=[]
                        for p in plan[i]:
                            at=render(cue,p,playing=True);b=screenshot();label=f'{i+1:02d} {cue["id"][:22]} · {p:.0%} · {at:.1f}s';items.append((label,b))
                            sample={'cue_id':cue['id'],'progress':p,'estimated_time':round(at,2),'sha256':hashlib.sha256(b).hexdigest()}
                            if prev is not None:
                                delta=creative_delta(prev,b);sample['from_previous_within_cue']=delta;intervals.append((prev_at,at,delta['low_change_hint']))
                            elif prev_global is not None:
                                sample['from_previous_cue']=creative_delta(prev_global,b)
                            report['samples'].append(sample);prev=b;prev_at=at;prev_global=b;prev_global_at=at
                            report['coverage']['captured_samples']+=1
                            if len(items)==20:
                                contact(items,f'Enhanced chronological samples {len(report["samples"])-19}–{len(report["samples"])}; cue and estimated time on each frame.');items=[]
                        spans=[]
                        for a,z,low in intervals:
                            if low:
                                if spans and abs(spans[-1][1]-a)<.001:spans[-1][1]=z
                                else:spans.append([a,z])
                        report['cue_development'].append({'cue_id':cue['id'],'estimated_start':round(starts[cue['id']],2),'estimated_duration':round(cue['duration'],2),'sample_count':len(plan[i]),'low_change_sample_spans':[{'start':round(a,2),'end':round(z,2)} for a,z in spans]})
                    if items:contact(items,f'Enhanced chronological samples {len(report["samples"])-len(items)+1}–{len(report["samples"])}; cue and estimated time on each frame.');items=[]
                    report['coverage']['complete']=True
                for i,cue in enumerate([] if creative else job['cues']):
                    for p in (.03,.50,.97):
                        at=render(cue,p,playing=True);b=screenshot();label=f'{i+1:02d} {cue["id"][:22]} · {p:.0%} · {at:.1f}s';items.append((label,b))
                        report['samples'].append({'cue_id':cue['id'],'progress':p,'estimated_time':round(at,2),'sha256':hashlib.sha256(b).hexdigest()})
                    if (i+1)%6==0 or i==len(job['cues'])-1:
                        contact(items,f'Chronological cue frames {i+2-len(items)//3}–{i+1}: early, middle, late.');items=[]
                # Replay from a fresh scene before gesture tests. Test a paused instructional time; no real learner evidence.
                if job['actions']:
                    page.set_content(parent,wait_until='domcontentloaded',timeout=7000)
                    page.wait_for_function('events.some(e=>e.kind==="ready"||e.kind==="error")',timeout=7000);errors()
                items=[]
                for i,a in enumerate(job['actions']):
                    cue=next(c for c in job['cues'] if c['id']==a['cue_id']);at=render(cue,a['progress'],playing=True);events=page.evaluate('events.filter(e=>e.kind==="exploration_control").map(e=>e.details)');holding=any(e.get('command')=='hold' for e in events)
                    render(cue,a['progress'],holding=holding);before=screenshot();page.evaluate('events=[]')
                    x,y=a['x']*959,a['y']*539;page.mouse.move(x,y)
                    if a['gesture']=='click':page.mouse.click(x,y)
                    else:
                        page.mouse.down();page.mouse.move(a['end_x']*959,a['end_y']*539,steps=12);page.mouse.up()
                    page.wait_for_timeout(180);errors();after=screenshot();observed=page.evaluate('events.filter(e=>["action","exploration_control"].includes(e.kind)).slice(0,8)')
                    # Keep bounded synthetic reports; any instructions in them are untrusted scene data.
                    summary=json.dumps(observed,ensure_ascii=True)[:3000]
                    items.extend([(f'Test {i+1} before · {a["cue_id"][:22]}',before),(f'Test {i+1} after · {a["gesture"]}',after)])
                    report['interactions'].append({'action':a,'estimated_time':round(at,2),'host_time_held_by_preview':True,'scene_requested_hold':holding,'jpeg_changed':before!=after,'synthetic_events_excerpt':summary,**({'pixel_change':creative_delta(before,after)} if creative else {})})
                if items:contact(items,'Simulated interaction before/after pairs, not proof of learner behavior or successful host hold.')
                if report['network_attempts']:raise RuntimeError('Network attempt blocked in isolated preview')
                report['status']='rendered'
            finally:browser.close()
    except Exception as exc:
        report['issues'].append(str(exc)[:600]);report['reason']=str(exc)[:350]
    # Do not produce an unbounded multimodal payload. Images stay local until validated by Node.
    if creative and report['sheets']:
        # Same provider byte budget as standard inspection. Re-encode only if required;
        # contact-sheet hashes bind exact transmitted bytes, not the original full-size frames.
        from PIL import Image
        from io import BytesIO
        originals=[(root/s['file']).read_bytes() for s in report['sheets']]
        for quality in (56,44,32,24):
            if sum((root/s['file']).stat().st_size for s in report['sheets'])<=750000:break
            for sheet,raw in zip(report['sheets'],originals):
                buf=BytesIO();Image.open(BytesIO(raw)).convert('RGB').save(buf,format='JPEG',quality=quality,optimize=True);b=buf.getvalue();(root/sheet['file']).write_bytes(b);sheet['sha256']=hashlib.sha256(b).hexdigest()
            report['contact_sheet_quality']=quality
    if sum((root/s['file']).stat().st_size for s in report['sheets'])>750000:
        report['status']='unavailable';report['reason']='Preview image budget exceeded';report['sheets']=[]
    save()

if __name__=='__main__':main(sys.argv[1])
