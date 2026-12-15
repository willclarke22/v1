"""Exercise actual Python worker and engine loading control with fake neural dependencies.
No real weights, network, user text, or provider calls.
"""
import hashlib, json, pathlib, shutil, subprocess, sys, tempfile, uuid, wave
HERE=pathlib.Path(__file__).resolve().parent
with tempfile.TemporaryDirectory(prefix='myway-voice-protocol-') as d:
    root=pathlib.Path(d)/'scripts'/'sandbox'/'voice-lab'; root.mkdir(parents=True); cache=root/'cache'; cache.mkdir()
    for name in ('kokoro-worker.py','kokoro-batch.py','voice_lab.py'): shutil.copyfile(HERE/name,root/name)
    (root/'kokoro_onnx.py').write_text('''class Kokoro:
    def __init__(self,*args):
        global loaded
        assert not globals().get('loaded',False)
        loaded=True
    def create(self,*args,**kwargs): return bytes(48000),24000
''',encoding='utf-8')
    (root/'soundfile.py').write_text('''import wave
def write(out,samples,rate,**kwargs):
    with wave.open(out,'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes(samples)
''',encoding='utf-8')
    packages={'kokoro-onnx':'0.6.1','onnxruntime':'1.22.0'}
    for name,version in packages.items():
        dist=root/(name.replace('-','_')+'-'+version+'.dist-info');dist.mkdir();(dist/'METADATA').write_text(f'Metadata-Version: 2.1\nName: {name}\nVersion: {version}\n',encoding='utf-8')
    hashes={}
    for name in ('kokoro-v1.0.onnx','voices-v1.0.bin'):
        b=name.encode();(cache/name).write_bytes(b);hashes[name]=hashlib.sha256(b).hexdigest()
    (cache/'assets.json').write_text(json.dumps({'sha256':hashes}),encoding='utf-8')
    (cache/'packages.txt').write_text(''.join(f'{k}=={v}\n' for k,v in packages.items()),encoding='utf-8')
    identity={'engine':'kokoro-onnx-v1','voice':'af_heart','speed':1,'package':'0.6.1','sha256':hashes,'packages_sha256':hashlib.sha256((cache/'packages.txt').read_bytes()).hexdigest(),'packages':packages}
    with subprocess.Popen([sys.executable,'-B','-u',str(root/'kokoro-worker.py'),str(cache)],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True,encoding='utf-8') as child:
        try:
            def call(action,ident=identity,**kwargs):
                rid=uuid.uuid4().hex;child.stdin.write(json.dumps({'id':rid,'action':action,'identity':ident,**kwargs})+'\n');child.stdin.flush();r=json.loads(child.stdout.readline());assert r['id']==rid;return r
            first=call('preflight');assert first['ok'] and first['cold']
            for i in range(2):
                jobdir=root/('myway-kokoro-'+str(i));jobdir.mkdir();job=jobdir/'job.json';voice={**identity,'voice':'af_heart' if i==0 else 'am_michael'}
                job.write_text(json.dumps({'identity':voice,'voice':voice['voice'],'texts':['Fixture speech.']}),encoding='utf-8')
                r=call('synthesize',voice,job=str(job));assert r['ok'] and not r['cold']
                with wave.open(str(jobdir/'0.wav'),'rb') as w:assert w.getnframes()==24000 and w.getframerate()==24000
            (cache/'voices-v1.0.bin').write_bytes(b'modified');assert not call('preflight')['ok']
            assert child.wait(timeout=10)==0
        finally:
            if child.poll() is None:child.kill();child.wait()
print('PASS actual Python worker protocol with fake neural modules: one model load, two PCM batches, voice switch, changed asset refusal.')
