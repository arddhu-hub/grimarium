// Grimarium: adaptations and original code by OpenAI Codex under direction of Arddhu.
// Modified 2026-11-27. AGPL-3.0-only; upstream attribution in ATTRIBUTION.md.
const {addIcon,setIcon,Plugin,PluginSettingTab,ItemView,TextFileView,Notice,Modal,MarkdownView,FuzzySuggestModal,normalizePath}=require('obsidian');
const {randomUUID,createHash}=require('node:crypto');
const C=require('./catalog');
const D=require('./drop');
const {requestUrl}=require('obsidian');
const ICON='arddhu-grimoire';
const ICON_SVG=require('./icon');
const TYPE='arddhu-image-library';
const INSPECTOR='arddhu-image-inspector';
const ACTIONS='arddhu-image-actions';
class ActionsView extends ItemView{
 getViewType(){return ACTIONS;} getDisplayText(){return 'Ações da imagem';} getIcon(){return 'sliders-horizontal';}
 async onOpen(){this.contentEl.addClass('ail-inspector');this.contentEl.addClass('ail-actions-panel');}
}

class InspectorView extends ItemView{
 constructor(leaf){super(leaf);}
 getViewType(){return INSPECTOR;}
 getDisplayText(){return 'Imagem selecionada';}
 getIcon(){return ICON;}
 async onOpen(){this.contentEl.addClass('ail-inspector');this.contentEl.createEl('p',{text:'Selecione uma imagem na biblioteca.'});}
}

function button(el,text,fn){const b=el.createEl('button',{text});b.onclick=()=>Promise.resolve().then(fn).catch(e=>new Notice(e.message));return b;}
class LibrarySettings extends PluginSettingTab{
 display(){const el=this.containerEl;el.empty();el.createEl('h2',{text:'Grimarium'});el.createEl('p',{text:'Projeto e manutenção: Arddhu. Toda codificação própria e adaptações pelo OpenAI Codex sob direção de Arddhu.'});el.createEl('p',{text:'Baseado no Grimorio © 2026 Frederick Andrade Pérez (Dohkku). AGPL-3.0-only, sem garantia. Você pode modificar e redistribuir sob essa licença. O texto completo está em LICENSE.md na pasta do plugin; procedência em ATTRIBUTION.md.'});el.createEl('a',{text:'Código original do Grimorio',href:'https://github.com/Dohkku/grimorio'});}
}
class NotePicker extends FuzzySuggestModal{
 constructor(app,done){super(app);this.done=done;}
 getItems(){return this.app.vault.getMarkdownFiles();} getItemText(f){return f.path;} onChooseItem(f){this.done(f);}
}
class LibraryView extends TextFileView{
 constructor(leaf,plugin){super(leaf);this.plugin=plugin;this.query='';this.importQueue=Promise.resolve();}
 getIcon(){return ICON;}
 getViewType(){return TYPE;} getDisplayText(){return this.file?.basename||'Biblioteca de imagens';}
 getViewData(){return JSON.stringify(this.catalogData,null,2);}
 setViewData(text){try{this.catalogData=C.parseCatalog(text);this.error=null;}catch(e){this.error=e.message;this.catalogData=null;}if(this.root)this.render();}
 clear(){this.catalogData=null;this.root?.empty();}
 async onOpen(){
  this.root=this.contentEl;this.plugin.watchWindow?.(this.root.ownerDocument?.defaultView);this.root.addClass('ail');this.render();
  const Observer=this.root.ownerDocument?.defaultView?.ResizeObserver;
  if(Observer){let previous=0;const observer=new Observer(entries=>{const width=entries[0]?.contentRect.width;if(width!==previous){previous=width;this.layoutMosaic();}});observer.observe(this.root);this.register(()=>observer.disconnect());}

  this.registerDomEvent(this.root,'dragover',e=>{e.preventDefault();e.stopImmediatePropagation();},true);
  this.registerDomEvent(this.root,'drop',e=>{e.preventDefault();e.stopImmediatePropagation();this.receive(e.dataTransfer);},true);
  this.registerDomEvent(this.root,'paste',e=>{if(e.clipboardData && !e.target.closest('input,textarea,[contenteditable=true]')){e.preventDefault();e.stopImmediatePropagation();this.receive(e.clipboardData);}},true);
 }
 async persist(file=this.file,doc=this.catalogData){
  if(!file||!doc)throw Error('Catálogo fechado antes da gravação');
  const text=JSON.stringify(doc,null,2),previous=this.lastSavedData;
  if(this.file===file&&this.catalogData===doc){this.data=text;this.lastSavedData=text;}
  try{await this.app.vault.modify(file,text);}catch(error){if(this.lastSavedData===text)this.lastSavedData=previous;throw error;}
 }
 async updateItem(id,patch){const item=this.catalogData?.items.find(i=>i.id===id);if(!item)throw Error('Imagem não disponível neste catálogo');Object.assign(item,patch,{modifiedAt:new Date().toISOString()});await this.persist();this.renderGrid();}

 render(){
  this.root.empty();if(!this.catalogData){this.root.createEl('p',{text:this.error||'Abrindo catálogo…'});return;}
  const bar=this.root.createDiv('ail-toolbar');
  const search=bar.createEl('input',{type:'search',placeholder:'Buscar nome, anotações, tags, origem ou vínculos'});search.value=this.query;search.oninput=()=>{this.query=search.value;this.renderGrid();};
  button(bar,'Importar imagens',()=>{const f=document.createElement('input');f.type='file';f.multiple=true;f.accept='image/png,image/jpeg,image/webp,image/gif,image/bmp';f.onchange=()=>this.receive({files:f.files,getData:()=>''});f.click();});
  const modes=bar.createDiv('ail-view-modes');
  for(const [mode,label,icon]of [['mosaic','Mosaico proporcional','panels-top-left'],['grid','Grade','layout-grid'],['list','Lista','list']]){
   const b=button(modes,'',async()=>{this.catalogData.display.viewMode=mode;await this.persist();this.renderGrid();for(const control of modes.children)control.setAttribute('aria-pressed',String(control===b));});
   setIcon(b,icon);b.setAttribute('aria-label',label);b.setAttribute('title',label);b.setAttribute('aria-pressed',String((this.catalogData.display.viewMode||'grid')===mode));
  }
  const slider=bar.createEl('input',{type:'range',attr:{min:'120',max:'360','aria-label':'Tamanho das miniaturas'}});slider.value=this.catalogData.display.thumbnailSize;slider.oninput=()=>{this.catalogData.display.thumbnailSize=Number(slider.value);this.applySize();};slider.onchange=()=>this.persist();
  const toggles=bar.createDiv('ail-gallery-toggles');
  const options=bar.createEl('details',{cls:'ail-display-options'});const summary=options.createEl('summary',{text:'Exibir'});summary.setAttribute('aria-label','Opções de exibição e colunas');
  this.displayOptions=options;const panel=options.createDiv('ail-display-menu');
  for(const [key,label]of [['name','Nomes'],['tags','Tags'],['note','Descrição']]){const l=toggles.createEl('label');const c=l.createEl('input',{type:'checkbox'});c.checked=this.catalogData.display[key];l.appendText(label);c.onchange=()=>{this.catalogData.display[key]=c.checked;this.persist();this.renderGrid();};}
  panel.createDiv({cls:'ail-menu-heading',text:'Colunas da lista'});
  for(const [key,label]of C.columns){const l=panel.createEl('label');const c=l.createEl('input',{type:'checkbox'});c.checked=C.visibleColumns(this.catalogData.display).some(v=>v[0]===key);l.appendText(label);c.onchange=()=>{const chosen=C.visibleColumns(this.catalogData.display).map(v=>v[0]);this.catalogData.display.listColumns=c.checked?[...chosen,key]:chosen.filter(v=>v!==key);this.persist();this.renderGrid();};}
  const body=this.root.createDiv('ail-body');this.grid=body.createDiv('ail-grid');this.grid.onclick=e=>{if(!e.target.closest('.ail-card'))this.clearSelection();};this.applySize();this.renderGrid();if(this.selectedId)this.showDetail(false);
 }
 applySize(){this.root.style.setProperty('--ail-size',this.catalogData.display.thumbnailSize+'px');this.layoutMosaic();}
 layoutMosaic(){
  if(this.catalogData?.display.viewMode!=='mosaic'||!this.grid?.clientWidth||!this.mosaicCards)return;
  const layout=C.mosaicLayout(this.mosaicCards.map(c=>c.item),this.grid.clientWidth-20,this.catalogData.display.thumbnailSize);
  layout.forEach((box,index)=>{const {card,img}=this.mosaicCards[index];card.style.width=box.width+'px';img.style.height=box.height+'px';});
 }

 resource(path){const f=this.app.vault.getAbstractFileByPath(path);return f?this.app.vault.getResourcePath(f):'';}
 renderGrid(){
  if(!this.grid)return;const scroll=this.grid.scrollTop;this.grid.empty();
  const display=this.catalogData.display,mode=display.viewMode||'grid';this.grid.setAttribute('data-mode',mode);if(this.displayOptions)this.displayOptions.hidden=mode!=='list';this.mosaicCards=[];
  const columns=C.visibleColumns(display);
  if(mode==='list'){
   const template=['var(--ail-list-thumb)',...columns.map(c=>c[2])].join(' ');this.grid.style.setProperty('--ail-list-columns',template);this.grid.style.setProperty('--ail-list-width',`calc(var(--ail-list-thumb) + ${columns.reduce((sum,c)=>sum+(parseInt(c[2].replace('minmax(',''),10)||180),16+columns.length*10)}px)`);
   const head=this.grid.createDiv('ail-list-header');head.createSpan({text:'Imagem'});
   for(const [key,label]of columns){const active=display.sort?.key===key;const cell=button(head,label+(active?(display.sort.direction==='desc'?' ↓':' ↑'):''),async()=>{display.sort={key,direction:active&&display.sort.direction==='asc'?'desc':'asc'};await this.persist();this.renderGrid();});cell.setAttribute('aria-label','Ordenar por '+label);cell.setAttribute('title','Ordenar por '+label);}
  }
  const items=C.sortItems(C.filterItems(this.catalogData.items,this.query),display.sort);
  for(const item of items){
   const card=this.grid.createEl('button',{cls:'ail-card'});const img=card.createEl('img',{attr:{src:this.resource(item.thumbnail||item.file),loading:'lazy',alt:item.name}});
   img.onerror=()=>{img.removeAttribute('src');img.alt='Arquivo indisponível: '+item.file;};
   if(mode==='list'){
    for(const [key]of columns){let text='';switch(key){case 'type':text=item.file.split('.').pop().toUpperCase();break;case 'dimensions':text=`${item.width} × ${item.height}`;break;case 'size':text=Math.round(item.size/1024)+' kB';break;case 'stars':text='★'.repeat(item.stars||0);break;case 'importedAt':text=new Date(item.importedAt).toLocaleDateString('pt-BR');break;case 'tags':text=item.tags.join(', ');break;case 'source':text=item.source?.pageUrl||item.source?.imageUrl||'';break;default:text=item[key]||'';}card.createSpan({cls:'ail-list-cell ail-list-'+key,text,attr:{title:text}});}
   }else{
    const metadata=card.createDiv('ail-card-meta');
    if(display.name)metadata.createDiv({cls:'ail-card-name',text:item.name,attr:{title:item.name}});
    if(display.tags){const tags=metadata.createDiv('ail-card-tags');for(const tag of item.tags)tags.createSpan({cls:'ail-card-tag',text:tag});}
    if(display.note)metadata.createDiv({cls:'ail-card-note',text:item.note||'',attr:{title:item.note||''}});
   }
   if(mode==='mosaic')this.mosaicCards.push({item,card,img});
   if(this.selectedId===item.id)card.addClass('is-selected');
   card.onclick=()=>{this.selectedId=item.id;this.renderGrid();this.showDetail();};card.draggable=true;card.ondragstart=e=>e.dataTransfer.setData('text/plain',`![[${item.file}]]`);
  }
  this.layoutMosaic();this.grid.scrollTop=scroll;
 }
 async showDetail(reveal=true){
  if(!this.catalogData)return;
  const inspector=await this.plugin.inspector(reveal,this);if(!inspector)return;
  this.plugin.inspectorOwner=this;inspector.libraryOwner=this;this.detail=inspector.contentEl;const panel=await this.plugin.actionsPanel(this,reveal);this.actionsEl=panel?.contentEl;this.renderDetail();
 }
 clearSelection(){
  this.selectedId=null;this.plugin.clearActions(this).catch(e=>new Notice(e.message));
  if(this.plugin.inspectorOwner===this){this.detail?.empty();this.detail?.createEl('p',{text:'Selecione uma imagem na biblioteca.'});this.plugin.inspectorOwner=null;}
  this.renderGrid();
 }
 renderDetail(){
  this.detail.empty();this.detail.addClass('ail-inspector');
  const item=this.catalogData.items.find(i=>i.id===this.selectedId);if(!item){this.detail.createEl('p',{text:'Selecione uma imagem na biblioteca.'});return;}
  const section=(title)=>{const el=this.detail.createDiv('ail-section');if(title)el.createDiv({cls:'ail-section-title',text:title});return el;};
  const save=patch=>this.updateItem(item.id,patch).catch(e=>new Notice(e.message));
  const preview=this.detail.createDiv('ail-top-preview');preview.createEl('img',{cls:'ail-preview',attr:{src:this.resource(item.file),alt:item.name}});
  const header=section();const name=header.createEl('input',{cls:'ail-item-name',attr:{'aria-label':'Nome da imagem',title:'Editar nome'}});name.value=item.name;name.onchange=()=>save({name:name.value});
  const stars=header.createDiv('ail-stars');const paintStars=()=>{stars.empty();for(let n=1;n<=5;n++){const b=button(stars,n<=(item.stars||0)?'★':'☆',async()=>{item.stars=item.stars===n?0:n;await save({stars:item.stars});paintStars();});b.setAttribute('aria-label',n+' estrelas');}};paintStars();

  const paletteSection=section('Paleta');const palette=paletteSection.createDiv('ail-palette');
  const paintPalette=colors=>{palette.empty();for(const hex of colors){const swatch=palette.createEl('button',{attr:{title:hex,'aria-label':'Copiar cor '+hex}});swatch.style.backgroundColor=hex;swatch.onclick=()=>navigator.clipboard.writeText(hex).then(()=>new Notice('Cor copiada: '+hex)).catch(e=>new Notice(e.message));}};
  if(item.palette?.length)paintPalette(item.palette);else{paletteSection.createDiv({cls:'ail-muted',text:'Paleta ainda não calculada.'});button(paletteSection,'Extrair cores',async()=>{const colors=await this.extractPalette(item);await save({palette:colors});this.showDetail(false);});}
  const tagsSection=section('Tags');const chips=tagsSection.createDiv('ail-tags');const tagInput=tagsSection.createEl('input',{attr:{placeholder:'Adicionar tag…','aria-label':'Adicionar tag'}});
  const id='ail-tags-'+randomUUID();const dl=tagsSection.createEl('datalist',{attr:{id}});for(const t of new Set(this.catalogData.items.flatMap(i=>i.tags)))dl.createEl('option',{value:t});tagInput.setAttribute('list',id);
  const current=()=>this.catalogData?.items.find(i=>i.id===item.id);
  const paint=()=>{chips.empty();for(const tag of current()?.tags||[]){const chip=chips.createEl('span',{cls:'ail-tag',text:tag});const remove=button(chip,'×',async()=>{await this.updateItem(item.id,{tags:current().tags.filter(t=>t!==tag)});paint();});remove.setAttribute('aria-label','Remover tag '+tag);}};
  const commitTags=async()=>{const text=tagInput.value.trim();if(!text)return;tagInput.value='';try{await this.updateItem(item.id,{tags:C.tags([...(current()?.tags||[]),text].join(','))});paint();}catch(error){tagInput.value=text;new Notice(error.message);}};
  tagInput.onkeydown=e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();commitTags();}};tagInput.onchange=commitTags;tagInput.onblur=commitTags;paint();
  const noteSection=section('Anotação');const note=noteSection.createEl('textarea',{attr:{placeholder:'Por que você salvou esta imagem?','aria-label':'Anotação'}});note.value=item.note||'';note.onchange=()=>save({note:note.value});
  const info=section('Informações');const list=info.createEl('dl',{cls:'ail-info'});const row=(key,value)=>{list.createEl('dt',{text:key});list.createEl('dd',{text:value});};
  row('Dimensões',`${item.width||'?'} × ${item.height||'?'}`);row('Formato',`${item.file.split('.').pop().toUpperCase()} · ${Math.round((item.size||0)/1024)} kB`);
  row('Adicionada',new Date(item.importedAt).toLocaleDateString('pt-BR',{day:'numeric',month:'short',year:'numeric'}));let origin=item.source?.pageUrl||item.source?.imageUrl||'';try{origin=new URL(origin).hostname;}catch{}row('Origem',origin||'Não informada');
  const sources=info.createEl('details',{cls:'ail-source-editor'});sources.createEl('summary',{text:'Editar origem'});const fields={};for(const [key,label]of [['pageUrl','Página / pin de origem'],['imageUrl','URL do arquivo de imagem']]){sources.createEl('label',{text:label});const f=sources.createEl('input');f.value=item.source?.[key]||'';fields[key]=f;f.onchange=()=>save({source:{pageUrl:fields.pageUrl.value,imageUrl:fields.imageUrl.value}});}
  const saveFields=async()=>{await commitTags();await this.updateItem(item.id,{name:name.value,note:note.value,source:{pageUrl:fields.pageUrl.value,imageUrl:fields.imageUrl.value}});};
  const actionHost=this.actionsEl||this.detail;if(this.actionsEl)this.actionsEl.empty();const actions=actionHost.createDiv('ail-actions');
  button(actions,'Salvar',async()=>{await saveFields();new Notice('Alterações salvas');});
  button(actions,'Ver imagem',()=>this.openImageTab(item));
  button(actions,'Conectar',()=>new NotePicker(this.app,async f=>{if(!item.links.includes(f.path))item.links.push(f.path);await this.persist();this.showDetail();}).open());
  button(actions,'Inserir',()=>this.copyImageEmbed(item));
  button(actions,'Criar Canvas',async()=>{const path=await this.plugin.availablePath('Imagem.canvas');const f=await this.app.vault.create(path,JSON.stringify({nodes:[{id:randomUUID().replaceAll('-',''),type:'file',file:item.file,x:0,y:0,width:480,height:360}],edges:[]},null,2));await this.app.workspace.getLeaf('tab').openFile(f);});
  button(actions,'Abrir imagem',()=>this.zoomImage(item));
  const icons=['save','external-link','link','clipboard-copy','layout-dashboard','zoom-in'];Array.from(actions.children).forEach((b,i)=>{const icon=b.createSpan({cls:'ail-action-icon'});setIcon(icon,icons[i]);b.prepend(icon);});
  if(item.links.length){const links=section('Notas conectadas');for(const link of item.links)button(links,link,()=>this.app.workspace.openLinkText(link,this.file.path));}
 }
 async copyImageEmbed(item){
  const clipboard=this.detail?.ownerDocument?.defaultView?.navigator?.clipboard||navigator.clipboard;
  // Explicit vault-root wikilink remains usable when pasted into any note folder.
  await clipboard.writeText(`![[${item.file}]]`);new Notice('Imagem copiada para inserir: cole na nota.');
 }
 async openImageTab(item){
  const file=this.app.vault.getAbstractFileByPath(item.file);if(!file)throw Error('Imagem não encontrada');
  const workspace=this.app.workspace;
  const leaf=this.leaf?.parent&&workspace.createLeafInTabGroup?workspace.createLeafInTabGroup(this.leaf.parent):workspace.getLeaf('tab');
  await leaf.openFile(file);workspace.setActiveLeaf?.(leaf,{focus:true});
 }
 zoomImage(item){
  const modal=new Modal(this.app);modal.modalEl.addClass('ail-lightbox');
  const viewport=modal.contentEl.createDiv('ail-zoom-viewport');
  const img=viewport.createEl('img',{attr:{src:this.resource(item.file),alt:item.name,draggable:'false'}});
  let scale=1,x=0,y=0,drag=null;
  const paint=()=>{img.style.transform=`translate(${x}px,${y}px) scale(${scale})`;viewport.style.cursor=drag?'grabbing':scale>1?'grab':'zoom-in';};
  viewport.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const rect=viewport.getBoundingClientRect();const px=e.clientX-rect.left-rect.width/2,py=e.clientY-rect.top-rect.height/2;const next=Math.max(1,Math.min(12,scale*Math.exp(-Math.max(-120,Math.min(120,e.deltaY))*0.002)));const ratio=next/scale;x=px-(px-x)*ratio;y=py-(py-y)*ratio;scale=next;if(scale===1){x=0;y=0;}paint();},{passive:false});
  viewport.onpointerdown=e=>{if(e.button!==0||scale===1)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY};viewport.setPointerCapture(e.pointerId);paint();};
  viewport.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;x+=e.clientX-drag.x;y+=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;paint();};
  const endDrag=()=>{drag=null;paint();};viewport.onpointerup=endDrag;viewport.onpointercancel=endDrag;viewport.onlostpointercapture=endDrag;
  viewport.ondblclick=()=>{scale=1;x=0;y=0;paint();};paint();
  modal.contentEl.createDiv({cls:'ail-zoom-help',text:'Role para ampliar/reduzir · Arraste para mover · Duplo clique para ajustar'});
  modal.contentEl.createDiv({cls:'ail-lightbox-caption',text:item.name});modal.open();
 }
 async extractPalette(item){
  const file=this.app.vault.getAbstractFileByPath(item.file);const bytes=await this.app.vault.readBinary(file);const bitmap=await createImageBitmap(new Blob([bytes]));const [w,h]=C.thumbSize(bitmap.width,bitmap.height,64);const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,w,h);bitmap.close();return C.paletteColors(ctx.getImageData(0,0,w,h).data);
 }
 receive(data){const payload=D.capture(data);this.importQueue=this.importQueue.then(async()=>{const source=D.extract(payload,DOMParser);let count=0;for(const file of payload.files){try{await this.importFile(file,source);count++;}catch(e){new Notice(file.name+': '+e.message);}}if(!payload.files.length){if(!source.imageUrl&&!source.pageUrl)throw Error('O arraste não trouxe arquivo nem URL de imagem. Tente copiar a imagem ou arrastar a imagem aberta em outra aba.');new Notice('Baixando imagem…');await this.importRemote(source);count++;}if(count)new Notice(count+' imagens processadas');}).catch(e=>new Notice('Não foi possível importar: '+e.message));}
 async importRemote(source){
  let target=source.imageUrl||source.pageUrl;const response=await requestUrl({url:target,throw:false});if(response.status<200||response.status>=300)throw Error('O site respondeu HTTP '+response.status+'. Tente arrastar a imagem aberta diretamente.');
  const type=response.headers['content-type']||response.headers['Content-Type']||'';
  if(type.includes('text/html')){if(source.imageUrl)throw Error('A URL da imagem entregou uma página, não uma imagem');source.pageUrl=target;source.imageUrl=D.pageImage(response.text,target,DOMParser);if(!source.imageUrl)throw Error('A página não forneceu uma imagem pública. Abra a imagem e arraste novamente.');return this.importRemote(source);}
  source.imageUrl=target;const ext=D.extension(response.arrayBuffer);let name;try{name=decodeURIComponent(new URL(target).pathname.split('/').pop());}catch{}name=(name||'Imagem').replace(/\.[^.]+$/,'')+'.'+ext;await this.importFile({name,arrayBuffer:async()=>response.arrayBuffer},source);
 }
 async importFile(file,source={pageUrl:'',imageUrl:''}){
  if(!this.catalogData||!this.file)throw Error('Abra um catálogo válido');
  const catalogFile=this.file,catalogData=this.catalogData;
  const ext=file.name.split('.').pop().toLowerCase();if(!['png','jpg','jpeg','gif','webp','bmp'].includes(ext))throw Error('Formato não suportado');
  const bytes=await file.arrayBuffer();const hash=createHash('sha256').update(Buffer.from(bytes)).digest('hex');if(catalogData.items.some(i=>i.hash===hash))return;
  const bitmap=await createImageBitmap(new Blob([bytes]));const [w,h]=C.thumbSize(bitmap.width,bitmap.height);const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(bitmap,0,0,w,h);
  const width=bitmap.width,height=bitmap.height;bitmap.close();const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('Falha ao gerar miniatura');
  const parent=catalogFile.parent?.path||'';const dir=normalizePath(parent+'/'+catalogFile.basename+'.assets');await this.plugin.ensureFolder(dir);const id=randomUUID();const path=dir+'/'+id+'.'+ext,thumbnail=dir+'/'+id+'.thumb.png';
  await this.app.vault.createBinary(path,bytes);await this.app.vault.createBinary(thumbnail,await blob.arrayBuffer());
  catalogData.items.push({id,name:file.name,file:path,thumbnail,hash,hashAlgorithm:'sha256',width,height,size:bytes.byteLength,note:'',tags:[],links:[],source,importedAt:new Date().toISOString(),modifiedAt:new Date().toISOString()});
  await this.persist(catalogFile,catalogData);if(this.file===catalogFile&&this.catalogData===catalogData)this.renderGrid();
 }
}
module.exports=class ImageLibraryPlugin extends Plugin{
 async onload(){this.addSettingTab(new LibrarySettings(this.app,this));addIcon(ICON,ICON_SVG);this.registerView(ACTIONS,leaf=>new ActionsView(leaf));this.registerView(INSPECTOR,leaf=>new InspectorView(leaf));this.registerView(TYPE,leaf=>new LibraryView(leaf,this));this.registerExtensions(['imagelib'],TYPE);this.addCommand({id:'create-image-library',name:'Criar biblioteca Grimarium',callback:()=>this.createLibrary()});this.addRibbonIcon(ICON,'Criar biblioteca Grimarium',()=>this.createLibrary());
  this.registerEvent(this.app.workspace.on('active-leaf-change',leaf=>{
   const type=leaf?.view?.getViewType();
   if(this.app.workspace.layoutReady&&type==='markdown')this.restoreOutline(leaf).catch(e=>new Notice(e.message));
  }));
  const intercept=e=>{
   const view=this.app.workspace.getLeavesOfType(TYPE).map(l=>l.view).find(v=>v.containerEl?.contains(e.target));
   if(!view||!view.catalogData)return;
   e.preventDefault();e.stopImmediatePropagation();
   if(e.type==='drop')view.receive(e.dataTransfer);
  };
  this.dropInterceptor=intercept;this.watchedWindows=new WeakSet();this.watchWindow(window);
  this.registerEvent(this.app.workspace.on('window-open',(...args)=>{for(const arg of args){const win=arg?.win||arg?.doc?.defaultView;if(win)this.watchWindow(win);}}));
  this.assetStyle=document.createElement('style');document.head.appendChild(this.assetStyle);this.register(()=>this.assetStyle.remove());
  this.addCommand({id:'toggle-library-assets',name:'Mostrar/ocultar pastas de imagens no explorador',callback:()=>{this.assetsVisible=!this.assetsVisible;this.refreshAssetVisibility();}});
  this.app.workspace.onLayoutReady(()=>this.refreshAssetVisibility());
  for(const event of ['create','delete','rename'])this.registerEvent(this.app.vault.on(event,()=>this.refreshAssetVisibility()));
  this.registerEvent(this.app.vault.on('rename',(file,old)=>{for(const leaf of this.app.workspace.getLeavesOfType(TYPE)){const v=leaf.view;if(!v.catalogData)continue;let changed=false;const fix=p=>p===old||p?.startsWith(old+'/')?(changed=true,file.path+p.slice(old.length)):p;for(const i of v.catalogData.items){i.file=fix(i.file);i.thumbnail=fix(i.thumbnail);i.links=i.links.map(fix);}if(changed){v.persist();v.renderGrid();}}}));
 }
 watchWindow(win){
  if(!win||!this.watchedWindows||this.watchedWindows.has(win))return;
  this.watchedWindows.add(win);
  this.registerDomEvent(win,'dragover',this.dropInterceptor,true);this.registerDomEvent(win,'drop',this.dropInterceptor,true);
  const doc=win.document;if(!doc?.body)return;
  const decorate=()=>{for(const title of doc.querySelectorAll('.nav-file-title[data-path$=".imagelib"]')){
   if(title.querySelector('.ail-file-icon'))continue;
   const icon=doc.createElement('span');icon.className='tree-item-icon ail-file-icon';setIcon(icon,ICON);title.prepend(icon);
  }};
  decorate();const observer=new win.MutationObserver(decorate);observer.observe(doc.body,{childList:true,subtree:true});this.register(()=>observer.disconnect());
 }
 async actionsPanel(owner,reveal){
  const ws=this.app.workspace,doc=owner.contentEl?.ownerDocument;
  let leaf=ws.getLeavesOfType(ACTIONS).find(l=>!doc||l.view.containerEl?.ownerDocument===doc);
  if(!leaf&&reveal){
   leaf=ws.getLeavesOfType('file-properties').find(l=>!doc||l.view.containerEl?.ownerDocument===doc);
   if(leaf){leaf.ailPreviousState=leaf.getViewState();}
   else{const inspector=ws.getLeavesOfType(INSPECTOR).find(l=>!doc||l.view.containerEl?.ownerDocument===doc);if(!inspector)return null;leaf=ws.createLeafBySplit(inspector,'horizontal',false);}
   await leaf.setViewState({type:ACTIONS,active:false});
  }
  if(leaf){leaf.view.libraryOwner=owner;if(reveal)await ws.revealLeaf(leaf);}
  return leaf?.view;
 }
 async clearActions(owner){
  for(const leaf of this.app.workspace.getLeavesOfType(ACTIONS)){
   if(leaf.view.libraryOwner!==owner)continue;
   leaf.view.libraryOwner=null;leaf.view.contentEl?.empty();
   if(leaf.ailPreviousState){const state=leaf.ailPreviousState;leaf.ailPreviousState=null;await leaf.setViewState(state);}
  }
  owner.actionsEl=null;
 }
 async inspector(reveal=true,owner){
  const workspace=this.app.workspace,doc=owner?.contentEl?.ownerDocument;
  let leaf=workspace.getLeavesOfType(INSPECTOR).find(l=>!doc||l.view.containerEl?.ownerDocument===doc);
  if(!leaf&&reveal){
   const container=owner?.leaf?.getContainer?.();
   leaf=container&&container!==workspace.rootSplit?workspace.createLeafBySplit(owner.leaf,'vertical',false):workspace.getRightLeaf(false);
   if(!leaf)return null;await leaf.setViewState({type:INSPECTOR,active:false});
  }
  if(leaf&&reveal)await workspace.revealLeaf(leaf);
  return leaf?.view;
 }
 async restoreOutline(sourceLeaf){
  if(this.restoringOutline||!this.app.workspace.layoutReady)return;
  const doc=sourceLeaf?.view?.containerEl?.ownerDocument;
  const leaves=this.app.workspace.getLeavesOfType(INSPECTOR).filter(l=>!doc||l.view.containerEl?.ownerDocument===doc);if(!leaves.length)return;
  this.restoringOutline=true;
  try{
   for(const leaf of leaves)leaf.view.libraryOwner?.clearSelection();
   for(const leaf of leaves){const el=leaf.view?.contentEl;if(!el?.empty)continue;el.empty();el.createEl('p',{text:'Selecione uma imagem na biblioteca.'});}
   const outline=this.app.workspace.getLeavesOfType('outline').find(l=>!doc||l.view.containerEl?.ownerDocument===doc);
   if(outline){await this.app.workspace.revealLeaf(outline);return;}
   if(this.app.internalPlugins?.getPluginById('outline')?.enabled)await leaves[0].setViewState({type:'outline',active:false});
  }finally{this.restoringOutline=false;}
 }
 refreshAssetVisibility(){
  if(!this.assetStyle)return;
  if(this.assetsVisible){this.assetStyle.textContent='';return;}
  const paths=new Set();
  for(const file of this.app.vault.getFiles()){
   if(file.extension==='imagelib')paths.add(file.path.replace(/\.imagelib$/,'.assets'));
   const parts=file.path.split('/');const index=parts.findIndex(p=>p.endsWith('.assets'));
   if(index>=0&&/^[0-9a-f-]{36}(?:\.thumb)?\.(png|jpe?g|gif|webp|bmp)$/i.test(parts.at(-1)))paths.add(parts.slice(0,index+1).join('/'));
  }
  this.assetStyle.textContent=Array.from(paths).map(path=>'.workspace-leaf-content[data-type="file-explorer"] .nav-folder:has(> .nav-folder-title[data-path='+JSON.stringify(path)+']){display:none}').join('\n');

 }
 async ensureFolder(path){let at='';for(const part of path.split('/')){if(!part)continue;at=at?at+'/'+part:part;if(!this.app.vault.getAbstractFileByPath(at))await this.app.vault.createFolder(at);}}
 async availablePath(name){let p=name,n=1;while(this.app.vault.getAbstractFileByPath(p))p=name.replace(/(\.[^.]+)$/,' '+n+++'$1');return p;}
 async createLibrary(){try{const path=await this.availablePath('Biblioteca de imagens.imagelib');const f=await this.app.vault.create(path,JSON.stringify(C.createCatalog(),null,2));await this.app.workspace.getLeaf('tab').openFile(f);}catch(e){new Notice(e.message);}}
};
