"""Real Chromium geometry fixture using actual Learning Space CSS and layout helper.
No server, external requests, or learner data. Not a full React app test.
"""
from pathlib import Path
import sys, shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[3]
ui=root/'ui'/'learning-space-v2'
css=(ui/'space.module.css').read_text(encoding='utf-8')
helper=(ui/'composer-clearance.mjs').read_text(encoding='utf-8').replace('export function','function',1)
source=(ui/'learning-space.tsx').read_text(encoding='utf-8')
assert 'ref={shellRef}' in source and 'ref={composerRef}' in source and 'observeComposerClearance(shell,composer)' in source
with sync_playwright() as pw:
    opts={'headless':True,'args':['--disable-dev-shm-usage']}
    if sys.platform.startswith('linux') and shutil.which('chromium'):
        opts.update(executable_path=shutil.which('chromium'));opts['args'].append('--no-sandbox')
    browser=pw.chromium.launch(**opts)
    try:
        page=browser.new_page(viewport={'width':1280,'height':800})
        page.route('**/*',lambda route:route.abort())
        page.set_content('<style>body{margin:0;box-sizing:border-box}*,*:before,*:after{box-sizing:inherit}</style><main class="space"><div class="shell"><div class="world"><div class="discoveryThumbnail"><div class="discoveryChoices"><div class="discoveryQuestion">An A2 question with several options</div><div style="height:500px">Long discovery content</div><button id="answer">Answer</button></div></div></div><div class="bottomComposer"><form style="display:flex"><textarea rows="3"></textarea><button>Send</button></form><p>Live learning</p></div></div></main>')
        page.add_style_tag(content=css)
        page.add_script_tag(content=helper+'\nwindow.cleanup=observeComposerClearance(document.querySelector(".shell"), document.querySelector(".bottomComposer"));')
        def check():
            page.wait_for_function("""() => {const a=document.querySelector('.discoveryThumbnail').getBoundingClientRect(), b=document.querySelector('.bottomComposer').getBoundingClientRect();return a.bottom <= b.top-11 && a.height>0 && a.top>=0}""")
            a=page.locator('.discoveryThumbnail'); assert a.evaluate('(el)=>el.scrollHeight>el.clientHeight')
            page.locator('#answer').scroll_into_view_if_needed();page.locator('#answer').click(trial=True)
        check()
        page.locator('.bottomComposer textarea').evaluate("el=>el.style.height='140px'")
        check()
        page.locator('.bottomComposer p').evaluate("el=>el.innerHTML='Long status<br>Second line<br>Third line'")
        check()
        page.set_viewport_size({'width':1024,'height':640});check()
        page.locator('.shell').evaluate("el=>el.classList.add('leftClosed','rightClosed')");check()
        page.set_viewport_size({'width':650,'height':720});page.wait_for_function("()=>document.querySelector('.discoveryThumbnail').getBoundingClientRect().bottom < document.querySelector('.bottomComposer').getBoundingClientRect().top")
        page.evaluate('window.cleanup()');assert page.locator('.shell').evaluate("el=>el.style.getPropertyValue('--mw-discovery-bottom')") == ''
    finally: browser.close()
print('PASS A2 clearance: tall content, composer expansion, multiline status, viewport resize, sidebars, mobile flow, cleanup and clickable answer.')
