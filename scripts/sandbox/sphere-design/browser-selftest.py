from playwright.sync_api import sync_playwright
from pathlib import Path
import json, mimetypes, time,base64,sys,shutil,tempfile
root=Path(__file__).resolve().parents[3]/'public/myway-sphere-lab'
if len(sys.argv)!=2: raise SystemExit('Usage: python browser-selftest.py <verified preview pack JSON with the math and Spanish chapters>')
packpath=Path(sys.argv[1]).resolve(); temp=Path(tempfile.mkdtemp(prefix='myway-sphere-browser-'))
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,**({'executable_path':shutil.which('chromium')} if shutil.which('chromium') else {}),args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':1440,'height':900},device_scale_factor=1,accept_downloads=True)
 errors=[];console=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda e:console.append((e.type,e.text)))
 import re
 contract=(root/'contract.mjs').read_text().replace('export {rgb};','').replace('export ','');renderer=(root/'renderer.mjs').read_text().replace("import {rgb} from './contract.mjs';",'').replace('export ','').replace('function path(o)','function pathMesh(o)').replace('data=path(o)','data=pathMesh(o)').replace('d=path(o)','d=pathMesh(o)');source=contract+'\n'+renderer+'\n'+(root/'lab.mjs').read_text().split('\n',1)[1];source=source.replace("frame.src='author.html'",'frame.srcdoc='+json.dumps((root/'author.html').read_text()).replace('</','<\\/'))
 html=(root/'index.html').read_text();import re
 html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',html).replace('<link rel="stylesheet" href="lab.css">','<style>'+(root/'lab.css').read_text()+'</style>').replace('<script type="module" src="lab.mjs"></script>','<script>if(!crypto.randomUUID)crypto.randomUUID=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,"0")).join("")</script><script type="module">'+source.replace('</script','<\\/script')+'</script>')
 page.route('**/*',lambda r:r.abort());page.set_content(html);page.wait_for_timeout(1000);print('startup',errors,console,page.locator('#status').inner_text(),flush=True);page.wait_for_function("document.querySelector('#metrics').textContent.includes('draws')",timeout=15000)
 assert page.locator('#fallback').is_hidden(),console
 page.locator('#motion').uncheck();page.locator('#animate').uncheck();page.wait_for_timeout(500);page.screenshot(path=str(temp/'initial.png'))
 # Read actual rendered canvas pixels (not just DOM).
 getpixel="""()=>{const c=document.querySelector('#world'),g=c.getContext('2d');if(g)return [...g.getImageData(c.width/2,c.height/2,1,1).data];const gl=c.getContext('webgl'),a=new Uint8Array(4);gl.readPixels(c.width/2,c.height/2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a);return [...a]}"""
 pixel=page.evaluate(getpixel);assert pixel[3]>0,pixel
 page.locator('#style [data-mode=surface]').click();page.wait_for_timeout(900);surface=page.evaluate(getpixel);assert surface!=pixel,(surface,pixel)
 page.locator('#style [data-mode=glass]').click();page.wait_for_timeout(900);page.locator('#focus').click();page.wait_for_timeout(650);assert 'Close focus' in page.locator('#viewtag').inner_text();page.locator('#focus').click();page.wait_for_timeout(650)
 # Real pointer drag changes the pixels; compare entire PNG data URLs.
 snap=lambda:page.evaluate("document.querySelector('#world').toDataURL()")
 before=snap();r=page.locator('#world').bounding_box();page.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2);page.mouse.down();page.mouse.move(r['x']+r['width']/2+100,r['y']+r['height']/2+30,steps=5);page.mouse.up();page.wait_for_timeout(800);assert before!=snap()
 page.locator('#enter').click();page.wait_for_timeout(500);assert page.locator('#inside').is_visible();page.locator('#exit').click();assert page.locator('#inside').is_hidden()
 page.locator('#pack').set_input_files(str(packpath));page.wait_for_function("document.querySelectorAll('#previews button').length===3");page.locator('#previews button').first.click();page.wait_for_function("JSON.parse(document.querySelector('#json').value).image_ref==='t0006-bx'");page.wait_for_timeout(500);page.screenshot(path=str(temp/'preview.png'))
 page.locator('#topic').select_option('Parsing Complex Spanish Sentences');page.wait_for_function("document.querySelectorAll('#previews button').length===3");page.locator('#tabs [data-tab=objects]').click();page.locator('#add').click();assert page.locator('#objectList option').count()==6
 page.locator('#tabs [data-tab=design]').click();page.locator('[data-panel=design] details summary').click();page.locator('#code').fill('design.name="Worker test"; return design;');page.locator('#run').click();page.wait_for_function("document.querySelector('#status').textContent.includes('valid design')",timeout=6500);assert json.loads(page.locator('#json').input_value())['name']=='Worker test'
 page.locator('#code').fill('while(true){}');page.locator('#run').click();page.wait_for_function("document.querySelector('#status').textContent.includes('budget')||document.querySelector('#status').textContent.includes('within 3 seconds')",timeout=6500)
 page.locator('#versions button').first.click();page.wait_for_timeout(900);assert json.loads(page.locator('#json').input_value())['name']=='New topic';page.locator('#versions button').nth(2).click();page.wait_for_timeout(900)
 page.locator('#tabs [data-tab=material]').click();page.locator('#count').select_option('250');page.locator('#benchmark').click();page.wait_for_function("document.querySelector('#status').textContent.includes('rendered FPS')",timeout=12000);print('STRESS:',page.locator('#status').inner_text())
 assert not errors,errors
 print('PASS rendered 3D, surface/glass difference, camera orbit/focus/entry/exit, actual pack import, object creation, executable worker and timeout, version switch, 250 sphere stress')
 print('CONSOLE',console[-12:]);print('Screenshots:',temp);b.close()
