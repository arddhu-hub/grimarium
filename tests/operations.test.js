const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Operations, selectIds } = require('../src/operations');
const C = require('../src/catalog');
const image = (id) => ({
  id,
  name: id,
  file: id + '.png',
  thumbnail: id + '.thumb.png',
  tags: [],
  links: ['Notes/Existing.md'],
  note: 'Original note',
  source: { pageUrl: 'https://example.com/pin' },
  width: 100,
  height: 200,
});
function host() {
  const a = C.createCatalog(),
    b = C.createCatalog();
  a.items = [image('a'), image('b'), image('c')];
  const files = new Map([
    ['a', JSON.stringify(a, null, 2)],
    ['b', JSON.stringify(b, null, 2)],
  ]);
  const storage = { read: async (p) => files.get(p), write: async (p, t) => files.set(p, t) };
  return { files, storage, ops: new Operations(storage), read: (p) => C.parseCatalog(files.get(p)) };
}
test('bulk tags merge existing values only into selected references and undo as one operation', async () => {
  const h = host(),
    doc = h.read('a');
  doc.items[0].tags = ['armor'];
  doc.items[1].tags = ['npc'];
  doc.items[2].tags = ['world'];
  h.files.set('a', JSON.stringify(doc));
  await h.ops.tags('a', ['a', 'b'], 'reference, reference, armor');
  assert.deepEqual(
    h.read('a').items.map((i) => i.tags),
    [['armor', 'reference'], ['npc', 'reference', 'armor'], ['world']],
  );
  assert.equal(h.ops.history.length, 1);
  await h.ops.undo();
  assert.deepEqual(
    h.read('a').items.map((i) => i.tags),
    [['armor'], ['npc'], ['world']],
  );
});
test('batch tags, trash, restore and undo survive serialization without deleting files', async () => {
  const h = host();
  await h.ops.tags('a', ['a', 'b'], 'monstro, referência, monstro');
  assert.deepEqual(h.read('a').items[0].tags, ['monstro', 'referência']);
  await h.ops.trash('a', ['a', 'b']);
  assert.equal(h.read('a').items[0].trashed, true);
  await h.ops.trash('a', ['a'], true);
  assert.equal(h.read('a').items[0].trashed, false);
  await h.ops.undo();
  assert.equal(h.read('a').items[0].trashed, true);
  assert.equal(h.read('a').items[0].file, 'a.png');
});
test('move preserves UUID, paths, notes, sources, links and can be undone across catalogs', async () => {
  const h = host();
  const before = h.files.get('a');
  await h.ops.move('a', 'b', ['a', 'b']);
  assert.equal(h.read('a').items.length, 1);
  assert.deepEqual(h.read('b').items[0], image('a'));
  await h.ops.undo();
  assert.equal(h.files.get('a'), before);
  assert.equal(h.read('b').items.length, 0);
});
test('failed destination write rolls back source and does not add undo history', async () => {
  const h = host();
  const original = h.files.get('a');
  h.storage.write = async (p, t) => {
    if (p === 'b') throw Error('Disk full');
    h.files.set(p, t);
  };
  await assert.rejects(h.ops.move('a', 'b', ['a']), /Disk full/);
  assert.equal(h.files.get('a'), original);
  assert.equal(h.ops.history.length, 0);
});
test('undo refuses to overwrite later external edits', async () => {
  const h = host();
  await h.ops.patch('a', ['a'], { name: 'Edited' });
  const external = h.read('a');
  external.items[1].note = 'External edit';
  h.files.set('a', JSON.stringify(external));
  await assert.rejects(h.ops.undo(), /catálogo mudou/);
  assert.equal(h.read('a').items[1].note, 'External edit');
});
test('undo preserves display changes made after editing image metadata', async () => {
  const h = host();
  await h.ops.patch('a', ['a'], { name: 'Edited' });
  const doc = h.read('a');
  doc.display.viewMode = 'list';
  doc.display.thumbnailSize = 300;
  h.files.set('a', JSON.stringify(doc));
  await h.ops.undo();
  assert.equal(h.read('a').items[0].name, 'a');
  assert.equal(h.read('a').display.viewMode, 'list');
  assert.equal(h.read('a').display.thumbnailSize, 300);
});
test('versions retain original and stable record ID; activation and undo restore image state', async () => {
  const h = host();
  await h.ops.version(
    'a',
    'a',
    { file: 'rotated.png', thumbnail: 'rotated.thumb.png', width: 200, height: 100 },
    'Rotação',
    'v2',
  );
  let item = h.read('a').items[0];
  assert.equal(item.id, 'a');
  assert.equal(item.versions[0].file, 'a.png');
  assert.equal(item.file, 'rotated.png');
  assert.equal(item.note, 'Original note');
  assert.deepEqual(item.links, ['Notes/Existing.md']);
  await h.ops.activate('a', 'a', 'original');
  assert.equal(h.read('a').items[0].file, 'a.png');
  await h.ops.undo();
  assert.equal(h.read('a').items[0].file, 'rotated.png');
  await h.ops.undo();
  assert.equal(h.read('a').items[0].versions, undefined);
  assert.equal(h.read('a').items[0].file, 'a.png');
});
test('queued mutations do not lose concurrent tag or annotation edits', async () => {
  const h = host();
  await Promise.all([h.ops.tags('a', ['a'], 'orc'), h.ops.patch('a', ['a'], { note: 'New note' })]);
  assert.deepEqual(h.read('a').items[0].tags, ['orc']);
  assert.equal(h.read('a').items[0].note, 'New note');
});
test('Ctrl selection toggles, Shift selects visible range in sorted order', () => {
  const items = [image('c'), image('a'), image('b')];
  let ids = selectIds(new Set(), 'c', items);
  ids = selectIds(ids, 'b', items, { range: true, anchor: 'c' });
  assert.deepEqual([...ids], ['c', 'a', 'b']);
  ids = selectIds(ids, 'a', items, { toggle: true });
  assert.deepEqual([...ids], ['c', 'b']);
});
test('invalid version paths are rejected without modifying stored catalog', async () => {
  const h = host();
  const before = h.files.get('a');
  await assert.rejects(
    h.ops.version('a', 'a', { file: '../outside.png' }, 'Bad', 'bad'),
    /Versão inválida|Registro inválido/,
  );
  assert.equal(h.files.get('a'), before);
});

test('an interrupted move leaves the record in both libraries, never in none', async () => {
  const h = host();
  const write = h.storage.write;
  let count = 0;
  h.storage.write = async (...args) => (++count === 2 ? new Promise(() => {}) : write(...args));
  h.ops.move('a', 'b', ['a']);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(h.read('a').items.some((i) => i.id === 'a'));
  assert.ok(h.read('b').items.some((i) => i.id === 'a'));
});
test('a change by another program is retried on fresh data instead of failing or being lost', async () => {
  const h = host();
  const read = h.storage.read;
  let reads = 0;
  h.storage.read = async (path) => {
    if (++reads === 2) {
      const doc = h.read('a');
      doc.items[1].note = 'External';
      h.files.set('a', JSON.stringify(doc));
    }
    return read(path);
  };
  await h.ops.patch('a', ['a'], { note: 'Mine' });
  assert.equal(h.read('a').items[0].note, 'Mine');
  assert.equal(h.read('a').items[1].note, 'External');
});
test('display preferences share the queue and stay out of Undo', async () => {
  const h = host();
  await Promise.all([h.ops.display('a', { viewMode: 'list' }), h.ops.tags('a', ['a'], 'x')]);
  assert.equal(h.read('a').display.viewMode, 'list');
  assert.deepEqual(h.read('a').items[0].tags, ['x']);
  assert.equal(h.ops.history.length, 1);
});

test('work requested before a rename finishes on the renamed catalog', async () => {
  const h = host();
  const { read } = h.storage;
  const rename = () => {
    h.files.set('moved', h.files.get('a'));
    h.files.delete('a');
    h.ops.moves.push(['a', 'moved']);
  };
  h.storage.read = async (path) => {
    if (!h.files.has(path)) throw Error('Not found: ' + path);
    return read(path);
  };
  const first = h.ops.patch('a', ['a'], { note: 'One' });
  const second = h.ops.patch('a', ['a'], { stars: 3 });
  rename();
  await Promise.all([first, second]);
  assert.equal(h.read('moved').items[0].note, 'One');
  assert.equal(h.read('moved').items[0].stars, 3);
  assert.equal(h.files.has('a'), false);
  await h.ops.undo();
  assert.equal(h.read('moved').items[0].stars, undefined);
});
