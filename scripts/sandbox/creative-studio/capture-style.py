"""Read-only offline visual reproduction, not the upstream full audio build.
Only browser source in the selected demo and shared core is exposed to a fresh browser.
Never execute the upstream shell, Python or Node scripts. Not an OS security sandbox.
"""
import hashlib, json, mimetypes, os, re, shutil, socket, subprocess, sys, tempfile, time, uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat

SLUG = re.compile(r'[a-z0-9][a-z0-9-]{0,79}\Z')
PART = re.compile(r'[-a-zA-Z0-9_][-a-zA-Z0-9_. ]*\Z')
ALLOWED = {'.html','.js','.mjs','.css','.json','.png','.jpg','.jpeg','.webp','.svg','.gif','.avif','.woff','.woff2','.ttf','.otf','.glb','.gltf','.bin','.hdr','.exr','.wasm','.mp3','.wav','.ogg','.mp4','.webm','.txt'}
TYPES = {'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.woff2':'font/woff2','.woff':'font/woff'}

def unlinked(p):
    st=p.lstat()
    if p.is_symlink() or getattr(st,'st_file_attributes',0)&1024:
        raise ValueError('Linked file/directory refused')
    return st

def safe_read(root, parts, max_size=32*1024*1024):
    p=root
    for part in parts:
        if not PART.fullmatch(part) or part in ('.','..'):
            raise ValueError('Unsafe path')
        p=p/part; unlinked(p)
    if not p.is_file() or p.suffix.lower() not in ALLOWED or p.stat().st_size>max_size:
        raise ValueError('Unavailable or oversized resource')
    if not p.resolve().is_relative_to(root.resolve()):
        raise ValueError('Resource escaped checkout')
    return p.read_bytes(),p.suffix.lower()

def digest(b): return hashlib.sha256(b).hexdigest()
def write_report(p,x):
    temp=p/'report.tmp';temp.write_text(json.dumps(x,indent=2,ensure_ascii=False),encoding='utf-8');temp.replace(p/'report.json')

def capture(checkout,store,commit,slug,preview=False,executable_path=None):
    if not SLUG.fullmatch(slug) or not re.fullmatch('[a-f0-9]{40}',commit): raise ValueError('Invalid identity')
    checkout=Path(checkout).absolute();store=Path(store).absolute();unlinked(checkout);unlinked(store)
    if checkout.resolve()!=checkout or store.resolve()!=store: raise ValueError('Linked root refused')
    if not checkout.is_dir() or not store.is_dir(): raise ValueError('Private research directories required')
    demo=['styles',slug,'demo'];safe_read(checkout,[*demo,'index.html'])
    captures=store/'captures';captures.mkdir(exist_ok=True);unlinked(captures)
    ident='capture-'+uuid.uuid4().hex;out=captures/ident;out.mkdir()
    report={'schema':'myway-style-capture-v1','id':ident,'commit':commit,'slug':slug,'created_at':datetime.now(timezone.utc).isoformat(),'status':'failed','paid_model_calls':0,'scope':'Silent visual reproduction only; no audio, post-production or upstream build scripts. Browser network routing is not OS isolation.','outputs':[],'missing':[],'source_sha256':{},'console_errors':[],'viewport':[1920,1080]}
    missing=set();source=report['source_sha256'];errors=[];total_bytes=0;cache={}
    # Reserve an unused loopback address without serving any files on the network.
    reservation=socket.socket();reservation.bind(('127.0.0.1',0));authority='127.0.0.1:'+str(reservation.getsockname()[1])
    def route_handler(route):
        nonlocal total_bytes
        url=urlsplit(route.request.url)
        if url.scheme!='http' or url.netloc!=authority or route.request.method!='GET':
            missing.add('blocked external origin: '+str(url.scheme)+'://'+str(url.netloc));route.abort();return
        parts=unquote(url.path).lstrip('/').split('/')
        if parts[:3]!=demo and parts[:1]!=['core']:
            missing.add('blocked path: '+str(url.path)[:200]);route.abort();return
        try:
            key='/'.join(parts)
            if key not in cache:
                if len(cache)>=300: raise ValueError('Resource count limit')
                b,ext=safe_read(checkout,parts);total_bytes+=len(b)
                if total_bytes>100*1024*1024: raise ValueError('Resource byte budget exceeded')
                cache[key]=(b,ext);source[key]=digest(b)
            b,ext=cache[key]
            route.fulfill(status=200,body=b,content_type=TYPES.get(ext,mimetypes.guess_type('x'+ext)[0] or 'application/octet-stream'),headers={'Content-Security-Policy':"default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; worker-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'self'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
        except Exception:
            missing.add('missing/refused: '+str(url.path)[:200]);route.fulfill(status=404,body='Resource unavailable',content_type='text/plain')
    def save_frame(page,t,i):
        name=f'frame-{i:03d}.jpg';p=out/name
        page.evaluate('(t)=>window.render(t)',t);page.screenshot(path=str(p),type='jpeg',quality=86,timeout=20000)
        report['outputs'].append({'name':name,'time':t,'sha256':digest(p.read_bytes())});return p
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=True, executable_path=executable_path, args=['--disable-background-networking','--disable-sync','--disable-component-update','--no-first-run','--disable-extensions','--disable-quic','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--force-webrtc-ip-handling-policy=disable_non_proxied_udp'],env={k:v for k,v in os.environ.items() if re.fullmatch(r'PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|HOME|USERPROFILE|LOCALAPPDATA|APPDATA|LANG|LC_.*|SYSTEMDRIVE|PLAYWRIGHT_BROWSERS_PATH',k,re.I)})
            try:
                ctx=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1,service_workers='block',accept_downloads=False,permissions=[])
                ctx.route('**/*',route_handler)
                if hasattr(ctx,'route_web_socket'): ctx.route_web_socket('**/*',lambda ws: ws.close())
                ctx.add_init_script("""Object.defineProperty(window,'RTCPeerConnection',{value:undefined});Object.defineProperty(window,'webkitRTCPeerConnection',{value:undefined});""")
                page=ctx.new_page();page.on('pageerror',lambda e: errors.append(str(e)[:500]));ctx.on('page',lambda p: p.close() if p!=page else None)
                page.goto('http://'+authority+'/'+'/'.join([*demo,'index.html']),wait_until='load',timeout=30000)
                page.wait_for_function("window.READY === true && typeof window.render === 'function' && Number.isFinite(window.DUR) && window.DUR > 0",timeout=30000)
                dur=page.evaluate('window.DUR');report['duration']=dur
                if not 0.1<=dur<=600: raise ValueError('Film duration outside research capture limits')
                times=[round(dur*p,3) for p in (.03,.18,.35,.52,.70,.87,.97)]
                paths=[save_frame(page,t,i) for i,t in enumerate(times)]
                first=out/'seek-check.jpg';page.evaluate('(t)=>window.render(t)',times[0]);page.screenshot(path=str(first),type='jpeg',quality=86,timeout=20000)
                with Image.open(paths[0]) as a,Image.open(first) as b:
                    diff=ImageStat.Stat(ImageChops.difference(a.convert('RGB'),b.convert('RGB'))).mean
                first.unlink();report['reverse_seek_mean_pixel_difference']=round(sum(diff)/len(diff),5)
                if preview:
                    ffmpeg=shutil.which('ffmpeg')
                    if not ffmpeg: raise ValueError('FFmpeg not on PATH; still captures retained')
                    # Five-second silent motion study, at 12 fps, starting at the film opening.
                    span=min(5,dur);count=max(1,int(span*12));report['preview']={'start':0,'duration':count/12,'fps':12,'audio':False}
                    with tempfile.TemporaryDirectory(prefix='myway-motion-') as tmp:
                        for i in range(count):
                            page.evaluate('(t)=>window.render(t)',i/12);page.screenshot(path=str(Path(tmp)/f'f-{i:03d}.jpg'),type='jpeg',quality=83,timeout=20000)
                        dest=out/'preview.mp4';subprocess.run([ffmpeg,'-hide_banner','-loglevel','error','-nostdin','-framerate','12','-i',str(Path(tmp)/'f-%03d.jpg'),'-vf','scale=960:-2','-an','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)],check=True,timeout=40,capture_output=True)
                        report['outputs'].append({'name':'preview.mp4','sha256':digest(dest.read_bytes())})
                if errors: raise ValueError('Demo JavaScript errors: '+errors[0])
                # Missing assets (including fonts) can change appearance. Never assert full fidelity.
                report['status']='passed' if not missing else 'partial';report['fidelity']='not independently matched to published film'
            finally: browser.close()
    except Exception as e: report['error']=str(e)[:1000]
    reservation.close()
    report['missing']=sorted(missing)[:100];report['console_errors']=errors[:20];write_report(out,report)
    print(f"{report['status'].upper()} local style capture: {out}")
    if report.get('error'): print(report['error'])
    print('No paid model calls. Refresh Cinematic Style Lab.')
    return report

if __name__=='__main__':
    if len(sys.argv) not in (5,6) or (len(sys.argv)==6 and sys.argv[5]!='--preview'): raise SystemExit('Usage: capture-style.py checkout store commit style [--preview]')
    result=capture(*sys.argv[1:5],preview=len(sys.argv)==6)
    raise SystemExit(0 if result['status'] in ('passed','partial') else 1)
