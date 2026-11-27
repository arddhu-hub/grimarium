const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs/promises');const os=require('node:os');const path=require('node:path');
const {exportFiles}=require('../src/desktop');
test('export copies selected image bytes and optional UTF-8 metadata without overwriting files',async()=>{
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),'grimarium-export-test-'));
 try{
  const bytes=Buffer.from([137,80,78,71]);const vault={getAbstractFileByPath:p=>({path:p}),readBinary:async()=>bytes};
  const item={id:'stable-id',name:'Referência: / monstro.jpg',file:'Library.assets/real.png',tags:['criatura'],note:'Anotação',source:{pageUrl:'https://example.com/pin'}};
  const first=await exportFiles(vault,[item],true,folder);const metadata=JSON.parse(await fs.readFile(path.join(first,'catalog.json'),'utf8'));
  assert.equal(metadata.items[0].note,'Anotação');assert.equal(metadata.items[0].source.pageUrl,item.source.pageUrl);assert.equal(metadata.items[0].file,item.file);
  assert.deepEqual(await fs.readFile(path.join(first,metadata.items[0].exportedFile)),bytes);
  const second=await exportFiles(vault,[item],false,folder);assert.notEqual(first,second);assert.equal((await fs.readdir(second)).length,1);
  assert.equal(await exportFiles(vault,[item],true,null),null);
 }finally{await fs.rm(folder,{recursive:true,force:true});}
});
