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
 finally:browser.close()
print('PASS real Chromium: decoded hash-verified local JPEG, hidden image not reported, visible image reported exactly once. In-memory DOM; not full React app.')
