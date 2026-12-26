// Grimarium: adaptations and original code by OpenAI Codex under direction of Arddhu.
// Modified 2026-11-27. AGPL-3.0-only; upstream attribution in ATTRIBUTION.md.
const {addIcon,setIcon,parseYaml,stringifyYaml,Menu,Plugin,PluginSettingTab,ItemView,TextFileView,Notice:ObsidianNotice,Modal,MarkdownView,FuzzySuggestModal,normalizePath}=require('obsidian');
const {randomUUID,createHash}=require('node:crypto');
const C=require('./catalog');
const D=require('./drop');
const O=require('./operations');
const Desktop=require('./desktop');
const N=require('./notes');
const {LibraryTree}=require('./explorer');
const Creation=require('./creation');
const Selection=require('./selection');
const NEWS=require('./news');
const I18N=require('./i18n');
const t=value=>I18N.translate(value);
class Notice extends ObsidianNotice{constructor(message,...args){super(I18N.message(message),...args);}}
const {requestUrl}=require('obsidian');
const ICON='arddhu-grimoire';
const ICON_SVG=require('./icon');
const TYPE='arddhu-image-library';
const INSPECTOR='arddhu-image-inspector';
const ACTIONS='arddhu-image-actions';
class ActionsView extends ItemView{
 getViewType(){return ACTIONS;} getDisplayText(){return t('Ações da imagem');} getIcon(){return 'sliders-horizontal';}
 async onOpen(){this.contentEl.addClass('ail-inspector');this.contentEl.addClass('ail-actions-panel');}
}

class InspectorView extends ItemView{
 constructor(leaf){super(leaf);}
 getViewType(){return INSPECTOR;}
 getDisplayText(){return t('Imagem selecionada');}
 getIcon(){return ICON;}
 async onOpen(){this.contentEl.addClass('ail-inspector');this.contentEl.createEl('p',{text:t('Selecione uma imagem na biblioteca.')});}
}

function button(el,text,fn){const b=el.createEl('button',{text:t(text)});b.onclick=()=>Promise.resolve().then(fn).catch(e=>new Notice(e.message));return b;}
class LibrarySettings extends PluginSettingTab{
 constructor(app,plugin){super(app,plugin);this.plugin=plugin;}
 display(){const el=this.containerEl;el.empty();el.createEl('h2',{text:'Grimarium '+NEWS.version});el.createEl('label',{text:t('Idioma da interface')});const language=el.createEl('select');language.createEl('option',{value:'en',text:'English'});language.createEl('option',{value:'pt-BR',text:'Português'});language.value=I18N.language();language.onchange=async()=>{await this.plugin.setLanguage(language.value);this.display();};button(el,t('Novidades desta versão'),()=>this.plugin.showNews());el.createEl('a',{text:t('Guia de uso'),href:this.plugin?this.plugin.guideUrl():this.guideUrl()});el.createEl('p',{text:t('Projeto e manutenção: Arddhu. Toda codificação própria e adaptações pelo OpenAI Codex sob direção de Arddhu.')});el.createEl('p',{text:t('Baseado no Grimorio © 2026 Frederick Andrade Pérez (Dohkku). AGPL-3.0-only, sem garantia. Você pode modificar e redistribuir sob essa licença. O texto completo está em LICENSE.md na pasta do plugin; procedência em ATTRIBUTION.md.')});el.createEl('a',{text:t('Código original do Grimorio'),href:'https://github.com/Dohkku/grimorio'});}
}
class NotePicker extends FuzzySuggestModal{
 constructor(app,done){super(app);this.done=done;}
 getItems(){return this.app.vault.getMarkdownFiles();} getItemText(f){return f.path;} onChooseItem(f){this.done(f);}
}
class FilePicker extends FuzzySuggestModal{
 constructor(app,items,done,title){super(app);this.items=items;this.done=done;this.setPlaceholder?.(title||t('Escolher arquivo'));}
 getItems(){return this.items;}getItemText(f){return f.path;}onChooseItem(f){Promise.resolve(this.done(f)).catch(e=>new Notice(e.message));}
}
class InputModal extends Modal{
 constructor(app,title,done,metadata=false){super(app);this.title=title;this.done=done;this.metadata=metadata;}
 onOpen(){this.contentEl.createEl('h3',{text:this.title});const input=this.contentEl.createEl('input',{type:'text'});let check;if(this.metadata){const label=this.contentEl.createEl('label',{text:t('Incluir JSON com metadados')});check=label.createEl('input',{type:'checkbox'});check.checked=true;input.hidden=true;}const submit=async()=>{const value=this.metadata?check.checked:input.value.trim();if(!this.metadata&&!value)return;await this.done(value);this.close();};button(this.contentEl,t('Confirmar'),submit);input.onkeydown=e=>{if(e.key==='Enter')submit().catch(err=>new Notice(err.message));};input.focus();}
}
class LibraryView extends TextFileView{
 constructor(leaf,plugin){super(leaf);this.plugin=plugin;this.query='';this.importQueue=Promise.resolve();this.selectedIds=new Set();this.showTrash=false;this.batchTagDraft='';this.batchTagsBusy=false;}
 getIcon(){return ICON;}
 getViewType(){return TYPE;} getDisplayText(){return this.file?.basename||t('Biblioteca de imagens');}
 getViewData(){return JSON.stringify(this.catalogData,null,2);}
 setViewData(text){try{this.catalogData=C.parseCatalog(text);this.error=null;}catch(e){this.error=e.message;this.catalogData=null;}if(this.root)this.render();}
 clear(){this.catalogData=null;this.root?.empty();}
 async onOpen(){
  this.register(()=>this.marqueeCleanup?.());
  this.root=this.contentEl;this.plugin.watchWindow?.(this.root.ownerDocument?.defaultView);this.root.addClass('ail');this.render();
  const Observer=this.root.ownerDocument?.defaultView?.ResizeObserver;
  if(Observer){let previous=0;const observer=new Observer(entries=>{const width=entries[0]?.contentRect.width;if(width!==previous){previous=width;this.layoutMosaic();}});observer.observe(this.root);this.register(()=>observer.disconnect());}

  this.registerDomEvent(this.root,'dragover',e=>{e.preventDefault();e.stopImmediatePropagation();},true);
  this.registerDomEvent(this.root,'drop',e=>{e.preventDefault();e.stopImmediatePropagation();this.receive(e.dataTransfer);},true);
  this.registerDomEvent(this.root,'paste',e=>{if(e.clipboardData && !e.target.closest('input,textarea,[contenteditable=true]')){e.preventDefault();e.stopImmediatePropagation();this.receive(e.clipboardData);}},true);
 }
 async persist(file=this.file,doc=this.catalogData){
  if(!file||!doc)throw Error(t('Catálogo fechado antes da gravação'));
  const text=JSON.stringify(doc,null,2),previous=this.lastSavedData;
  if(this.file===file&&this.catalogData===doc){this.data=text;this.lastSavedData=text;}
  try{await this.app.vault.modify(file,text);}catch(error){if(this.lastSavedData===text)this.lastSavedData=previous;throw error;}
 }
 async updateItem(id,patch){
  if(!this.catalogData?.items.some(i=>i.id===id))throw Error(t('Imagem não disponível neste catálogo'));
  const result=await this.plugin.operations.patch(this.file.path,[id],patch);this.catalogData=result.docs[this.file.path];this.data=JSON.stringify(this.catalogData,null,2);this.lastSavedData=this.data;this.renderGrid();await this.plugin.noteSync?.syncCatalog(this.file.path);
 }

 render(){
   this.marqueeCleanup?.();
  this.root.empty();if(!this.catalogData){this.root.createEl('p',{text:this.error||t('Abrindo catálogo…')});return;}
  const bar=this.root.createDiv('ail-toolbar');
  const search=bar.createEl('input',{type:'search',placeholder:t('Buscar nome, anotações, tags, origem ou vínculos')});search.value=this.query;search.oninput=()=>{this.query=search.value;this.renderGrid();};
  button(bar,t('Importar imagens'),()=>{const f=document.createElement('input');f.type='file';f.multiple=true;f.accept='image/png,image/jpeg,image/webp,image/gif,image/bmp';f.onchange=()=>this.receive({files:f.files,getData:()=>''});f.click();});
  const modes=bar.createDiv('ail-view-modes');
  for(const [mode,label,icon]of [['mosaic',t('Mosaico proporcional'),'panels-top-left'],['grid',t('Grade'),'layout-grid'],['list',t('Lista'),'list']]){
   const b=button(modes,'',async()=>{this.catalogData.display.viewMode=mode;await this.persist();this.renderGrid();for(const control of modes.children)control.setAttribute('aria-pressed',String(control===b));});
   setIcon(b,icon);b.setAttribute('aria-label',label);b.setAttribute('title',label);b.setAttribute('aria-pressed',String((this.catalogData.display.viewMode||'grid')===mode));
  }
  const slider=bar.createEl('input',{type:'range',attr:{min:'120',max:'360','aria-label':t('Tamanho das miniaturas')}});slider.value=this.catalogData.display.thumbnailSize;slider.oninput=()=>{this.catalogData.display.thumbnailSize=Number(slider.value);this.applySize();};slider.onchange=()=>this.persist();
  const toggles=bar.createDiv('ail-gallery-toggles');this.galleryToggles=toggles;
  const options=bar.createEl('details',{cls:'ail-display-options'});const summary=options.createEl('summary',{text:t('Exibir')});summary.setAttribute('aria-label',t('Opções de exibição e colunas'));
  this.displayOptions=options;const panel=options.createDiv('ail-display-menu');
  for(const [key,label]of [['name',t('Nomes')],['tags','Tags'],['note',t('Descrição')]]){const l=toggles.createEl('label');const c=l.createEl('input',{type:'checkbox'});c.checked=this.catalogData.display[key];l.appendText(t(label));c.onchange=()=>{this.catalogData.display[key]=c.checked;this.persist();this.renderGrid();};}
  panel.createDiv({cls:'ail-menu-heading',text:t('Colunas da lista')});
  for(const [key,label]of C.columns){const l=panel.createEl('label');const c=l.createEl('input',{type:'checkbox'});c.checked=C.visibleColumns(this.catalogData.display).some(v=>v[0]===key);l.appendText(t(label));c.onchange=()=>{const chosen=C.visibleColumns(this.catalogData.display).map(v=>v[0]);this.catalogData.display.listColumns=c.checked?[...chosen,key]:chosen.filter(v=>v!==key);this.persist();this.renderGrid();};}
  const tools=bar.createEl('details',{cls:'ail-display-options ail-tools'});tools.createEl('summary',{text:t('Biblioteca')});const toolsMenu=tools.createDiv('ail-display-menu');
  button(toolsMenu,this.showTrash?t('Voltar às imagens'):t('Lixeira'),()=>{this.showTrash=!this.showTrash;this.clearSelection();this.render();});
  button(toolsMenu,t('Novidades'),()=>this.plugin.showNews());button(toolsMenu,t('Desfazer'),()=>this.undo());button(toolsMenu,t('Verificar integridade'),()=>this.checkIntegrity());button(toolsMenu,t('Detectar duplicatas'),()=>this.findDuplicates());
  if(this.showTrash){const trashBar=this.root.createDiv('ail-trash-banner');trashBar.createSpan({text:t('Lixeira · os arquivos originais estão preservados')});button(trashBar,t('Voltar à biblioteca'),()=>{this.showTrash=false;this.clearSelection();this.render();});}
  this.selectionBar=this.root.createDiv('ail-selection-bar');
  const body=this.root.createDiv('ail-body');this.grid=body.createDiv('ail-grid');this.grid.onclick=e=>{if(!e.target.closest('.ail-card'))this.clearSelection();};this.applySize();this.renderGrid();if(this.selectedId)this.showDetail(false);
  this.marqueeCleanup=Selection.install(this.grid,{getIds:()=>this.selectedIds,change:ids=>{this.selectedIds=ids;this.updateSelectionCards();},finish:ids=>{this.selectedIds=ids;this.selectedId=[...ids].at(-1)||null;this.selectionAnchor=this.selectedId;this.paintSelectionBar();if(this.selectedId)this.showDetail().catch(error=>new Notice(error.message));else this.clearSelection(true);}});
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
  const display=this.catalogData.display,mode=display.viewMode||'grid';this.grid.setAttribute('data-mode',mode);if(this.displayOptions)this.displayOptions.hidden=mode!=='list';this.mosaicCards=[];if(this.galleryToggles)this.galleryToggles.hidden=mode==='list';
  const columns=C.visibleColumns(display);
  if(mode==='list'){
   const template=['var(--ail-list-thumb)',...columns.map(c=>c[2])].join(' ');this.grid.style.setProperty('--ail-list-columns',template);this.grid.style.setProperty('--ail-list-width',`calc(var(--ail-list-thumb) + ${columns.reduce((sum,c)=>sum+(parseInt(c[2].replace('minmax(',''),10)||180),16+columns.length*10)}px)`);
   const head=this.grid.createDiv('ail-list-header');head.createSpan({text:t('Imagem')});
   for(const [key,label]of columns){const active=display.sort?.key===key;const cell=button(head,t(label)+(active?(display.sort.direction==='desc'?' ↓':' ↑'):''),async()=>{display.sort={key,direction:active&&display.sort.direction==='asc'?'desc':'asc'};await this.persist();this.renderGrid();});cell.setAttribute('aria-label',t('Ordenar por ')+t(label));cell.setAttribute('title',t('Ordenar por ')+t(label));}
  }
  const items=this.visibleItems();this.paintSelectionBar();
  for(const item of items){
   const card=this.grid.createEl('button',{cls:'ail-card'});card.setAttribute('data-item-id',item.id);const img=card.createEl('img',{attr:{src:this.resource(item.thumbnail||item.file),loading:'lazy',alt:item.name}});
    card.setAttribute('aria-pressed',String(this.selectedIds.has(item.id)));card.createSpan({cls:'ail-card-check',text:this.selectedIds.has(item.id)?'✓':'',attr:{'aria-hidden':'true'}});
   img.onerror=()=>{img.removeAttribute('src');img.alt=t('Arquivo indisponível: ')+item.file;};
   if(mode==='list'){
    for(const [key]of columns){let text='';switch(key){case 'type':text=item.file.split('.').pop().toUpperCase();break;case 'dimensions':text=`${item.width} × ${item.height}`;break;case 'size':text=Math.round(item.size/1024)+' kB';break;case 'stars':text='★'.repeat(item.stars||0);break;case 'importedAt':text=new Date(item.importedAt).toLocaleDateString(I18N.locale());break;case 'tags':text=item.tags.join(', ');break;case 'source':text=item.source?.pageUrl||item.source?.imageUrl||'';break;default:text=item[key]||'';}card.createSpan({cls:'ail-list-cell ail-list-'+key,text,attr:{title:text}});}
   }else{
    const metadata=card.createDiv('ail-card-meta');
    if(display.name)metadata.createDiv({cls:'ail-card-name',text:item.name,attr:{title:item.name}});
    if(display.tags){const tags=metadata.createDiv('ail-card-tags');for(const tag of item.tags)tags.createSpan({cls:'ail-card-tag',text:tag});}
    if(display.note)metadata.createDiv({cls:'ail-card-note',text:item.note||'',attr:{title:item.note||''}});
   }
   if(mode==='mosaic')this.mosaicCards.push({item,card,img});
   if(this.selectedIds.has(item.id))card.addClass('is-selected');
   card.onclick=e=>this.selectItem(item,e,card);
    card.ondblclick=e=>{e.preventDefault();this.selectedIds.add(item.id);this.selectedId=item.id;this.updateSelectionCards();this.paintSelectionBar();this.showDetail(false).catch(error=>new Notice(error.message));this.zoomImage(item);};
   card.oncontextmenu=e=>{e.preventDefault();if(!this.selectedIds.has(item.id))this.selectItem(item,{},card);this.contextMenu(e,item);};card.draggable=true;card.ondragstart=e=>e.dataTransfer.setData('text/plain',`![[${item.file}]]`);
  }
  this.layoutMosaic();this.grid.scrollTop=scroll;
 }
 async showDetail(reveal=true){
  if(!this.catalogData)return;
  const inspector=await this.plugin.inspector(reveal,this);if(!inspector)return;
  this.plugin.inspectorOwner=this;inspector.libraryOwner=this;this.detail=inspector.contentEl;const panel=await this.plugin.actionsPanel(this,reveal);this.actionsEl=panel?.contentEl;this.renderDetail();
 }
 clearSelection(preserveCards=false){
  this.selectedId=null;this.selectedIds.clear();this.plugin.clearActions(this).catch(e=>new Notice(e.message));
  if(this.plugin.inspectorOwner===this){this.detail?.empty();this.detail?.createEl('p',{text:t('Selecione uma imagem na biblioteca.')});this.plugin.inspectorOwner=null;}
  if(preserveCards){this.updateSelectionCards();this.paintSelectionBar();}else this.renderGrid();
 }
 renderDetail(){
  this.detail.empty();this.detail.addClass('ail-inspector');
  const item=this.catalogData.items.find(i=>i.id===this.selectedId);if(!item){this.detail.createEl('p',{text:t('Selecione uma imagem na biblioteca.')});return;}
  const section=(title)=>{const el=this.detail.createDiv('ail-section');if(title)el.createDiv({cls:'ail-section-title',text:t(title)});return el;};
  const save=patch=>this.updateItem(item.id,patch).catch(e=>new Notice(e.message));
  const preview=this.detail.createDiv('ail-top-preview');const previewImage=preview.createEl('img',{cls:'ail-preview',attr:{src:this.resource(item.file),alt:item.name,tabindex:'0',role:'button','aria-label':t('Abrir imagem')}});previewImage.onclick=()=>this.zoomImage(item);previewImage.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')this.zoomImage(item);};
  const header=section();const name=header.createEl('input',{cls:'ail-item-name',attr:{'aria-label':t('Nome da imagem'),title:t('Editar nome')}});name.value=item.name;name.onchange=()=>save({name:name.value});
  const stars=header.createDiv('ail-stars');const paintStars=()=>{stars.empty();for(let n=1;n<=5;n++){const b=button(stars,n<=(item.stars||0)?'★':'☆',async()=>{await save({stars:this.catalogData.items.find(i=>i.id===item.id).stars===n?0:n});item.stars=this.catalogData.items.find(i=>i.id===item.id).stars;paintStars();});b.setAttribute('aria-label',n+t(' estrelas'));}};paintStars();

  const paletteSection=section(t('Paleta'));const palette=paletteSection.createDiv('ail-palette');
  const paintPalette=colors=>{palette.empty();for(const hex of colors){const swatch=palette.createEl('button',{attr:{title:hex,'aria-label':t('Copiar cor ')+hex}});swatch.style.backgroundColor=hex;swatch.onclick=()=>navigator.clipboard.writeText(hex).then(()=>new Notice(t('Cor copiada: ')+hex)).catch(e=>new Notice(e.message));}};
  if(item.palette?.length)paintPalette(item.palette);else{paletteSection.createDiv({cls:'ail-muted',text:t('Paleta ainda não calculada.')});button(paletteSection,t('Extrair cores'),async()=>{const colors=await this.extractPalette(item);await save({palette:colors});this.showDetail(false);});}
  const tagsSection=section('Tags');const chips=tagsSection.createDiv('ail-tags');const tagInput=tagsSection.createEl('input',{attr:{placeholder:t('Adicionar tag…'),'aria-label':t('Adicionar tag')}});
  const id='ail-tags-'+randomUUID();const dl=tagsSection.createEl('datalist',{attr:{id}});for(const t of new Set(this.catalogData.items.flatMap(i=>i.tags)))dl.createEl('option',{value:t});tagInput.setAttribute('list',id);
  const current=()=>this.catalogData?.items.find(i=>i.id===item.id);
  const paint=()=>{chips.empty();for(const tag of current()?.tags||[]){const chip=chips.createEl('span',{cls:'ail-tag',text:tag});const remove=button(chip,'×',async()=>{await this.updateItem(item.id,{tags:current().tags.filter(t=>t!==tag)});paint();});remove.setAttribute('aria-label',t('Remover tag ')+tag);}};
  const commitTags=async()=>{const text=tagInput.value.trim();if(!text)return;tagInput.value='';try{await this.updateItem(item.id,{tags:C.tags([...(current()?.tags||[]),text].join(','))});paint();}catch(error){tagInput.value=text;new Notice(error.message);}};
  tagInput.onkeydown=e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();commitTags();}};tagInput.onchange=commitTags;tagInput.onblur=commitTags;paint();
  const noteSection=section(t('Anotação'));const note=noteSection.createEl('textarea',{attr:{placeholder:t('Por que você salvou esta imagem?'),'aria-label':t('Anotação')}});note.value=item.note||'';note.onchange=()=>save({note:note.value});
  const attached=section(t('Nota da imagem'));
  if(item.attachedNote){button(attached,t('Abrir nota'),()=>this.imageNote(item));if(item.attachedNote.conflict){attached.createDiv({cls:'ail-sync-warning',text:t('Anotação ou tags têm um conflito. Os dois lados foram preservados.')});button(attached,t('Resolver conflito'),()=>this.resolveNote(item));}else attached.createDiv({cls:'ail-muted',text:t('Anotação e tags sincronizadas com a nota. Outros textos permanecem livres.')});}else attached.createDiv({cls:'ail-muted',text:t('Crie uma nota opcional para desenvolver esta referência.')});
  const info=section(t('Informações'));const list=info.createEl('dl',{cls:'ail-info'});const row=(key,value)=>{list.createEl('dt',{text:t(key)});list.createEl('dd',{text:value});};
  row(t('Dimensões'),`${item.width||'?'} × ${item.height||'?'}`);row(t('Formato'),`${item.file.split('.').pop().toUpperCase()} · ${Math.round((item.size||0)/1024)} kB`);
  row(t('Adicionada'),new Date(item.importedAt).toLocaleDateString(I18N.locale(),{day:'numeric',month:'short',year:'numeric'}));let origin=item.source?.pageUrl||item.source?.imageUrl||'';try{origin=new URL(origin).hostname;}catch{}row(t('Origem'),origin||t('Não informada'));
  const sources=info.createEl('details',{cls:'ail-source-editor'});sources.createEl('summary',{text:t('Editar origem')});const fields={};for(const [key,label]of [['pageUrl',t('Página / pin de origem')],['imageUrl',t('URL do arquivo de imagem')]]){sources.createEl('label',{text:label});const f=sources.createEl('input');f.value=item.source?.[key]||'';fields[key]=f;f.onchange=()=>save({source:{pageUrl:fields.pageUrl.value,imageUrl:fields.imageUrl.value}});}
  if(item.versions?.length){const versions=section(t('Versões'));for(const version of item.versions){const b=button(versions,(item.activeVersion===version.id?'✓ ':'')+version.label,async()=>{await this.plugin.operations.activate(this.file.path,item.id,version.id);await this.reloadCatalog();this.showDetail(false);});b.title=version.file;}}
  const actionHost=this.actionsEl||this.detail;if(this.actionsEl)this.actionsEl.empty();const actions=actionHost.createDiv('ail-actions');
  for(const [label,icon,fn]of this.imageActions(item)){const compact=new Map([[t('Mostrar na pasta'),t('Mostrar pasta')],[t('Girar à esquerda'),t('Girar esq.')],[t('Girar à direita'),t('Girar dir.')]]);const b=button(actions,compact.get(label)||label,fn);b.setAttribute('title',label);const span=b.createSpan({cls:'ail-action-icon'});setIcon(span,icon);b.prepend(span);}
  if(item.links.length){const links=section(t('Notas conectadas'));for(const link of item.links)button(links,link,()=>this.app.workspace.openLinkText(link,this.file.path));}
 }
 visibleItems(){return C.sortItems(C.filterItems(this.catalogData.items.filter(i=>!!i.trashed===this.showTrash),this.query),this.catalogData.display.sort);}
 selectedItems(){return this.catalogData.items.filter(i=>this.selectedIds.has(i.id));}
 selectItem(item,event={},card){
   if(event.detail>1)return;
   this.selectedIds=O.selectIds(this.selectedIds,item.id,this.visibleItems(),{toggle:!!(event.ctrlKey||event.metaKey),range:event.shiftKey,anchor:this.selectionAnchor});
  if(!event.shiftKey)this.selectionAnchor=item.id;
  this.selectedId=this.selectedIds.has(item.id)?item.id:[...this.selectedIds].at(-1)||null;
  // Keep cards alive between clicks so native double-click detection works.
   this.updateSelectionCards();
  if(card)card.toggleClass?.('is-selected',this.selectedIds.has(item.id));
  this.paintSelectionBar();if(this.selectedId)this.showDetail().catch(error=>new Notice(error.message));else this.clearSelection(true);
 }
  updateSelectionCards(){for(const el of this.grid?.children||[]){const selected=this.selectedIds.has(el.dataset?.itemId);el.toggleClass?.('is-selected',selected);if(el.dataset?.itemId){el.setAttribute('aria-pressed',String(selected));const check=el.querySelector?.('.ail-card-check');if(check)check.textContent=selected?'✓':'';}}}
 paintSelectionBar(){
  if(!this.selectionBar)return;this.selectionBar.empty();const count=this.selectedItems().length;
   this.selectionBar.hidden=!count;
   if(!count)return;this.selectionBar.createSpan({text:count+t(' selecionada(s)')});
   button(this.selectionBar,this.query.trim()?t('Selecionar resultados'):t('Selecionar todas'),()=>{this.selectedIds=new Set(this.visibleItems().map(i=>i.id));this.renderGrid();});
   if(!count)return;button(this.selectionBar,t('Limpar seleção'),()=>this.clearSelection());
   const form=this.selectionBar.createDiv('ail-batch-tags');const input=form.createEl('input',{type:'text',attr:{placeholder:t('Tag para as selecionadas…'),'aria-label':t('Adicionar tags às imagens selecionadas')}});input.value=this.batchTagDraft;
   const id='ail-batch-tags-'+randomUUID(),suggestions=form.createEl('datalist',{attr:{id}});for(const tag of [...new Set(this.catalogData.items.flatMap(i=>i.tags))].sort((a,b)=>a.localeCompare(b,I18N.locale())))suggestions.createEl('option',{value:tag});input.setAttribute('list',id);
   const apply=form.createEl('button',{type:'button',text:t('Aplicar tags')});apply.disabled=this.batchTagsBusy;input.oninput=()=>{this.batchTagDraft=input.value;};
   const submit=async()=>{if(this.batchTagsBusy)return;const text=input.value.trim();if(!C.tags(text).length){input.focus();return;}this.batchTagsBusy=true;apply.disabled=true;try{if(await this.applyBatchTags(text))new Notice(t('Tags aplicadas às imagens selecionadas.'));}catch(error){new Notice(error.message);}finally{this.batchTagsBusy=false;apply.disabled=false;const current=this.selectionBar.querySelector?.('.ail-batch-tags button');if(current)current.disabled=false;}};
   apply.onclick=submit;input.onkeydown=event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();event.stopPropagation();submit();}};
   button(this.selectionBar,t('Mover'),()=>this.moveSelection());
  button(this.selectionBar,t('Prancha'),()=>this.createBoard(this.selectedItems()));button(this.selectionBar,t('Exportar'),()=>this.exportSelection());button(this.selectionBar,this.showTrash?t('Restaurar'):t('Lixeira'),()=>this.trashSelection());
 }
 async reloadCatalog(){const text=await this.app.vault.read(this.file);this.catalogData=C.parseCatalog(text);this.data=text;this.lastSavedData=text;this.renderGrid();}
 async undo(){const entry=await this.plugin.operations.undo();await this.reloadCatalog();this.clearSelection();new Notice(t('Desfeito: ')+t(entry.label));}
  async applyBatchTags(text,remove=false,ids=[...this.selectedIds]){if(!ids.length||!C.tags(text).length)return false;await this.plugin.operations.tags(this.file.path,ids,text,remove);this.batchTagDraft='';await this.reloadCatalog();await this.plugin.noteSync?.syncCatalog(this.file.path);if(this.selectedId)await this.showDetail(false);return true;}
  batchTags(remove=false){const ids=[...this.selectedIds];new InputModal(this.app,remove?t('Remover tags (separadas por vírgula)'):t('Adicionar tags (separadas por vírgula)'),text=>this.applyBatchTags(text,remove,ids)).open();}
 async trashSelection(){const ids=[...this.selectedIds];if(!ids.length)return;await this.plugin.operations.trash(this.file.path,ids,this.showTrash);await this.reloadCatalog();this.clearSelection();new Notice(this.showTrash?t('Imagens restauradas'):t('Imagens na lixeira. Os arquivos foram preservados.'));}
 moveSelection(){const ids=[...this.selectedIds],source=this.file.path;const files=this.app.vault.getFiles().filter(f=>f.extension==='imagelib'&&f.path!==source);if(!files.length){new Notice(t('Crie outra biblioteca antes de mover imagens.'));return;}new FilePicker(this.app,files,async target=>{await this.plugin.operations.move(source,target.path,ids);await this.reloadCatalog();this.clearSelection();new Notice(t('Registros movidos; caminhos e vínculos preservados.'));},t('Mover para biblioteca')).open();}
 exportSelection(){
  const items=JSON.parse(JSON.stringify(this.selectedItems()));if(!items.length)return;
  const modal=new Modal(this.app);modal.contentEl.createEl('h3',{text:t('Exportar ')+items.length+t(' imagem(ns)')});
  const label=modal.contentEl.createEl('label',{text:t('Incluir JSON com metadados ')});const metadata=label.createEl('input',{type:'checkbox'});metadata.checked=true;
  button(modal.contentEl,t('Baixar ZIP'),async()=>{const entries=await Desktop.exportEntries(this.app.vault,items,metadata.checked);Desktop.downloadZip(entries,this.root.ownerDocument);modal.close();new Notice(t('Download ZIP iniciado'));});
  modal.contentEl.createEl('p',{text:t('Ou exportar para uma pasta dentro do vault:')});const folder=modal.contentEl.createEl('input',{type:'text',attr:{'aria-label':t('Pasta de exportação dentro do vault')}});folder.value=t('Exportações/Grimarium');
  button(modal.contentEl,t('Exportar no vault'),async()=>{const entries=await Desktop.exportEntries(this.app.vault,items,metadata.checked);const destination=await Desktop.exportToVault(this.app.vault,entries,folder.value);modal.close();new Notice(t('Exportado para ')+destination);});modal.open();
 }
 imageActions(item){
  const current=()=>this.catalogData.items.find(i=>i.id===item.id)||item;
  return [
   [t('Copiar origem'),'link-2',async()=>{const source=current().source||{},url=source.pageUrl||source.imageUrl;if(!url)throw Error(t('Esta imagem não tem origem informada'));await this.clipboard().writeText(url);new Notice(t('Origem copiada'));}],
   [t('Ver imagem'),'external-link',()=>this.openImageTab(current())],
   [t('Conectar'),'link',()=>new NotePicker(this.app,async f=>{const links=[...new Set([...current().links,f.path])];await this.updateItem(item.id,{links});this.showDetail(false);}).open()],
   [t('Inserir'),'clipboard-copy',()=>this.copyImageEmbed(current())],
   [t('Criar Canvas'),'layout-dashboard',()=>this.createBoard([current()])],
   [t('Abrir imagem'),'zoom-in',()=>this.zoomImage(current())],
   [t('Mostrar na pasta'),'folder-open',()=>Desktop.reveal(this.app.vault,current().file)],
   [t('Copiar imagem'),'copy',()=>this.copyNativeImage(current())],
   [t('Girar à esquerda'),'rotate-ccw',()=>this.rotateImage(current(),-1)],
   [t('Girar à direita'),'rotate-cw',()=>this.rotateImage(current(),1)],
   [item.attachedNote?t('Abrir nota'):t('Criar nota'),'file-pen-line',()=>this.imageNote(current())],
   ['Marcar detalhe','scan',()=>this.cropImage(current())],
   [t('Nova versão'),'images',()=>this.pickVersion(current())],
   [current().trashed?t('Restaurar'):t('Lixeira'),current().trashed?'archive-restore':'trash-2',async()=>{await this.plugin.operations.trash(this.file.path,[item.id],!!current().trashed);await this.reloadCatalog();this.clearSelection();}],
  ];
 }
 clipboard(){return this.detail?.ownerDocument?.defaultView?.navigator?.clipboard||navigator.clipboard;}
 async copyNativeImage(item){
  const file=this.app.vault.getAbstractFileByPath(item.file);if(!file)throw Error(t('Imagem não encontrada'));
  const bitmap=await createImageBitmap(new Blob([await this.app.vault.readBinary(file)]));
  const canvas=this.root?.ownerDocument?.createElement('canvas')||document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;canvas.getContext('2d').drawImage(bitmap,0,0);bitmap.close();
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error(t('Falha ao preparar imagem para copiar'));
  await Desktop.copyImage(this.app.vault,item,await blob.arrayBuffer());new Notice(t('Imagem copiada'));
 }
 contextMenu(event,item){const menu=new Menu();for(const [label,icon,fn]of this.imageActions(item))menu.addItem(entry=>entry.setTitle(label).setIcon(icon).onClick(()=>Promise.resolve().then(fn).catch(e=>new Notice(e.message))));menu.addSeparator();for(const [label,fn]of [[t('Adicionar tags à seleção'),()=>this.batchTags()],[t('Remover tags da seleção'),()=>this.batchTags(true)],[t('Mover seleção'),()=>this.moveSelection()],[t('Exportar seleção'),()=>this.exportSelection()],[this.showTrash?t('Restaurar seleção'):t('Enviar seleção à lixeira'),()=>this.trashSelection()],[t('Desfazer'),()=>this.undo()]])menu.addItem(entry=>entry.setTitle(label).onClick(()=>Promise.resolve().then(fn).catch(e=>new Notice(e.message))));menu.showAtMouseEvent(event);}
 imageFiles(){return this.app.vault.getFiles().filter(f=>/\.(png|jpe?g|webp|gif|bmp)$/i.test(f.path));}
 pickVersion(item){
  const modal=new Modal(this.app);modal.contentEl.createEl('h3',{text:t('Adicionar versão preservando o original')});
  const add=async(bytes,ext)=>{if(!['png','jpg','jpeg','webp','gif','bmp'].includes(ext.toLowerCase()))throw Error(t('Formato não suportado'));const state=await this.storeVariant(bytes,ext.toLowerCase());await this.plugin.operations.version(this.file.path,item.id,state,t('Versão ')+((item.versions?.length||1)+1),randomUUID());await this.reloadCatalog();this.showDetail(false);modal.close();};
  button(modal.contentEl,t('Arquivo do computador'),()=>{const input=(this.root?.ownerDocument||document).createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/webp,image/gif,image/bmp';input.onchange=async()=>{try{const file=input.files[0];if(file)await add(await file.arrayBuffer(),file.name.split('.').pop());}catch(e){new Notice(e.message);}};input.click();});
  button(modal.contentEl,t('Arquivo do vault'),()=>new FilePicker(this.app,this.imageFiles(),async file=>add(await this.app.vault.readBinary(file),file.extension||file.path.split('.').pop()),t('Escolher imagem para nova versão')).open());modal.open();
 }
 async storeVariant(bytes,ext){
  const bitmap=await createImageBitmap(new Blob([bytes]));const width=bitmap.width,height=bitmap.height;
  const [w,h]=C.thumbSize(width,height);const canvas=this.root?.ownerDocument?.createElement('canvas')||document.createElement('canvas');canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(bitmap,0,0,w,h);bitmap.close();
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error(t('Falha na miniatura da versão'));
  const dir=normalizePath((this.file.parent?.path||'')+'/'+this.file.basename+'.assets');await this.plugin.ensureFolder(dir);const id=randomUUID(),file=dir+'/'+id+'.'+ext,thumbnail=dir+'/'+id+'.thumb.png';
  await this.app.vault.createBinary(file,bytes);await this.app.vault.createBinary(thumbnail,await blob.arrayBuffer());
  return {file,thumbnail,width,height,size:bytes.byteLength,hash:createHash('sha256').update(Buffer.from(bytes)).digest('hex'),hashAlgorithm:'sha256'};
 }
 async rotateImage(item,direction){
  const file=this.app.vault.getAbstractFileByPath(item.file);if(!file)throw Error(t('Imagem ausente'));const bytes=await this.app.vault.readBinary(file);const bitmap=await createImageBitmap(new Blob([bytes]));
  const canvas=this.root?.ownerDocument?.createElement('canvas')||document.createElement('canvas');canvas.width=bitmap.height;canvas.height=bitmap.width;const ctx=canvas.getContext('2d');ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(direction*Math.PI/2);ctx.drawImage(bitmap,-bitmap.width/2,-bitmap.height/2);bitmap.close();
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error(t('Falha ao girar imagem'));const state=await this.storeVariant(await blob.arrayBuffer(),'png');
  await this.plugin.operations.version(this.file.path,item.id,state,direction>0?t('Rotação 90° direita'):t('Rotação 90° esquerda'),randomUUID());await this.reloadCatalog();this.showDetail(false);
 }
 async duplicateOf(bytes,hash){
  for(const item of this.catalogData.items){
   const states=[item,...(item.versions||[])];
   for(const state of states){const file=this.app.vault.getAbstractFileByPath(state.file);if(!file)continue;const content=await this.app.vault.readBinary(file);if(content.byteLength!==bytes.byteLength)continue;if(createHash('sha256').update(Buffer.from(content)).digest('hex')===hash)return item;}
  }return null;
 }
 async findDuplicates(){
  new Notice(t('Verificando conteúdo das imagens…'));const hashes=new Map(),missing=[];
  for(const item of this.catalogData.items){const file=this.app.vault.getAbstractFileByPath(item.file);if(!file){missing.push(item);continue;}const hash=createHash('sha256').update(Buffer.from(await this.app.vault.readBinary(file))).digest('hex');const group=hashes.get(hash)||[];group.push(item);hashes.set(hash,group);}
  const groups=[...hashes.values()].filter(g=>g.length>1);const modal=new Modal(this.app);modal.contentEl.createEl('h3',{text:t('Duplicatas por conteúdo')});modal.contentEl.createEl('p',{text:groups.length+t(' grupo(s). Nenhum arquivo foi removido.')});
  for(const group of groups){const section=modal.contentEl.createDiv('ail-report-group');for(const item of group)button(section,item.name+(item.trashed?t(' (lixeira)'):''),()=>{this.showTrash=!!item.trashed;this.query='';this.selectedId=item.id;this.selectedIds=new Set([item.id]);this.render();this.showDetail();modal.close();});}
  if(missing.length)modal.contentEl.createEl('p',{text:missing.length+t(' arquivo(s) ausente(s); use Verificar integridade.')});modal.open();
 }
 async checkIntegrity(){
  const modal=new Modal(this.app);modal.contentEl.createEl('h3',{text:t('Integridade da biblioteca')});let count=0;
  const seen=new Set();
  for(const item of this.catalogData.items)for(const state of [item,...(item.versions||[])])for(const key of ['file','thumbnail']){
   const missing=state[key];if(!missing||seen.has(missing)||this.app.vault.getAbstractFileByPath(missing))continue;seen.add(missing);count++;
   const line=modal.contentEl.createDiv('ail-report-group');line.createEl('p',{text:item.name+' · '+(state.label||'Atual')+' · '+key+': '+missing});
   button(line,t('Localizar arquivo'),()=>new FilePicker(this.app,this.imageFiles(),async file=>{await this.relocate(missing,file);modal.close();this.checkIntegrity();},t('Localizar ')+key).open());
  }
  modal.contentEl.createEl('p',{text:count?count+t(' referência(s) ausente(s). Nenhum arquivo foi apagado.'):t('Todos os arquivos e miniaturas foram encontrados.')});modal.open();
 }
 async relocate(missing,file){
  const bytes=await this.app.vault.readBinary(file),bitmap=await createImageBitmap(new Blob([bytes]));
  const dimensions={width:bitmap.width,height:bitmap.height,size:bytes.byteLength,hash:createHash('sha256').update(Buffer.from(bytes)).digest('hex'),hashAlgorithm:'sha256'};bitmap.close();
  await this.plugin.operations.transaction([this.file.path],t('Relocalizar arquivo'),docs=>{
   for(const item of docs[this.file.path].items)for(const state of [item,...(item.versions||[])]){
    if(state.file===missing){state.file=file.path;Object.assign(state,dimensions);state.thumbnail=file.path;delete state.palette;}
    else if(state.thumbnail===missing)state.thumbnail=file.path;
   }
  });await this.reloadCatalog();if(this.selectedId)this.showDetail(false);
 }

 async createBoard(items){
  if(!items.length)throw Error(t('Selecione imagens para a prancha'));
  const path=await this.plugin.availablePath(t('Prancha de criação.canvas'));
  const data=Creation.board(items,()=>randomUUID().replaceAll('-',''),t);
  const file=await this.app.vault.create(path,JSON.stringify(data,null,2));await this.app.workspace.getLeaf('tab').openFile(file);
 }
 async imageNote(item,open=true,automatic=false){
  const catalogPath=this.file.path;
  let path=this.catalogData.items.find(i=>i.id===item.id)?.attachedNote?.path;
  if(path&&!this.app.vault.getAbstractFileByPath(path))path=null;
  if(!path&&automatic){const desired=this.file.path.replace(/\.imagelib$/,'.notes/')+N.noteTitle(item,t)+'.md';const target=await this.plugin.availablePath(desired);await this.plugin.ensureFolder(target.split('/').slice(0,-1).join('/'));path=await this.plugin.noteSync.attach(catalogPath,item.id,target);await this.reloadCatalog();}
  if(!path){
   path=await new Promise(resolve=>{
    const modal=new Modal(this.app);modal.contentEl.createEl('h3',{text:t('Criar nota da imagem')});modal.contentEl.createEl('p',{text:t('Anotação e tags serão sincronizadas. O restante da nota fica livre.')});
    const name=N.noteTitle(item,t);
    const input=modal.contentEl.createEl('input',{type:'text',attr:{'aria-label':t('Caminho da nova nota')}});input.value=this.file.path.replace(/\.imagelib$/,'.notes/')+name+'.md';
    button(modal.contentEl,t('Criar nota'),async()=>{const desired=input.value.trim();if(!C.safePath(desired)||!desired.toLowerCase().endsWith('.md'))throw Error(t('Use um caminho relativo do vault terminado em .md'));const target=await this.plugin.availablePath(desired);const folder=target.split('/').slice(0,-1).join('/');if(folder)await this.plugin.ensureFolder(folder);const created=await this.plugin.noteSync.attach(catalogPath,item.id,target);resolve(created);modal.close();});
    modal.onClose=()=>resolve(null);modal.open();input.focus();
   });
   if(!path)return null;await this.reloadCatalog();this.showDetail(false);
  }
  const file=this.app.vault.getAbstractFileByPath(path);if(!file)throw Error(t('Nota anexada ausente: ')+path);
  if(open)await this.app.workspace.getLeaf('tab').openFile(file);return path;
 }
 resolveNote(item){
  const current=this.catalogData.items.find(i=>i.id===item.id),conflict=current?.attachedNote?.conflict;if(!conflict){new Notice(t('Nenhum conflito pendente'));return;}
  const modal=new Modal(this.app);modal.contentEl.createEl('h3',{text:t('Resolver anotação e tags')});modal.contentEl.createEl('p',{text:t('Os textos abaixo foram preservados. A escolha aplica anotação e tags aos dois lados; o restante da nota não é alterado.')});
  for(const [side,label]of [['catalog',t('Biblioteca')],['note',t('Nota Markdown')]]){const section=modal.contentEl.createDiv('ail-conflict-side');section.createEl('h4',{text:label});section.createEl('pre',{text:conflict[side].note});section.createEl('p',{text:t('Tags: ')+conflict[side].tags.join(', ')});button(section,t('Usar ')+label,async()=>{await this.plugin.noteSync.resolve(this.file.path,item.id,side);modal.close();await this.reloadCatalog();this.showDetail(false);});}modal.open();
 }
 async cropImage(item){
  const file=this.app.vault.getAbstractFileByPath(item.file);if(!file)throw Error(t('Imagem ausente'));
  const bitmap=await createImageBitmap(new Blob([await this.app.vault.readBinary(file)]));const modal=new Modal(this.app);modal.modalEl.addClass('ail-crop-modal');
  modal.contentEl.createEl('h3',{text:t('Detalhe de referência')});modal.contentEl.createEl('p',{text:t('Marque uma área e explique o detalhe. A referência e o comentário serão acrescentados à nota, preservando a imagem original.')});
  const canvas=modal.contentEl.createEl('canvas',{cls:'ail-crop-stage',attr:{'aria-label':t('Arraste para marcar um detalhe')}});const scale=Math.min(900/bitmap.width,560/bitmap.height,1);canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');
  let start=null,end=null,drag=false,closed=false;const draw=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);if(start&&end){const box=Creation.cropRect(start,end,bitmap.width,bitmap.height);ctx.strokeStyle='#bda1f5';ctx.lineWidth=2;ctx.strokeRect(box.x*scale,box.y*scale,box.width*scale,box.height*scale);}};
  const point=e=>{const rect=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(bitmap.width,(e.clientX-rect.left)*bitmap.width/rect.width)),y:Math.max(0,Math.min(bitmap.height,(e.clientY-rect.top)*bitmap.height/rect.height))};};
   canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();start=point(e);end=start;drag=true;try{canvas.setPointerCapture(e.pointerId);}catch{}draw();});
   const move=e=>{if(!drag)return;e.preventDefault();end=point(e);draw();};const finish=e=>{if(!drag)return;end=point(e);drag=false;draw();};
   // Document listeners also handle release outside the stage if pointer capture
   // is unavailable. Use the modal's document for detached Obsidian windows.
   const doc=canvas.ownerDocument;doc.addEventListener('pointermove',move,true);doc.addEventListener('pointerup',finish,true);canvas.addEventListener('pointercancel',()=>{drag=false;});
  const comment=modal.contentEl.createEl('textarea',{attr:{placeholder:t('Comentário sobre este detalhe'),'aria-label':t('Comentário do detalhe')}});
  const save=button(modal.contentEl,t('Adicionar à nota'),async()=>{
   if(!start||!end)throw Error(t('Selecione uma área da imagem'));const rect=Creation.cropRect(start,end,bitmap.width,bitmap.height);if(rect.width<3||rect.height<3)throw Error(t('Selecione uma área maior'));if(!comment.value.trim())throw Error(t('Escreva um comentário para o detalhe'));
   save.disabled=true;try{
     const target=await this.imageNote(item,false,true);if(!target||closed)return;
    const output=canvas.ownerDocument.createElement('canvas');output.width=rect.width;output.height=rect.height;output.getContext('2d').drawImage(bitmap,rect.x,rect.y,rect.width,rect.height,0,0,rect.width,rect.height);
    const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));if(!blob)throw Error(t('Falha ao criar detalhe'));const id=randomUUID(),dir=normalizePath((this.file.parent?.path||'')+'/'+this.file.basename+'.assets');await this.plugin.ensureFolder(dir);const path=dir+'/'+id+'.png';await this.app.vault.createBinary(path,await blob.arrayBuffer());
    const noteFile=this.app.vault.getAbstractFileByPath(target);if(!noteFile)throw Error(t('A nota foi movida; o detalhe foi preservado em ')+path);
    const addition='\n\n## '+t('Detalhe de referência')+'\n\n![['+path+']]\n\n'+comment.value.trim()+'\n';
    if(this.app.vault.process)await this.app.vault.process(noteFile,text=>text+addition);else{const text=await this.app.vault.read(noteFile);await this.app.vault.modify(noteFile,text+addition);}
    await this.plugin.operations.transaction([this.file.path],t('Adicionar detalhe'),docs=>{const record=docs[this.file.path].items.find(i=>i.id===item.id);if(!record)throw Error(t('Imagem removida do catálogo; a nota e o detalhe foram preservados'));record.crops??=[];record.crops.push({id,file:path,sourceFile:item.file,rect,comment:comment.value.trim(),notePath:target,createdAt:new Date().toISOString()});});
    modal.close();await this.reloadCatalog();new Notice(t('Detalhe comentado adicionado à nota'));
   }finally{save.disabled=false;}
   });modal.onClose=()=>{closed=true;doc.removeEventListener('pointermove',move,true);doc.removeEventListener('pointerup',finish,true);bitmap.close();};modal.open();draw();
 }

 async copyImageEmbed(item){
  const clipboard=this.detail?.ownerDocument?.defaultView?.navigator?.clipboard||navigator.clipboard;
  // Explicit vault-root wikilink remains usable when pasted into any note folder.
  await clipboard.writeText(`![[${item.file}]]`);new Notice(t('Imagem copiada para inserir: cole na nota.'));
 }
 async openImageTab(item){
  const file=this.app.vault.getAbstractFileByPath(item.file);if(!file)throw Error(t('Imagem não encontrada'));
  const workspace=this.app.workspace;
  const leaf=this.leaf?.parent&&workspace.createLeafInTabGroup?workspace.createLeafInTabGroup(this.leaf.parent):workspace.getLeaf('tab');
  await leaf.openFile(file);workspace.setActiveLeaf?.(leaf,{focus:true});
 }
 zoomImage(item){
  const modal=new Modal(this.app);modal.modalEl.addClass('ail-lightbox');
  const viewport=modal.contentEl.createDiv('ail-zoom-viewport');
  const img=viewport.createEl('img',{attr:{src:this.resource(item.file),alt:item.name,draggable:'false'}});
  let scale=1,x=0,y=0,drag=null,noteButton;const items=this.visibleItems();let index=items.findIndex(i=>i.id===item.id);const caption=modal.contentEl.createDiv({cls:'ail-lightbox-caption',text:item.name});
  const noteLabel=()=>item.attachedNote&&this.app.vault.getAbstractFileByPath(item.attachedNote.path)?t('Abrir nota'):t('Criar nota');
  const navigate=offset=>{if(!items.length)return;index=(index+offset+items.length)%items.length;item=items[index];img.src=this.resource(item.file);img.alt=item.name;caption.textContent=item.name+' · '+(index+1)+'/'+items.length;if(noteButton)noteButton.textContent=noteLabel();scale=1;x=0;y=0;drag=null;paint();};
  const paint=()=>{img.style.transform=`translate(${x}px,${y}px) scale(${scale})`;viewport.style.cursor=drag?'grabbing':scale>1?'grab':'zoom-in';};
  viewport.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const rect=viewport.getBoundingClientRect();const px=e.clientX-rect.left-rect.width/2,py=e.clientY-rect.top-rect.height/2;const next=Math.max(1,Math.min(12,scale*Math.exp(-Math.max(-120,Math.min(120,e.deltaY))*0.002)));const ratio=next/scale;x=px-(px-x)*ratio;y=py-(py-y)*ratio;scale=next;if(scale===1){x=0;y=0;}paint();},{passive:false});
  viewport.onpointerdown=e=>{if(e.button!==0||scale===1)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY};viewport.setPointerCapture(e.pointerId);paint();};
  viewport.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;x+=e.clientX-drag.x;y+=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;paint();};
  const endDrag=()=>{drag=null;paint();};viewport.onpointerup=endDrag;viewport.onpointercancel=endDrag;viewport.onlostpointercapture=endDrag;
  viewport.ondblclick=()=>{scale=1;x=0;y=0;paint();};paint();
  viewport.oncontextmenu=event=>{event.preventDefault();event.stopPropagation();const target=this.catalogData.items.find(i=>i.id===item.id)||item;const menu=new Menu();menu.addItem(entry=>entry.setTitle(t('Copiar imagem')).setIcon('copy').onClick(()=>Promise.resolve().then(()=>this.copyNativeImage(target)).catch(error=>new Notice(error.message))));menu.showAtMouseEvent(event);};
  modal.contentEl.createDiv({cls:'ail-zoom-help',text:t('Role para ampliar/reduzir · Arraste para mover · Duplo clique para ajustar')});
  const tools=modal.contentEl.createDiv('ail-zoom-tools');noteButton=button(tools,noteLabel(),()=>{modal.close();return this.imageNote(item,true,true);});button(tools,t('Marcar detalhe'),()=>{modal.close();return this.cropImage(item);});
  const navigation=modal.contentEl.createDiv('ail-zoom-navigation');button(navigation,t('← Anterior'),()=>navigate(-1));button(navigation,t('Próxima →'),()=>navigate(1));modal.scope.register([], 'ArrowLeft',()=>{navigate(-1);return false;});modal.scope.register([], 'ArrowRight',()=>{navigate(1);return false;});modal.open();
 }
 async extractPalette(item){
  const file=this.app.vault.getAbstractFileByPath(item.file);const bytes=await this.app.vault.readBinary(file);const bitmap=await createImageBitmap(new Blob([bytes]));const [w,h]=C.thumbSize(bitmap.width,bitmap.height,64);const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,w,h);bitmap.close();return C.paletteColors(ctx.getImageData(0,0,w,h).data);
 }
 receive(data){const payload=D.capture(data);this.importQueue=this.importQueue.then(async()=>{const source=D.extract(payload,DOMParser);let count=0;for(const file of payload.files){try{const result=await this.importFile(file,source);if(!result?.duplicate)count++;}catch(e){new Notice(file.name+': '+e.message);}}if(!payload.files.length){if(!source.imageUrl&&!source.pageUrl)throw Error(t('O arraste não trouxe arquivo nem URL de imagem. Tente copiar a imagem ou arrastar a imagem aberta em outra aba.'));new Notice(t('Baixando imagem…'));await this.importRemote(source);count++;}if(count)new Notice(count+t(' imagens processadas'));}).catch(e=>new Notice(t('Não foi possível importar: ')+e.message));}
 async importRemote(source){
  let target=source.imageUrl||source.pageUrl;const response=await requestUrl({url:target,throw:false});if(response.status<200||response.status>=300)throw Error(t('O site respondeu HTTP ')+response.status+t('. Tente arrastar a imagem aberta diretamente.'));
  const type=response.headers['content-type']||response.headers['Content-Type']||'';
  if(type.includes('text/html')){if(source.imageUrl)throw Error(t('A URL da imagem entregou uma página, não uma imagem'));source.pageUrl=target;source.imageUrl=D.pageImage(response.text,target,DOMParser);if(!source.imageUrl)throw Error(t('A página não forneceu uma imagem pública. Abra a imagem e arraste novamente.'));return this.importRemote(source);}
  source.imageUrl=target;const ext=D.extension(response.arrayBuffer);let name;try{name=decodeURIComponent(new URL(target).pathname.split('/').pop());}catch{}name=(name||t('Imagem')).replace(/\.[^.]+$/,'')+'.'+ext;await this.importFile({name,arrayBuffer:async()=>response.arrayBuffer},source);
 }
 async importFile(file,source={pageUrl:'',imageUrl:''}){
  if(!this.catalogData||!this.file)throw Error(t('Abra um catálogo válido'));
  const catalogFile=this.file,catalogData=this.catalogData;
  const ext=file.name.split('.').pop().toLowerCase();if(!['png','jpg','jpeg','gif','webp','bmp'].includes(ext))throw Error(t('Formato não suportado'));
  const bytes=await file.arrayBuffer();const hash=createHash('sha256').update(Buffer.from(bytes)).digest('hex');const duplicate=await this.duplicateOf(bytes,hash);if(duplicate){this.showTrash=!!duplicate.trashed;this.query='';this.selectedId=duplicate.id;this.selectedIds=new Set([duplicate.id]);if(this.root){this.render();await this.showDetail();}new Notice(t('Imagem já existente')+(duplicate.trashed?t(' na lixeira'):'')+': '+duplicate.name);return {duplicate:true,item:duplicate};}
  const bitmap=await createImageBitmap(new Blob([bytes]));const [w,h]=C.thumbSize(bitmap.width,bitmap.height);const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(bitmap,0,0,w,h);
  const width=bitmap.width,height=bitmap.height;bitmap.close();const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error(t('Falha ao gerar miniatura'));
  const parent=catalogFile.parent?.path||'';const dir=normalizePath(parent+'/'+catalogFile.basename+'.assets');await this.plugin.ensureFolder(dir);const id=randomUUID();const path=dir+'/'+id+'.'+ext,thumbnail=dir+'/'+id+'.thumb.png';
  await this.app.vault.createBinary(path,bytes);await this.app.vault.createBinary(thumbnail,await blob.arrayBuffer());
  const record={id,name:file.name,file:path,thumbnail,hash,hashAlgorithm:'sha256',width,height,size:bytes.byteLength,note:'',tags:[],links:[],source,importedAt:new Date().toISOString(),modifiedAt:new Date().toISOString()};
  const result=await this.plugin.operations.transaction([catalogFile.path],t('Importar imagem'),docs=>{docs[catalogFile.path].items.push(record);});
  if(this.file===catalogFile&&this.catalogData){this.catalogData=result.docs[catalogFile.path];this.data=JSON.stringify(this.catalogData,null,2);this.lastSavedData=this.data;this.renderGrid();}
 }
}
module.exports=class ImageLibraryPlugin extends Plugin{
 async onload(){this.preferences=this.loadData?await this.loadData()||{}:{};I18N.setLanguage(this.preferences.language);this.operations=new O.Operations({read:async path=>{const file=this.app.vault.getAbstractFileByPath(path);if(!file)throw Error(t('Catálogo não encontrado: ')+path);return this.app.vault.read(file);},write:(path,text)=>this.writeCatalog(path,text)});this.noteSync=new N.NoteSync({vault:this.app.vault,operations:this.operations,yaml:{parse:parseYaml,stringify:stringifyYaml,t},notice:message=>new Notice(message),changed:(path,id)=>{for(const leaf of this.app.workspace.getLeavesOfType(TYPE)){const view=leaf.view;if(view.file?.path===path&&view.selectedId===id&&view.detail&&this.inspectorOwner===view)view.showDetail(false).catch(e=>new Notice(e.message));}}});this.register(()=>this.noteSync.stop());this.registerEvent(this.app.vault.on('modify',file=>this.noteSync.schedule(file.path)));this.registerEvent(this.app.vault.on('rename',(file,old)=>this.noteSync.rename(old,file.path).catch(e=>new Notice(e.message))));this.registerEvent(this.app.vault.on('delete',file=>this.noteSync.schedule(file.path)));this.registerEvent(this.app.vault.on('create',file=>{this.noteSync.schedule(file.path);if(file.extension==='imagelib')this.noteSync.scan().catch(e=>new Notice(e.message));}));this.app.workspace.onLayoutReady(()=>this.noteSync.scan().then(()=>Promise.all([...this.noteSync.catalogs.keys()].map(path=>this.noteSync.syncCatalog(path)))).catch(e=>new Notice(e.message)));this.newsCommand=this.addCommand({id:'whats-new',name:t('Novidades desta versão'),callback:()=>this.showNews()});this.addSettingTab(new LibrarySettings(this.app,this));addIcon(ICON,ICON_SVG);this.registerView(ACTIONS,leaf=>new ActionsView(leaf));this.registerView(INSPECTOR,leaf=>new InspectorView(leaf));this.registerView(TYPE,leaf=>new LibraryView(leaf,this));this.registerExtensions(['imagelib'],TYPE);this.createCommand=this.addCommand({id:'create-image-library',name:t('Criar biblioteca Grimarium'),callback:()=>this.createLibrary()});this.ribbonEl=this.addRibbonIcon(ICON,t('Criar biblioteca Grimarium'),()=>this.createLibrary());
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
  this.libraryTree=new LibraryTree({vault:this.app.vault,workspace:this.app.workspace,notice:message=>new Notice(message)});this.register(()=>this.libraryTree.stop());this.app.workspace.onLayoutReady(()=>this.libraryTree.refresh());for(const event of ['create','modify','delete','rename'])this.registerEvent(this.app.vault.on(event,()=>{clearTimeout(this.treeRefresh);this.treeRefresh=setTimeout(()=>this.libraryTree.refresh().catch(e=>new Notice(e.message)),250);}));this.register(()=>clearTimeout(this.treeRefresh));
   this.dropInterceptor=intercept;this.watchedWindows=new WeakSet();this.watchWindow(window);
  this.registerEvent(this.app.workspace.on('window-open',(...args)=>{for(const arg of args){const win=arg?.win||arg?.doc?.defaultView;if(win)this.watchWindow(win);}}));
  this.hiddenAssetPaths=new Set();
  this.addCommand({id:'toggle-library-assets',name:t('Mostrar/ocultar pastas de imagens no explorador'),callback:()=>{this.assetsVisible=!this.assetsVisible;this.refreshAssetVisibility();}});
  this.app.workspace.onLayoutReady(()=>{this.refreshAssetVisibility();if(this.loadData&&this.saveData)this.loadData().then(async data=>{const settings=data||{};if(settings.lastNewsVersion!==NEWS.version){new Notice('Grimarium '+NEWS.version+': '+t(NEWS.summary)+t(' Veja Novidades no menu Biblioteca.'));await this.saveData({...settings,lastNewsVersion:NEWS.version});}}).catch(e=>new Notice(e.message));});
  for(const event of ['create','delete','rename'])this.registerEvent(this.app.vault.on(event,()=>this.refreshAssetVisibility()));
  this.registerEvent(this.app.vault.on('rename',(file,old)=>{for(const leaf of this.app.workspace.getLeavesOfType(TYPE)){const v=leaf.view;if(!v.catalogData)continue;let changed=false;const fix=p=>p===old||p?.startsWith(old+'/')?(changed=true,file.path+p.slice(old.length)):p;for(const i of v.catalogData.items){i.file=fix(i.file);i.thumbnail=fix(i.thumbnail);for(const version of i.versions||[]){version.file=fix(version.file);version.thumbnail=fix(version.thumbnail);}i.links=i.links.map(fix);if(i.attachedNote)i.attachedNote.path=fix(i.attachedNote.path);for(const crop of i.crops||[])crop.file=fix(crop.file);}if(changed){v.persist();v.renderGrid();}}}));
 }
 guideUrl(){return I18N.language()==='pt-BR'?NEWS.guide:NEWS.guide.replace('GUIDE.pt-BR.md','GUIDE.md');}
 async setLanguage(language,persist=true){I18N.setLanguage(language);if(this.newsCommand)this.newsCommand.name=t('Novidades desta versão');if(this.createCommand)this.createCommand.name=t('Criar biblioteca Grimarium');this.ribbonEl?.setAttribute('aria-label',t('Criar biblioteca Grimarium'));if(persist&&this.saveData){const data=this.loadData?await this.loadData()||{}:{};await this.saveData({...data,language:I18N.language()});}for(const leaf of this.app.workspace.getLeavesOfType(TYPE)){leaf.view.render();}if(persist)new Notice(t('Idioma alterado'));}
 showNews(){const modal=new Modal(this.app);modal.contentEl.createEl('h2',{text:'Grimarium '+NEWS.version+' · '+t(NEWS.title)});for(const [title,text]of NEWS.items){modal.contentEl.createEl('h3',{text:t(title)});modal.contentEl.createEl('p',{text:t(text)});}modal.contentEl.createEl('a',{text:t('Guia de uso'),href:this.plugin?this.plugin.guideUrl():this.guideUrl()});modal.contentEl.createEl('br');modal.contentEl.createEl('a',{text:t('Histórico completo no GitHub'),href:NEWS.releases});modal.open();}
 async writeCatalog(path,text){
  const file=this.app.vault.getAbstractFileByPath(path);if(!file)throw Error(t('Catálogo não encontrado: ')+path);
  const views=this.app.workspace.getLeavesOfType(TYPE).map(l=>l.view).filter(v=>v.file?.path===path);
  const previous=views.map(view=>({view,data:view.data,last:view.lastSavedData}));
  // Mark our own pending write before Vault emits modify, as TextFileView expects.
  for(const view of views){view.data=text;view.lastSavedData=text;}
  try{await this.app.vault.modify(file,text);}catch(error){for(const state of previous){state.view.data=state.data;state.view.lastSavedData=state.last;}throw error;}
  this.syncCatalog(path,text);
 }
 syncCatalog(path,text){this.noteSync?.index(path,C.parseCatalog(text));this.noteSync?.schedule(path);for(const leaf of this.app.workspace.getLeavesOfType(TYPE)){const view=leaf.view;if(view.file?.path===path){view.catalogData=C.parseCatalog(text);view.data=text;view.lastSavedData=text;if(view.root)view.renderGrid();}}}
 watchWindow(win){
  if(!win||!this.watchedWindows||this.watchedWindows.has(win))return;
  this.watchedWindows.add(win);
  this.registerDomEvent(win,'dragover',this.dropInterceptor,true);this.registerDomEvent(win,'drop',this.dropInterceptor,true);
  const doc=win.document;if(!doc?.body)return;this.libraryTree?.watch(doc);this.explorerDocuments??=new Set();this.explorerDocuments.add(doc);this.register(()=>{this.explorerDocuments.delete(doc);for(const el of doc.querySelectorAll('.ail-hidden-assets'))el.classList.remove('ail-hidden-assets');});
  const decorate=()=>{this.applyAssetVisibility(doc);for(const title of doc.querySelectorAll('.nav-file-title[data-path$=".imagelib"]')){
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
   for(const leaf of leaves){const el=leaf.view?.contentEl;if(!el?.empty)continue;el.empty();el.createEl('p',{text:t('Selecione uma imagem na biblioteca.')});}
   const outline=this.app.workspace.getLeavesOfType('outline').find(l=>!doc||l.view.containerEl?.ownerDocument===doc);
   if(outline){await this.app.workspace.revealLeaf(outline);return;}
   if(this.app.internalPlugins?.getPluginById('outline')?.enabled)await leaves[0].setViewState({type:'outline',active:false});
  }finally{this.restoringOutline=false;}
 }
 refreshAssetVisibility(){
  const paths=new Set();
  for(const file of this.app.vault.getFiles()){
   if(file.extension==='imagelib')paths.add(file.path.replace(/\.imagelib$/,'.assets'));
   const parts=file.path.split('/');const index=parts.findIndex(p=>p.endsWith('.assets'));
   if(index>=0&&/^[0-9a-f-]{36}(?:\.thumb)?\.(png|jpe?g|gif|webp|bmp)$/i.test(parts.at(-1)))paths.add(parts.slice(0,index+1).join('/'));
  }
  this.hiddenAssetPaths=this.assetsVisible?new Set():paths;for(const doc of this.explorerDocuments||[])this.applyAssetVisibility(doc);

 }
 applyAssetVisibility(doc){
  for(const title of doc.querySelectorAll('.workspace-leaf-content[data-type="file-explorer"] .nav-folder-title[data-path]'))title.parentElement?.classList.toggle('ail-hidden-assets',!!this.hiddenAssetPaths?.has(title.getAttribute('data-path')));
 }
 async ensureFolder(path){let at='';for(const part of path.split('/')){if(!part)continue;at=at?at+'/'+part:part;if(!this.app.vault.getAbstractFileByPath(at))await this.app.vault.createFolder(at);}}
 async availablePath(name){let p=name,n=1;while(this.app.vault.getAbstractFileByPath(p))p=name.replace(/(\.[^.]+)$/,' '+n+++'$1');return p;}
 async createLibrary(){try{const path=await this.availablePath(t('Biblioteca de imagens.imagelib'));const f=await this.app.vault.create(path,JSON.stringify(C.createCatalog(),null,2));await this.app.workspace.getLeaf('tab').openFile(f);}catch(e){new Notice(e.message);}}
};
