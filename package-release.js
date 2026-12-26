// Copies the corresponding source beside the installable files in dist/.
const fs = require('node:fs');
const { version } = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
const files = [
  ...[
    'README.md',
    'README.pt-BR.md',
    'FORMAT.md',
    'MIGRATION.md',
    'VALIDATION.md',
    'CHANGELOG.md',
    'RELEASE.md',
  ],
  ...['ATTRIBUTION.md', 'LICENSE', 'LICENSE.md', 'ICON-LICENSE.txt'],
  ...['package.json', 'package-lock.json', 'build.js', 'package-release.js', 'versions.json'],
  ...['src', 'vendor', 'tests'],
];
for (const file of files)
  fs.cpSync(file, 'dist/' + file, { recursive: true, filter: (path) => !path.includes('__pycache__') });
console.log(`Prepared installable files and corresponding source in dist for Grimarium ${version}`);
