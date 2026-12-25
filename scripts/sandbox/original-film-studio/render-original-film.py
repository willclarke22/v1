"""Offline, deterministic frame capture and encoding for pinned original MyWay scene sources."""
import ast, base64, hashlib, io, json, os, pathlib, re, shutil, subprocess, sys
from contextlib import contextmanager
from fractions import Fraction
from importlib import metadata
from PIL import Image, ImageChops, ImageStat, ImageDraw

W,H=1920,1080
def digest(data): return hashlib.sha256(data).hexdigest()
def hash_file(file):
    h=hashlib.sha256()
    with open(file,'rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''): h.update(chunk)
    return h.hexdigest()
def executable(name):
    p=shutil.which(name)
    if not p: raise RuntimeError(f'Missing existing local {name} executable on PATH; no installation attempted.')
    return pathlib.Path(p).resolve()
def command(args,timeout=120):
    r=subprocess.run([str(x) for x in args],capture_output=True,timeout=timeout,check=False)
    if r.returncode: raise RuntimeError(f'Local command failed: {pathlib.Path(args[0]).name} | {r.stderr.decode("utf8","replace")[-600:]}')
    return r.stdout
def tool_identity(p,kind):
    text=command([p,'-version'],10).decode('utf8','replace')
    return {'kind':kind,'identity_kind':'content-sha256','sha256':hash_file(p),'version_line':text.splitlines()[0][:240],'configuration_flags':sorted(set(re.findall(r'--(?:enable|disable)-[a-z0-9-]+',text,re.I)))[:250]}
def package_identity(name):
    d=metadata.distribution(name);raw=d.read_text('METADATA')
    if raw is None: raise RuntimeError('Missing package metadata for '+name)
    return {'kind':name,'identity_kind':'metadata-sha256','sha256':digest(raw.encode('utf8')),'version':d.version}
def thumb_delta(a,b):return sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3
def small(im):return im.resize((320,180),Image.Resampling.LANCZOS)
def jpeg(im,out,qualities,limit):
    for quality in qualities:
        im.save(out,'JPEG',quality=quality,optimize=True,subsampling=0 if im.width==W else 2)
        if out.stat().st_size<=limit:return
    raise RuntimeError('JPEG budget exceeded')
def source_page(source):
    # Only the trusted, hash-pinned source is executed; no user/model input, network or external resources.
    if re.search(r'</script',source,re.I):raise RuntimeError('Closing script token not permitted in authored scene source')
    return '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'; font-src \'none\'; media-src \'none\'; worker-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'"><style>html,body{margin:0;overflow:hidden;background:black}canvas{display:block;width:1920px;height:1080px}</style><canvas id="stage" width="1920" height="1080"></canvas><script>'+source+'</script>'
@contextmanager
def sampler(spec,source_bytes,runtime):
    if spec['backend']=='pillow-python':
        # Authored, pinned fixture source only (not user/model generated); deliberately narrow imports.
        tree=ast.parse(source_bytes.decode('utf8'),filename='authored-raster-scene')
        for node in ast.walk(tree):
            if isinstance(node,ast.Import) and any(a.name!='math' for a in node.names):raise RuntimeError('Unapproved native-scene import')
            if isinstance(node,ast.ImportFrom) and (node.module!='PIL' or any(a.name not in ('Image','ImageDraw') for a in node.names)):raise RuntimeError('Unapproved native-scene import')
            if isinstance(node,ast.Call) and isinstance(node.func,ast.Name) and node.func.id in ('open','exec','eval','compile','__import__','input'):raise RuntimeError('Unapproved native-scene call')
        namespace={};exec(compile(tree,'authored-raster-scene','exec'),namespace)
        render=namespace.get('render')
        if not callable(render):raise RuntimeError('Missing native render contract')
        def sample(i):
            im=render(i/spec['fps'])
            if not isinstance(im,Image.Image) or im.mode!='RGB' or im.size!=(W,H):raise RuntimeError('Native scene must return native-size RGB Image')
            buf=io.BytesIO();im.save(buf,'PNG',compress_level=2);return buf.getvalue()
        yield sample,[],[]
        return
    if spec['backend']!='canvas-js':raise RuntimeError('Unknown scene backend')
    fps=spec['fps']
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        chosen=pathlib.Path(p.chromium.executable_path)
        if not chosen.is_file() and sys.platform.startswith('linux') and shutil.which('chromium'):chosen=pathlib.Path(shutil.which('chromium')).resolve()
        if not chosen.is_file():raise RuntimeError('Qualified local Chromium executable not found. Use existing MyWay browser runtime; no installation attempted.')
        args=['--disable-dev-shm-usage','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-breakpad']
        if sys.platform.startswith('linux'):args.append('--no-sandbox')
        browser=p.chromium.launch(executable_path=str(chosen),headless=True,args=args)
        runtime.append(package_identity('playwright'))
        runtime.append({'kind':'chromium-executable','identity_kind':'content-sha256','sha256':hash_file(chosen.resolve()),'version':browser.version,'identity_limit':'executable only, not bundled dependency closure'})
        ctx=browser.new_context(viewport={'width':W,'height':H},device_scale_factor=1,offline=True,service_workers='block',accept_downloads=False)
        attempts=[];errors=[]
        def route(r):
            if r.request.url.startswith(('about:','data:')):r.continue_()
            else:attempts.append('blocked-resource');r.abort()
        ctx.route('**/*',route)
        page=ctx.new_page();page.set_default_timeout(15000)
        page.on('pageerror',lambda e:errors.append(str(e)[:240]))
        page.on('console',lambda e:errors.append(e.text[:240]) if e.type=='error' else None)
        page.on('popup',lambda other:other.close())
        try:
            page.set_content(source_page(source_bytes.decode('utf8')),wait_until='load')
            def sample(i):
                encoded=page.evaluate("""t=>{const c=document.getElementById('stage');if(c.width!==1920||c.height!==1080||typeof window.MyWayOriginalFilm?.render!=='function')throw Error('Invalid stage contract');const r=window.MyWayOriginalFilm.render(t);if(r&&typeof r.then==='function')throw Error('Render must be synchronous');return c.toDataURL('image/png');}""",i/fps)
                if errors or attempts:raise RuntimeError('Scene had errors or attempted a network resource: '+str(errors[:2]))
                if not encoded.startswith('data:image/png;base64,') or len(encoded)>18*1024*1024:raise RuntimeError('Invalid canvas frame')
                return base64.b64decode(encoded.split(',',1)[1],validate=True)
            yield sample,attempts,errors
        finally:ctx.close();browser.close()

def run(jobdir):
    spec=json.loads((jobdir/'scene-spec.json').read_text('utf8'))
    source_bytes=(jobdir/'scene-source.txt').read_bytes()
    if digest(source_bytes)!=spec['source_sha256']:raise RuntimeError('Scene source identity changed')
    if (spec['width'],spec['height'])!=(W,H) or spec['fps'] not in (15,24,30):raise RuntimeError('Unsupported local film settings')
    fps=spec['fps'];duration=spec['duration_seconds'];count=round(duration*fps)
    if not 32<=count<=900 or duration!=count/fps or not 0<=spec['hero_frame']<count:raise RuntimeError('Invalid timeline length')
    indices=sorted({int(i*(count-1)/12+.5) for i in range(13)})
    if len(indices)!=13:raise RuntimeError('Insufficient distinct sample times')
    samples={};hero=spec['hero_frame'];needed=set(indices)|{hero}
    ffmpeg=executable('ffmpeg');ffprobe=executable('ffprobe')
    encoders=command([ffmpeg,'-hide_banner','-encoders'],10).decode('utf8','replace')
    if not re.search(r'^\s*V[^\s]*\s+libx264\s',encoders,re.M):raise RuntimeError('Existing FFmpeg lacks libx264; no dependency installation attempted.')
    runtime=[tool_identity(ffmpeg,'ffmpeg'),tool_identity(ffprobe,'ffprobe'),{'kind':'python','identity_kind':'content-sha256','sha256':hash_file(pathlib.Path(sys.executable).resolve()),'version':sys.version.split()[0]},package_identity('Pillow') ]
    video=jobdir/'film.mp4'
    log=jobdir/'ffmpeg.log'
    with sampler(spec,source_bytes,runtime) as (sample,attempts,errors):
        # Stream lossless authored frames; no huge frame directory or wall-clock recording.
        with open(log,'wb') as diag:
            enc=subprocess.Popen([str(ffmpeg),'-hide_banner','-loglevel','error','-nostdin','-y','-f','image2pipe','-vcodec','png','-framerate',str(fps),'-i','pipe:0','-map','0:v:0','-an','-sn','-dn','-map_metadata','-1','-threads','2','-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart','-frames:v',str(count),str(video)],stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=diag)
            try:
                for i in range(count):
                    png=sample(i)
                    if i in needed:
                        im=Image.open(io.BytesIO(png)).convert('RGB')
                        if im.size!=(W,H):raise RuntimeError('Non-native frame size')
                        samples[i]=im
                    enc.stdin.write(png)
                    if (i+1)%fps==0 or i==count-1:print(f'Captured {i+1}/{count} native 1080p frames',flush=True)
                enc.stdin.close()
                if enc.wait(timeout=120)!=0:raise RuntimeError('FFmpeg encoding failed')
            except (BrokenPipeError,RuntimeError) as exc:
                diag.flush()
                detail=log.read_text(encoding='utf8',errors='replace')[-500:]
                raise RuntimeError(str(exc)+(' | '+detail if detail else '')) from exc
            finally:
                if enc.poll() is None:
                    enc.kill();enc.wait()
                if enc.stdin and not enc.stdin.closed:enc.stdin.close()
        reverse=[]
        for i in [indices[-1],indices[6],indices[0],hero]:
            im=Image.open(io.BytesIO(sample(i))).convert('RGB')
            reverse.append({'frame':i,'mean_pixel_delta':round(thumb_delta(small(samples[i]),small(im)),5)})
        motion=[round(thumb_delta(small(samples[a]),small(samples[b])),5) for a,b in zip(indices,indices[1:])]
        contrast=[round(sum(ImageStat.Stat(small(samples[i])).stddev)/3,4) for i in indices]
        if max(x['mean_pixel_delta'] for x in reverse)>.1 or sum(x>.35 for x in motion)<10 or min(contrast)<3 or any(motion[i]<=.35 and motion[i+1]<=.35 for i in range(len(motion)-1)) or attempts or errors:raise RuntimeError('Motion, contrast or deterministic seek qualification failed')
    if not video.is_file() or video.stat().st_size<4096 or video.stat().st_size>64*1024*1024:raise RuntimeError('Encoded video size outside research budget')
    probe=json.loads(command([ffprobe,'-v','error','-count_frames','-show_streams','-show_format','-of','json',video],120))
    streams=probe.get('streams',[])
    if len(streams)!=1 or streams[0].get('codec_type')!='video':raise RuntimeError('Expected exactly one video stream and no audio')
    v=streams[0];actual_duration=float(v.get('duration',probe['format']['duration']))
    if (v.get('width'),v.get('height'))!=(W,H) or v.get('codec_name')!='h264' or v.get('pix_fmt')!='yuv420p' or Fraction(v['avg_frame_rate'])!=fps or int(v.get('nb_read_frames','0'))!=count or abs(actual_duration-duration)>1/fps:raise RuntimeError('Encoded MP4 failed frame count, duration, resolution or codec qualification')
    # Decode the specific hero frame from the finished MP4, not an unrelated illustration.
    frame=jobdir/'poster-frame.png'
    command([ffmpeg,'-v','error','-nostdin','-y','-i',video,'-vf',f'select=eq(n\\,{hero})','-frames:v','1','-threads','1',frame],120)
    im=Image.open(frame).convert('RGB')
    if im.size!=(W,H):raise RuntimeError('Decoded hero size mismatch')
    encoded_delta=round(thumb_delta(small(im),small(samples[hero])),5)
    if encoded_delta>8:raise RuntimeError('Encoded poster frame not consistent with authored hero')
    jpeg(im,jobdir/'poster.jpg',[95,90,82,72,60],2*1024*1024)
    jpeg(im.resize((384,216),Image.Resampling.LANCZOS),jobdir/'thumbnail.jpg',[86,78,70,60,50,40],32768)
    sheet=Image.new('RGB',(4*384,4*240),'#141b24');draw=ImageDraw.Draw(sheet)
    for n,i in enumerate(indices):
        x=n%4*384;y=n//4*240;sheet.paste(samples[i].resize((384,216),Image.Resampling.LANCZOS),(x,y))
        # Numeric labels are review metadata, not a scene font asset.
        draw.text((x+8,y+220),f'frame {i:03d} | {i/fps:.2f}s',fill='#dddddd')
    jpeg(sheet,jobdir/'motion-review.jpg',[93,85,75],2*1024*1024)
    report={'schema':'myway-original-film-technical-receipt-v1','passed':True,'backend':spec['backend'],'authoring_scope':'private-research-technical-only','paid_api_calls':0,'network_attempts':0,'width':W,'height':H,'fps':fps,'frame_count':count,'duration_seconds':duration,'audio_streams':0,'codec':'h264','pix_fmt':'yuv420p','encoded_duration_seconds':actual_duration,'representative_frames':[{'frame':i,'time_seconds':i/fps,'raw_rgb_sha256':digest(samples[i].tobytes()),'contrast':contrast[n]} for n,i in enumerate(indices)],'motion_deltas':motion,'reverse_seek':reverse,'encoded_hero_delta':encoded_delta,'hero_frame':hero,'poster_from_encoded_video':True,'runtime':runtime,'limits':['Motion/contrast checks do not establish artistic or educational quality.','Executable and package metadata fingerprints do not establish full dependency closure or commercial permissions.','No audio, external assets, publisher scenes or network/paid calls.']}
    (jobdir/'technical-receipt.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
    log.unlink(missing_ok=True)
    print(f'PASS actual MP4 {W}x{H}, {count} frames @ {fps} FPS, 13 samples, reverse seek, decoded poster; silent.',flush=True)
if __name__=='__main__':
    try:
        if len(sys.argv)!=2:raise RuntimeError('Expected one private job directory')
        run(pathlib.Path(sys.argv[1]).resolve())
    except Exception as exc:
        print('Original film qualification failed: '+str(exc),file=sys.stderr);sys.exit(1)
