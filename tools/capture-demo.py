"""Linux-only captures of the fictional host; never opens or reads a real vault."""
from pathlib import Path
import http.server,threading,subprocess,sys,json,functools
ROOT=Path(__file__).resolve().parents[1]
if sys.platform!='linux':raise SystemExit('Run this capture script on Linux (for example WSL Ubuntu).')
chrome=Path.home()/'.cache/ms-playwright/chromium-1217/chrome-linux64/chrome'
if not chrome.exists():raise SystemExit('Set up a Linux Chromium browser before capturing.')
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'docs/demo')))
threading.Thread(target=server.serve_forever,daemon=True).start()
out=ROOT/'docs/images';out.mkdir(parents=True,exist_ok=True)
from cdp import CDP
import urllib.request,time,base64,tempfile
results=[]
with tempfile.TemporaryDirectory(prefix='grimarium-demo-') as profile:
 browser=subprocess.Popen([str(chrome),'--headless','--disable-gpu','--no-sandbox','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  portfile=Path(profile)/'DevToolsActivePort'
  deadline=time.monotonic()+45
  while not portfile.exists():
   if time.monotonic()>deadline:raise RuntimeError('Test browser startup timeout')
   time.sleep(.1)
  port=portfile.read_text().splitlines()[0]
  pages=json.load(urllib.request.urlopen('http://127.0.0.1:'+port+'/json/list'))
  client=CDP(next(p['webSocketDebuggerUrl'] for p in pages if p['type']=='page'))
  client.call('Emulation.setDeviceMetricsOverride',{'width':1440,'height':1000,'deviceScaleFactor':1,'mobile':False})
  for scene in ['gallery','note','crop','canvas','list','crop-save']:
   target=out/(scene+'.png');client.call('Page.navigate',{'url':'http://127.0.0.1:'+str(server.server_port)+'/?scene='+scene})
   deadline=time.monotonic()+45
   while not client.evaluate('window.demoReady===true || document.documentElement.dataset.tests===\"failed\"'):
    if time.monotonic()>deadline:raise RuntimeError('Demo readiness timeout: '+scene)
    time.sleep(.1)
   time.sleep(2.2)
   status=client.evaluate('({passed:document.documentElement.dataset.tests===\"passed\",failures:document.documentElement.dataset.failures})')
   data=client.call('Page.captureScreenshot',{'format':'png','captureBeyondViewport':False})
   target.write_bytes(base64.b64decode(data['data']));results.append({'scene':scene,'passed':status['passed'],'bytes':target.stat().st_size})
   if not status['passed']:print(status,flush=True)
   print(json.dumps(results[-1]),flush=True)
  client.close()
 finally:
  browser.terminate();browser.wait(timeout=10);server.shutdown()
(ROOT/'docs/demo/capture-results.json').write_text(json.dumps({'platform':'Linux','browser':'Chromium headless','fixture':'fictional in-memory vault only','results':results},indent=2)+'\n',encoding='utf-8')
if not all(r['passed'] for r in results):raise SystemExit(1)
