// AGPL-3.0-only. Written by Claude (Anthropic) under direction of Arddhu, replacing the original bundler by OpenAI Codex.
// Dependency-free CommonJS bundler: every module is evaluated once, in dependency order on demand.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const EXTERNAL = new Set(['obsidian', 'electron', 'node:crypto']);
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');

function collect(entry) {
  const modules = new Map();
  (function visit(id) {
    if (modules.has(id)) return;
    modules.set(id, '');
    const source = read(id).replace(/\brequire\('([^']+)'\)/g, (match, request) => {
      if (EXTERNAL.has(request)) return match;
      if (!request.startsWith('.')) throw Error(`Unexpected dependency "${request}" in ${id}`);
      const target = path.posix.join(path.posix.dirname(id), request) + '.js';
      visit(target);
      return `__load('${target}')`;
    });
    modules.set(id, source);
  })(entry);
  return modules;
}

function bundle(entry) {
  const modules = [...collect(entry)]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([id, source]) => `'${id}': function (module) {\n${source}\n},`);
  return `const __modules = {\n${modules.join('\n')}\n};
const __cache = {};
function __load(id) {
  if (!__cache[id]) {
    __cache[id] = { exports: {} };
    __modules[id](__cache[id]);
  }
  return __cache[id].exports;
}
module.exports = __load('${entry}');
`;
}

const notices = ['LICENSE', 'ATTRIBUTION.md', 'ICON-LICENSE.txt']
  .map(read)
  .join('\n\n')
  .replaceAll('*/', '* /');
// ASCII-only output avoids mojibake when a host reads the bundle with another encoding.
const ascii = (text) =>
  text.replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

const dist = path.join(ROOT, 'dist');
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'main.js'), ascii(`/*\n${notices}\n*/\n${bundle('src/main.js')}`), 'utf8');
for (const file of ['manifest.json', 'styles.css', 'LICENSE.md', 'ATTRIBUTION.md', 'ICON-LICENSE.txt'])
  fs.writeFileSync(path.join(dist, file), read(file), 'utf8');
