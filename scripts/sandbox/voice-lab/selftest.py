import hashlib, http.client, io, json, math, threading, unittest, wave
from voice_lab import Lab, server, validate, wav_info

def fixture_wav():
    out=io.BytesIO()
    with wave.open(out,'wb') as w:
        w.setparams((1,2,16000,0,'NONE','not compressed'));w.writeframes(b'\x00\x00'*16000)
    return out.getvalue()

class Fixture:
    def __init__(self): self.calls=0
    def synth(self,e,v,s,t):
        self.calls+=1; data=fixture_wav()
        return data,{'engine':e,'voice':v,'text':t,'speed':s,'audio_sha256':hashlib.sha256(data).hexdigest(),'api_cost_usd':0,**wav_info(data)}

class Tests(unittest.TestCase):
    def test_validation(self):
        base={'engine':'kokoro','voice':'af_heart','speed':1,'text':'Test narration'}
        self.assertEqual(validate(base),('kokoro','af_heart',1,'Test narration'))
        for change in [{'voice':'../bad'},{'speed':float('nan')},{'speed':True},{'text':'x'*1001},{'engine':'remote'},{'text':'  '},{'extra':1},{'engine':'windows','voice':'default','speed':.9}]:
            with self.assertRaises(ValueError): validate({**base,**change})
        self.assertEqual(wav_info(fixture_wav())['audio_seconds'],1)
    def test_http_and_report(self):
        fake=Fixture();lab=Lab(fake)
        with server(lab,0) as srv:
            thread=threading.Thread(target=srv.serve_forever,daemon=True);thread.start()
            def req(method,path,body=None,headers=None):
                c=http.client.HTTPConnection('127.0.0.1',srv.server_port,timeout=3)
                try:
                    c.request(method,path,body,headers or {});r=c.getresponse();return r.status,r.read()
                finally:c.close()
            try:
                self.assertEqual(req('GET','/')[0],200)
                self.assertEqual(req('GET','/config',headers={'Host':'evil.test'})[0],403)
                self.assertEqual(req('GET','/config',headers={'Sec-Fetch-Site':'cross-site'})[0],403)
                token=json.loads(req('GET','/config')[1])['token']
                origin=f'http://127.0.0.1:{srv.server_port}'
                headers={'Origin':origin,'Content-Type':'application/json','X-Voice-Lab':token}
                body=json.dumps({'engine':'kokoro','voice':'af_heart','speed':1,'text':'Test narration'})
                self.assertEqual(req('POST','/generate',body,{**headers,'X-Voice-Lab':'bad'})[0],403)
                self.assertEqual(req('POST','/generate',body,{**headers,'Origin':'http://evil.test'})[0],403)
                self.assertEqual(fake.calls,0)
                status,res=req('POST','/generate',body,headers);self.assertEqual(status,200);r=json.loads(res)
                self.assertEqual(req('GET','/audio/'+r['id']+'.wav'),(200,fixture_wav()))
                self.assertEqual(json.loads(req('GET','/report')[1]),[r]);self.assertEqual(fake.calls,1)
                for _ in range(16): lab.generate(json.loads(body))
                self.assertEqual(len(lab.samples),16);self.assertEqual(req('GET','/audio/'+r['id']+'.wav')[0],404)
                self.assertEqual(req('GET','/../voice_lab.py')[0],404)
            finally:srv.shutdown();thread.join()

if __name__=='__main__': unittest.main(verbosity=2)
