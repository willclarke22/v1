"""Real Chromium, actual native film frame, time sampling, and trusted interaction fixture."""
import sys, subprocess, pathlib, tempfile, shutil, io, json
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat
here=pathlib.Path(__file__).resolve().parent
def delta(a,b):
    return sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3
with tempfile.TemporaryDirectory(prefix='myway-signal-desk-') as tmp:
    d=pathlib.Path(tmp)
    subprocess.run(['node',str(here/'signal-desk-selftest.mjs'),'--browser-fixture',tmp],check=True,timeout=30)
    with sync_playwright() as pw:
        opts={'headless':True,'args':['--disable-dev-shm-usage']}
        if sys.platform.startswith('linux') and shutil.which('chromium'):
            opts.update(executable_path=shutil.which('chromium'));opts['args'].append('--no-sandbox')
        browser=pw.chromium.launch(**opts)
        ctx=browser.new_context(viewport={'width':960,'height':540},device_scale_factor=1,service_workers='block')
        blocked=[];errors=[]
        def deny(route):
            blocked.append(route.request.url);route.abort()
        ctx.route('**/*',deny)
        page=ctx.new_page();page.on('pageerror',lambda e: errors.append(str(e)))
        def load(name):
            page.set_content((d/name).read_text(encoding='utf-8'))
            page.evaluate("window.testActions=[];window.addEventListener('message',e=>{if(e.data?.kind==='action')window.testActions.push(e.data.details);});")
        def render(t,hold=False,epoch=0):
            page.evaluate('ctx=>window.mywayRender(ctx)',dict(time=t,playing=False,worldTime=t,cueId='line1',progress=.5,exploration=dict(allowed=hold,holding=hold,epoch=epoch)))
        def snap():
            return Image.open(io.BytesIO(page.screenshot())).convert('RGB')
        load('visual.html');frames=[]
        for i in range(13):
            render(i*.2);frames.append(snap())
        dd=[delta(a,b) for a,b in zip(frames,frames[1:])]
        assert max(dd)>.2 and sum(x>.2 for x in dd)>=10,dd
        render(1.2);assert delta(snap(),frames[6])<.01
        if '--preview' in sys.argv:
            frames[6].save(sys.argv[sys.argv.index('--preview')+1])
        page.close();page=ctx.new_page();page.on('pageerror',lambda e: errors.append(str(e)))
        load('frame.html');render(1.2,False)
        page.mouse.click(220,379);assert page.evaluate('window.mywaySnapshot().value')==.2
        assert page.evaluate('window.testActions.length')==0
        render(1.2,True,1);before=snap()
        page.mouse.move(112,379);page.mouse.down();page.mouse.move(239,379,steps=8);page.mouse.up()
        page.wait_for_function('window.testActions.length>0')
        val=page.evaluate('window.mywaySnapshot().value')
        assert val>.85,val
        actions=page.evaluate('window.testActions');assert actions[-1]['details']['epoch']==1 and actions[-1]['details']['kind']=='frequency'
        render(1.2,True,1);assert delta(before,snap())>.2
        render(1.2,True,2);assert page.evaluate('window.mywaySnapshot().value')==.2
        page.set_viewport_size({'width':1440,'height':810});render(1.2)
        page.wait_for_function('document.getElementById("stage").width>=1440&&document.getElementById("stage").height>=810')
        render(1.2)
        assert not errors and not blocked,(errors,blocked)
        print('PASS real Chromium Signal Desk: 13 moving frames, exact reverse seek, trusted drag and snapshot, hold gate, epoch reset, adaptive HD canvas, no network. Paid calls: 0.')
        browser.close()
