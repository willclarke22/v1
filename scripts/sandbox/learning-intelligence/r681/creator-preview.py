"""Bounded offline preview of native scene, not actual learner playback or evidence."""
import base64, hashlib, html, json, os, shutil, sys, time
from pathlib import Path

def main(jobfile):
    root=Path(jobfile).resolve().parent
    job=json.loads(Path(jobfile).read_text(encoding='utf-8'))
    deadline=time.monotonic()+min(115,job['deadline_seconds'])
    report={'html_sha256':job['html_sha256'],'status':'unavailable','sheets':[], 'samples':[], 'interactions':[], 'issues':[], 'simulated_only':True, 'timing':'Estimated duration, sampled progression with playing true; not final narration audio or full player.', 'network_attempts':0}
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
                for i,cue in enumerate(job['cues']):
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
                    report['interactions'].append({'action':a,'estimated_time':round(at,2),'host_time_held_by_preview':True,'scene_requested_hold':holding,'jpeg_changed':before!=after,'synthetic_events_excerpt':summary})
                if items:contact(items,'Simulated interaction before/after pairs, not proof of learner behavior or successful host hold.')
                if report['network_attempts']:raise RuntimeError('Network attempt blocked in isolated preview')
                report['status']='rendered'
            finally:browser.close()
    except Exception as exc:
        report['issues'].append(str(exc)[:600]);report['reason']=str(exc)[:350]
    # Do not produce an unbounded multimodal payload. Images stay local until validated by Node.
    if sum((root/s['file']).stat().st_size for s in report['sheets'])>750000:
        report['status']='unavailable';report['reason']='Preview image budget exceeded';report['sheets']=[]
    save()

if __name__=='__main__':main(sys.argv[1])
