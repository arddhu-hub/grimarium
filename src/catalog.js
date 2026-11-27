// AGPL-3.0-only. Adaptations by OpenAI Codex under direction of Arddhu, 2026-11-27.
const { tokens } = require('../vendor/query');
function createCatalog() {
  return {type:'arddhu-image-library',schema:1,display:{thumbnailSize:180,name:true,tags:true,note:true},items:[]};
}
function parseCatalog(text) {
  const doc=JSON.parse(text);
  if(doc.type!=='arddhu-image-library'||doc.schema!==1||!Array.isArray(doc.items)) throw Error('Catálogo incompatível');
  const ids=new Set();
  for(const i of doc.items){
    if(!i.id||ids.has(i.id)||!safePath(i.file)||!Array.isArray(i.tags)||!Array.isArray(i.links)) throw Error('Registro inválido');
    ids.add(i.id);
  }
  doc.display={...createCatalog().display,...doc.display};
  doc.display.thumbnailSize=Math.max(120,Math.min(360,Number(doc.display.thumbnailSize)||180));
  return doc;
}
function safePath(p){return typeof p==='string'&&p.length>0&&!/^[\\/]|:|\\/.test(p)&&!p.split('/').some(x=>x==='..'||x==='.'||!x);}
function filterItems(items,query){return items.filter(i=>tokens(query.toLowerCase()).every(t=>{
  if(t.startsWith('tag:'))return i.tags.some(v=>v.toLowerCase()===t.slice(4));
  if(t.startsWith('-tag:'))return !i.tags.some(v=>v.toLowerCase()===t.slice(5));
  return [i.name,i.note,i.file,i.source?.pageUrl,i.source?.imageUrl,...i.tags,...i.links].join(' ').toLowerCase().includes(t);
}));}
// Port of Grimorio image_ops.rs::make_thumb sizing: preserve aspect, never upscale.
function thumbSize(w,h,max=360){if(w<=0||h<=0)throw Error('Dimensões inválidas');const scale=Math.min(1,max/Math.max(w,h));return [Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale))];}
function tags(text){return [...new Set(text.split(',').map(t=>t.trim()).filter(Boolean))];}
function paletteColors(rgba){const bins=new Map();for(let n=0;n<rgba.length;n+=4){if(rgba[n+3]<128)continue;const rgb=[rgba[n],rgba[n+1],rgba[n+2]].map(c=>Math.min(255,Math.floor(c/32)*32+16));const hex='#'+rgb.map(c=>c.toString(16).padStart(2,'0')).join('');bins.set(hex,(bins.get(hex)||0)+1);}return [...bins].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([hex])=>hex);}
module.exports={createCatalog,parseCatalog,safePath,filterItems,thumbSize,tags,paletteColors};
