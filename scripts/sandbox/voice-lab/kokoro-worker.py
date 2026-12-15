"""Private stdin/stdout worker, one model per application process; EOF shuts it down."""
import contextlib, json, sys
from pathlib import Path
from voice_lab import Engines, validate
import importlib.util
spec=importlib.util.spec_from_file_location('kokoro_batch',Path(__file__).with_name('kokoro-batch.py'))
batch=importlib.util.module_from_spec(spec); spec.loader.exec_module(batch)
verify,stamp,base_identity,perform=batch.verify,batch.stamp,batch.base_identity,batch.perform

# Only the protocol uses stdout. Native libraries may emit diagnostics; the parent
# discards stderr and never copies learner text to logs.
cache=Path(sys.argv[1]); engines=Engines(cache); expected=None; initial=None; tested=set()
protocol=sys.stdout
for line in sys.stdin:
    rid=None
    try:
        if len(line)>65536: raise ValueError('Request too large')
        r=json.loads(line); rid=r['id']; identity=r['identity']; action=r['action']
        if action not in ('preflight','synthesize'): raise ValueError('Unknown action')
        validate({'engine':'kokoro','voice':identity['voice'],'speed':identity['speed'],'text':'Ready.'})
        with contextlib.redirect_stdout(sys.stderr):
            if expected is None:
                initial=stamp(cache); verify(engines,identity); expected=base_identity(identity)
            if expected!=base_identity(identity) or stamp(cache)!=initial: raise ValueError('Kokoro installation changed; restart worker')
            cold=engines.model is None
            if action=='preflight':
                key=(identity['voice'],identity['speed'])
                if key not in tested:
                    engines.synth('kokoro',identity['voice'],identity['speed'],'Ready.'); tested.add(key)
            else:
                job=Path(r['job']); parent=job.parent
                if job.name!='job.json' or not parent.name.startswith('myway-kokoro-') or job.is_symlink() or parent.is_symlink() or not job.is_file(): raise ValueError('Invalid private job path')
                perform(engines,job,identity); tested.add((identity['voice'],identity['speed']))
            if stamp(cache)!=initial: raise ValueError('Kokoro installation changed during request')
        protocol.write(json.dumps({'id':rid,'ok':True,'cold':cold})+'\n'); protocol.flush()
    except Exception:
        # Fail closed; never keep a partly initialized or possibly stale session.
        protocol.write(json.dumps({'id':rid,'ok':False,'error':'Kokoro worker failed verification or synthesis. Check the Voice Lab installation.'})+'\n'); protocol.flush(); break
