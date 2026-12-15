# Trusted browser harness. No generated shell, no external network, no learner data.
import sys,json,html,pathlib,io,math,shutil
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageStat,ImageDraw

def run(root,browser):
 root=pathlib.Path(root);job=json.loads((root/'job.json').read_text(encoding='utf8'));channel=job['channel'];tl=job['timeline'];frame=(root/'frame.html').read_text(encoding='utf8')
 assert 1<=len(tl['explorations'])<=4
 tests=[];images=[]
 for i,e in enumerate(tl['explorations']):
  ctx=browser.new_context(viewport={'width':960,'height':540},offline=True,service_workers='block');blocked=[];errors=[]
  def route(r):
   if r.request.url.startswith(('data:','blob:','about:')):r.continue_()
   else:blocked.append(r.request.url[:200]);r.abort()
  ctx.route('**/*',route);page=ctx.new_page();page.set_default_timeout(6000);page.on('pageerror',lambda e:errors.append(str(e)[:300]));page.on('popup',lambda q:q.close())
  page.set_content('<!doctype html><style>body{margin:0}iframe{display:block;width:960px;height:540px;border:0}</style><script>window.events=[];window.channel='+json.dumps(channel)+';addEventListener("message",e=>{if(e.origin==="null"&&e.source===document.querySelector("iframe")?.contentWindow&&e.data?.channel===channel)events.push(e.data)})</script><iframe sandbox="allow-scripts" srcdoc="'+html.escape(frame,quote=True)+'"></iframe>')
  page.wait_for_function('events.some(e=>e.kind==="ready"||e.kind==="error")');child=page.frames[1];assert child.evaluate('typeof window.renderExperience === "function" && typeof window.mywaySnapshot === "function"'),'Missing experience render or snapshot'
  n=tl['narration'][e['cue']-1];t=n['end'];cue=n['id'];ep=1
  def render(time,hold,epoch=1,cue_id=cue,world=None):
   d={'cueId':cue_id,'time':time,'progress':1,'playing':False,'worldTime':time if world is None else world,'exploration':{'allowed':hold,'holding':hold,'epoch':epoch}}
   page.evaluate('d=>{events=[];document.querySelector("iframe").contentWindow.postMessage({channel,kind:"render",details:d},"*")}',d);page.wait_for_function('events.some(e=>e.kind==="render_ack"||e.kind==="error")');assert not page.evaluate('events.some(e=>e.kind==="error")'),page.evaluate('events')
  def snapshot(label):
   page.evaluate('r=>document.querySelector("iframe").contentWindow.postMessage({channel,kind:"snapshot",details:{request:r}},"*")',label);page.wait_for_function('r=>events.some(e=>e.kind==="snapshot"&&e.details.request===r)',arg=label);s=page.evaluate('r=>events.find(e=>e.kind==="snapshot"&&e.details.request===r).details.state',label);assert isinstance(s,dict) and len(json.dumps(s))<=8000,'Missing bounded state snapshot';return s
  def shot():return Image.open(io.BytesIO(page.locator('iframe').screenshot())).convert('RGB')
  render(t,True);before=snapshot('before');im=shot();assert not page.evaluate('events.some(e=>e.kind==="action")'),'Action emitted without input'
  x,y=e['x']*959,e['y']*539;hit=child.evaluate('p=>{const el=document.elementFromPoint(p[0],p[1]);return el?{tag:el.tagName,id:el.id}:null}',[x,y]);assert hit,'No hit target'
  page.mouse.move(x,y)
  if e['gesture']=='drag':page.mouse.down();page.mouse.move(e['to_x']*959,e['to_y']*539,steps=12);page.mouse.up()
  elif e['gesture']=='click':page.mouse.click(x,y)
  else:
   page.mouse.click(x,y);before=snapshot('focused');im=shot();page.evaluate('events=[]');page.keyboard.press(e['key'])
  arg={'id':e['id'],'event':e['event'],'cue':cue};page.wait_for_function('a=>events.some(e=>e.kind==="action"&&["scene_action","probe_submit"].includes(e.details.type)&&e.details.details.kind===a.event&&e.details.details.interactionId===a.id&&e.details.details.cueId===a.cue&&e.details.details.epoch===1)',arg=arg)
  action=page.evaluate('a=>events.find(e=>e.kind==="action"&&e.details.details.kind===a.event&&e.details.details.interactionId===a.id).details',arg);assert 'value' in action['details'] and len(json.dumps(action))<=8000
  after=snapshot('after');assert before!=after,'Input did not change snapshot';render(t,True,world=t+.2);held=snapshot('held');im2=shot();delta=sum(ImageStat.Stat(ImageChops.difference(im,im2)).mean)/3;assert delta>.025,'No visible response after input';render(min(t+.05,tl['duration']),False,world=t+.25);resumed=snapshot('resumed');render(t,True,epoch=2);reset=snapshot('reset');assert not errors and not blocked,(errors,blocked);tests.append({'id':e['id'],'hit':hit,'action':action,'before':before,'after':after,'held':held,'resumed':resumed,'reset':reset,'visual_delta':delta,'eligible_for_learner_evidence':False});images.extend([(e['id']+' before',im),(e['id']+' after',im2)]);ctx.close()
 sheet=Image.new('RGB',(960,294*len(tests)),'#171a24');draw=ImageDraw.Draw(sheet)
 for i,(label,im) in enumerate(images):x=i%2*480;y=i//2*294;sheet.paste(im.resize((480,270)),(x,y));draw.text((x+10,y+275),label,fill='white')
 for quality in [84,72,60,48]:
  sheet.save(root/'sheet.jpg',quality=quality)
  if (root/'sheet.jpg').stat().st_size<=700000:break
 (root/'report.json').write_text(json.dumps({'passed':True,'tests':tests,'source':'automated browser inspection','eligible_for_learner_evidence':False,'limitation':'Single declared gesture per point at 960x540; not a proof of learning, semantic correctness, all branches, or state continuity.'}))

if __name__ == "__main__":
 with sync_playwright() as p:
  opts={"headless":True,"args":["--disable-dev-shm-usage"]}
  if sys.platform.startswith("linux") and shutil.which("chromium"):opts.update(executable_path=shutil.which("chromium"));opts["args"].append("--no-sandbox")
  browser=p.chromium.launch(**opts)
  try:run(sys.argv[1],browser)
  finally:browser.close()
