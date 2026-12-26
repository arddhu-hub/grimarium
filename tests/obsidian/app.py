"""Drives an installed Obsidian on a private X display through CDP and real pointer/keyboard events."""
import atexit,signal,socket,subprocess,os,json,time,urllib.request,websocket,shutil,sys
WORK=os.environ.get('GRIMARIUM_WORK','/tmp/grimarium-test')
OBSIDIAN=os.environ['OBSIDIAN']  # e.g. <extracted .deb>/opt/Obsidian/obsidian
os.makedirs(WORK+'/home',exist_ok=True)
ENV=dict(os.environ,DISPLAY=':99',HOME=WORK+'/home',XDG_CONFIG_HOME=WORK+'/home/.config')
for k in list(ENV):
    if k.lower().endswith('_proxy'):del ENV[k]
def display():
    if subprocess.run(['pgrep','-f','Xvfb :99'],capture_output=True).returncode:
        subprocess.Popen(['Xvfb',':99','-screen','0','1500x950x24'],stdout=-3,stderr=-3);time.sleep(1)
        subprocess.Popen(['openbox'],env=ENV,stdout=-3,stderr=-3);time.sleep(1)
class Obs:
    def __init__(s,vault,fresh=True):
        display();s.vault=os.path.abspath(vault);
        cfg=ENV['XDG_CONFIG_HOME']+'/obsidian'
        if fresh:shutil.rmtree(cfg,ignore_errors=True)
        os.makedirs(cfg,exist_ok=True)
        json.dump({'vaults':{'abc123def4567890':{'path':s.vault,'ts':1,'open':True}},'updateDisabled':True},open(cfg+'/obsidian.json','w'))
        s.start()
    def start(s):
        # A free port and an own process group: never talk to, or leave behind, another instance.
        with socket.socket() as probe:probe.bind(('127.0.0.1',0));s.port=probe.getsockname()[1]
        s.log=open(WORK+'/obsidian.log','w')
        s.p=subprocess.Popen([OBSIDIAN,'--no-sandbox','--disable-gpu',f'--remote-debugging-port={s.port}','--remote-allow-origins=*'],env=ENV,stdout=s.log,stderr=s.log,start_new_session=True)
        atexit.register(s.kill)
        end=time.time()+60
        while 1:
            try:
                t=[x for x in json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f'http://127.0.0.1:{s.port}/json/list')) if x['type']=='page' and 'index.html' in x['url']]
                if t:break
            except Exception:pass
            if time.time()>end:raise SystemExit('no obsidian: '+open(WORK+'/obsidian.log').read()[-2000:])
            time.sleep(.3)
        s.ws=websocket.create_connection(t[0]['webSocketDebuggerUrl'],timeout=40,http_no_proxy=['127.0.0.1'],suppress_origin=True);s.n=0;s.events=[]
        s.call('Runtime.enable')
        s.wait("!!(window.app&&app.workspace&&app.workspace.layoutReady)")
    def call(s,m,**p):
        s.n+=1;i=s.n;s.ws.send(json.dumps(dict(id=i,method=m,params=p)))
        while 1:
            r=json.loads(s.ws.recv())
            if r.get('id')==i:
                if 'error' in r:raise RuntimeError(r['error'])
                return r['result']
            s.events.append(r)
    def ev(s,e):
        r=s.call('Runtime.evaluate',expression=e,awaitPromise=True,returnByValue=True)
        if 'exceptionDetails' in r:raise RuntimeError(json.dumps(r['exceptionDetails'])[:900])
        return r['result'].get('value')
    def js(s,body):return s.ev('(async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));'+body+'})()')
    def wait(s,e,t=60):
        end=time.time()+t
        while not s.ev(e):
            if time.time()>end:raise RuntimeError('timeout '+e)
            time.sleep(.15)
    def enable(s):
        s.js("await app.plugins.setEnable(true);await sleep(500);");s.wait("!!app.plugins.plugins.grimarium");s.js("await sleep(800);[...document.querySelectorAll('.modal button')].find(b=>/Trust/.test(b.textContent))?.click();await sleep(800);document.querySelectorAll('.modal-close-button').forEach(b=>b.click())");s.layout();time.sleep(1)
    def layout(s):
        time.sleep(.5)
        for i in s.x('search','--onlyvisible','--class','obsidian').split():
            if s.x('getwindowname',i).startswith('Settings'):s.x('windowclose',i)
            else:s.win=i;s.x('windowsize',i,1480,900);s.x('windowmove',i,0,0);s.x('windowactivate',i)
        time.sleep(.8)
    def rect(s,sel,n=0):return s.ev(f"(()=>{{const r=document.querySelectorAll({json.dumps(sel)})[{n}].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.x,r.y,r.width,r.height]}})()")
    def click(s,p,n=1,delay=90):
        s.x('mousemove',int(p[0]),int(p[1]));time.sleep(.08);s.x('click','--repeat',n,'--delay',delay,1)
    def shot(s,f):
        import base64;open(f,'wb').write(base64.b64decode(s.call('Page.captureScreenshot',format='png')['data']))
    def openlib(s,path='Worlds/Urdh/Atlas.imagelib'):
        s.js(f"await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath({json.dumps(path)}));await sleep(600);")
    def x(s,*a):return subprocess.run(['xdotool',*map(str,a)],env=ENV,capture_output=True,text=True).stdout
    def errors(s):
        s.ev('1');o=[e['params']['exceptionDetails'].get('exception',{}).get('description','')[:300] for e in s.events if e.get('method')=='Runtime.exceptionThrown'];s.events=[];return o
    def quit(s):
        try:s.ws.close()
        except Exception:pass
        try:os.killpg(s.p.pid,signal.SIGTERM);s.p.wait(10)
        except Exception:pass
        s.kill();time.sleep(.5)
    def kill(s):
        try:os.killpg(s.p.pid,signal.SIGKILL)
        except ProcessLookupError:pass
V="app.workspace.getLeavesOfType('arddhu-image-library')[0].view"
