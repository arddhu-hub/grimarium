"""Linux-only captures of the fictional host; never opens or reads a real vault."""
from pathlib import Path
import hashlib,http.server,threading,subprocess,sys,os,json,functools
ROOT=Path(__file__).resolve().parents[1]
if sys.platform!='linux':raise SystemExit('Run this capture script on Linux (for example WSL Ubuntu).')
# Set CHROMIUM to any Linux Chromium; the default is a local Playwright download.
chrome=Path(os.environ.get('CHROMIUM') or Path.home()/'.cache/ms-playwright/chromium-1217/chrome-linux64/chrome')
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
  for scene in (sys.argv[1:] or ['gallery','note','crop','canvas','list','crop-save','detail-drag','detail-missing','folder-index','batch-tags','zoom-copy','batch-native','marquee']):
   target=out/(scene+'.png');client.call('Page.navigate',{'url':'http://127.0.0.1:'+str(server.server_port)+'/?scene='+scene})
   deadline=time.monotonic()+45
   while not client.evaluate('window.demoReady===true || document.documentElement?.dataset.tests===\"failed\"'):
    if time.monotonic()>deadline:raise RuntimeError('Demo readiness timeout: '+scene)
    time.sleep(.1)
   if scene=='batch-native':
    def click(selector,count=1,modifiers=0):
     point=client.evaluate("(()=>{const el=document.querySelector("+json.dumps(selector)+");el.scrollIntoView({block:'nearest'});const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()")
     client.call('Input.dispatchMouseEvent',{'type':'mouseMoved',**point})
     client.call('Input.dispatchMouseEvent',{'type':'mousePressed','button':'left','clickCount':count,'modifiers':modifiers,**point})
     client.call('Input.dispatchMouseEvent',{'type':'mouseReleased','button':'left','clickCount':count,'modifiers':modifiers,**point})
    def check(expression,message):
     deadline=time.monotonic()+15
     while not client.evaluate(expression):
      if time.monotonic()>deadline:raise RuntimeError(message)
      time.sleep(.1)
    for mode in ['grid','mosaic','list']:
     client.evaluate("demoView.clearSelection();demoView.catalogData.display.viewMode="+json.dumps(mode)+";demoView.renderGrid()")
     click('[data-item-id="demo-image-0"]');click('[data-item-id="demo-image-1"]')
     check("demoView.selectedIds.size===1&&demoView.selectedIds.has('demo-image-1')",'Plain click added instead of replacing in '+mode)
     click('[data-item-id="demo-image-0"]',modifiers=2)
     check('demoView.selectedIds.size===2','Ctrl click did not add in '+mode)
     client.evaluate("window.nativeFirst=document.querySelector('[data-item-id=\"demo-image-0\"]')")
     click('[data-item-id="demo-image-1"]',modifiers=2);click('[data-item-id="demo-image-0"]',modifiers=2)
     check('demoView.selectedIds.size===0&&nativeFirst.isConnected','Ctrl deselection replaced the clicked element in '+mode)
     click('[data-item-id="demo-image-0"]');click('[data-item-id="demo-image-2"]',modifiers=8)
     check('demoView.selectedIds.size===3','Shift range failed in '+mode)
     click('[data-item-id="demo-image-0"]');click('[data-item-id="demo-image-1"]',modifiers=2)
     click('.ail-batch-tags input');client.call('Input.insertText',{'text':'native-'+mode})
     if mode=='list':
      client.call('Input.dispatchKeyEvent',{'type':'keyDown','key':'Enter','code':'Enter','windowsVirtualKeyCode':13})
      client.call('Input.dispatchKeyEvent',{'type':'keyUp','key':'Enter','code':'Enter','windowsVirtualKeyCode':13})
     else:click('.ail-batch-tags button')
     check("demoApp.vault.read(demoView.file).then(raw=>{const d=JSON.parse(raw);return d.items.slice(0,2).every(i=>i.tags.includes("+json.dumps('native-'+mode)+"))&&!d.items[2].tags.includes("+json.dumps('native-'+mode)+")})",'Native click/Enter did not persist selected-only tags in '+mode)
     check("demoApp.vault.read(demoApp.vault.getAbstractFileByPath('Image notes/Tidewatch Lighthouse.md')).then(text=>text.includes("+json.dumps('native-'+mode)+"))",'Native tag action did not reach Markdown')
    client.evaluate("demoView.catalogData.display.viewMode='grid';demoView.clearSelection();demoView.renderGrid()")
    # Native double-click must survive deselecting the final selected card.
    click('[data-item-id="demo-image-0"]');time.sleep(.25);click('[data-item-id="demo-image-0"]');click('[data-item-id="demo-image-0"]',2)
    check("!!document.querySelector('.ail-lightbox')",'Double-click stopped opening zoom after direct selection')
    client.call('Input.dispatchKeyEvent',{'type':'keyDown','key':'Escape','code':'Escape','windowsVirtualKeyCode':27})
    client.call('Input.dispatchKeyEvent',{'type':'keyUp','key':'Escape','code':'Escape','windowsVirtualKeyCode':27})
   if scene=='marquee':
    def drag_box(modifiers=0):
     box=client.evaluate("(()=>{const g=demoView.grid.getBoundingClientRect(),a=document.querySelector('[data-item-id=\"demo-image-0\"]').getBoundingClientRect(),b=document.querySelector('[data-item-id=\"demo-image-1\"]').getBoundingClientRect();return {x:g.left+2,y:a.top+2,ex:Math.min(b.right-2,g.right-16),ey:b.bottom-2}})()")
     start={'x':box['x'],'y':box['y']};end={'x':box['ex'],'y':box['ey']}
     client.call('Input.dispatchMouseEvent',{'type':'mouseMoved',**start})
     client.call('Input.dispatchMouseEvent',{'type':'mousePressed','button':'left','clickCount':1,'modifiers':modifiers,**start})
     client.call('Input.dispatchMouseEvent',{'type':'mouseMoved','button':'left','buttons':1,'modifiers':modifiers,**end})
     client.call('Input.dispatchMouseEvent',{'type':'mouseReleased','button':'left','clickCount':1,'modifiers':modifiers,**end})
    for mode in ['grid','mosaic','list']:
     client.evaluate("demoView.clearSelection();demoView.catalogData.display.viewMode="+json.dumps(mode)+";demoView.renderGrid();demoView.grid.scrollTop=0;demoView.grid.scrollLeft=0")
     drag_box()
     if not client.evaluate("demoView.selectedIds.size===2&&demoView.selectedIds.has('demo-image-0')&&demoView.selectedIds.has('demo-image-1')"):raise RuntimeError('Marquee selected incorrect references in '+mode)
     client.evaluate("demoView.selectedIds=new Set(['demo-image-5']);demoView.updateSelectionCards()")
     drag_box(modifiers=2)
     if not client.evaluate("demoView.selectedIds.size===3&&demoView.selectedIds.has('demo-image-5')"):raise RuntimeError('Ctrl marquee did not preserve existing selection in '+mode)
     if client.evaluate("!!document.querySelector('.ail-marquee')"):raise RuntimeError('Marquee overlay remained after release')
   if scene in ['detail-drag','detail-missing']:
    rect=client.evaluate("(()=>{const r=document.querySelector('.ail-crop-stage').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()")
    start={'x':rect['x']+rect['w']*.28,'y':rect['y']+rect['h']*.16}
    end={'x':rect['x']+rect['w']*.7,'y':rect['y']+rect['h']*.4}
    client.call('Input.dispatchMouseEvent',{'type':'mouseMoved',**start})
    client.call('Input.dispatchMouseEvent',{'type':'mousePressed','button':'left','clickCount':1,**start})
    client.call('Input.dispatchMouseEvent',{'type':'mouseMoved','button':'left','buttons':1,**end})
    client.call('Input.dispatchMouseEvent',{'type':'mouseReleased','button':'left','clickCount':1,**end})
    client.evaluate("document.querySelector('.ail-crop-modal textarea').value='A marked detail with an actual mouse drag'")
    client.evaluate("[...document.querySelectorAll('.ail-crop-modal button')].find(b=>b.textContent==='Add to note').click()")
    deadline=time.monotonic()+15
    while not client.evaluate("demoPlugin.app.vault.getFiles().some(f=>f.path.endsWith('.png')&&!f.path.startsWith('assets/'))"):
     if time.monotonic()>deadline:raise RuntimeError('Actual mouse drag did not persist a detail')
     time.sleep(.1)
   if scene=='detail-missing':
    recovered=None;deadline=time.monotonic()+15
    while not recovered:
     recovered=client.evaluate("(()=>{const p=demoPlugin.app.vault.getFiles().find(f=>f.path.endsWith('.imagelib'));return demoPlugin.app.vault.read(p).then(raw=>{const item=JSON.parse(raw).items[0];return item.crops?.length?{note:item.attachedNote.path,detailNote:item.crops.at(-1).notePath,exists:!!demoPlugin.app.vault.getAbstractFileByPath(item.attachedNote.path)}:null})})()")
     if time.monotonic()>deadline:raise RuntimeError('Missing-note persistence timeout')
     time.sleep(.1)
    if not recovered['exists'] or recovered['note']!=recovered['detailNote'] or recovered['note']=='Image notes/Tidewatch Lighthouse.md':raise RuntimeError('Missing-note recovery did not persist a fresh attachment')
   time.sleep(2.2)
   status=client.evaluate('({passed:document.documentElement.dataset.tests===\"passed\",failures:document.documentElement.dataset.failures})')
   data=client.call('Page.captureScreenshot',{'format':'png','captureBeyondViewport':False})
   target.write_bytes(base64.b64decode(data['data']));results.append({'scene':scene,'passed':status['passed'],'bytes':target.stat().st_size})
   if not status['passed']:print(status,flush=True)
   print(json.dumps(results[-1]),flush=True)
  client.close()
 finally:
  browser.terminate();browser.wait(timeout=10);server.shutdown()
report=ROOT/'docs/demo/capture-results.json'
# Results only accumulate for the same plugin build, so an old pass never vouches for new code.
build={'version':json.loads((ROOT/'manifest.json').read_text(encoding='utf-8'))['version'],'pluginSha256':hashlib.sha256((ROOT/'docs/demo/plugin.js').read_bytes()).hexdigest()}
previous=json.loads(report.read_text(encoding='utf-8')) if report.exists() else {}
kept=previous.get('results',[]) if previous.get('build')==build else []
by_scene={r['scene']:r for r in kept+results}
report.write_text(json.dumps({'build':build,'platform':'Linux','browser':'Chromium headless','fixture':'fictional in-memory vault only','results':list(by_scene.values())},indent=2)+'\n',encoding='utf-8')
if not all(r['passed'] for r in results):raise SystemExit(1)
