const fs = require('node:fs'),
  path = require('node:path'),
  cp = require('node:child_process');
const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
const files = [
  'README.md',
  'README.pt-BR.md',
  'FORMAT.md',
  'MIGRATION.md',
  'VALIDATION.md',
  'ATTRIBUTION.md',
  'LICENSE.md',
  'ICON-LICENSE.txt',
  'CHANGELOG.md',
  'RELEASE.md',
  'package.json',
  'build.js',
  'package-release.js',
  'versions.json',
];
for (const directory of ['src', 'vendor', 'tests'])
  for (const name of fs.readdirSync(directory)) files.push(directory + '/' + name);
for (const file of files) {
  const target = path.join('dist', file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(file, target);
}
console.log('Prepared installable files and corresponding source in dist for Grimarium ' + manifest.version);
