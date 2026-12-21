"""Real Chromium fixture of the actual image fetch/hash/visibility helper; not a full React app."""
from pathlib import Path
import json, base64, hashlib, shutil, sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[3]
ui=root/'ui'/'learning-space-v2'
source=(ui/'discovery-media-client.mjs').read_text(encoding='utf-8')
component=(ui/'discovery-choices.tsx').read_text(encoding='utf-8')
assert 'fetchDiscoveryMedia(' in component and 'observeDiscoveryMedia(image.current' in component
cat=json.loads((root/'scripts/sandbox/creative-studio/production-library.json').read_text(encoding='utf-8'))
r=cat['references']['watercolor-starter'];data=r['jpeg'];b=base64.b64decode(data)
assert hashlib.sha256(b).hexdigest()==r['sha256']
media={'id':'ref:watercolor-starter','mime':'image/jpeg','sha256':r['sha256'],'bytes':len(b)}
with sync_playwright() as pw:
 opts={'headless':True,'args':['--disable-dev-shm-usage']}
 if sys.platform.startswith('linux') and shutil.which('chromium'):opts.update(executable_path=shutil.which('chromium'));opts['args'].append('--no-sandbox')
 browser=pw.chromium.launch(**opts)
 try:
  page=browser.new_page(viewport={'width':1100,'height':720})
  page.route('**/*',lambda route:route.abort())
  page.set_content('<main><img id="preview" style="display:none;width:400px;height:230px;object-fit:contain"></main>')
  page.add_script_tag(content=source.replace('export async function','async function').replace('export function','function'))
  page.evaluate("""async data=>{window.reports=0;const im=document.querySelector('#preview');im.src='data:image/jpeg;base64,'+data;await im.decode();window.stop=observeDiscoveryMedia(im,()=>reports++);}""",data)
  assert page.locator('#preview').evaluate('im=>im.naturalWidth>0')
  page.wait_for_timeout(150);assert page.evaluate('reports')==0
  page.locator('#preview').evaluate('im=>im.style.display="block"');page.wait_for_function('reports===1')
  page.locator('#preview').evaluate('im=>im.style.display="none"');page.locator('#preview').evaluate('im=>im.style.display="block"');page.wait_for_timeout(150);assert page.evaluate('reports')==1
  page.evaluate('stop()')
  css=(ui/'space.module.css').read_text(encoding='utf-8')
  helper=(ui/'composer-clearance.mjs').read_text(encoding='utf-8').replace('export function','function',1)
  assert 'styles.discoveryImageChoice' in component and 'disabled={busy||!mediaReady}' in component
  document='<style>body{margin:0;box-sizing:border-box}*,*:before,*:after{box-sizing:inherit}</style><main class="space"><div class="shell"><div class="world"><div class="discoveryThumbnail discoveryMediaPanel"><div class="discoveryChoices"><div class="discoveryQuestion">Which visual world makes you more curious?</div><div class="discoveryPair">'
  for i,label in enumerate(['Option A','Option B']):
   document+=f'<div class="discoveryOption"><button id="option{i}" class="discoveryChoice discoveryImageChoice" disabled><span class="discoveryMedia"><img src="data:image/jpeg;base64,{data}"><small>Artistic reference</small></span><strong>{label}</strong></button></div>'
  document+='</div><div class="discoveryFallbacks"><button>Skip</button></div></div></div></div><div class="bottomComposer"><form><textarea rows="2"></textarea><button>Send</button></form></div></div></main>'
  page.set_content(document)
  page.add_style_tag(content=css)
  page.add_script_tag(content=helper+'\nwindow.cleanup=observeComposerClearance(document.querySelector(".shell"),document.querySelector(".bottomComposer"));')
  page.set_viewport_size({'width':1280,'height':800})
  for width,height in [(1280,800),(1024,640),(650,720)]:
   page.set_viewport_size({'width':width,'height':height})
   page.wait_for_function("""() => {const a=document.querySelector('.discoveryThumbnail').getBoundingClientRect(), b=document.querySelector('.bottomComposer').getBoundingClientRect();return a.bottom <= b.top && a.height>0}""")
   for i in range(2):
    choice=page.locator(f'#option{i}'); image=choice.locator('img')
    assert choice.is_disabled()
    assert image.evaluate('im=>im.naturalWidth>0 && im.getBoundingClientRect().width>30 && im.getBoundingClientRect().height>25')
    assert choice.evaluate('el=>el.contains(el.querySelector("img"))')
   page.locator('#option0').evaluate("el=>{el.disabled=false;el.onclick=()=>window.selected=0}")
   page.locator('#option0 img').scroll_into_view_if_needed()
   page.locator('#option0 img').click()
   assert page.evaluate('window.selected')==0
   page.locator('#option0').evaluate('el=>el.disabled=true')
  page.evaluate('window.cleanup()')

 finally:browser.close()
print('PASS real Chromium: decoded hash-verified local JPEG, hidden image not reported, visible image reported exactly once; image-card click and composer clearance at three viewport sizes. In-memory DOM; not full React app.')
