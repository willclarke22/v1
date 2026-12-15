"""Qualification of actual generated player and native frame; fixture only, no provider or persistence.
HTTP resources fulfilled by the test, including the production CSP, not by a running Studio.
"""
import sys,json,pathlib,subprocess,tempfile,time,shutil,base64
from playwright.sync_api import sync_playwright
here=pathlib.Path(__file__).resolve().parent
with tempfile.TemporaryDirectory(prefix='myway-experience-browser-') as td:
 root=pathlib.Path(td);subprocess.run(['node',str(here/'experience-selftest.mjs'),'--browser-fixture',td],check=True,timeout=30)
 subprocess.run([sys.executable,'-I',str(here/'experience-inspect.py'),td],check=True,timeout=90)
 job=json.loads((root/'job.json').read_text());tl=job['timeline'];tl['duration']=4;tl['narration'][0].update(start=0,end=2);tl['narration'][1].update(start=2,end=4);id='film-'+'a'*32;origin='http://127.0.0.1:39331';channel=job['channel'];manifest={'frame':'/fixture-frame','channel':channel,'interactive':True,'artifact_sha256':'fixture','timeline':tl,'voice':'local','audio':{}}
 # Existing verified offline WAV, accelerated with native audio playbackRate. Slot duration remains authoritative.
 row=json.loads((here/'interactive-lab-audio-intro.json').read_text());import gzip
 wav=gzip.decompress(base64.b64decode(row['wav_gzip']));# use a short, valid mono PCM fixture segment rather than trimming an unknown header
 import wave,io
 src=wave.open(io.BytesIO(wav),'rb');out=io.BytesIO();dst=wave.open(out,'wb');dst.setparams(src.getparams());dst.writeframes(src.readframes(int(src.getframerate()*1.5)));dst.close();wav=out.getvalue();manifest['audio']={'line1':{'duration':1.5}}
 csp="default-src 'none'; script-src 'self'; style-src 'self'; media-src 'self'; frame-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
 routes={'/pending-evidence-outbox.mjs':('text/javascript',(here/'pending-evidence-outbox.mjs').read_bytes()),'/experience-player':('text/html',(here/'experience-player.html').read_bytes()),'/experience-player.js':('text/javascript',(here/'experience-player.js').read_bytes()),'/interactive-lab-runtime.mjs':('text/javascript',(here/'interactive-lab-runtime.mjs').read_bytes()),'/experience-contract.mjs':('text/javascript',(here/'experience-contract.mjs').read_bytes()),'/interactive-lab.css':('text/css',(here/'interactive-lab.css').read_bytes()),'/film-agent/api/play/'+id:('application/json',json.dumps(manifest).encode()),'/fixture-frame':('text/html',(root/'frame.html').read_bytes()),'/film-agent/api/audio/'+id:('audio/wav',wav)}
 with sync_playwright() as pw:
  opts={'headless':True,'args':['--disable-dev-shm-usage']}
  if sys.platform.startswith('linux') and shutil.which('chromium'):opts.update(executable_path=shutil.which('chromium'));opts['args'].append('--no-sandbox')
  browser=pw.chromium.launch(**opts)
  try:
   ctx=browser.new_context(viewport={'width':1280,'height':900},service_workers='block',accept_downloads=True);blocked=[];errors=[]
   def route(r):
    from urllib.parse import urlparse
    u=urlparse(r.request.url);item=routes.get(u.path)
    if r.request.url.startswith(('data:','blob:','about:')):r.continue_();return
    if u.scheme+'://'+u.netloc!=origin or not item:blocked.append(r.request.url);r.abort();return
    typ,body=item;headers={'Content-Type':typ,'Cache-Control':'no-store'}
    if u.path=='/experience-player':headers['Content-Security-Policy']=csp
    r.fulfill(status=200,headers=headers,body=body)
   ctx.route('**/*',route);page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
   if '--in-memory' in sys.argv:
    # Substitute only HTTP I/O and module loading on systems blocking Chromium navigation.
    source=(here/'experience-player.js').read_text();runtime=(here/'interactive-lab-runtime.mjs').read_text();contract=(here/'experience-contract.mjs').read_text();source=source.replace("import {createPendingEvidenceOutbox} from '/pending-evidence-outbox.mjs';",(here/'pending-evidence-outbox.mjs').read_text()).replace("import {createInteractiveClock,acceptFrameMessage} from '/interactive-lab-runtime.mjs';",runtime).replace("import {experienceCues,validateExperienceAction,validateExperienceSnapshot} from '/experience-contract.mjs';",contract).replace('export const ','const ').replace('export function ','function ')
    # The generated fixture already declares its own channel; do not substitute frame code.
    start=source.index('let id=params.get');end=source.index('if(!data.interactive)',start);source=source[:start]+'const id='+json.dumps(id)+';const data='+json.dumps(manifest)+';'+source[end:]
    source=source.replace('scene.src=data.frame;', 'scene.srcdoc='+json.dumps((root/'frame.html').read_text()).replace('</','<\\/')+';')
    source=source.replace("audio.src=(manifest.audio_base??('/film-agent/api/audio/'+manifest.id+'?line='))+encodeURIComponent(cue.audio)", 'audio.src='+json.dumps('data:audio/wav;base64,'+base64.b64encode(wav).decode()))
    markup=(here/'experience-player.html').read_text().replace('<link rel="stylesheet" href="/interactive-lab.css">','<style>'+(here/'interactive-lab.css').read_text()+'</style>').replace('<script type="module" src="/experience-player.js"></script>','').replace('</body>','<script>'+source.replace('</script','<\\/script')+'</script></body>');page.set_content(markup)
   else:page.goto(origin+'/experience-player?id='+id)
   page.locator('#play:enabled').wait_for(timeout=12000)
   def wait(fn,timeout=10000):
    end=time.monotonic()+timeout/1000
    while not fn():
     if time.monotonic()>end:raise AssertionError('Timed out; mode='+page.locator('#mode').inner_text()+' notice='+page.locator('#notice').inner_text()+' events='+page.locator('#events').inner_text())
     time.sleep(.05)
   page.locator('#play').click();wait(lambda:page.locator('#audio').evaluate('a=>a.currentTime')>.1);wait(lambda:page.locator('#mode').inner_text()=='Exploration');assert page.locator('#audio').evaluate('a=>a.ended&&a.paused');hold=float(page.locator('#seek').input_value());world=float(page.locator('#world').inner_text().split()[0]);page.wait_for_timeout(300);assert abs(float(page.locator('#seek').input_value())-hold)<.02 and float(page.locator('#world').inner_text().split()[0])>world+.15
   obj=page.frame_locator('#scene').locator('#thing');b=obj.bounding_box();x=b['x']+b['width']/2;y=b['y']+b['height']/2;page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+b['width'],y,steps=7);page.mouse.up()
   def snap():
    raw=page.locator('#events').inner_text();return json.loads(raw).get('snapshot') if raw.startswith('{') else None
   wait(lambda:snap() is not None);s=snap();assert s['pos']>.3;page.locator('#play').click();wait(lambda:page.locator('#mode').inner_text()=='Complete');assert float(obj.evaluate('e=>parseFloat(e.style.left)'))>30
   with page.expect_download() as dl:page.locator('#export').click()
   trace=json.loads(pathlib.Path(dl.value.path()).read_text());assert trace['learner_evidence'] is False and all(not e['eligible_for_learner_evidence'] for e in trace['events']);assert any(e.get('snapshot') for e in trace['events']);page.locator('#reset').click();wait(lambda:float(obj.evaluate('e=>parseFloat(e.style.left)'))==20);assert not errors and not blocked,(errors,blocked);print('PASS Chromium generated player: real local WAV end, hold, independent world time, drag, snapshot, resume, reset, export. '+('In-memory I/O seam, host CSP not exercised.' if '--in-memory' in sys.argv else 'Strict host CSP, fulfilled fixture HTTP responses.')+' No live provider.')
  finally:browser.close()
