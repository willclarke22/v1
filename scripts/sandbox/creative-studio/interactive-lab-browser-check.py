"""Actual browser integration check against isolated fixture routes, no API or learner storage."""
import json, pathlib, shutil, subprocess, sys, time, urllib.request, base64, html
from playwright.sync_api import sync_playwright
def wait_until(predicate,timeout=10000):
    deadline=time.monotonic()+timeout/1000
    while True:
        if predicate():return
        if time.monotonic()>=deadline:raise AssertionError('Timed out waiting for browser condition: '+getattr(predicate,'__name__','predicate'))
        time.sleep(.05)
def event_row(page):
    raw=page.locator('#events').inner_text().strip()
    # The initial display is not JSON. Wait for the asynchronous scene action.
    if raw in ('', 'No recorded actions.'):
        return None
    row=json.loads(raw)
    assert isinstance(row,dict), 'Expected an event object'
    return row

def wait_action_snapshot(page,kind,timeout=10000):
    deadline=time.monotonic()+timeout/1000
    while True:
        row=event_row(page)
        if row and row.get('type')=='scene_action' and (row.get('action') or {}).get('input')==kind and row.get('snapshot') is not None:
            return row
        if time.monotonic()>=deadline:
            raise AssertionError(f'Timed out waiting for {kind} action snapshot; last event={row!r}; mode={page.locator("#mode").inner_text()!r}; notice={page.locator("#notice").inner_text()!r}; count={page.locator("#count").inner_text()!r}')
        time.sleep(.05)
here=pathlib.Path(__file__).resolve().parent
proc=subprocess.Popen(['node',str(here/'interactive-lab-browser-server.mjs')],stdout=subprocess.PIPE,text=True)
try:
    origin=proc.stdout.readline().strip();assert origin.startswith('http://127.0.0.1:'),origin
    with sync_playwright() as pw:
        opts={'headless':True,'args':['--disable-dev-shm-usage']}
        if sys.platform.startswith('linux') and shutil.which('chromium'):opts.update(executable_path=shutil.which('chromium'));opts['args'].append('--no-sandbox')
        browser=pw.chromium.launch(**opts)
        try:
            ctx=browser.new_context(viewport={'width':1280,'height':900},service_workers='block',accept_downloads=True);blocked=[];errors=[]
            def route(r):
                if r.request.url.startswith(origin+'/') or r.request.url.startswith(('blob:','data:','about:')):r.continue_()
                else:blocked.append(r.request.url);r.abort()
            ctx.route('**/*',route);page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
            if '--in-memory' in sys.argv:
                # Only substitute the browser I/O seams; fetch the exact fixture route responses with Python.
                def get(p):return urllib.request.urlopen(origin+p,timeout=5).read()
                man=json.loads(get('/interactive-lab/manifest'))
                for cue in man['cues']:cue['audio']='data:audio/wav;base64,'+base64.b64encode(get(cue['audio'])).decode()
                frame=get('/interactive-lab/frame?channel='+'a'*32).decode();source=get('/interactive-lab.js').decode();runtime=get('/interactive-lab-runtime.mjs').decode();style=get('/interactive-lab.css').decode();markup=get('/interactive-lab').decode()
                old="import {createInteractiveClock,validateFixtureAction,validateFixtureSnapshot,acceptFrameMessage} from '/interactive-lab-runtime.mjs';";assert old in source;source=source.replace(old,runtime)
                old="const r=await fetch('/interactive-lab/manifest');if(!r.ok)throw Error('Manifest unavailable');manifest=await r.json();";assert old in source;source=source.replace(old,'manifest='+json.dumps(man)+';')
                old="scene.src='/interactive-lab/frame?channel='+channel;";assert old in source;source=source.replace(old,'scene.srcdoc='+json.dumps(frame).replace('</','<\\/')+".replaceAll('"+'a'*32+"',channel);")
                source=source.replace('export const ','const ').replace('export function ','function ')
                markup=markup.replace('<link rel="stylesheet" href="/interactive-lab.css">','<style>'+style+'</style>').replace('<script type="module" src="/interactive-lab.js"></script>','').replace('</body>','<script>'+source.replace('</script','<\\/script')+'</script></body>')
                page.set_content(markup)
            else:page.goto(origin+'/interactive-lab')
            page.locator('#play:enabled').wait_for(state='visible',timeout=12000)
            page.locator('#play').click();wait_until(lambda:page.locator('#audio').evaluate('(a)=>a.currentTime')>0.2);page.locator('#audio').evaluate('(a)=>a.playbackRate=4');wait_until(lambda:page.locator('#audio').evaluate('(a)=>a.currentTime')>1);page.locator('#play').click();t=float(page.locator('#seek').input_value());page.wait_for_timeout(250);assert abs(float(page.locator('#seek').input_value())-t)<.04;assert page.locator('#audio').evaluate('(a)=>a.paused && !a.ended');page.locator('#play').click();page.locator('#audio').evaluate('(a)=>a.playbackRate=4');wait_until(lambda:page.locator('#mode').inner_text()=='Exploration',timeout=15000)
            assert page.locator('#audio').evaluate('(a)=>a.ended && a.paused');hold=float(page.locator('#seek').input_value());world=float(page.locator('#world').inner_text().split()[0]);fr=page.frame_locator('#scene');mag=fr.locator('#magnet');pulse=fr.locator('#pulse');p0=pulse.get_attribute('cx');page.wait_for_timeout(400);assert abs(float(page.locator('#seek').input_value())-hold)<.02;assert float(page.locator('#world').inner_text().split()[0])>world+.15;assert pulse.get_attribute('cx')!=p0
            # The foreground coil is painted above the magnet. Decorative geometry must
            # not capture pointer input, including at the exact overlap.
            mag.scroll_into_view_if_needed();assert mag.get_attribute('aria-disabled')=='false'
            hit=mag.evaluate('''el=>{const b=el.getBoundingClientRect(),y=b.y+b.height/2;return [.2,.4,.5,.6,.8].map(f=>{const x=b.x+b.width*f,hit=document.elementFromPoint(x,y);return {fraction:f,tag:hit?.tagName??null,id:hit?.id??null,group:hit?.parentElement?.id??null,magnet:!!hit&&el.contains(hit)}})}''')
            assert all(h['magnet'] for h in hit),f'Magnet pointer hit-test failed: {hit!r}'
            b=mag.bounding_box();assert b and b['width']>20,b
            x=b['x']+b['width']/2;y=b['y']+b['height']/2;before=mag.get_attribute('transform')
            hosthit=page.locator('#scene').evaluate('(el,p)=>document.elementFromPoint(p.x,p.y)===el',{'x':x,'y':y});assert hosthit,f'Host overlay intercepts magnet: {b!r}'
            page.mouse.move(x,y);page.mouse.down();page.mouse.move(x-b['width']*.65,y,steps=7);page.mouse.up()
            assert before!=mag.get_attribute('transform'),f'Pointer drag did not move magnet; initial={before!r}; hit={hit!r}; bounds={b!r}'
            row=wait_action_snapshot(page,'pointer');assert row['type']=='scene_action' and row['action']['input']=='pointer' and not row['eligible_for_learner_evidence'];assert row['snapshot']['position']<.65 and before!=mag.get_attribute('transform');assert abs(row['snapshot']['narrativeTime']-hold)<.08
            page.wait_for_timeout(100);mag.press('ArrowRight');keyrow=wait_action_snapshot(page,'keyboard');assert not keyrow['eligible_for_learner_evidence'];position=int(mag.get_attribute('aria-valuenow'));fr.locator('#sceneContinue').click();wait_until(lambda:page.locator('#mode').inner_text()=='Cinematic playback');assert abs(int(mag.get_attribute('aria-valuenow'))-position)<5;page.locator('#audio').evaluate('(a)=>a.playbackRate=4');wait_until(lambda:page.locator('#mode').inner_text()=='Complete',timeout=15000)
            with page.expect_download() as dl:page.locator('#export').click()
            trace=json.loads(pathlib.Path(dl.value.path()).read_text());assert trace['learner_evidence'] is False and all(not e['eligible_for_learner_evidence'] for e in trace['events']);assert len([e for e in trace['events'] if e['type']=='scene_action'])==2
            page.locator('#reset').click();wait_until(lambda:page.locator('#mode').inner_text()=='Paused');assert float(page.locator('#seek').input_value())==0;page.wait_for_timeout(100);assert int(mag.get_attribute('aria-valuenow'))==5;assert page.locator('#epoch').inner_text()=='2'
            assert not errors,errors;assert not blocked,blocked;print('PASS real Chromium: narrated playback, immediate manual pause, hold after audio completion, live world clock, trusted pointer drag and keyboard, evidence snapshots, seamless resume, completion, trace export and canonical reset. No external requests.')
        finally:browser.close()
finally:proc.terminate();proc.wait(timeout=10)
