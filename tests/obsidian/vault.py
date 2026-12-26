"""Builds a disposable fictional vault. The destination is DELETED first; only a path containing
`grimarium-test` is accepted, so a real vault can never be the target."""
import json,os,shutil,sys,zlib,struct,uuid,colorsys
DIST=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","dist")
dest,n,nn,extra=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
assert 'grimarium-test' in os.path.abspath(dest),'refusing to replace '+dest
shutil.rmtree(dest,ignore_errors=True);os.makedirs(dest+'/.obsidian/plugins/grimarium');P=dest+'/.obsidian/plugins/grimarium'
for f in ['main.js','manifest.json','styles.css']:shutil.copy(os.path.join(DIST,f),P+'/'+f)
json.dump(['grimarium'],open(dest+'/.obsidian/community-plugins.json','w'))
def png(w,h,c):
    raw=b''.join(b'\0'+bytes(c)*w for _ in range(h))
    k=lambda t,d:struct.pack('!I',len(d))+t+d+struct.pack('!I',zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+k(b'IHDR',struct.pack('!IIBBBBB',w,h,8,2,0,0,0))+k(b'IDAT',zlib.compress(raw))+k(b'IEND',b'')
base='Worlds/Urdh';L='Atlas'
os.makedirs(f'{dest}/{base}/{L}.assets');
items=[]
for i in range(n):
    id=str(uuid.UUID(int=i+1));w,h=[(400,300),(300,450),(500,250)][i%3]
    c=[int(255*x) for x in colorsys.hsv_to_rgb((i*37%100)/100,.6,.8)]
    f=f'{base}/{L}.assets/{id}.png';t=f'{base}/{L}.assets/{id}.thumb.png'
    c[2]=(i>>8)&255 if i>200 else c[2]
    d=png(w,h,c);open(dest+'/'+f,'wb').write(d+str(i).encode());open(dest+'/'+t,'wb').write(png(w*3//5,h*3//5,c))
    it=dict(id=id,name=f'Img {i:04d}.png',file=f,thumbnail=t,hash='x',width=w,height=h,size=len(d),note=f'note {i}',tags=['base'],links=[],source=dict(pageUrl='',imageUrl=''),importedAt='2026-12-01T00:00:00Z',modifiedAt='2026-12-01T00:00:00Z')
    if i<nn:
        np=f'{base}/{L}.notes/Img {i:04d}.md';os.makedirs(os.path.dirname(dest+'/'+np),exist_ok=True)
        open(dest+'/'+np,'w').write(f'---\ntags:\n  - base\ngrimarium:\n  imageId: {id}\n  annotationHeading: Annotation\n---\n\n# Img {i:04d}\n\n![[{f}]]\n\n\n## Annotation\n\nnote {i}\n\n## Development\n\nfree text {i}\n')
        it['attachedNote']=dict(path=np,sync=dict(note=f'note {i}',tags=['base']))
    items.append(it)
json.dump(dict(type='arddhu-image-library',schema=1,display=dict(thumbnailSize=180,name=True,tags=True,note=True,viewMode='grid'),items=items),open(f'{dest}/{base}/{L}.imagelib','w'),indent=2,ensure_ascii=False)
json.dump({'alwaysUpdateLinks':True},open(dest+'/.obsidian/app.json','w'));os.makedirs(dest+'/Zettel')
for i in range(extra):open(f'{dest}/Zettel/n{i}.md','w').write(f'# n{i}\ntext\n')
open(dest+'/Inbox.md','w').write('# Inbox\n\n')
