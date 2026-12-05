"""Offline, deterministic cue replay. No learner browser or event-store access."""
import json,sys,os,html,math,shutil,subprocess,hashlib,wave,time
from pathlib import Path

def ffmpeg_path():
    p=shutil.which('ffmpeg')
    if p:return p
    try:
        import imageio_ffmpeg
        p=imageio_ffmpeg.get_ffmpeg_exe()
        if not Path(p).is_file():raise RuntimeError('FFmpeg executable missing')
        return p
    except (ImportError,RuntimeError,OSError) as e:
        raise RuntimeError('FFmpeg unavailable; launch with -PrepareReplay') from e

def render(job, screenshots_only=False, fallback_reason=None):
    from playwright.sync_api import sync_playwright
    fps=job['fps']; w=job['width']; h=job['height']; ff=None if screenshots_only else ffmpeg_path(); root=Path(job['output']).parent
    stills=[]; sample_limit=min(72,max(1,int(job.get("sample_limit",72)))); deadline=time.monotonic()+float(job.get("video_deadline_seconds",600)) if not screenshots_only else None; still_dir=root/'screenshots'; still_dir.mkdir(exist_ok=True)
    def make_parent(source):
        if not source.get('frame'):
            return '<!doctype html><html><body style="margin:0;background:#091320;color:#eef4ff;font:32px system-ui;display:grid;place-items:center;height:100vh"><main id="caption" style="max-width:85%;text-align:center"></main></body></html>'
        frame=Path(source['frame']).read_text(encoding='utf-8')
        csp=source['csp'].replace('; sandbox allow-scripts','')
        frame=frame.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="'+html.escape(csp,quote=True)+'">',1)
        return '''<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#091320;overflow:hidden}iframe{width:100vw;height:100vh;border:0;display:block}#caption{position:fixed;bottom:10px;left:5%;right:5%;text-align:center;background:#07101ee8;color:white;padding:8px;font:18px system-ui;border-radius:8px;display:none}</style></head><body><iframe sandbox="allow-scripts" srcdoc="'''+html.escape(frame,quote=True)+'''"></iframe><div id="caption"></div><script>window.events=[];window.addEventListener('message',e=>{if(e.source===document.querySelector('iframe').contentWindow){events.push(e.data);if(events.length>20)events.shift();}});</script></body></html>'''
    videoOnly=root/'video-only.mp4';audioFile=root/'audio.wav';samples=bytearray();timeline=[];cursor=0;blocked=[]
    cmd=[ff,'-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',str(fps),'-vcodec','png','-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','24','-pix_fmt','yuv420p',str(videoOnly)]
    with open(root/'ffmpeg.log','wb') as log:
        proc=None if screenshots_only else subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=log)
        try:
            with sync_playwright() as pw:
                args=['--disable-dev-shm-usage']
                # Use Playwright's paired Chromium on Windows; test override only on Linux.
                launch={'headless':True,'args':args}
                if sys.platform.startswith('linux') and shutil.which('chromium'):launch.update(executable_path=shutil.which('chromium'),args=args+['--no-sandbox'])
                browser=pw.chromium.launch(**launch)
                try:
                    ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,offline=True,service_workers='block');ctx.route('**/*',lambda r:(blocked.append(r.request.url[:300]),r.abort()))
                    page=ctx.new_page();current_source=None
                    cue_count=len(job['cues']); selected=set(range(cue_count)) if cue_count<=sample_limit else {round(i*(cue_count-1)/(sample_limit-1)) for i in range(sample_limit)} if sample_limit>1 else {0}
                    for cue_index,cue in enumerate(job['cues']):
                        source_id=cue.get('source_id',job['artifact_id']);source=job.get('sources',{}).get(source_id,job);visual=bool(source.get('frame'))
                        if current_source!=source_id:
                            page.set_content(make_parent(source),wait_until='load',timeout=12000);current_source=source_id
                            if visual:
                                page.wait_for_function('events.some(e=>e.kind==="ready"||e.kind==="error")',timeout=20000)
                                if page.evaluate('events.some(e=>e.kind==="error")'):raise RuntimeError('Scene initialization rejected: '+str(page.evaluate('events.find(e=>e.kind==="error")?.details?.message'))[:300])
                        count=max(1,math.ceil(cue['duration']*fps));framesize=count*24000//fps;start=cursor/fps
                        if cue['audio'] and not screenshots_only:
                            pcm=subprocess.check_output([ff,'-hide_banner','-loglevel','error','-i',cue['audio'],'-ar','24000','-ac','1','-f','s16le','pipe:1'],timeout=20)
                            if abs(len(pcm)/48000-cue['duration'])>.15:raise RuntimeError('Measured audio differs from replay cue')
                        else:pcm=b''
                        if not screenshots_only:samples.extend(pcm[:framesize*2].ljust(framesize*2,b'\0'))
                        page.evaluate('cue=>{const c=document.querySelector("#caption");c.textContent=cue.text;c.style.display=cue.audio?"none":"block";}',{'text':cue['text'],'audio':bool(cue['audio']) and visual})
                        sample_indices=(sorted({0,count//2,count-1}) if cue_count<=sample_limit//3 else [count//2]) if cue_index in selected else []
                        for i in (sample_indices if screenshots_only else range(count)):
                            if deadline is not None and time.monotonic()>deadline:raise RuntimeError('Video rendering time budget exceeded; preserving sampled replay instead')
                            if visual:
                                page.evaluate('x=>{events=[];document.querySelector("iframe").contentWindow.postMessage({channel:x.channel,kind:"render",details:{cueId:x.cue,progress:x.progress,time:x.time,playing:true}},"*");}',{'channel':source['channel'],'cue':cue['id'],'progress':min(1,i/fps/cue['duration']),'time':cue.get('source_local_start',start)+i/fps})
                                page.wait_for_function('events.some(e=>e.kind==="render_ack"||e.kind==="error")',timeout=4000)
                                if page.evaluate('events.some(e=>e.kind==="error")'):raise RuntimeError('Scene rendering rejected at '+cue['id']+' frame '+str(i)+': '+str(page.evaluate('events.find(e=>e.kind==="error")?.details?.message'))[:300])
                            # Worker ack precedes canvas compositor presentation. Wait two browser frames for the transferred surface.
                            if visual:page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
                            if not screenshots_only or i in sample_indices:
                                png=page.screenshot(type='png',animations='disabled',timeout=5000)
                                if i in sample_indices and len(png)<=4*1024*1024 and sum(x['bytes'] for x in stills)+len(png)<=24*1024*1024:
                                    name=f'frame-{len(stills):03d}.png'; (still_dir/name).write_bytes(png)
                                    stills.append({'file':name,'cue_id':cue['id'],'artifact_id':source_id,'time':start+i/fps,'source_time':cue.get('source_local_start',start)+i/fps,'bytes':len(png),'sha256':hashlib.sha256(png).hexdigest()})
                                if proc:proc.stdin.write(png)
                        cursor+=count
                        timeline.append({'cue_id':cue['id'],'artifact_id':source_id,'artifact_sha256':source.get('artifact_sha256'),'revision_id':cue.get('revision_id'),'source_local_start':cue.get('source_local_start',start),'start':start,'end':cursor/fps,'frames':count,'source_audio_seconds':cue['duration'] if cue['audio'] else None,'audio_sha256':cue['audio_sha256'],'provider':cue['provider']})
                    if blocked:raise RuntimeError('Unexpected network request during replay')
                finally:browser.close()
            if proc:
                proc.stdin.close()
                if proc.wait(timeout=40):raise RuntimeError('Video encoder failed')
        finally:
            if proc and proc.poll() is None:proc.kill();proc.wait()
    if not screenshots_only:
        with wave.open(str(audioFile),'wb') as a:a.setnchannels(1);a.setsampwidth(2);a.setframerate(24000);a.writeframes(samples)
        subprocess.run([ff,'-hide_banner','-loglevel','error','-y','-i',str(videoOnly),'-i',str(audioFile),'-c:v','copy','-c:a','aac','-b:a','96k','-movflags','+faststart',str(job['output'])],check=True,timeout=40)
    Path(job['manifest']).write_text(json.dumps({'status':'screenshots_only' if screenshots_only else 'complete','reason':fallback_reason,'screenshots':stills,'sampled_cue_count':len({(x['artifact_id'],x['cue_id']) for x in stills}),'total_cues':len(job['cues']),'kind':'independent_linear_replay_not_actual_learner_session','artifact_id':job['artifact_id'],'artifact_sha256':job['artifact_sha256'],'html_sha256':job['html_sha256'],'fps':fps,'width':w,'height':h,'frame_count':cursor,'duration_seconds':cursor/fps,'cues':timeline,'limitations':['Independent sandboxed scene replay, not a capture of the live browser.','Screenshots are sampled cue frames, not exact learner interactions; screenshot-only mode jumps between sample times.','No learner clicks, pauses or probe answers are replayed. See original learner events.','Cue boundaries rounded up to the next video frame; silence pads each cue.','Supported isolated HTML/SVG and native canvas scenes (GPU capability dependent), Full video is bounded to 600 seconds and 72 cues; longer experiences use sampled cue frames.','Audio tracks use cached exact cue resources or silence with captions.']},indent=2),encoding='utf-8')
if __name__=='__main__':
    try:
        job=json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
        try:
            if job.get('screenshots_only'):render(job,screenshots_only=True,fallback_reason='Long composition: sampled replay instead of full video')
            else:render(job)
        except Exception as e:
            reason=(type(e).__name__+': '+str(e))[:500]
            # Preserve no invalid or partial video; independently sample the same scene.
            Path(job['output']).unlink(missing_ok=True)
            render(job,screenshots_only=True,fallback_reason=reason)
    except Exception as e:print(type(e).__name__+': '+str(e)[:600],file=sys.stderr);sys.exit(1)
