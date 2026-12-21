"""Trusted offline showcase capture. No external images, browser navigation, audio, or paid services."""
import sys, json, html, pathlib, io, shutil
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat, ImageDraw

def delta(a,b):
    return sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3

def save_bounded(im, dst, qualities, limit):
    for q in qualities:
        im.save(dst,format='JPEG',quality=q,optimize=True,subsampling=0 if im.width==1920 else 2)
        if dst.stat().st_size<=limit:
            return
    raise RuntimeError('JPEG size budget exceeded')

def capture(browser, root, job):
    frame=(root/(job['slug']+'.html')).read_text(encoding='utf8')
    ctx=browser.new_context(viewport={'width':960,'height':540},device_scale_factor=2,offline=True,service_workers='block')
    blocked=[]; errors=[]
    try:
        def route(r):
            if r.request.url.startswith(('data:','blob:','about:')):r.continue_()
            else:blocked.append(r.request.url[:200]);r.abort()
        ctx.route('**/*',route)
        page=ctx.new_page();page.set_default_timeout(15000)
        page.on('pageerror',lambda e:errors.append(str(e)[:300]))
        page.on('popup',lambda q:q.close())
        page.set_content('<!doctype html><style>body{margin:0}iframe{display:block;width:960px;height:540px;border:0}</style><script>window.events=[];window.channel='+json.dumps(job['channel'])+';addEventListener("message",e=>{if(e.source===document.querySelector("iframe")?.contentWindow&&e.data?.channel===channel)events.push(e.data)})</script><iframe sandbox="allow-scripts" srcdoc="'+html.escape(frame,quote=True)+'"></iframe>')
        page.wait_for_function('events.some(e=>e.kind==="ready"||e.kind==="error")')
        assert not page.evaluate('events.some(e=>e.kind==="error")'),page.evaluate('events')
        def sample(t):
            page.evaluate('t=>{events=[];document.querySelector("iframe").contentWindow.postMessage({channel,kind:"render",details:{cueId:"film",time:t,progress:0,playing:false}},"*")}',t)
            page.wait_for_function('arg=>events.some(e=>e.kind==="error"||(e.kind==="render_ack"&&Math.abs(e.details.time-arg)<0.00001))',arg=t)
            page.wait_for_timeout(120)
            assert not errors and not blocked and not page.evaluate('events.some(e=>e.kind==="error")'),(errors,blocked,page.evaluate('events'))
            im=Image.open(io.BytesIO(page.locator('iframe').screenshot(scale='device',timeout=15000))).convert('RGB')
            assert im.size==(1920,1080),im.size
            return im
        im=sample(job['time'])
        stage=page.frames[1].evaluate("""()=>{const s=document.getElementById('stage'),r=s.getBoundingClientRect(),kind=s.tagName.toLowerCase();return {kind,w:kind==='canvas'?s.width:null,h:kind==='canvas'?s.height:null,cssW:r.width,cssH:r.height,dpr:devicePixelRatio};}""")
        assert stage['dpr']==2 and abs(stage['cssW']-960)<2 and abs(stage['cssH']-540)<2,stage
        assert stage['kind']=='svg' or (stage['kind']=='canvas' and stage['w']==1920 and stage['h']==1080),stage
        other=sample(0.2);end=sample(job['duration']-0.4);again=sample(job['time'])
        reverse=delta(im,again);motion=delta(im,other);end_motion=delta(im,end);contrast=sum(ImageStat.Stat(im).stddev)/3
        assert reverse<3 and motion>.2 and end_motion>.2 and contrast>2 and not blocked and not errors,(reverse,motion,end_motion,contrast,blocked,errors)
        save_bounded(im,root/(job['slug']+'.jpg'),[95,90,85,78,70],2*1024*1024)
        thumb=im.resize((384,216),Image.Resampling.LANCZOS)
        save_bounded(thumb,root/(job['slug']+'-thumb.jpg'),[86,78,70,62,54,46],32768)
        return dict(passed=True,duration=job['duration'],end_motion_delta=end_motion,width=1920,height=1080,device_pixel_ratio=2,stage_kind=stage['kind'],reverse_delta=reverse,motion_delta=motion,contrast=contrast,network_attempts=blocked),[other,im,end]
    finally:ctx.close()

def main(root,browser):
    jobs=json.loads((root/'jobs.json').read_text(encoding='utf8'))
    assert len(jobs)==17 and len({j['slug'] for j in jobs})==17
    reports={};sheet=Image.new('RGB',(4*384,5*244),'#171a24');draw=ImageDraw.Draw(sheet);story=Image.new('RGB',(3*384,17*244),'#171a24');sd=ImageDraw.Draw(story)
    for i,job in enumerate(jobs):
        slug=job['slug']
        try: reports[slug],frames=capture(browser,root,job)
        except Exception as e: raise RuntimeError(f'{slug}: {e}') from e
        x=i%4*384;y=i//4*244
        sheet.paste(Image.open(root/(slug+'-thumb.jpg')),(x,y));draw.text((x+8,y+222),slug,fill='white')
        for j,(frame,t) in enumerate(zip(frames,[0.2,job['time'],job['duration']-.4])):
            story.paste(frame.resize((384,216),Image.Resampling.LANCZOS),(j*384,i*244));sd.text((j*384+8,i*244+222),f'{slug}  {t:.1f}s',fill='white')
        print('PASS '+slug+' native HD showcase, motion and reverse seek',flush=True)
    sheet.save(root/'review.jpg',quality=92);story.save(root/'storyboard.jpg',quality=90)
    (root/'report.json').write_text(json.dumps(reports),encoding='utf8')

if __name__=='__main__':
    with sync_playwright() as p:
        opts=dict(headless=True,args=['--disable-dev-shm-usage'])
        if sys.platform.startswith('linux') and shutil.which('chromium'):
            opts.update(executable_path=shutil.which('chromium'));opts['args'].append('--no-sandbox')
        browser=p.chromium.launch(**opts)
        try:main(pathlib.Path(sys.argv[1]),browser)
        finally:browser.close()
