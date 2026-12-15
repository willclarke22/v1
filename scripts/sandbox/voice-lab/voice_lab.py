"""Local-only voice audition, isolated from learner data and live model providers."""
import argparse, hashlib, importlib.metadata, io, json, os, re, secrets, subprocess, sys, tempfile, time, wave
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
VOICES = {'af_heart':'Heart (US)', 'af_bella':'Bella (US)', 'am_michael':'Michael (US)', 'am_fenrir':'Fenrir (US)', 'bm_george':'George (UK)', 'bf_emma':'Emma (UK)'}
PASSAGES = {
    'Cinematic': 'Imagine standing beside a quiet river at night. A tiny lantern drifts past you. Beneath the surface, something invisible begins to move. Follow the light, and watch a pattern emerge from the darkness.',
    'Electromagnetism': 'Electricity and magnetism are two aspects of the same phenomenon. Watch the compass needles curl around the current-carrying wire. Now move the magnet toward the coil. A changing magnetic flux induces an electromotive force. What happens when the magnet stops?',
    'Neuroanatomy': 'The corticobulbar tract carries signals from the cerebral cortex to motor nuclei in the brainstem. An upper motor neuron lesion may spare the forehead. A lower motor neuron lesion of the facial nerve can weaken both the upper and lower face. Apraxia and ataxia are different problems.',
    'Discovery': 'Before we continue, try moving the magnet slowly. Notice what happens to the needle. Now move it in the opposite direction. Did you expect the same result? What changes when you stop moving it altogether?',
}

def digest(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for block in iter(lambda:f.read(1024*1024),b''): h.update(block)
    return h.hexdigest()

def wav_info(data):
    with wave.open(io.BytesIO(data),'rb') as w:
        rate, count, channels, width = w.getframerate(), w.getnframes(), w.getnchannels(), w.getsampwidth()
        if rate < 8000 or count <= 0 or channels not in (1,2) or width not in (1,2,3,4): raise ValueError('Invalid PCM WAV')
        if len(w.readframes(count)) != count*channels*width: raise ValueError('Truncated PCM WAV')
    return {'audio_seconds':count/rate,'sample_rate':rate,'channels':channels,'bits_per_sample':width*8}

def validate(obj):
    if not isinstance(obj,dict) or set(obj) != {'engine','voice','speed','text'}: raise ValueError('Invalid request fields')
    e,v,s,t = (obj[k] for k in ('engine','voice','speed','text'))
    if not isinstance(t,str) or not 1 <= len(t.strip()) <= 1000 or '\0' in t: raise ValueError('Text must be 1–1000 characters')
    if type(s) not in (int,float) or not .75 <= s <= 1.25: raise ValueError('Speed must be 0.75–1.25')
    if e == 'windows':
        if v != 'default' or s != 1: raise ValueError('Windows baseline uses the existing default voice and rate')
    elif e != 'kokoro' or not isinstance(v,str) or v not in VOICES: raise ValueError('Unsupported voice/engine')
    return e,v,float(s),t.strip()

class Engines:
    def __init__(self, cache):
        self.cache = cache; self.model = None; self.identity = None
    def setup_identity(self):
        manifest = json.loads((self.cache/'assets.json').read_text(encoding='utf-8-sig'))
        files = {n:digest(self.cache/n) for n in ('kokoro-v1.0.onnx','voices-v1.0.bin')}
        if files != manifest['sha256']: raise ValueError('Model files differ from prepared inventory; rerun explicit setup')
        version = importlib.metadata.version('kokoro-onnx')
        if version != '0.6.1': raise ValueError('Expected kokoro-onnx 0.6.1')
        self.identity = {'model':'Kokoro v1.0 full precision','package':version,'onnxruntime':importlib.metadata.version('onnxruntime'),'sha256':files,'provider':'CPUExecutionProvider'}
    def synth(self, e,v,s,t):
        start = time.perf_counter(); load=0.0; cold=False
        if e == 'windows':
            if sys.platform != 'win32': raise ValueError('Windows speech requires Windows')
            with tempfile.TemporaryDirectory(prefix='myway-voice-lab-') as folder:
                folder=Path(folder); target=folder/'sample.wav'; meta=folder/'voice.json'; job=folder/'job.json'
                job.write_text(json.dumps({'cues':[{'text':t,'file':str(target)}],'meta':str(meta)},ensure_ascii=False),encoding='utf-8')
                script=ROOT/'scripts/sandbox/learning-intelligence/r62c/local-speech.ps1'
                env={k:x for k,x in os.environ.items() if not re.search(r'API_KEY|TOKEN|SECRET|PASSWORD',k,re.I)}
                subprocess.run(['powershell.exe','-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',str(script),'-JobFile',str(job)],check=True,timeout=120,env=env,capture_output=True)
                data=target.read_bytes(); voice=json.loads(meta.read_text(encoding='utf-8-sig'))
            identity={'model':'Existing Windows System.Speech','voice':voice,'rate':0,'volume':100}; actual=voice
        else:
            if self.model is None:
                cold=True
                if self.identity is None: self.setup_identity()
                os.environ['ONNX_PROVIDER']='CPUExecutionProvider'
                from kokoro_onnx import Kokoro
                self.model=Kokoro(str(self.cache/'kokoro-v1.0.onnx'),str(self.cache/'voices-v1.0.bin'))
                load=time.perf_counter()-start
            import soundfile as sf
            samples, rate=self.model.create(t,voice=v,speed=s,lang='en-gb' if v.startswith('b') else 'en-us')
            out=io.BytesIO(); sf.write(out,samples,rate,format='WAV',subtype='PCM_16'); data=out.getvalue()
            identity=self.identity; actual=v
        elapsed=time.perf_counter()-start; info=wav_info(data)
        return data, {'engine':e,'voice':actual,'speed':s,'text':t,'identity':identity,'cold_load':cold,'load_seconds':round(load,3),'elapsed_seconds':round(elapsed,3),'synthesis_seconds':round(elapsed-load,3),'real_time_factor':round(elapsed/info['audio_seconds'],3),'audio_sha256':hashlib.sha256(data).hexdigest(),'api_cost_usd':0,**info}

class Lab:
    def __init__(self, engines):
        self.engines=engines; self.token=secrets.token_urlsafe(32); self.samples=OrderedDict()
    def generate(self,obj):
        e,v,s,t=validate(obj); data,report=self.engines.synth(e,v,s,t)
        if len(data)>16*1024*1024: raise ValueError('Sample too large')
        wav_info(data); key=secrets.token_hex(16); report={**report,'id':key}
        self.samples[key]=(data,report)
        while len(self.samples)>16 or sum(len(x[0]) for x in self.samples.values())>64*1024*1024: self.samples.popitem(last=False)
        return report

def server(lab, port):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass  # no narration text in logs
        def send_data(self,status,data,ctype,extra=None):
            self.send_response(status); self.send_header('Content-Type',ctype); self.send_header('Content-Length',str(len(data))); self.send_header('Cache-Control','no-store'); self.send_header('X-Content-Type-Options','nosniff'); self.send_header('Referrer-Policy','no-referrer'); self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; media-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
            for k,v in (extra or {}).items(): self.send_header(k,v)
            self.end_headers(); self.wfile.write(data)
        def reply(self,status,obj): self.send_data(status,json.dumps(obj,ensure_ascii=False).encode(),'application/json; charset=utf-8')
        def allowed(self):
            host=f'127.0.0.1:{self.server.server_port}'
            return self.headers.get('Host')==host and self.headers.get('Sec-Fetch-Site') not in ('cross-site','same-site') and self.headers.get('Origin') in (None,'http://'+host)
        def do_GET(self):
            if not self.allowed(): return self.reply(403,{'error':'Local origin only'})
            static={'/':('index.html','text/html; charset=utf-8'),'/lab.js':('lab.js','text/javascript; charset=utf-8'),'/lab.css':('lab.css','text/css; charset=utf-8')}
            if self.path in static:
                name,ctype=static[self.path]; return self.send_data(200,(HERE/name).read_bytes(),ctype)
            if self.path=='/config': return self.reply(200,{'token':lab.token,'voices':VOICES,'passages':PASSAGES,'windows':sys.platform=='win32','kokoro_prepared':(lab.engines.cache/'assets.json').is_file() if hasattr(lab.engines,'cache') else True})
            if self.path=='/report': return self.send_data(200,json.dumps([r for _,r in lab.samples.values()],indent=2).encode(),'application/json',{'Content-Disposition':'attachment; filename="MyWay-VoiceLab-report.json"'})
            m=re.fullmatch(r'/audio/([a-f0-9]{32})\.wav',self.path)
            if m and m[1] in lab.samples: return self.send_data(200,lab.samples[m[1]][0],'audio/wav')
            self.reply(404,{'error':'Not found or sample expired'})
        def do_POST(self):
            if not self.allowed() or self.headers.get('Origin')!=f'http://127.0.0.1:{self.server.server_port}' or not secrets.compare_digest(self.headers.get('X-Voice-Lab',''),lab.token): return self.reply(403,{'error':'Local request authorization failed'})
            if self.path!='/generate': return self.reply(404,{'error':'Not found'})
            try:
                size=int(self.headers.get('Content-Length','0'))
                if self.headers.get('Content-Type')!='application/json' or not 1<=size<=8192: raise ValueError('Invalid request size/type')
                result=lab.generate(json.loads(self.rfile.read(size))); self.reply(200,result)
            except (ValueError,TypeError,KeyError) as exc: self.reply(400,{'error':str(exc)[:400]})
            except Exception as exc: self.reply(500,{'error':f'{type(exc).__name__}: {str(exc)[:300]}'})
    return HTTPServer(('127.0.0.1',port),Handler)

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('--cache',required=True,type=Path); p.add_argument('--port',type=int,default=3004); p.add_argument('--smoke',action='store_true'); args=p.parse_args()
    engines=Engines(args.cache)
    if args.smoke:
        data, report=engines.synth('kokoro','af_heart',1.0,'Listen closely. A small change can reveal a remarkable pattern.'); print(json.dumps(report,indent=2)); sys.exit(0)
    with server(Lab(engines),args.port) as http:
        print(f'MyWay Voice Lab: http://127.0.0.1:{http.server_port}/ — local samples only; Ctrl+C to stop.',flush=True)
        try: http.serve_forever()
        except KeyboardInterrupt: pass
