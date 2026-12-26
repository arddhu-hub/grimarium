const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/catalog');
const { Operations } = require('../src/operations');
const { ReferenceKeeper, compress, remapCatalog } = require('../src/references');

function library() {
  const doc = C.createCatalog();
  doc.items = [
    {
      id: 'a',
      name: 'A',
      file: 'W/L.assets/a.png',
      thumbnail: 'W/L.assets/a.thumb.png',
      tags: [],
      links: ['W/Plot.md', 'Other.md'],
      versions: [{ id: 'original', file: 'W/L.assets/o.png', thumbnail: 'W/L.assets/o.thumb.png' }],
      attachedNote: {
        path: 'W/L.notes/A.md',
        sync: { note: '', tags: [] },
        recoveredFrom: { path: 'W/Old.md' },
      },
      crops: [
        { id: 'c', file: 'W/L.assets/c.png', sourceFile: 'W/L.assets/a.png', notePath: 'W/L.notes/A.md' },
      ],
    },
  ];
  return doc;
}
test('a folder rename reaches images, versions, links, notes and details', () => {
  const doc = library();
  assert.ok(remapCatalog(doc, [['W', 'Realms/New']]));
  const text = JSON.stringify(doc);
  assert.equal(text.match(/"W\//g).length, 1, 'only the historical recoveredFrom path remains');
  assert.equal(doc.items[0].versions[0].thumbnail, 'Realms/New/L.assets/o.thumb.png');
  assert.deepEqual(doc.items[0].links, ['Realms/New/Plot.md', 'Other.md']);
  assert.equal(doc.items[0].crops[0].sourceFile, 'Realms/New/L.assets/a.png');
});
test('similar prefixes and paths a catalog cannot store are left alone', () => {
  const doc = library();
  assert.equal(remapCatalog(doc, [['W/L', 'X']]), false);
  assert.equal(remapCatalog(doc, [['W/L.notes/A.md', 'W/L.notes/A.txt']]), true);
  assert.equal(doc.items[0].attachedNote.path, 'W/L.notes/A.md');
  remapCatalog(doc, [['W/L.assets/a.png', 'W/a:b.png']]);
  assert.equal(doc.items[0].file, 'W/L.assets/a.png');
});
test('child events of one folder rename collapse; swaps stay in order', () => {
  assert.deepEqual(
    compress([
      ['W', 'X'],
      ['W/a', 'X/a'],
      ['W/b/c', 'X/b/c'],
      ['Q', 'Z'],
    ]),
    [
      ['W', 'X'],
      ['Q', 'Z'],
    ],
  );
  const doc = { items: [{ file: 'a.png', links: [] }] };
  remapCatalog(doc, [
    ['a.png', 'tmp.png'],
    ['b.png', 'a.png'],
    ['tmp.png', 'b.png'],
  ]);
  assert.equal(doc.items[0].file, 'b.png');
});
test('one damaged catalog does not stop the others, and earlier actions can still be undone', async () => {
  const files = new Map([
    ['A.imagelib', '{"W/L.assets"'],
    ['W/L.imagelib', JSON.stringify(library())],
  ]);
  const notices = [];
  const operations = new Operations({
    read: async (path) => files.get(path),
    write: async (path, text) => files.set(path, text),
  });
  const vault = {
    getFiles: () => [...files.keys()].map((path) => ({ path, extension: 'imagelib' })),
    read: async (file) => files.get(file.path),
  };
  const keeper = new ReferenceKeeper({ vault, operations, notice: (m) => notices.push(m) });
  await operations.tags('W/L.imagelib', ['a'], 'tagged');
  files.set('X/L.imagelib', files.get('W/L.imagelib'));
  files.delete('W/L.imagelib');
  keeper.rename('W', 'X');
  keeper.rename('W/L.imagelib', 'X/L.imagelib');
  await keeper.settled();
  const item = () => JSON.parse(files.get('X/L.imagelib')).items[0];
  assert.equal(item().file, 'X/L.assets/a.png');
  assert.equal(files.get('A.imagelib'), '{"W/L.assets"');
  await operations.undo();
  assert.deepEqual(item().tags, []);
  assert.equal(item().file, 'X/L.assets/a.png');
});
