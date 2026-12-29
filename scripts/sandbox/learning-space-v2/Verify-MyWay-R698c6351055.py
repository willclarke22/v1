"""Run after starting MyWay. Fresh browser context; no learner messages."""
from pathlib import Path
from urllib.parse import urlsplit
import os
from playwright.sync_api import sync_playwright

browsers = Path.cwd()/'.myway-patch-backups/r62b4-browser-runtime/browsers'
if browsers.is_dir():
    os.environ['PLAYWRIGHT_BROWSERS_PATH'] = str(browsers)

def verify(browser):
    page = browser.new_page(service_workers='block', viewport={'width':1500,'height':900})
    blocked, seen, errors = set(), set(), []
    def guard(route):
        req = route.request
        url = urlsplit(req.url)
        if url.port == 8880:
            blocked.add(url.path)
            return route.abort()
        if url.hostname != '127.0.0.1' or url.port not in (3001, 3006):
            return route.abort()
        if url.port == 3006 and req.method not in ('GET','OPTIONS') and url.path != '/cf/layout':
            blocked.add(url.path)
            return route.abort()
        route.continue_()
    def observed(response):
        url = urlsplit(response.url)
        if url.port == 3006 and response.request.method != 'OPTIONS' and response.ok:
            seen.add(url.path)
    # Diagnostic only in this temporary browser. Preserve the original warning.
    page.add_init_script("""(() => {
      const warn=console.warn;
      console.warn=function(...args){
        if (!window.__clock1056 && args.some(v=>typeof v==='string' && v.includes('THREE.Clock'))){
          window.__clock1056=String(new Error().stack||'').split('\\n').slice(1,9)
            .map(line=>line.replace(/[?#].*$/,'').slice(0,190));
        }
        return warn.apply(this,args);
      };
    })();""")
    page.route('**/*',guard)
    page.on('response',observed)
    page.on('pageerror',lambda err:errors.append(type(err).__name__))
    def wait(path):
        for _ in range(200):
            if path in seen:
                return
            page.wait_for_timeout(100)
        raise RuntimeError('No successful local response for '+path)
    def tab(name):
        page.get_by_role('group',name='Learning Space sidebar view').get_by_role('button',name=name,exact=True).click()
    try:
        page.goto('http://127.0.0.1:3001/learning-space',wait_until='domcontentloaded',timeout=120000)
        page.get_by_text('635.10.5.6 · Conversation First', exact=True).wait_for(state='attached',timeout=60000)
        wait('/cf/init')
        wait('/cf/artwork-catalog')
        tab('Topics')
        wait('/cf/layout')
        tab('Model A2')
        wait('/cf/a2-summary')
        tab('Model B')
        wait('/cf/history')
        tab('Environments')
        page.get_by_role('button',name='Preview Pixel Grove demo',exact=True).wait_for(state='attached')
        page.wait_for_timeout(4500)
        trace=page.evaluate('window.__clock1056 || []')
        print('Three.js Clock warning:', 'observed' if trace else 'not observed')
        for frame in trace:
            print(frame)
        if blocked or errors:
            raise RuntimeError('Unexpected requests or uncaught browser errors')
        print('PASS 6351056 browser startup, catalog, layout, A2, Model B and Environments without port 8880')
        print('Local poster response:', 'available' if '/cf/pilot-poster' in seen else 'not verified')
    finally:
        print('Blocked legacy or unexpected service paths:',sorted(blocked),'Browser error count:',len(errors))
        page.close()

if __name__ == '__main__':
    with sync_playwright() as p:
        b=p.chromium.launch(headless=True)
        try:
            verify(b)
        finally:
            b.close()
