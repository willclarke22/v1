"""Offline browser regression using the exact failed generated fragment. No model calls."""
import argparse, html, json, pathlib, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent

def run(dest):
    dest.mkdir(parents=True,exist_ok=True)
    fixture=json.loads((HERE/'recovery-fixture.json').read_text(encoding='utf-8'))
    code="""import fs from 'node:fs';import {workerFrame as old} from '../r65b2/automatic.mjs';import {workerFrame as fixed} from './automatic.mjs';const f=JSON.parse(fs.readFileSync('recovery-fixture.json','utf8'));const a={id:'recovery',delivery:'visual',html_fragment:f.html_fragment};const channel='a'.repeat(32);const simple=h=>({...a,html_fragment:h});const security={form:'<form></form>',handler:'<div onclick="alert(1)"></div>',wrongTag:'<div for="reason"></div>',badRows:'<textarea rows="99999"></textarea>',resource:'<textarea style="background:url(https://example.com/x)"></textarea>'};const denied=Object.fromEntries(Object.entries(security).map(([k,v])=>[k,fixed(simple(v+'<script>window.mywayRender=()=>{};</script>'),channel)]));console.log(JSON.stringify({old:old(a,channel),fixed:fixed(a,channel),denied}));"""
    frames=json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=HERE,encoding='utf-8'))
    report={'fixture_sha256':fixture['sha256'],'paid_calls':0,'cloud_writes':0,'checks':{},'blocked_network_attempts':[]}
    with sync_playwright() as p:
        args=['--disable-dev-shm-usage'];opts={'headless':True,'args':args}
        if sys.platform.startswith('linux') and shutil.which('chromium'):opts.update(executable_path=shutil.which('chromium'),args=args+['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        browser=p.chromium.launch(**opts)
        ctx=browser.new_context(viewport={'width':1100,'height':700},offline=True,service_workers='block')
        ctx.route('**/*',lambda r:(report['blocked_network_attempts'].append(r.request.url[:160]),r.abort()))
        def open_frame(spec):
            page=ctx.new_page();csp=spec['csp'].replace('; sandbox allow-scripts','');frame=spec['html'].replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="'+html.escape(csp,quote=True)+'">',1)
            page.set_content('<script>window.events=[];addEventListener("message",e=>{if(e.source===document.querySelector("iframe")?.contentWindow)events.push(e.data)})</script><iframe style="width:960px;height:540px;border:0" sandbox="allow-scripts" srcdoc="'+html.escape(frame,quote=True)+'"></iframe>')
            page.wait_for_function('events.some(e=>e.kind==="ready"||e.kind==="error")',timeout=10000)
            return page
        def err(page):return page.evaluate('events.find(e=>e.kind==="error")?.details?.message??null')
        def clear(page):page.evaluate('events=[]')
        def request(page,kind,details,expected):
            clear(page);page.evaluate('x=>document.querySelector("iframe").contentWindow.postMessage({channel:"a".repeat(32),kind:x.kind,details:x.details},"*")',{'kind':kind,'details':details});page.wait_for_function('x=>events.some(e=>e.kind===x||e.kind==="error")',arg=expected,timeout=10000);assert not err(page),err(page);return page.evaluate('x=>events.find(e=>e.kind===x)',expected)
        try:
            old=open_frame(frames['old']);assert err(old)=='Unsupported scene attribute: for',err(old);report['checks']['original_failure_reproduced']=err(old);old.close()
            page=open_frame(frames['fixed']);assert not err(page),err(page);report['checks']['fixed_ready']=True
            loc=page.frame_locator('iframe');canvas=loc.locator('canvas')
            def render(cue,t,progress=.5):
                ack=request(page,'render',{'cueId':cue,'time':t,'progress':progress,'playing':False},'render_ack');assert ack['details']['cueId']==cue and ack['details']['time']==t;page.wait_for_timeout(90);return canvas.screenshot()
            images={}
            for i,cue in enumerate(fixture['cue_ids']):
                images[cue]=render(cue,i*10+5);(dest/(cue+'.png')).write_bytes(images[cue])
            assert len(set(images.values()))>=3
            assert render('welcome',5)==images['welcome'];report['checks']['all_cues_and_backward_seek']=fixture['cue_ids']
            baseline=render('current',25);clear(page);loc.locator('#toggle').click();page.wait_for_function('events.some(e=>e.kind==="action"&&e.details.details.action==="toggle_current")||events.some(e=>e.kind==="error")',timeout=10000);assert not err(page),err(page);page.wait_for_timeout(90);assert canvas.screenshot()!=baseline
            snap=request(page,'snapshot',{'request':'current'},'snapshot')['details']['state'];assert snap['current_on'] is True
            clear(page);loc.locator('#reverse').click();page.wait_for_function('events.some(e=>e.kind==="action"&&e.details.details.action==="reverse_current")||events.some(e=>e.kind==="error")',timeout=10000);assert not err(page),err(page);assert request(page,'snapshot',{'request':'reverse'},'snapshot')['details']['state']['current_direction']==-1;report['checks']['current_toggle_and_reverse']=True
            render('check',95);loc.locator('label[for=reason]').click();assert loc.locator('#reason').evaluate('(el)=>el===el.ownerDocument.activeElement');loc.locator('#choiceB').click();loc.locator('#reason').fill('Moving liquid conducts electricity.');page.wait_for_timeout(150);clear(page);loc.locator('#submit').click();page.wait_for_function('events.some(e=>e.kind==="action"&&e.details.type==="probe_submit")||events.some(e=>e.kind==="error")',timeout=10000);assert not err(page),err(page);submit=page.evaluate('events.find(e=>e.kind==="action"&&e.details.type==="probe_submit").details.details');assert submit['reasoning']=='Moving liquid conducts electricity.' and submit['independent'] is False and submit['choice']=='B';assert request(page,'snapshot',{'request':'answer'},'snapshot')['details']['state']['reasoning']==submit['reasoning'];report['checks']['label_focus_typed_answer_and_snapshot']=True;page.close()
            for name,spec in frames['denied'].items():
                bad=open_frame(spec);assert err(bad),name;report['checks']['rejected_'+name]=err(bad);bad.close()
            assert not report['blocked_network_attempts'],report['blocked_network_attempts'];report['status']='passed'
        finally:
            ctx.close();browser.close();(dest/'recovery-check.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report,indent=2));return 0
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--output',required=True);sys.exit(run(pathlib.Path(ap.parse_args().output).resolve()))
