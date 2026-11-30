import subprocess,json,time,pathlib,os,shutil
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent
p=subprocess.Popen(['node',str(root/'delivery-browser-harness.mjs')],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
try:
 info=json.loads(p.stdout.readline());print(info,flush=True)
 with sync_playwright() as w:
  opts={'args':['--autoplay-policy=no-user-gesture-required']}
  if os.environ.get('MYWAY_TEST_CHROMIUM'):opts['executable_path']=os.environ['MYWAY_TEST_CHROMIUM']
  b=w.chromium.launch(**opts);page=b.new_page(viewport={'width':1280,'height':900});page.on('pageerror',lambda e:print('PAGEERROR',e,flush=True));page.on('console',lambda m: print('CONSOLE',m.text,flush=True) if m.type=='error' else None)
  page.goto(info['url']); page.wait_for_function("document.querySelector('#status').textContent.includes('journey loaded')")
  page.select_option('#voice','local');page.click('#enableAuto');page.click('#labConsentAccept');page.wait_for_function("document.querySelector('#authStatus').textContent.includes('Authorized')")
  page.fill('#question','How does a switch work?');page.click('#send');page.wait_for_selector('#labConsent[open]',timeout=15000);page.click('#labConsentAccept')
  page.wait_for_selector('#deliveryPreviewNotice:not([hidden])',timeout=12000);print('EARLY VISIBLE', page.locator('#stage .delivery-preview').count(), page.locator('#status').inner_text(),flush=True)
  page.evaluate("window.__earlyFrame=document.querySelector('.delivery-preview')")
  page.wait_for_function("document.querySelector('#play').textContent==='Pause'",timeout=25000)
  print('PLAYING same iframe?',page.evaluate("window.__earlyFrame===document.querySelector('#scene')"),flush=True)
  assert page.evaluate("window.__earlyFrame===document.querySelector('#scene')")
  page.wait_for_timeout(700); page.click('#play');page.wait_for_timeout(500)
  files=list(pathlib.Path(info['output']).glob('real/*/state.json'));print('states',files,flush=True);s=json.loads(files[0].read_text());print('events',[(e['type'],e['details'].get('phase')) for e in s['events']],flush=True);assert any(e['details'].get('phase')=='first_frame_acknowledged' for e in s['events']);assert any(e['type']=='play' for e in s['events']);b.close()
finally:
 p.terminate();p.wait(timeout=10);print('SERVER ERR',p.stderr.read(),flush=True)
