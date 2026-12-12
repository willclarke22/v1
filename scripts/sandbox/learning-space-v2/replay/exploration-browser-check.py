"""Offline browser validation. Actual player and native bridge; fixture transport replaces localhost I/O."""
import json, pathlib, shutil, subprocess, sys
from playwright.sync_api import sync_playwright
here=pathlib.Path(__file__).resolve().parent
fixture=json.loads(subprocess.check_output(['node',str(here/'exploration-browser-fixture.mjs')],text=True))
fixture['manifest']['chapters'][0]['cues'][0]['audio']='data:audio/wav;base64,'+fixture['wav']; del fixture['wav']
source=(here/'player.js').read_text();composition=(here/'../../learning-intelligence/r681/composition.mjs').resolve().read_text()
# Substitute only I/O seams for this network-free harness; all playback, scene message,
# identity checks, hold logic and evidence capture are the actual player code.
old="import {atTime,sourceTime,createSceneRenderScheduler,createExplorationController} from '/composition.mjs';";assert old in source;source=source.replace(old,composition)
old="const prefix=location.pathname.replace(/\\/player$/,'');const resource=p=>prefix+p;";assert old in source;source=source.replace(old,"const prefix='';const resource=p=>p;")
old="f.src=resource('/scene/'+encodeURIComponent(c.artifact_id))+'?channel='+ch;";assert old in source;source=source.replace(old,"f.srcdoc=window.__fixture.frame.replaceAll(window.__fixture.channel,ch);")
bootstrap="window.__fixture="+json.dumps(fixture).replace('</','<\\/')+";window.__events=[];if(!crypto.randomUUID)crypto.randomUUID=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');window.fetch=async(p,o)=>{if(p==='/manifest')return new Response(JSON.stringify(window.__fixture.manifest));if(p==='/adaptive-status')return new Response(JSON.stringify({waiting:[],completed:[],failed:[]}));if(p==='/evidence'){window.__events.push(JSON.parse(o.body));return new Response(JSON.stringify({eligible:false}));}return new Response('{}',{status:404});};"
html=(here/'player.html').read_text().replace('<link rel="stylesheet" href="/player.css">','<style>'+(here/'player.css').read_text()+'</style>').replace('<script type="module" src="/player.js"></script>','<script>'+bootstrap+'</script><script type="module">'+source.replace('</script','<\\/script')+'</script>')
with sync_playwright() as pw:
    opts={'headless':True,'args':['--autoplay-policy=no-user-gesture-required']}
    if sys.platform.startswith('linux') and shutil.which('chromium'):opts['executable_path']=shutil.which('chromium');opts['args']+=['--no-sandbox','--disable-dev-shm-usage']
    browser=pw.chromium.launch(**opts);page=browser.new_page(viewport={'width':1000,'height':700});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',lambda route:route.abort());page.set_content(html)
    frame=page.frame_locator('iframe');hold=page.locator('#explorationStatus');seek=page.locator('#seek');play=page.locator('#play');hold.wait_for(state='visible',timeout=10000)
    pos=float(seek.input_value());assert abs(pos-4)<.02,pos;assert page.locator('#audio').evaluate('(a)=>a.paused && a.ended && Math.abs(a.currentTime-a.duration)<.02');x=frame.locator('#pulse').get_attribute('cx');page.wait_for_timeout(650);assert abs(float(seek.input_value())-pos)<.04;assert frame.locator('#pulse').get_attribute('cx')!=x
    dot=frame.locator('#dot');b=dot.bounding_box();page.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2);page.mouse.down();page.mouse.move(b['x']+b['width']/2+45,b['y']+b['height']/2,steps=5);page.mouse.up();assert float(dot.get_attribute('cx'))>90
    page.wait_for_timeout(200);events=page.evaluate('window.__events');assert any(e['type']=='scene_action' for e in events);assert not any(e['type'] in ('probe_start','probe_submit','exploration_control') for e in events);assert hold.is_visible();print('PASS audio timeline holds; world animation and direct drag remain alive; hold is not a probe')
    play.click();hold.wait_for(state='hidden');page.wait_for_timeout(500);assert float(seek.input_value())>pos+.2;assert not hold.is_visible();print('PASS learner Continue resumes without re-holding at the same decision')
    page.wait_for_function("document.getElementById('explorationStatus').hidden===false && Number(document.getElementById('seek').value)>4",timeout=10000);pos2=float(seek.input_value());page.wait_for_timeout(500);assert abs(float(seek.input_value())-pos2)<.04
    frame.locator('#finish').click();hold.wait_for(state='hidden');page.wait_for_timeout(500);assert float(seek.input_value())>pos2+.2;print('PASS caption-clock hold and deliberate scene release')
    page.locator('#restart').click();hold.wait_for(state='visible',timeout=10000);assert abs(float(seek.input_value())-4)<.02;print('PASS replay creates a new visit epoch and permits exploration again')
    # A manual pause is immediate, not deferred to the end of narration.
    page.locator('#restart').click();page.wait_for_function("document.getElementById('audio').currentTime > .6");play.click();manual_pos=float(seek.input_value());assert .5<manual_pos<3.8,manual_pos;assert page.locator('#audio').evaluate('(a)=>a.paused && !a.ended');page.wait_for_timeout(250);assert abs(float(seek.input_value())-manual_pos)<.04;assert not hold.is_visible();play.click();hold.wait_for(state='visible',timeout=10000);assert abs(float(seek.input_value())-4)<.02;print('PASS manual pause remains immediate; resume can reach narrated exploration boundary')
    assert not errors,errors;page.close()
    # A hold on the final narrated cue is released into natural completion, not a replay.
    final=json.loads(json.dumps(fixture));final['manifest']['chapters'][0]['cues']=final['manifest']['chapters'][0]['cues'][:1];final['manifest']['chapters'][0]['total']=4
    final_html=html.replace(json.dumps(fixture).replace('</','<\\/'),json.dumps(final).replace('</','<\\/'),1);assert final_html!=html
    page=browser.new_page(viewport={'width':1000,'height':700});page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',lambda route:route.abort());page.set_content(final_html)
    hold=page.locator('#explorationStatus');hold.wait_for(state='visible',timeout=10000);assert page.locator('#audio').evaluate('(a)=>a.paused && a.ended');assert page.locator('#followupForm').is_hidden();page.frame_locator('iframe').locator('#finish').click();hold.wait_for(state='hidden');page.locator('#followupForm').wait_for(state='visible');page.wait_for_timeout(250);assert page.locator('#audio').evaluate('(a)=>a.paused && a.ended');assert abs(float(page.locator('#seek').input_value())-4)<.02;print('PASS final narrated hold releases to natural chapter completion without replay')
    assert not errors,errors;browser.close()
