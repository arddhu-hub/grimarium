const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/catalog');
test('column order and visibility persist independently of gallery labels', () => {
  const d = C.createCatalog();
  d.display.listColumns = ['name', 'tags', 'size'];
  const parsed = C.parseCatalog(JSON.stringify(d));
  assert.deepEqual(
    C.visibleColumns(parsed.display).map((c) => c[0]),
    ['name', 'tags', 'size'],
  );
  assert.ok(!C.visibleColumns(parsed.display).some((c) => c[0] === 'stars'));
});
test('sort by numeric and text fields, reverse and preserve source order', () => {
  const items = [
    { name: 'Image 10', size: 2, tags: ['z'] },
    { name: 'Image 2', size: 10, tags: ['a'] },
  ];
  assert.deepEqual(
    C.sortItems(items, { key: 'size', direction: 'asc' }).map((i) => i.size),
    [2, 10],
  );
  assert.deepEqual(
    C.sortItems(items, { key: 'name', direction: 'asc' }).map((i) => i.name),
    ['Image 2', 'Image 10'],
  );
  assert.deepEqual(
    C.sortItems(items, { key: 'tags', direction: 'desc' }).map((i) => i.tags[0]),
    ['z', 'a'],
  );
  assert.equal(items[0].name, 'Image 10');
});
