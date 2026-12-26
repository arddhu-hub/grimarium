const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/catalog');
test('local palette ignores transparent pixels and ranks dominant colors', () => {
  assert.deepEqual(C.paletteColors([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255, 0, 255, 0, 0]), [
    '#f01010',
    '#1010f0',
  ]);
});
test('round trip keeps independent metadata, sources and links', () => {
  const d = C.createCatalog();
  d.items.push({
    id: 'a',
    file: 'Images/a.png',
    tags: ['céu azul'],
    links: ['Notas/A.md'],
    name: 'Noite',
    note: 'luz',
    source: { pageUrl: 'https://pinterest.com/pin/1', imageUrl: 'https://i.pinimg.com/a.png' },
  });
  const r = C.parseCatalog(JSON.stringify(d));
  assert.deepEqual(r, d);
  assert.equal(C.filterItems(r.items, 'tag:"céu azul" luz').length, 1);
  assert.equal(C.filterItems(r.items, '-tag:"céu azul"').length, 0);
  assert.equal(C.filterItems(r.items, 'Notas/A').length, 1);
  assert.equal(C.filterItems(r.items, 'pin/1').length, 1);
});
test('reject incompatible schemas, duplicate ids and escaping paths', () => {
  assert.throws(() => C.parseCatalog('{"schema":2}'));
  for (const file of ['../a', 'C:/a', '/a', 'a/../b', 'a\\b']) {
    const d = C.createCatalog();
    d.items = [{ id: 'x', file, tags: [], links: [] }];
    assert.throws(() => C.parseCatalog(JSON.stringify(d)));
  }
  const d = C.createCatalog();
  d.items = Array(2).fill({ id: 'x', file: 'a.png', tags: [], links: [] });
  assert.throws(() => C.parseCatalog(JSON.stringify(d)));
});
test('thumbnail port never upscales and preserves orientation', () => {
  assert.deepEqual(C.thumbSize(2000, 1000), [360, 180]);
  assert.deepEqual(C.thumbSize(100, 200), [100, 200]);
  assert.deepEqual(C.thumbSize(1000, 2000), [180, 360]);
  assert.throws(() => C.thumbSize(0, 1));
});
test('slider bounds and tag deduplication', () => {
  const d = C.createCatalog();
  d.display.thumbnailSize = 999;
  assert.equal(C.parseCatalog(JSON.stringify(d)).display.thumbnailSize, 360);
  assert.deepEqual(C.tags('foo, bar,foo, '), ['foo', 'bar']);
});

test('embeds work for library names that wikilinks cannot express', () => {
  assert.equal(C.embed('A/b.png'), '![[A/b.png]]');
  assert.equal(C.embed('NPCs #1.assets/b.png'), '![](NPCs%20%231.assets/b.png)');
});
