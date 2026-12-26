const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
test('release build includes notices, lockfile and no important overrides', () => {
  const main = fs
    .readFileSync('dist/main.js', 'utf8')
    .replace(/\\u([0-9a-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  assert.ok(main.includes('GNU AFFERO GENERAL PUBLIC LICENSE'));
  assert.ok(main.includes('Frederick Andrade Pérez'));
  assert.ok(main.includes('Permission is hereby granted'));
  assert.ok(!fs.readFileSync('styles.css', 'utf8').includes('!important'));
  assert.ok(!fs.readFileSync('src/main.js', 'utf8').includes('!important'));
  const pkg = JSON.parse(fs.readFileSync('package.json'));
  const lock = JSON.parse(fs.readFileSync('package-lock.json'));
  assert.equal(pkg.version, lock.version);
  assert.equal(pkg.version, JSON.parse(fs.readFileSync('manifest.json')).version);
});
test('distributed explorer styling avoids broad relational selectors and blanket resets', () => {
  const css = fs.readFileSync('styles.css', 'utf8'),
    main = fs.readFileSync('dist/main.js', 'utf8');
  assert.doesNotMatch(css, /:has\s*\(/);
  assert.doesNotMatch(css, /(?:^|[;{])\s*all\s*:/);
  assert.doesNotMatch(main, /:has\s*\(/);
});
test('flat distributed CSS blocks have no repeated property declarations', () => {
  const css = fs.readFileSync('styles.css', 'utf8');
  for (const block of css.matchAll(/\{([^{}]*)\}/g)) {
    const names = block[1]
      .split(';')
      .filter((s) => s.includes(':'))
      .map((s) => s.slice(0, s.indexOf(':')).trim().toLowerCase());
    assert.equal(new Set(names).size, names.length, 'duplicate CSS property in ' + block[0]);
  }
});
