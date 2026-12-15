"""Private batch synthesis and warm-worker validation. No network or paid APIs."""
import json, sys, os
from pathlib import Path
from voice_lab import Engines, validate, digest

NAMES=('assets.json','packages.txt','kokoro-v1.0.onnx','voices-v1.0.bin')
def stamp(cache):
    result=[]
    for name in NAMES:
        p=cache/name
        if p.is_symlink() or not p.is_file(): raise ValueError('Invalid prepared Kokoro asset')
        s=p.stat(); result.append((s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns,s.st_ctime_ns))
    return tuple(result)

def verify(engines, identity):
    engines.setup_identity()
    if engines.identity['sha256'] != identity['sha256'] or engines.identity['package'] != identity['package'] or digest(engines.cache/'packages.txt') != identity['packages_sha256']:
        raise ValueError('Prepared Kokoro identity changed')
    from importlib import metadata
    actual = {d.metadata['Name'].lower().replace('_','-'):d.version for d in metadata.distributions() if d.metadata['Name']}
    for name, version in identity['packages'].items():
        if actual.get(name) != version: raise ValueError('Installed dependency versions changed')

def base_identity(identity):
    return {k:v for k,v in identity.items() if k not in ('voice','speed')}

def perform(engines,job_path,identity):
    job = json.loads(job_path.read_text(encoding='utf-8'))
    if job['identity'] != identity or job['voice'] != identity['voice']: raise ValueError('Job identity mismatch')
    texts=job['texts']
    if not isinstance(texts,list) or not 1 <= len(texts) <= 24 or any(not isinstance(t,str) for t in texts) or sum(len(t) for t in texts)>12000: raise ValueError('Invalid batch size')
    validated=[validate({'engine':'kokoro','voice':job['voice'],'speed':identity['speed'],'text':t}) for t in texts]
    for i,(e,v,s,t) in enumerate(validated):
        data,_=engines.synth(e,v,s,t)
        if len(data)>10*1024*1024: raise ValueError('Kokoro audio exceeds delivery limit')
        with (job_path.parent/(str(i)+'.wav')).open('xb') as f: f.write(data)

def main():
    cache, job_path=map(Path,sys.argv[1:])
    identity=json.loads(job_path.read_text(encoding='utf-8'))['identity']
    engines=Engines(cache); before=stamp(cache); verify(engines,identity)
    perform(engines,job_path,identity)
    if stamp(cache)!=before: raise ValueError('Kokoro assets changed during synthesis')
if __name__=='__main__': main()
