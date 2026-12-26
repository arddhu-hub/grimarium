const fs=require('node:fs');
let main=fs.readFileSync('src/main.js','utf8');
let core=fs.readFileSync('src/catalog.js','utf8').replace("require('../vendor/query')",wrap(fs.readFileSync('vendor/query.js','utf8')));
function wrap(s){return `(()=>{const module={exports:{}};\n${s}\nreturn module.exports;})()`;}
main=main.replace("require('./catalog')",()=>wrap(core));
const operations=fs.readFileSync('src/operations.js','utf8').replace("require('./catalog')",()=>wrap(core));
main=main.replace("require('./operations')",()=>wrap(operations));
main=main.replace("require('./desktop')",()=>wrap(fs.readFileSync('src/desktop.js','utf8')));
for(const name of ['notes','creation','news','i18n','explorer','selection'])main=main.replace("require('./"+name+"')",()=>wrap(fs.readFileSync('src/'+name+'.js','utf8')));
main=main.replace("require('./drop')",()=>wrap(fs.readFileSync('src/drop.js','utf8')));
main=main.replace("require('./icon')",()=>wrap(fs.readFileSync('src/icon.js','utf8')));
fs.mkdirSync('dist',{recursive:true});
const notices=['LICENSE','ATTRIBUTION.md','ICON-LICENSE.txt'].map(f=>fs.readFileSync(f,'utf8')).join('\n\n');
const output='/*\n'+notices.replaceAll('*/','* /')+'\n*/\n'+main;
fs.writeFileSync('dist/main.js',output.replace(/\r\n/g,'\n').replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')),'utf8');
for(const f of ['manifest.json','styles.css','LICENSE.md','ATTRIBUTION.md','ICON-LICENSE.txt'])fs.writeFileSync('dist/'+f,fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n'),'utf8');
