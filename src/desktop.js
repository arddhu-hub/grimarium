// AGPL-3.0-only. OpenAI Codex under direction of Arddhu.
const fs=require('node:fs/promises');
const path=require('node:path');
function electron(){return require('electron');}
async function chooseFolder(){let remote=electron().remote;try{remote??=require('@electron/remote');}catch{}if(!remote?.dialog)throw Error('Seletor de pasta indisponível nesta instalação');const result=await remote.dialog.showOpenDialog({title:'Exportar imagens',properties:['openDirectory','createDirectory']});return result.canceled?null:result.filePaths[0];}
function reveal(vault,file){const full=vault.adapter.getFullPath?.(file);if(!full)throw Error('Esta biblioteca precisa estar em um vault local');electron().shell.showItemInFolder(full);}
async function copyImage(vault,item,pngBytes){const file=vault.getAbstractFileByPath(item.file);if(!file)throw Error('Imagem não encontrada');const bytes=pngBytes||await vault.readBinary(file);const image=electron().nativeImage.createFromBuffer(Buffer.from(bytes));if(image.isEmpty())throw Error('Não foi possível copiar este formato de imagem');electron().clipboard.writeImage(image);}
async function exportFiles(vault,items,includeMetadata,folder){
 if(!folder)return null;
 // Create a fresh export subfolder; never overwrite existing user files.
 const destination=await fs.mkdtemp(path.join(folder,'Grimarium-'));
 const metadata=[];
 for(const item of items){const file=vault.getAbstractFileByPath(item.file);if(!file)throw Error('Arquivo ausente: '+item.file+' (exportação parcial em '+destination+')');const ext=path.extname(item.file);const name=(item.name||'Imagem').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/\.[^.]+$/,'').slice(0,100)||'Imagem';const filename=name+'-'+item.id+ext;await fs.writeFile(path.join(destination,filename),Buffer.from(await vault.readBinary(file)),{flag:'wx'});metadata.push({...item,exportedFile:filename});}
 if(includeMetadata)await fs.writeFile(path.join(destination,'catalog.json'),JSON.stringify({type:'grimarium-export',schema:1,exportedAt:new Date().toISOString(),items:metadata},null,2),{encoding:'utf8',flag:'wx'});
 return destination;
}
module.exports={chooseFolder,reveal,copyImage,exportFiles};
