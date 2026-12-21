# Actual Chromium geometry and painted iframe fixture using exact Learning Space CSS.
 # No paid work, no private learning state; not a full Next.js test.
from pathlib import Path
from io import BytesIO
import sys,shutil
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[3]
ui=root/'ui'/'learning-space-v2'
css=(ui/'space.module.css').read_text(encoding='utf-8')
with sync_playwright() as pw:
    opts={'headless':True,'args':['--disable-dev-shm-usage']}
    if sys.platform.startswith('linux') and shutil.which('chromium'):
        opts.update(executable_path=shutil.which('chromium'));opts['args'].append('--no-sandbox')
    browser=pw.chromium.launch(**opts)
    try:
        page=browser.new_page(viewport={'width':1280,'height':800})
        page.route('**/*',lambda route:route.abort())
        page.set_content('''<style>body{margin:0}*,*:before,*:after{box-sizing:border-box}</style>
        <main class="space"><div class="shell"><aside class="sidebar"><div class="modelATabs"><button>Topics</button><button id="envtab">Environments</button></div></aside><div class="world"></div><div class="bottomComposer"><form><textarea rows="3">How does a piston work?</textarea><div class="environmentComposer" role="group"><button type="button" aria-pressed="true">Auto</button><button type="button" id="choose" aria-pressed="false"><span>Choose · Blueprint</span></button></div><button type="submit">Send</button></form><p>Live learning</p></div></div>
        <div class="immersive" data-active="false" data-environments="false" inert aria-hidden="true"><header class="replayHeader"><button>Learning Space</button><div class="replayHeading">Fixture</div><span class="replayHeaderEnd"><button id="change">Change environment</button></span></header><div class="replayBody"><iframe id="film" class="replayFrame" srcdoc="&lt;body style='margin:0;background:#29aa55'&gt;&lt;div style='position:absolute;inset:15%;background:#347bd1'&gt;&lt;/div&gt;&lt;/body&gt;"></iframe></div></div></main>''')
        page.add_style_tag(content=css)
        page.wait_for_function("()=>document.querySelector('#film').contentDocument?.readyState === 'complete'")
        def rect(sel): return page.locator(sel).bounding_box()
        def geometry(rail=False):
            r=rect('#film'); head=rect('.replayHeader'); size=page.viewport_size
            assert r['width']>size['width']*(.5 if rail else .97),(r,size,rail)
            assert r['height']>size['height']-115,(r,size,rail)
            assert abs(r['y']-(head['y']+head['height']))<2,(r,head)
            assert abs(r['x']+r['width']-size['width'])<2,r
            w=page.frame_locator('#film').locator('body').evaluate('(el)=>[innerWidth,innerHeight]')
            assert abs(w[0]-r['width'])<=1 and abs(w[1]-r['height'])<=1,(w,r)
        geometry()
        # Real computed style: pill fits in composer, send alone stays round.
        choose=rect('#choose');send=rect('button[type=submit]');comp=rect('.bottomComposer form')
        assert choose['width']>choose['height']*2 and abs(send['width']-send['height'])<1,(choose,send)
        assert choose['y']>=comp['y'] and choose['y']+choose['height']<=comp['y']+comp['height'],(choose,comp)
        page.evaluate("()=>{const e=document.querySelector('.immersive');e.dataset.active='true';e.inert=false;e.removeAttribute('aria-hidden');window.originalFilm=document.querySelector('#film')}")
        page.wait_for_timeout(250)
        geometry()
        def painted():
            r=rect('#film');im=Image.open(BytesIO(page.screenshot())).convert('RGB');px=im.getpixel((int(r['x']+r['width']/2),int(r['y']+r['height']/2)));assert px[2]>120 and px[0]<110,px
        painted()
        page.evaluate('''()=>{const e=document.querySelector('.immersive'),a=document.createElement('aside');a.className='environmentReplaySidebar';a.innerHTML='<p>Environment choices</p>';e.insertBefore(a,e.querySelector('.replayBody'));e.dataset.environments='true'}''')
        geometry(True);painted();assert page.evaluate("()=>document.querySelector('#film')===window.originalFilm")
        page.set_viewport_size({'width':900,'height':600});geometry(True);painted()
        page.evaluate("()=>{document.querySelector('.environmentReplaySidebar').remove();document.querySelector('.immersive').dataset.environments='false'}")
        geometry();painted();assert page.evaluate("()=>document.querySelector('#film')===window.originalFilm")
    finally:browser.close()
print('PASS Chromium: Auto/Choose pill inside composer, real nonzero iframe during warming, visible painted pixels after entry, same iframe and visible film with rail open/closed and viewport resize.')
