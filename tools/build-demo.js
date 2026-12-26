// Copies only distributable code/CSS into the fictional browser test host.
const fs = require('node:fs');
fs.mkdirSync('docs/demo', { recursive: true });
fs.writeFileSync(
  'docs/demo/plugin.js',
  '(function(module,require){\n' +
    fs.readFileSync('dist/main.js', 'utf8') +
    '\n})(window.module,window.require);\n',
);
fs.copyFileSync('styles.css', 'docs/demo/plugin.css');

const page = fs.readFileSync('docs/demo/index.html', 'utf8');
fs.writeFileSync(
  'docs/demo/index.html',
  page.replace(
    /Grimarium \d+\.\d+\.\d+ · Linux/g,
    'Grimarium ' + JSON.parse(fs.readFileSync('manifest.json', 'utf8')).version + ' · Linux',
  ),
);
