"""Render with the actual lab modules in an offline Playwright context. Never execute teaching HTML."""
import json, sys, shutil, re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[3]/'public/myway-sphere-lab'
FILES={'/':'index.html','/index.html':'index.html','/lab.css':'lab.css','/lab.mjs':'lab.mjs','/renderer.mjs':'renderer.mjs','/contract.mjs':'contract.mjs','/author.html':'author.html'}
ORIGIN='https://myway-sphere.invalid'

def main(jobfile):
    folder=Path(jobfile).resolve().parent
    job=json.loads(Path(jobfile).read_text(encoding='utf-8'))
    result={'status':'failed','renderer':None,'frames':[],'blocked_requests':0}
    def save(): (folder/'render.json').write_text(json.dumps(result,ensure_ascii=False),encoding='utf-8')
    try:
        with sync_playwright() as p:
            args=['--disable-dev-shm-usage']
            options={'headless':True,'args':args,'timeout':15000}
            if sys.platform.startswith('linux') and shutil.which('chromium'):
                options.update(executable_path=shutil.which('chromium'),args=args+['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
            browser=p.chromium.launch(**options)
            try:
                ctx=browser.new_context(viewport={'width':1440,'height':900},device_scale_factor=1,offline=True,service_workers='block',accept_downloads=False)
                def route(r):
                    url=r.request.url
                    if url.startswith(ORIGIN+'/') and url[len(ORIGIN):] in FILES and r.request.method=='GET':
                        name=FILES[url[len(ORIGIN):]]
                        r.fulfill(status=200,body=(ROOT/name).read_bytes(),content_type={'mjs':'text/javascript','html':'text/html','css':'text/css'}[name.rsplit('.',1)[1]])
                    else:
                        result['blocked_requests']+=1;r.abort()
                ctx.route('**/*',route)
                page=ctx.new_page();page.set_default_timeout(6000)
                errors=[];page.on('pageerror',lambda e:errors.append(str(e)[:300]))
                try:
                    page.goto(ORIGIN+'/',wait_until='load',timeout=12000)
                    result['transport']='intercepted local modules; no live server'
                except Exception as e:
                    if 'ERR_BLOCKED_BY_ADMINISTRATOR' not in str(e): raise
                    # Same isolated transport fallback as B.14.6.2a browser-selftest.
                    contract=(ROOT/'contract.mjs').read_text().replace('export {rgb};','').replace('export ','')
                    renderer=(ROOT/'renderer.mjs').read_text().replace("import {rgb} from './contract.mjs';",'').replace('export ','').replace('function path(o)','function pathMesh(o)').replace('data=path(o)','data=pathMesh(o)').replace('d=path(o)','d=pathMesh(o)')
                    source=contract+'\n'+renderer+'\n'+(ROOT/'lab.mjs').read_text().split('\n',1)[1]
                    source=source.replace("frame.src='author.html'",'frame.srcdoc='+json.dumps((ROOT/'author.html').read_text()).replace('</','<\\/'))
                    html=(ROOT/'index.html').read_text();html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',html).replace('<link rel="stylesheet" href="lab.css">','<style>'+(ROOT/'lab.css').read_text()+'</style>').replace('<script type="module" src="lab.mjs"></script>','<script>if(!crypto.randomUUID)crypto.randomUUID=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,"0")).join("")</script><script type="module">'+source.replace('</script','<\\/script')+'</script>')
                    page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)[:300]));page.set_default_timeout(6000);page.set_content(html,wait_until='load',timeout=12000)
                    result['transport']='inline fallback: parent CSP substituted; opaque worker CSP retained; offline route guard'
                # Locator assertions poll DOM state without evaluating string predicates under CSP.
                expect(page.locator('#metrics')).to_contain_text('draws',timeout=12000)
                # Crop exact verified contact-sheet middle cue via the existing browser canvas.
                if job.get('crop_images'):
                    cropped={}
                    for id,src in job['crop_images'].items():
                        cropped[id]=page.evaluate('''async src=>{const im=new Image();im.src=src;await im.decode();if(im.naturalWidth!==990||im.naturalHeight<186||im.naturalHeight>15000)throw Error('Invalid creator contact sheet');const c=document.createElement('canvas');c.width=320;c.height=180;c.getContext('2d').drawImage(im,333,6,320,180,0,0,320,180);return c.toDataURL('image/jpeg',.88)}''',src)
                    result.update(status='rendered',assets=cropped,renderer=page.locator('#metrics').inner_text());return 0
                page.locator('#motion').uncheck();page.locator('#animate').uncheck()
                page.locator('#tabs [data-tab=design]').click()
                bundle={'schema':'myway-sphere-bundle-v1','design':job['design'],'assets':job.get('assets',{})}
                page.locator('#import').set_input_files({'name':'candidate.json','mimeType':'application/json','buffer':json.dumps(bundle).encode()})
                expect(page.locator('#status')).to_have_text('Imported validated design',timeout=6000)
                if job.get('code') is not None:
                    page.locator('details').filter(has=page.locator('#code')).locator('summary').click();page.locator('#code').fill(job['code']);page.locator('#run').click()
                    expect(page.locator('#run')).to_be_enabled(timeout=7000)
                    msg=page.locator('#status').inner_text()
                    if msg!='Isolated author returned a valid design': raise RuntimeError(msg or 'Author result missing')
                design=json.loads(page.locator('#json').input_value());result['design']=design
                page.wait_for_timeout(1000)
                canvas=page.locator('#world');box=canvas.bounding_box()
                def frame(name):
                    page.wait_for_timeout(850);canvas.screenshot(path=str(folder/(name+'.png')),timeout=6000);result['frames'].append(name+'.png')
                frame('perspective')
                page.locator('#focus').click();frame('close')
                page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);page.mouse.down();page.mouse.move(box['x']+box['width']/2+130,box['y']+box['height']/2-45,steps=8);page.mouse.up();frame('orbit')
                page.locator('#overview').click();frame('distance')
                # Same synthetic simplified stress scene for every candidate, not actual production scale.
                page.locator('#tabs [data-tab=material]').click();page.locator('#count').select_option('100');page.locator('#benchmark').click()
                expect(page.locator('#status')).to_contain_text('rendered FPS',timeout=8000)
                result.update(renderer=page.locator('#metrics').inner_text(),benchmark=page.locator('#status').inner_text(),page_errors=errors)
                if errors: raise RuntimeError('Page errors: '+str(errors))
                result['status']='rendered'
            finally: browser.close()
    except Exception as e: result['error']=str(e)[:700]
    finally: save()
    return 0 if result['status']=='rendered' else 1

if __name__=='__main__':
    rc=main(sys.argv[1]);sys.exit(rc or 0)
