import sys, json, html, pathlib, math
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]); channel=json.loads((root/'job.json').read_text())['channel']; frame=(root/'frame.html').read_text(encoding='utf-8')
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--disable-dev-shm-usage'])
    try:
        ctx=browser.new_context(viewport={'width':960,'height':540},offline=True)
        requests=[]
        def block(route):
            if route.request.url.startswith(('data:','blob:','about:')): route.continue_()
            else: requests.append(route.request.url);route.abort()
        ctx.route('**/*',block);page=ctx.new_page();page.set_default_timeout(7000)
        page.on('pageerror',lambda error: print('Browser exception:',error.stack or str(error),file=sys.stderr))
        page.on('console',lambda msg: print('Browser console:',msg.type,msg.text,file=sys.stderr) if msg.type in ('error','warning') else None)
        parent='''<!doctype html><script>window.events=[];addEventListener('message',e=>{if(e.source===document.querySelector('iframe')?.contentWindow&&e.data?.channel===window.channel)events.push(e.data)})</script><style>iframe{width:960px;height:540px;border:0}</style>'''
        page.set_content(parent+'<script>window.channel='+json.dumps(channel)+'</script><iframe sandbox="allow-scripts" srcdoc="'+html.escape(frame,quote=True)+'"></iframe>')
        page.wait_for_function('events.some(e=>e.kind==="ready"||e.kind==="error")')
        def errors():
            e=page.evaluate('events.filter(e=>e.kind==="error")');assert not e,e
        errors(); seq=0
        def snap():
            nonlocal_dummy=None
            req=str(len(page.evaluate('events')))+':snapshot';page.evaluate('x=>document.querySelector("iframe").contentWindow.postMessage({channel:window.channel,kind:"snapshot",details:{request:x}},"*")',req)
            page.wait_for_function('x=>events.some(e=>e.kind==="snapshot"&&e.details.request===x)',arg=req)
            errors();return page.evaluate('x=>events.find(e=>e.kind==="snapshot"&&e.details.request===x).details.state',req)
        def render(progress):
            page.evaluate('x=>{events=[];document.querySelector("iframe").contentWindow.postMessage({channel:window.channel,kind:"render",details:{cueId:"intro",progress:x,time:x,playing:false}},"*")}',progress)
            page.wait_for_function('events.some(e=>e.kind==="render_ack"||e.kind==="error")');errors();return snap()
        from PIL import Image, ImageChops, ImageStat
        import io
        canvas=page.frame_locator('iframe').locator('#stage')
        def picture(): return Image.open(io.BytesIO(canvas.screenshot())).convert('RGB')
        a=render(0); ia=picture(); b=render(.5); ib=picture(); c=render(1); ic=picture(); d=render(.5); id_=picture(); page.wait_for_timeout(350); e=snap(); ie=picture()
        assert abs(a['x'])<.01 and abs(b['x']-4)<.01 and abs(c['x']-7)<.01,(a,b,c)
        assert abs(b['y']-.5)<.001 and b==d==e,(b,d,e)
        assert all(x['shadow'] and x['fog'] and x['webgl'] and x['width']==480 and x['height']==270 for x in (a,b,c,d,e))
        assert max(ImageStat.Stat(ib).stddev)>5, 'Blank/flat WebGL scene'
        def delta(u,v):return sum(ImageStat.Stat(ImageChops.difference(u,v)).mean)/3
        assert delta(ia,ic)>1 and delta(ib,id_)<1 and delta(id_,ie)<1,(delta(ia,ic),delta(ib,id_),delta(id_,ie))
        assert not page.evaluate('events.some(e=>e.kind==="action")')
        page.frame_locator('iframe').locator('#touch').click();page.wait_for_function('events.some(e=>e.kind==="action")');f=snap();assert f['count']==1 and f['x']==e['x'] and f['rotation']!=e['rotation']
        errors(); assert not requests,requests
        (root/'report.json').write_text(json.dumps({'passed':True,'test':'cinema-browser-v1','samples':[a,b,c,d,e,f],'visual_delta':delta(ia,ic),'reverse_delta':delta(ib,id_),'network_attempts':requests}))
    finally: browser.close()
