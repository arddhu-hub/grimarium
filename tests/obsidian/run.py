"""End-to-end checks of dist/ inside an installed Obsidian (Linux). See README.md in this folder.

Uses only a disposable fictional vault. Pass scenario names to run a subset."""
import json, os, struct, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app import Obs, ENV, V, WORK

VAULT = WORK + '/vault'
CAT = 'Worlds/Urdh/Atlas.imagelib'
results = []


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('ok   ' if ok else 'FAIL ') + name + ('' if ok else '  -> ' + str(detail)), flush=True)


def build(items=12, notes=3, extra=5):
    here = os.path.dirname(os.path.abspath(__file__))
    subprocess.run([sys.executable, here + '/vault.py', VAULT, str(items), str(notes), str(extra)], check=True)


def start(fresh=True):
    o = Obs(VAULT, fresh=fresh)
    if fresh:
        o.enable()
    else:
        time.sleep(1.5)
        o.layout()
    return o


def disk(path=CAT):
    return json.load(open(VAULT + '/' + path))


def read(path):
    return open(VAULT + '/' + path).read()


def notices(o):
    return o.ev("[...document.querySelectorAll('.notice')].map(n=>n.textContent)")


def selected(o):
    return o.ev(f"{V}.catalogData.items.map((x,i)=>{V}.selectedIds.has(x.id)?i:-1).filter(i=>i>=0)")


def drag(o, p, q, middle=None):
    o.x('mousemove', int(p[0]), int(p[1])); time.sleep(.2)
    o.x('mousedown', 1); time.sleep(.2)
    for t in (.05, .1, .3, .5, .7, .9, 1, 1):
        o.x('mousemove', int(p[0] + (q[0] - p[0]) * t), int(p[1] + (q[1] - p[1]) * t)); time.sleep(.1)
    if middle: middle()
    o.x('mouseup', 1); time.sleep(1.2)


def split_note(o, path='Inbox.md'):
    o.js(f"const l=app.workspace.getLeavesOfType('arddhu-image-library')[0];const n=app.workspace.createLeafBySplit(l,'vertical');await n.openFile(app.vault.getAbstractFileByPath({json.dumps(path)}));await sleep(1200)")


def unreadable():
    build(); good = read(CAT); names = {
        'Future.imagelib': good.replace('"schema": 1', '"schema": 2'),
        'OneBad.imagelib': good.replace('.assets/00000000-0000-0000-0000-000000000005.png', ':bad.png', 1),
        'Cut.imagelib': good[:-40]}
    for name, text in names.items(): open(VAULT + '/' + name, 'w').write(text)
    o = start()
    for name, text in names.items():
        o.openlib(name); o.js("app.workspace.getLeavesOfType('arddhu-image-library')[0].detach();await sleep(500)")
        check('closing keeps ' + name, read(name) == text, read(name)[:20])
    o.openlib('Future.imagelib'); o.js("await app.plugins.disablePlugin('grimarium');await sleep(700)")
    check('disabling with an unreadable catalog open keeps it', read('Future.imagelib') == names['Future.imagelib'])
    o.quit()


def renames():
    missing = "(d=>{const ex=x=>!!app.vault.getAbstractFileByPath(x);return d.items.filter(i=>!ex(i.file)||!ex(i.thumbnail)||(i.attachedNote&&!ex(i.attachedNote.path))).length})"
    for opened in (False, True):
        build(); o = start(); time.sleep(.5)
        if opened: o.openlib()
        cat = CAT
        for source, target in [('Worlds/Urdh/Atlas.assets', 'Worlds/Urdh/Imgs'), ('Worlds/Urdh', 'Worlds/Urdh2'), ('Worlds', 'Realms'), ('Realms/Urdh2/Atlas.notes/Img 0000.md', 'Realms/Urdh2/Farol.md')]:
            o.js(f"await app.fileManager.renameFile(app.vault.getAbstractFileByPath({json.dumps(source)}),{json.dumps(target)});await sleep(900)")
            cat = {'Worlds/Urdh2': 'Worlds/Urdh2/Atlas.imagelib', 'Realms': 'Realms/Urdh2/Atlas.imagelib'}.get(target, cat)
            left = o.ev(missing + f'({json.dumps(disk(cat))})')
            check(f'rename {source} -> {target} (open: {opened})', left == 0, (left, notices(o)))
        o.quit()
    build(200, 100); o = start(); o.openlib()
    o.js(f"const v={V},ids=v.catalogData.items.slice(0,100).map(i=>i.id);const p=v.applyBatchTags('durante',false,ids);await sleep(120);await app.fileManager.renameFile(app.vault.getAbstractFileByPath('Worlds'),'Realms');await p;await sleep(1500)")
    items = disk('Realms/Urdh/Atlas.imagelib')['items']
    check('rename in the middle of a bulk tag', all('durante' in i['tags'] and 'conflict' not in i['attachedNote'] and 'durante' in read(i['attachedNote']['path']) for i in items[:100]) and o.ev(missing + f'({json.dumps(items and disk("Realms/Urdh/Atlas.imagelib"))})') == 0, notices(o))
    o.quit()
    build(); o = start(); o.openlib(); o.js("await app.workspace.getLeaf('tab').openFile(app.vault.getAbstractFileByPath('Inbox.md'));await sleep(3000)"); o.quit()
    o = start(fresh=False)
    check('library tab is deferred after restart', o.ev("app.workspace.getLeavesOfType('arddhu-image-library')[0].isDeferred"))
    o.js("await app.fileManager.renameFile(app.vault.getAbstractFileByPath('Worlds/Urdh/Atlas.assets'),'Worlds/Urdh/Imgs');await sleep(900)")
    check('rename reaches a deferred library', disk()['items'][0]['file'].startswith('Worlds/Urdh/Imgs/'))
    check('language changes with a deferred library', o.js("try{await app.plugins.plugins.grimarium.setLanguage('pt-BR');return 'ok'}catch(e){return e.message}") == 'ok')
    o.quit()


def typing():
    build(); o = start(); o.openlib()
    o.click(o.rect('.ail-card img', 0)); time.sleep(1)
    field = "document.querySelector('.ail-inspector input[aria-label=\"Add tag\"]')"
    want = ['base']
    for delay, pause in ((60, 0), (60, 40), (90, 200), (120, 500)):
        o.ev(field + '.focus()'); words = [f'vila{delay}{pause}', f'porto{delay}{pause}']; want += words
        for word in words:
            o.x('type', '--delay', delay, word); o.x('key', 'Return'); time.sleep(pause / 1000)
        time.sleep(.9)
        item = disk()['items'][0]
        check(f'two tags typed at {delay}/{pause} ms', item['tags'] == want and not item['attachedNote'].get('conflict'), item['tags'])
    check('focus stays in the field', o.ev(f'document.activeElement==={field}'))
    o.x('type', '--delay', 40, 'zz'); o.click(o.rect('.ail-inspector textarea')); o.x('key', 'ctrl+End'); o.x('type', '--delay', 60, ' texto novo'); time.sleep(.3)
    o.click(o.rect('.ail-inspector .ail-item-name')); time.sleep(1.2)
    item = disk()['items'][0]
    check('annotation typed right after a tag is saved', item['note'].endswith(' texto novo') and 'zz' in item['tags'], item['note'])
    check('both reach the note', 'texto novo' in read('Worlds/Urdh/Atlas.notes/Img 0000.md') and 'zz' in read('Worlds/Urdh/Atlas.notes/Img 0000.md'))
    o.ev("(()=>{const t=document.querySelector('.ail-inspector textarea');t.focus();t.value='Intro\\n\\n## Ideias\\nTexto importante';t.dispatchEvent(new Event('change',{bubbles:true}))})()"); time.sleep(1.2)
    check('annotation with a heading is kept whole', disk()['items'][0]['note'].endswith('Texto importante'))
    check('and reported on the image', o.ev("!!document.querySelector('.ail-inspector .ail-sync-warning')"))
    check('free text of the note survives', 'free text 0' in read('Worlds/Urdh/Atlas.notes/Img 0000.md'))
    check('no page errors', not o.errors()); o.quit()


def pointer():
    build(40, 3); o = start(); o.openlib()
    def reset(mode):
        for _ in range(3):
            if o.ev("!!document.querySelector('.modal-container')"): o.x('key', 'Escape'); time.sleep(.4)
        o.js(f"const v={V};v.clearSelection();await v.saveDisplay({{viewMode:'{mode}'}});await sleep(200);app.workspace.rightSplit.collapse();v.grid.scrollTop=0;await sleep(500)")
    for mode in ('list', 'grid', 'mosaic'):
        for index in (2, 4):
            reset(mode); r = o.rect('.ail-card', index); o.click((r[2] + 40, r[3] + 8), n=2, delay=130); time.sleep(1.1)
            zoomed = o.ev("document.querySelector('.ail-lightbox-caption')?.textContent")
            check(f'double-click opens the clicked image ({mode} {index})', (zoomed or '').startswith(f'Img {index:04d}') and selected(o) == [index], (zoomed, selected(o)))
    reset('grid')
    o.click(o.rect('.ail-card img', 1)); time.sleep(.4); o.click(o.rect('.ail-card img', 2)); time.sleep(.4)
    check('plain click replaces', selected(o) == [2], selected(o))
    o.x('keydown', 'ctrl'); o.click(o.rect('.ail-card img', 4)); o.x('keyup', 'ctrl'); time.sleep(.4)
    check('Ctrl adds', selected(o) == [2, 4], selected(o))
    o.x('keydown', 'shift'); o.click(o.rect('.ail-card img', 6)); o.x('keyup', 'shift'); time.sleep(.4)
    check('Shift extends', selected(o) == [2, 4, 5, 6], selected(o))
    corner = lambda: (lambda a, b: ((a[2] - 4, a[3] + 5), (b[0], b[1])))(o.rect('.ail-card', 0), o.rect('.ail-card', 1))
    reset('grid'); drag(o, *corner()); check('rectangle', selected(o) == [0, 1], selected(o))
    reset('grid'); drag(o, *corner(), middle=lambda: (o.x('key', 'Escape'), time.sleep(.2)))
    check('Escape cancels the rectangle', selected(o) == [] and not o.ev("!!document.querySelector('.ail-marquee')"), selected(o))
    reset('grid'); drag(o, *corner(), middle=lambda: (o.x('click', '--repeat', 5, 5), time.sleep(.5)))
    got = selected(o); check('scrolling extends the rectangle', got[:2] == [0, 1] and len(got) > 4, got)
    reset('list'); o.click(o.rect('.ail-card', 3)); time.sleep(.5); o.click(o.rect('.ail-list-header button', 0)); time.sleep(.6)
    check('sorting keeps the selection', selected(o) == [3], selected(o))
    # Bulk tags by real click
    o.click(o.rect('.ail-batch-tags input')); o.x('type', '--delay', 30, 'lote'); o.click(o.rect('.ail-batch-tags button')); time.sleep(.8)
    check('bulk tag by click', [n for n, i in enumerate(disk()['items']) if 'lote' in i['tags']] == [3])
    check('no page errors', not o.errors()); o.quit()


def dragging():
    build(); o = start(); o.openlib()
    drag(o, o.rect('.ail-card img', 1), o.rect('.ail-card img', 2))
    check('dropping a card on its library does nothing', not notices(o) or not any('import' in n for n in notices(o)), notices(o))
    split_note(o); b = o.rect('.cm-content'); original = '00000000-0000-0000-0000-000000000002.png'
    drag(o, o.rect('.ail-card img', 1), (b[2] + 60, b[3] + 60)); time.sleep(2)
    check('dragging the image inserts the original in a note', original in read('Inbox.md') and 'thumb' not in read('Inbox.md'), read('Inbox.md'))
    o.js("const f=await app.vault.create('B.canvas','{\"nodes\":[],\"edges\":[]}');await app.workspace.getLeavesOfType('markdown')[0].openFile(f);await sleep(1200)")
    b = o.rect('.canvas-wrapper'); drag(o, o.rect('.ail-card img', 1), (b[0], b[1])); time.sleep(2)
    check('and in Canvas', original in read('B.canvas') and 'thumb' not in read('B.canvas'), read('B.canvas')[:200])
    # Zoom: next image, right-click, Copy image, checked in the system clipboard.
    o.click(o.rect('.ail-card img', 0), n=2, delay=120); time.sleep(1); o.x('key', 'Right'); time.sleep(.4)
    p = o.rect('.ail-zoom-viewport'); o.x('mousemove', int(p[0]), int(p[1])); o.x('click', 3); time.sleep(.6)
    native = o.ev("!document.querySelector('.menu')")
    if native: o.x('key', 'Down'); o.x('key', 'Return')
    else: o.click(o.rect('.menu .menu-item'))
    time.sleep(1.2)
    data = subprocess.run(['xclip', '-selection', 'clipboard', '-t', 'image/png', '-o'], env=ENV, capture_output=True, timeout=8).stdout
    check('zoom copies the displayed image', data[:4] == b'\x89PNG' and struct.unpack('!II', data[16:24]) == (300, 450), (len(data), native, notices(o)))
    check('no page errors', not o.errors()); o.quit()


def panes():
    build(); o = start()
    kinds = "(()=>{const r=[];app.workspace.iterateAllLeaves(l=>{if(l.getRoot()===app.workspace.rightSplit)r.push(l.getViewState().type)});return r})()"
    pick = lambda: (o.click(o.rect('.ail-card img', 0)), time.sleep(1))
    o.js("if(!app.workspace.getLeavesOfType('file-properties').length){const l=app.workspace.getRightLeaf(false);await l.setViewState({type:'file-properties',active:false})}await sleep(400)")
    o.openlib(); pick()
    shown = "['inspector','actions'].map(k=>app.workspace.getLeavesOfType('arddhu-image-'+k)[0]?.view.containerEl.isShown())"
    check('inspector and actions are both visible', o.ev(shown) == [True, True], o.ev(shown))
    o.ev("(()=>{const t=document.querySelector('.ail-inspector textarea');t.focus();t.select()})()"); o.x('type', '--delay', 30, 'digitado antes de fechar')
    o.js("app.workspace.getLeavesOfType('arddhu-image-library')[0].detach();await sleep(900)")
    check('closing saves the field in use', disk()['items'][0]['note'] == 'digitado antes de fechar', disk()['items'][0]['note'])
    check('closing gives Properties back', 'file-properties' in o.ev(kinds) and 'arddhu-image-actions' not in o.ev(kinds), o.ev(kinds))
    check('closing clears the inspector', not o.ev("!!document.querySelector('.ail-item-name')"))
    o.openlib(); pick(); split_note(o); pick(); c = o.rect('.cm-content'); o.click((c[2] + 30, c[3] + 10)); time.sleep(.8)
    check('writing beside the library keeps the selection', selected(o) == [0], selected(o))
    o.js("app.workspace.iterateRootLeaves(l=>l.detach());await sleep(300)"); o.openlib(); pick()
    o.js("app.workspace.rightSplit.collapse();await sleep(400);await app.workspace.getLeaf('tab').openFile(app.vault.getAbstractFileByPath('Inbox.md'));await sleep(900)")
    check('a closed sidebar stays closed', o.ev('app.workspace.rightSplit.collapsed'))
    o.js("app.workspace.iterateRootLeaves(l=>l.detach());await sleep(300)"); o.openlib(); pick(); o.js('await sleep(2500);await app.workspace.saveLayout?.()'); o.quit()
    o = start(fresh=False); time.sleep(1)
    check('Properties return after a restart', 'file-properties' in o.ev(kinds) and 'arddhu-image-actions' not in o.ev(kinds), o.ev(kinds))
    o.openlib(); pick(); o.js("await app.plugins.disablePlugin('grimarium');await sleep(900)")
    check('disabling gives Properties back', 'file-properties' in o.ev(kinds) and 'arddhu-image-actions' not in o.ev(kinds), o.ev(kinds))
    check('disabling removes explorer changes', o.ev("document.querySelectorAll('.ail-file-icon,.ail-library-notes,.ail-library-toggle,.ail-grouped-hidden').length") == 0)
    check('no page errors', not o.errors()); o.quit()


def explorer():
    build(120, 100, 150)
    os.makedirs(VAULT + '/Typora.assets'); open(VAULT + '/Typora.assets/12345678-1234-1234-1234-123456789012.png', 'wb').write(b'x')
    o = start()
    o.js("app.workspace.leftSplit.expand();const ex=app.workspace.getLeavesOfType('file-explorer')[0].view;for(const p of ['Worlds','Worlds/Urdh','Zettel'])await ex.fileItems[p].setCollapsed(false);await sleep(900);document.querySelector('.ail-library-toggle').click();await sleep(600)")
    hidden = "[...document.querySelectorAll('.nav-folder')].filter(e=>getComputedStyle(e).display==='none').map(e=>e.querySelector('[data-path]')?.dataset.path).sort()"
    check('only library folders are hidden', o.ev(hidden) == ['Worlds/Urdh/Atlas.assets', 'Worlds/Urdh/Atlas.notes'], o.ev(hidden))
    r = o.rect('.ail-library-notes'); o.x('mousemove', int(r[0]), int(r[1])); last = set()
    for turn in range(31):
        if turn: o.x('click', 5); time.sleep(.08)
        last |= set(o.ev("(()=>{const b=document.querySelector('.ail-library-notes').getBoundingClientRect();return [...document.querySelectorAll('.ail-library-note')].filter(e=>{const r=e.getBoundingClientRect();return r.bottom>b.top+1&&r.top<b.bottom-1}).map(e=>e.textContent)})()"))
    check('every grouped note can be reached', len(last) == 100, len(last))
    o.js("await app.vault.create('Worlds/Urdh/Atlas.assets/mapa.md','meu');await sleep(900)")
    check('an image folder with user files appears', o.ev(hidden) == ['Worlds/Urdh/Atlas.notes'], o.ev(hidden))
    n = o.js("const t=app.plugins.plugins.grimarium.libraryTree,a=t.documents.size;for(let i=0;i<2;i++){const l=app.workspace.openPopoutLeaf();await l.openFile(app.vault.getAbstractFileByPath('Inbox.md'));await sleep(800);l.detach();await sleep(800)}return [a,t.documents.size]")
    check('closed windows are released', n[0] == n[1], n)
    check('no page errors', not o.errors()); o.quit()


def imports():
    build(); empty = disk(); empty['items'] = []; open(VAULT + '/Outra.imagelib', 'w').write(json.dumps(empty))
    o = start(); o.openlib()
    make = "const mk=async(n,ext,type)=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='rgb('+n*9%255+',50,90)';x.fillRect(0,0,64,64);x.fillText('n'+n,5,20);const b=await new Promise(r=>c.toBlob(r,type));return new File([b],'novo'+n+'.'+ext,{type})};"
    o.js(make + f"const v={V};const files=[];for(let i=0;i<12;i++)files.push(await mk(i,'png','image/png'));const p=v.receive({{files,getData:()=>''}});await sleep(60);await v.leaf.openFile(app.vault.getAbstractFileByPath('Outra.imagelib'));await p;await sleep(500)")
    count = lambda p: len([i for i in disk(p)['items'] if i['name'].startswith('novo')])
    check('imports stay in their library', (count(CAT), count('Outra.imagelib')) == (12, 0), (count(CAT), count('Outra.imagelib')))
    o.js(make + f"const v={V};await v.receive({{files:[await mk(50,'jfif','image/jpeg'),await mk(51,'png','image/webp')],getData:()=>''}});await sleep(300)")
    kinds = [i['file'].rsplit('.', 1)[1] for i in disk('Outra.imagelib')['items']]
    check('stored extension follows the content', kinds == ['jpg', 'webp'], kinds)
    r = o.js(f"const v={V},it=v.catalogData.items[0];await v.rotateImage(it,1);await v.imageNote(v.catalogData.items[0],false,true);await sleep(500);return 1")
    item = disk('Outra.imagelib')['items'][0]
    check('rotation keeps the original as a version', len(item['versions']) == 2 and os.path.exists(VAULT + '/' + item['versions'][0]['file']))
    check('a note can be created automatically', os.path.exists(VAULT + '/' + item['attachedNote']['path']))
    check('no page errors', not o.errors()); o.quit()


def load():
    build(300, 60, 8000); o = start(); time.sleep(4); o.quit()  # Community plugins stay enabled only once stored.
    o = Obs(VAULT, fresh=False); o.wait('!!app.plugins.plugins.grimarium'); time.sleep(2)
    o.openlib(); time.sleep(1)
    print('     vault files', o.ev('app.vault.getFiles().length'))
    r = o.js(f"const v={V},ids=v.catalogData.items.slice(0,50).map(i=>i.id);let w=0;const p=app.vault.process;app.vault.process=function(f){{if(f.extension==='imagelib')w++;return p.apply(this,arguments)}};const t=performance.now();await v.applyBatchTags('lote',false,ids);const ms=Math.round(performance.now()-t);await v.applyBatchTags('dois',false,ids);await sleep(1500);return {{ms,w}}")
    items = disk()['items']
    check('two bulk tags on 50 images with notes', all({'lote', 'dois'} <= set(i['tags']) for i in items[:50]) and not any(i.get('attachedNote', {}).get('conflict') for i in items), r)
    check('few catalog writes', r['w'] <= 5, r); print('     first batch', r)
    r = o.js(f"const v={V},pl=app.plugins.plugins.grimarium;let lost=0,err=0;for(let k=0;k<60;k++){{const id=v.catalogData.items[200+k].id;const p=pl.operations.patch(v.file.path,[id],{{stars:5}}).catch(()=>err++);await sleep(k%6);document.querySelector('.ail-gallery-toggles input').click();await p;await sleep(50);const d=JSON.parse(await app.vault.adapter.read(v.file.path));if(d.items.find(i=>i.id===id).stars!==5)lost++}}return [lost,err]")
    check('no edit is lost while toggling display options', r == [0, 0], r)
    check('no page errors', not o.errors()); o.quit()


SCENARIOS = [unreadable, renames, typing, pointer, dragging, panes, explorer, imports, load]
if __name__ != "__main__": SCENARIOS = []
wanted = sys.argv[1:]
for scenario in SCENARIOS:
    if wanted and scenario.__name__ not in wanted: continue
    print('# ' + scenario.__name__, flush=True); scenario()
print(f'{sum(results)}/{len(results)} checks passed')
if __name__ == "__main__": sys.exit(0 if all(results) else 1)
