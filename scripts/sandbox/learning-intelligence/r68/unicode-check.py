"""Offline UTF-8 stdin regression. Replace only provider execution with an echo."""
import subprocess,sys,pathlib,json,os
p=pathlib.Path(__file__).resolve().with_name('realtime-speech.py')
text='It isn’t “just” metal — café 日本語'
source=p.read_text(encoding='utf-8')
original="try:run(json.loads(sys.stdin.buffer.read().decode('utf-8',errors='strict')))"
assert source.count(original)==1
source=source.replace(original,"try:print(json.dumps(json.loads(sys.stdin.buffer.read().decode('utf-8',errors='strict')),ensure_ascii=True))")
r=subprocess.run([sys.executable,'-c',source],input=json.dumps({'text':text},ensure_ascii=False).encode('utf-8'),stdout=subprocess.PIPE,stderr=subprocess.PIPE,env={**os.environ,'PYTHONIOENCODING':'cp1252'},check=True)
assert json.loads(r.stdout)['text']==text
print('PASS exact Unicode preserved through binary stdin with forced cp1252 text stream; no provider request')
