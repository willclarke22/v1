import sys, json, html, pathlib, io, math, shutil, subprocess
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat, ImageDraw

def run(root,browser):
    root=pathlib.Path(root);job=json.loads((root/'job.json').read_text(encoding='utf8'));channel=job['channel'];video=job.get('video',False);times=job.get('times',[]);frame=(root/'frame.html').read_text(encoding='utf8')
    assert video or (1<=len(times)<=13 and all(0<=t<=job['duration'] for t in times))
    if video:
        ffmpeg=shutil.which('ffmpeg');assert ffmpeg, 'FFmpeg missing on PATH; install FFmpeg and restart Studio'
        fps=job['fps'];assert fps in (15,24) and 0<job['duration']<=120
        total=math.ceil(job['duration']*fps)

    ctx=browser.new_context(viewport={'width':960,'height':540},offline=True,service_workers='block');blocked=[];errors=[]
    def route(r):
        if r.request.url.startswith(('data:','blob:','about:')):r.continue_()
        else:blocked.append(r.request.url[:200]);r.abort()
    ctx.route('**/*',route);page=ctx.new_page();page.set_default_timeout(8000);page.on('pageerror',lambda e:errors.append(str(e)[:300]));page.on('popup',lambda q:q.close())
    page.set_content('<!doctype html><style>body{margin:0}iframe{display:block;width:960px;height:540px;border:0}</style><script>window.events=[];window.channel='+json.dumps(channel)+';addEventListener("message",e=>{if(e.source===document.querySelector("iframe")?.contentWindow&&e.data?.channel===channel)events.push(e.data)})</script><iframe sandbox="allow-scripts" srcdoc="'+html.escape(frame,quote=True)+'"></iframe>')
    page.wait_for_function('events.some(e=>e.kind==="ready"||e.kind==="error")');page.wait_for_timeout(350)
    def sample(t):
        page.evaluate('t=>{events=[];document.querySelector("iframe").contentWindow.postMessage({channel,kind:"render",details:{cueId:"film",time:t,progress:0,playing:false}},"*")}',t)
        page.wait_for_function('arg=>events.some(e=>e.kind==="error"||(e.kind==="render_ack"&&Math.abs(e.details.time-arg)<0.00001))',arg=t)
        if not video:page.wait_for_timeout(100)
        assert not errors and not blocked and not page.evaluate('events.some(e=>e.kind==="error")'),(errors,blocked,page.evaluate('events'))
        return Image.open(io.BytesIO(page.locator('iframe').screenshot(timeout=8000))).convert('RGB')
    if video:
        args=[ffmpeg,'-hide_banner','-loglevel','error','-nostdin','-y','-f','rawvideo','-pixel_format','rgb24','-video_size','960x540','-framerate',str(fps),'-i','pipe:0']
        tracks=job.get('tracks',[])
        for track in tracks:
            assert track['file'].startswith('voice-') and track['file'].endswith('.wav') and '/' not in track['file'] and '\\' not in track['file']
            args+=['-i',str(root/track['file'])]
        if tracks:
            filters=[]
            for i,tr in enumerate(tracks):
                assert 0<=tr['start']<tr['end']<=job['duration']
                delay=round(tr['start']*1000);slot=tr['end']-tr['start']
                filters.append(f'[{i+1}:a]aresample=48000,aformat=channel_layouts=mono,atrim=duration={slot:.6f},adelay={delay}:all=1[a{i}]')
            filters.append(''.join(f'[a{i}]' for i in range(len(tracks)))+f'amix=inputs={len(tracks)}:normalize=0,apad,atrim=duration={total/fps:.8f}[mix]')
            args+=['-filter_complex',';'.join(filters),'-map','0:v','-map','[mix]','-c:a','aac','-b:a','128k']
        else:args+=['-map','0:v','-an']
        args+=['-c:v','libx264','-preset','fast','-crf','20','-maxrate','1350k' if fps==15 else '2400k','-bufsize','2700k' if fps==15 else '4800k','-pix_fmt','yuv420p','-movflags','+faststart','-t',f'{total/fps:.8f}',str(root/'film.mp4')]
        with open(root/'ffmpeg.log','wb') as log:
            proc=subprocess.Popen(args,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=log)
            try:
                for i in range(total):
                    t=i/fps;im=sample(t)
                    # Timed captions for captions-only projects. Local narration stays visually unmodified.
                    if not tracks:
                        n=next((n for n in job.get('narration',[]) if n['start']<=t<n['end']),None)
                        if n:
                            import textwrap
                            from PIL import ImageFont
                            try: font=ImageFont.truetype('arial.ttf',20)
                            except OSError:
                                try: font=ImageFont.truetype('DejaVuSans.ttf',20)
                                except OSError: font=ImageFont.load_default()
                            lines=textwrap.wrap(n['text'],width=80);d=ImageDraw.Draw(im);height=26*len(lines)+12;y=540-height-12;d.rectangle((35,y,925,528),fill='#101018')
                            for j,line in enumerate(lines):d.text((480,y+6+j*26),line,font=font,anchor='mt',fill='white')
                    proc.stdin.write(im.tobytes())
                    if i%12==0 or i==total-1:(root/'progress.json').write_text(json.dumps({'frames':i+1,'total':total}))
                proc.stdin.close();assert proc.wait(timeout=120)==0,'FFmpeg encoding failed'
            finally:
                if proc.poll() is None:proc.kill();proc.wait()
        (root/'report.json').write_text(json.dumps({'passed':True,'frames':total,'fps':fps,'duration':total/fps,'timeline_duration':job['duration'],'audio':bool(tracks),'width':960,'height':540,'network_attempts':blocked,'limitation':'Deterministic timeline re-render, not a recording of learner interaction.'}))
    else:
        images=[];text_samples=[]
        for t in times:
            images.append(sample(t))
            # Actual DOM/SVG geometry at sampled instants; canvas text is not discoverable.
            try:
                entries=page.frames[1].evaluate("""()=>{const out=[];const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=walker.nextNode())&&out.length<40){const e=n.parentElement,s=n.textContent.trim();if(!s||!e||e.closest('script,style,template,noscript'))continue;const st=getComputedStyle(e);if(st.visibility!=='visible'||st.display==='none'||Number(st.opacity)===0)continue;const r=document.createRange();r.selectNodeContents(n);const b=r.getBoundingClientRect();if(b.width<=0||b.height<=0)continue;out.push({text:s.slice(0,120),height:Math.round(b.height*10)/10,clipped:b.x<-.5||b.y<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5,small:b.height<12});}return out;}""")
                text_samples.append({'t':t,'visible_text_nodes':len(entries),'flagged':[e for e in entries if e['small'] or e['clipped']][:8]})
            except Exception:
                text_samples.append({'t':t,'unavailable':True})
        again=sample(times[0]);delta=lambda a,b:sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3
        reverse=delta(images[0],again);assert reverse<3,('Reverse seek mismatch',reverse)
        # Contact sheet, no fake motion playback; chronological samples only.
        sheet=Image.new('RGB',(960,((len(images)+1)//2)*294),'#171a24');draw=ImageDraw.Draw(sheet)
        for i,(t,im) in enumerate(zip(times,images)):
            x=i%2*480;y=i//2*294;sheet.paste(im.resize((480,270)),(x,y));draw.text((x+10,y+275),f'{t:.2f}s',fill='white')
        sheet.save(root/'sheet.jpg',quality=84)
        for quality in [72,60,48]:
            if (root/'sheet.jpg').stat().st_size<=700000:break
            sheet.save(root/'sheet.jpg',quality=quality)
        (root/'report.json').write_text(json.dumps({'passed':True,'times':times,'reverse_delta':reverse,'adjacent_deltas':[round(delta(a,b),3) for a,b in zip(images,images[1:])],'network_attempts':blocked,'readability':{'kind':'sampled DOM/SVG geometry only','samples':text_samples,'limitation':'Small or clipped text flags only. Does not detect canvas text, occlusion or reading duration; not a full historical readcheck.'},'limitation':'Sampled frames only, not video or learner evidence.'}))

if __name__ == "__main__":
    with sync_playwright() as p:
        opts={"headless":True,"args":["--disable-dev-shm-usage"]}
        if sys.platform.startswith("linux") and shutil.which("chromium"):
            opts.update(executable_path=shutil.which("chromium"));opts["args"].append("--no-sandbox")
        browser=p.chromium.launch(**opts)
        try:run(sys.argv[1],browser)
        finally:browser.close()
