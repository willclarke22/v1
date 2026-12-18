"""Offline Chromium qualification of the actual Learning Space player and its
server responses. Parent is a minimal fixture at the real allowed origin.
Only fixture HTTP is allowed; no provider or existing learner store is accessed.
"""
import json, pathlib, shutil, sys, time, urllib.request, urllib.error, urllib.parse, zipfile, hashlib
from playwright.sync_api import sync_playwright
base, prefix, chapter, digest = sys.argv[1:5]
assert urllib.parse.urlparse(base).hostname == '127.0.0.1'
parent = 'http://127.0.0.1:3001'
memory = '--in-memory' in sys.argv
evidence = '--evidence' in sys.argv
handoff = '--handoff' in sys.argv
cue_end = float(sys.argv[sys.argv.index('--cue-end')+1]) if '--cue-end' in sys.argv else 15.0
assert cue_end > .2
assert not handoff or evidence
url = base + prefix + '/player?warm=1'
markup = ('<!doctype html><link rel="icon" href="data:,"><iframe id="player" allow="autoplay" src="'+url+'" '
          'style="width:1100px;height:720px;border:0"></iframe><script>'
          'window.messages=[];window.addEventListener("message",e=>{if(e.origin==='+json.dumps(base)+'&&e.source===document.querySelector("iframe").contentWindow)messages.push(e.data)});'
          'window.ack=(id,accepted)=>document.querySelector("iframe").contentWindow.postMessage({kind:"myway-replay-followup-ack",release:"R6.9.2A",request_id:id,accepted},'+json.dumps(base)+');'
          'window.command=k=>document.querySelector("iframe").contentWindow.postMessage({kind:k,release:"R6.9.2A"},'+json.dumps(base)+');</script>')
with sync_playwright() as pw:
    opts={'headless':True,'args':['--disable-dev-shm-usage']}
    if sys.platform.startswith('linux') and shutil.which('chromium'):
        opts.update(executable_path=shutil.which('chromium'));opts['args'].append('--no-sandbox')
    browser=pw.chromium.launch(**opts)
    try:
        context=browser.new_context(viewport={'width':1280,'height':900},service_workers='block',accept_downloads=True)
        blocked=[];errors=[];seen=[];reported=[]
        def route(r):
            u=r.request.url
            if u==parent+'/fixture':r.fulfill(status=200,content_type='text/html',body=markup);return
            if evidence and u==base+prefix+'/journey-export' and r.request.method=='POST':
                raw=r.request.post_data;headers={k:v for k,v in r.request.headers.items() if k.lower() in ['origin','sec-fetch-site','content-type','x-myway-artistic-token']}
                try:
                    with urllib.request.urlopen(urllib.request.Request(u,data=raw.encode(),headers=headers,method='POST'),timeout=30) as response:
                        result=response.read();status=response.status;video_headers={k:response.headers[k] for k in ('x-myway-replay-count','x-myway-replay-eligible') if k in response.headers}
                except urllib.error.HTTPError as e:result=e.read();status=e.code;video_headers={}
                r.fulfill(status=status,content_type='application/zip' if status==200 else 'application/json',headers=video_headers,body=result);return
            if evidence and u==base+prefix+'/artistic-evidence' and r.request.method=='POST':
                raw=r.request.post_data;headers={k:v for k,v in r.request.headers.items() if k.lower() in ['origin','sec-fetch-site','content-type','x-myway-artistic-token']}
                try:
                    with urllib.request.urlopen(urllib.request.Request(u,data=raw.encode(),headers=headers,method='POST'),timeout=20) as response:
                        result=response.read();status=response.status
                except urllib.error.HTTPError as e:result=e.read();status=e.code
                reported.append((json.loads(raw),status));r.fulfill(status=status,content_type='application/json',body=result);return
            if not u.startswith(base+'/') or r.request.method!='GET':blocked.append(u);r.abort();return
            # Preserve all server resource bytes and response CSP. Proxy only fixture HTTP
            # to avoid browser environments which disallow direct loopback connections.
            headers={k:v for k,v in r.request.headers.items() if k.lower() in ['range','origin','sec-fetch-site']}
            try:
                with urllib.request.urlopen(urllib.request.Request(u,headers=headers),timeout=20) as resp:
                    status=resp.status;body=resp.read();h=dict(resp.headers.items())
            except urllib.error.HTTPError as e:status=e.code;body=e.read();h=dict(e.headers.items())
            h={k:v for k,v in h.items() if k.lower() not in ['transfer-encoding','connection','content-length']};seen.append((u,status));r.fulfill(status=status,headers=h,body=body)
        context.route('**/*',route);page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
        if memory:
            def read(path):
                with urllib.request.urlopen(base+path,timeout=20) as response:return response.read().decode('utf-8')
            selection=json.loads(read(prefix+'/artistic-selection'));assert selection['id']==chapter
            data=json.loads(read(prefix+'/artistic/'+chapter+'/play'));frame=read(data['frame']);html=read(prefix+'/player?warm=1');css=read('/artistic-player.css');source=read('/experience-player.js')
            source=source.replace("import {createPendingEvidenceOutbox} from '/pending-evidence-outbox.mjs';",read('/pending-evidence-outbox.mjs')).replace("import {createInteractiveClock,acceptFrameMessage} from '/interactive-lab-runtime.mjs';",read('/interactive-lab-runtime.mjs')).replace("import {experienceCues,validateExperienceAction,validateExperienceSnapshot} from '/experience-contract.mjs';",read('/experience-contract.mjs')).replace('export const ','const ').replace('export function ','function ')
            # Test-only transport seam. Retain the real player, frame code, clocks and input handling.
            start=source.index('const learning=');end=source.index('const parentOrigins=',start)
            source=source[:start]+"const learning=[null,"+json.dumps(prefix.split('/')[-1])+",null],params=new URLSearchParams('warm=1'),warm=true;\n"+source[end:]
            start=source.index('function notify(');end=source.index('const $=id=>',start)
            source=source[:start]+"window.messages=[];window.ack=(id,accepted)=>window.dispatchEvent(new MessageEvent('message',{source:window,origin:'http://127.0.0.1:3001',data:{kind:'myway-replay-followup-ack',release:'R6.9.2A',request_id:id,accepted}}));function notify(kind,details={}){messages.push({kind,...details});}window.command=k=>window.dispatchEvent(new MessageEvent('message',{source:window,origin:'http://127.0.0.1:3001',data:{kind:k,release:'R6.9.2A'}}));\n"+source[end:]
            if handoff:source=source.replace('||parent===window)return;', ')return;').replace('&&parent!==window&&$(\'artisticFollowup\')','&&$(\'artisticFollowup\')')
            start=source.index('let id=params.get');end=source.index('if(!data.interactive)',start)
            source=source[:start]+'const id='+json.dumps(chapter)+';const data='+json.dumps(data)+';'+source[end:]
            source=source.replace('scene.src=data.frame;', 'scene.srcdoc='+json.dumps(frame).replace('</','<\\/')+';')

            if evidence:
                assert data.get('recording')
                def fixture_submit(token,raw):
                    headers={'origin':base,'content-type':'application/json','x-myway-artistic-token':token,'sec-fetch-site':'same-origin'}
                    try:
                        with urllib.request.urlopen(urllib.request.Request(base+prefix+'/artistic-evidence',data=raw.encode(),headers=headers,method='POST'),timeout=20) as response:
                            result=response.read().decode();status=response.status
                    except urllib.error.HTTPError as e:result=e.read().decode();status=e.code
                    reported.append((json.loads(raw),status));return {'status':status,'body':result}
                page.expose_function('fixtureSubmitEvidence',fixture_submit)
                source=source.replace("await fetch(scopePath+'/artistic-evidence',{method:'POST',headers:{'content-type':'application/json','x-myway-artistic-token':recording.token},body:JSON.stringify(item)})", "await window.fixtureSubmitEvidence(recording.token,JSON.stringify(item)).then(r=>new Response(r.body,{status:r.status}))")
            html=html.replace('<link rel="stylesheet" href="/artistic-player.css">','<style>'+css+'</style>').replace('<script type="module" src="/experience-player.js"></script>','').replace('</body>','<script>'+source.replace('</script','<\\/script')+'</script></body>')
            page.set_content(html);player=page
        else:
            page.goto(parent+'/fixture',wait_until='domcontentloaded');player=page.frame_locator('#player')
        page.wait_for_function('(d)=>messages.some(m=>m.kind==="myway-replay-ready"&&m.artifactId===d.id&&m.artifactHash===d.hash)',arg={'id':chapter,'hash':digest},timeout=18000)
        assert player.locator('#play').is_disabled();assert float(player.locator('#seek').input_value())==0
        page.wait_for_timeout(250);assert float(player.locator('#world').text_content().split()[0])==0
        if evidence:assert player.locator('#lost').is_disabled() and not reported
        if handoff:assert player.locator('#artisticFollowup button[type=submit]').is_disabled()
        page.evaluate('command("myway-replay-activate")');player.locator('#play:enabled').wait_for(timeout=5000)
        def wait(fn,timeout=8000):
            until=time.monotonic()+timeout/1000
            while not fn():
                if time.monotonic()>until:raise AssertionError('Timed out: '+player.locator('#mode').inner_text()+' / '+player.locator('#notice').inner_text())
                time.sleep(.04)
        wait(lambda:float(player.locator('#seek').input_value())>.1)
        page.evaluate('command("myway-replay-deactivate")');wait(lambda:player.locator('#mode').inner_text()=='Paused');assert player.locator('#play').is_disabled();t=float(player.locator('#seek').input_value());page.wait_for_timeout(200);assert abs(float(player.locator('#seek').input_value())-t)<.02
        page.evaluate('command("myway-replay-activate")');player.locator('#play:enabled').wait_for(timeout=5000)
        player.locator('#seek').evaluate('(e,t)=>{e.value=String(t);e.dispatchEvent(new Event("input",{bubbles:true}))}',cue_end-.2)
        player.locator('#play').click();wait(lambda:player.locator('#mode').inner_text()=='Exploration');hold=float(player.locator('#seek').input_value());world=float(player.locator('#world').text_content().split()[0]);page.wait_for_timeout(250);assert abs(float(player.locator('#seek').input_value())-hold)<.02 and float(player.locator('#world').text_content().split()[0])>world+.1
        obj=player.frame_locator('#scene').locator('#thing');b=obj.bounding_box();x=b['x']+b['width']/2;y=b['y']+b['height']/2
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+b['width'],y,steps=7);page.mouse.up()
        def snap():
            raw=player.locator('#events').text_content();return json.loads(raw).get('snapshot') if raw.startswith('{') else None
        wait(lambda:snap() is not None);assert snap()['pos']>.3
        if evidence:
            wait(lambda:any(e['type']=='scene_action' and status==200 for e,status in reported))
            player.locator('#lost').click();player.locator('#feedbackNote').fill('Browser fixture: unclear direction.');player.locator('#feedbackSave').click()
            wait(lambda:any(e['type']=='feedback' and status==200 for e,status in reported));f=next(e for e,status in reported if e['type']=='feedback')
            assert f['details']['note']=='Browser fixture: unclear direction.' and f['phase']=='exploring' and abs(f['time']-hold)<.02
            assert any(e['type']=='cue_presented' for e,status in reported) and all(status==200 for e,status in reported)
            if handoff:
                form=player.locator('#artisticFollowup');send=form.locator('button[type=submit]');send.wait_for();wait(lambda:send.is_enabled())
                player.locator('#followupText').fill('Please show the relationship differently at this moment.');send.click()
                def requests():return page.evaluate('messages.filter(m=>m.kind==="myway-replay-followup")')
                wait(lambda:len(requests())==1);first=requests()[0]['request'];assert send.is_disabled();page.evaluate('(id)=>window.ack(id,true)','00000000-0000-4000-8000-000000000000');assert send.is_disabled();assert first['anchor']['feedback_client_event_id']==f['client_event_id'] and first['anchor']['artifact_sha256']==digest and first['anchor']['visit_id']==f['visit_id']
                page.evaluate('(id)=>window.ack(id,false)',first['request_id']);wait(lambda:send.is_enabled());assert player.locator('#followupText').input_value()==first['text'];send.click();wait(lambda:len(requests())==2);second=requests()[1]['request'];assert first['request_id']!=second['request_id'];page.evaluate('(id)=>window.ack(id,true)',second['request_id']);wait(lambda:player.locator('#followupText').input_value()=='');assert send.is_disabled();pathlib.Path(sys.argv[sys.argv.index('--handoff')+1]).write_text(json.dumps(second),encoding='utf-8');print('PASS actual player form, saved-cue gate, exact marked anchor, one in-flight handoff, rejected then accepted acknowledgement; fixture parent.')
            print('PASS live player captures evidence only after activation, actual drag/snapshot and explicit feedback at held cue; fixture POST acknowledgements.')
        player.locator('#play').click();wait(lambda:player.locator('#mode').inner_text()=='Cinematic playback');assert float(obj.evaluate('e=>parseFloat(e.style.left)'))>30
        player.locator('.diagnostics summary').click()
        if evidence and not memory:
            player.locator('#journeyExport').click()
            with page.expect_download(timeout=30000) as unified:player.locator('#journeyExportConfirm').click()
            with zipfile.ZipFile(unified.value.path()) as archive:
                index=json.loads(archive.read('MANIFEST.json'));assert index['schema']=='myway-unified-journey-evidence-v1' and index['selected']['root']==chapter
                assert index['actual_visit_video']=='not captured' and index['canonical_video']['included']>=1;assert any(f['path'].endswith('.mp4') and f['path'].startswith('media/') for f in index['files']);assert all(hashlib.sha256(archive.read(f['path'])).hexdigest()==f['sha256'] for f in index['files'])
                trace=json.loads(archive.read('runtime/browser-diagnostics.json'))['browser_trace'];assert trace['artifact_sha256']==digest and trace['eligible_for_learner_evidence'] is False
                assert any(e['type']=='scene_action' for e in trace['events'])
            assert 'Downloaded evidence with' in player.locator('#journeyExportStatus').inner_text()
            print('PASS actual cinematic player one-button ZIP download with consent, saved project, replay entry and local interaction trace.')
        with page.expect_download() as dl:player.locator('#export').click()
        trace=json.loads(pathlib.Path(dl.value.path()).read_text());assert trace['learner_evidence'] is False and all(not e['eligible_for_learner_evidence'] for e in trace['events']);assert trace['manifest']['id']==chapter and trace['manifest']['artifact_sha256']==digest;assert any(e.get('snapshot') for e in trace['events']);player.locator('#reset').click();wait(lambda:float(obj.evaluate('e=>parseFloat(e.style.left)'))==20)
        assert not blocked and not errors,(blocked,errors,seen)
        print('PASS Chromium: warm/activate/deactivate, scene interaction/hold/resume, trace export, reset and no external requests. '+('In-memory HTTP and parent transport seam; real origin/CSP not exercised.' if memory else 'Actual scoped HTTP bytes and CSP, genuine parent message transport.'))
    finally:browser.close()
