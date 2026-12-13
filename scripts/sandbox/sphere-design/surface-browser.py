"""Offline texture compiler: actual production lab's opaque worker; no provider key or teaching HTML."""
import base64, json, sys, shutil, time, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[3]/'public/myway-sphere-lab'
WIDTHS={256:20,512:20,1024:20,2048:40,4096:80}
def main(jobpath):
    folder=Path(jobpath).resolve().parent
    job=json.loads(Path(jobpath).read_text(encoding='utf-8'))
    result={'status':'failed','textures':[],'transport':'offline opaque iframe srcdoc; actual surface-author.html CSP retained'}
    try:
        if not isinstance(job['code'],str) or not 0<len(job['code'])<=30000 or not isinstance(job['widths'],list) or not job['widths'] or job['widths']!=sorted(set(job['widths'])) or any(w not in WIDTHS for w in job['widths']): raise ValueError('Invalid surface compilation job')
        with sync_playwright() as p:
            options={'headless':True,'args':['--disable-dev-shm-usage'],'timeout':15000}
            if sys.platform.startswith('linux') and shutil.which('chromium'): options.update(executable_path=shutil.which('chromium'),args=['--disable-dev-shm-usage','--no-sandbox'])
            browser=p.chromium.launch(**options)
            try:
                ctx=browser.new_context(offline=True,service_workers='block',accept_downloads=False)
                ctx.route('**/*',lambda route:route.abort())
                page=ctx.new_page();page.set_content('<!doctype html><meta charset="utf-8"><title>Offline MyWay surface compiler</title>')
                worker=(ROOT/'surface-author.html').read_text(encoding='utf-8')
                for w in job['widths']:
                    start=time.monotonic()
                    # This fixed host function only passes model source as data to the same sandboxed iframe as the lab.
                    payload=page.evaluate('''({html,code,width,id,ms})=>new Promise((resolve,reject)=>{const frame=document.createElement('iframe');frame.sandbox='allow-scripts';frame.hidden=true;let timer;const done=(err,result)=>{clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();err?reject(Error(err)):resolve(result);};const receive=async e=>{if(e.source!==frame.contentWindow||e.origin!=='null'||e.data?.type!=='surface-result'||e.data.id!==id)return;if(e.data.error)return done(e.data.error);try{const d=e.data;if(d.width!==width||d.height!==width/2||typeof d.url!=='string'||d.url.length>=34e6||!/^data:image\\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.url))throw Error('Invalid texture receipt');const im=new Image();im.src=d.url;await im.decode();if(im.naturalWidth!==width||im.naturalHeight!==width/2)throw Error('Decoded dimension mismatch');done(null,d.url);}catch(err){done(String(err.message));}};window.addEventListener('message',receive);frame.onload=()=>frame.contentWindow.postMessage({type:'surface-author',id,code,width},'*');frame.srcdoc=html;document.body.append(frame);timer=setTimeout(()=>done('Host deadline'),ms);})''',{'html':worker,'code':job['code'],'width':w,'id':uuid.uuid4().hex,'ms':(WIDTHS[w]+15)*1000})
                    raw=base64.b64decode(payload.split(',',1)[1],validate=True)
                    if len(raw)>24*1024*1024 or raw[:2]!=b'\xff\xd8' or raw[-2:]!=b'\xff\xd9': raise ValueError('Invalid encoded JPEG')
                    file=f'texture-{w}.jpg';(folder/file).write_bytes(raw)
                    result['textures'].append({'width':w,'height':w//2,'file':file,'bytes':len(raw),'elapsed_ms':round((time.monotonic()-start)*1000)})
                result['status']='rendered'
            finally: browser.close()
    except Exception as e: result['error']=str(e)[:1000]
    finally: (folder/'render.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    return 0 if result['status']=='rendered' else 1
if __name__=='__main__': sys.exit(main(sys.argv[1]))
