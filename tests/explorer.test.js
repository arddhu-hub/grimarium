const { test } = require('node:test');
const assert = require('node:assert/strict');
const { children, LibraryTree } = require('../src/explorer');
test('empty companion folder notes are recognized without hiding written notes', async () => {
  const data = new Map([
    ['A.imagelib', JSON.stringify({ type: 'arddhu-image-library', items: [] })],
    ['A.notes/A.notes.md', ''],
  ]);
  const vault = {
    getFiles: () => [...data.keys()].map((path) => ({ path, extension: path.split('.').pop() })),
    getAbstractFileByPath: (path) => (data.has(path) ? { path } : null),
    read: async (f) => data.get(f.path),
  };
  const tree = new LibraryTree({ vault });
  await tree.refresh();
  assert.equal(tree.emptyFolderNotes.has('A.notes/A.notes.md'), true);
  data.set('A.notes/A.notes.md', 'User writing');
  await tree.refresh();
  assert.equal(tree.emptyFolderNotes.has('A.notes/A.notes.md'), false);
  assert.equal(data.get('A.notes/A.notes.md'), 'User writing');
});
test('library children contain existing attached notes only, deduplicated without changing paths', () => {
  const doc = {
      items: [
        { attachedNote: { path: 'Old notes/A.md' } },
        { attachedNote: { path: 'Old notes/A.md' } },
        { attachedNote: { path: 'Missing.md' } },
        { file: 'assets/image.png' },
      ],
    },
    snapshot = JSON.stringify(doc);
  assert.deepEqual(
    children(doc, { getAbstractFileByPath: (p) => (p === 'Old notes/A.md' ? { path: p } : null) }),
    [{ path: 'Old notes/A.md', label: 'A' }],
  );
  assert.equal(JSON.stringify(doc), snapshot);
});
test('explorer refresh ignores unrelated documents and malformed catalogs and respects stop', async () => {
  const files = {
    'A.imagelib': JSON.stringify({
      type: 'arddhu-image-library',
      items: [{ attachedNote: { path: 'Notes/A.md' } }],
    }),
    'broken.imagelib': '{',
    'Other.md': 'private',
  };
  const vault = {
    getFiles: () => Object.keys(files).map((path) => ({ path, extension: path.split('.').pop() })),
    read: async (f) => files[f.path],
    getAbstractFileByPath: (path) => ({ path }),
  };
  const tree = new LibraryTree({ vault });
  await tree.refresh();
  assert.deepEqual([...tree.catalogs.keys()], ['A.imagelib']);
  tree.stop();
  files['B.imagelib'] = files['A.imagelib'];
  await tree.refresh();
  assert.equal(tree.catalogs.has('B.imagelib'), false);
});

test('image folders with anything the user added stay visible', async () => {
  const doc = {
    type: 'arddhu-image-library',
    items: [{ file: 'L.assets/a.png', thumbnail: 'L.assets/a.thumb.png' }],
  };
  const paths = [
    'L.assets/a.png',
    'L.assets/a.thumb.png',
    'Typora.assets/12345678-1234-1234-1234-123456789012.png',
  ];
  const vault = {
    getFiles: () => ['L.imagelib', ...paths].map((path) => ({ path, extension: path.split('.').pop() })),
    getAbstractFileByPath: () => null,
    read: async () => JSON.stringify(doc),
  };
  const tree = new LibraryTree({ vault });
  await tree.refresh();
  assert.deepEqual([...tree.assetFolders], ['L.assets']);
  paths.push('L.assets/map.pdf');
  await tree.refresh();
  assert.equal(tree.assetFolders.size, 0);
});
