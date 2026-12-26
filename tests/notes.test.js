const { test } = require('node:test');
const assert = require('node:assert/strict');
const YAML = require('yaml');
const N = require('../src/notes');
const C = require('../src/catalog');
const { Operations } = require('../src/operations');
const yaml = { parse: YAML.parse, stringify: YAML.stringify };
test('bulk tags reach attached Markdown without replacing its prose or existing tags', async () => {
  const h = host();
  await h.attach();
  h.files.set('Notes/Farol.md', h.files.get('Notes/Farol.md') + '\nFree campaign writing\n');
  await h.ops.tags('Library.imagelib', ['image-id'], 'reference, reference');
  await h.sync.syncCatalog('Library.imagelib');
  assert.deepEqual(N.parse(h.files.get('Notes/Farol.md'), yaml).state.tags, ['lugar', 'reference']);
  assert.ok(h.files.get('Notes/Farol.md').endsWith('Free campaign writing\n'));
  assert.equal(h.read().note, 'Farol de pedra');
});
test('missing attached note can be recreated and relinked, retaining catalog annotation and tags', async () => {
  const h = host();
  await h.attach();
  h.files.delete('Notes/Farol.md');
  const path = await h.sync.attach('Library.imagelib', 'image-id', 'Library.notes/Reference.md');
  assert.equal(path, 'Library.notes/Reference.md');
  assert.equal(h.read().attachedNote.path, path);
  assert.deepEqual(N.parse(h.files.get(path), yaml).state, { note: 'Farol de pedra', tags: ['lugar'] });
  await h.sync.syncCatalog('Library.imagelib');
  assert.equal(h.read().attachedNote.conflict, undefined);
});
test('creating a detail note reuses an existing attachment and never overwrites it', async () => {
  const h = host();
  await h.attach();
  const original = h.files.get('Notes/Farol.md');
  assert.equal(await h.sync.attach('Library.imagelib', 'image-id', 'Other.md'), 'Notes/Farol.md');
  assert.equal(h.files.get('Notes/Farol.md'), original);
  assert.equal(h.files.has('Other.md'), false);
});
test('recovery retains previous attachment metadata including unresolved note snapshots', async () => {
  const h = host();
  await h.attach();
  await h.ops.patch('Library.imagelib', ['image-id'], { note: 'Panel edit' });
  h.files.set(
    'Notes/Farol.md',
    N.write(h.files.get('Notes/Farol.md'), { note: 'Note edit', tags: ['lugar'] }, yaml),
  );
  await h.sync.syncCatalog('Library.imagelib');
  const previous = h.read().attachedNote;
  assert.ok(previous.conflict);
  h.files.delete('Notes/Farol.md');
  await h.sync.attach('Library.imagelib', 'image-id', 'Recovered.md');
  assert.deepEqual(h.read().attachedNote.recoveredFrom, previous);
  assert.equal(N.parse(h.files.get('Recovered.md'), yaml).state.note, 'Panel edit');
});
function host() {
  const doc = C.createCatalog();
  doc.items = [
    {
      id: 'image-id',
      name: 'Farol.png',
      file: 'Images/farol.png',
      note: 'Farol de pedra',
      tags: ['lugar'],
      links: [],
      source: { pageUrl: 'https://example.com/demo' },
    },
  ];
  const files = new Map([['Library.imagelib', JSON.stringify(doc, null, 2)]]);
  const notices = [];
  const vault = {
    getFiles: () => [...files.keys()].map((path) => ({ path, extension: path.split('.').pop() })),
    getAbstractFileByPath: (path) => (files.has(path) ? { path } : null),
    read: async (f) => files.get(f.path),
    create: async (path, text) => {
      if (files.has(path)) throw Error('Exists');
      files.set(path, text);
      return { path };
    },
    modify: async (f, text) => files.set(f.path, text),
    process: async (f, fn) => files.set(f.path, fn(files.get(f.path))),
  };
  const ops = new Operations({ read: async (p) => files.get(p), write: async (p, t) => files.set(p, t) });
  const sync = new N.NoteSync({ vault, operations: ops, yaml, notice: (s) => notices.push(s) });
  const read = () => C.parseCatalog(files.get('Library.imagelib')).items[0];
  return {
    files,
    vault,
    ops,
    sync,
    notices,
    read,
    attach: () => sync.attach('Library.imagelib', 'image-id', 'Notes/Farol.md'),
  };
}
test('optional note creation mirrors annotation and tags without altering image files', async () => {
  const h = host();
  assert.equal(h.read().attachedNote, undefined);
  await h.attach();
  const text = h.files.get('Notes/Farol.md');
  assert.match(text, /!\[\[Images\/farol.png\]\]/);
  assert.equal(N.parse(text, yaml).data.grimarium.imageId, 'image-id');
  assert.deepEqual(N.parse(text, yaml).state, { note: 'Farol de pedra', tags: ['lugar'] });
  assert.equal(h.read().attachedNote.path, 'Notes/Farol.md');
  assert.equal(h.read().file, 'Images/farol.png');
});
test('catalog changes sync into note and preserve arbitrary prose, recrops and YAML values', async () => {
  const h = host();
  await h.attach();
  let text = h.files.get('Notes/Farol.md');
  text =
    text.replace('tags:', 'author: Mesa fictícia\ncustom:\n  campaign: Aurora\ntags:') +
    '\n## Recorte\n![[Images/detail.png]]\nComentário livre\n';
  h.files.set('Notes/Farol.md', text);
  await h.ops.patch('Library.imagelib', ['image-id'], {
    note: 'Observatório abandonado',
    tags: ['lugar', 'ruínas'],
  });
  await h.sync.syncCatalog('Library.imagelib');
  const after = h.files.get('Notes/Farol.md'),
    parsed = N.parse(after, yaml);
  assert.deepEqual(parsed.state, { note: 'Observatório abandonado', tags: ['lugar', 'ruínas'] });
  assert.equal(parsed.data.author, 'Mesa fictícia');
  assert.equal(parsed.data.custom.campaign, 'Aurora');
  assert.ok(after.endsWith('## Recorte\n![[Images/detail.png]]\nComentário livre\n'));
});
test('native Markdown edits update closed catalogs and persist across a new service instance', async () => {
  const h = host();
  await h.attach();
  h.files.set(
    'Notes/Farol.md',
    N.write(h.files.get('Notes/Farol.md'), { note: 'Nova descrição na nota', tags: ['cidade'] }, yaml),
  );
  await h.sync.scan();
  await h.sync.syncCatalog('Library.imagelib');
  assert.equal(h.read().note, 'Nova descrição na nota');
  assert.deepEqual(h.read().tags, ['cidade']);
  const restarted = new N.NoteSync({ vault: h.vault, operations: h.ops, yaml });
  await restarted.scan();
  await restarted.syncCatalog('Library.imagelib');
  assert.equal(h.read().note, 'Nova descrição na nota');
});
test('simultaneous edits in different fields merge rather than produce false conflicts', async () => {
  const h = host();
  await h.attach();
  await h.ops.patch('Library.imagelib', ['image-id'], { note: 'Editado no painel' });
  h.files.set(
    'Notes/Farol.md',
    N.write(h.files.get('Notes/Farol.md'), { note: 'Farol de pedra', tags: ['cidade'] }, yaml),
  );
  await h.sync.syncCatalog('Library.imagelib');
  assert.deepEqual(N.parse(h.files.get('Notes/Farol.md'), yaml).state, {
    note: 'Editado no painel',
    tags: ['cidade'],
  });
  assert.equal(h.read().attachedNote.conflict, undefined);
});
test('conflicts preserve both sides and resolve only by explicit choice', async () => {
  const h = host();
  await h.attach();
  await h.ops.patch('Library.imagelib', ['image-id'], { note: 'Versão do painel' });
  h.files.set(
    'Notes/Farol.md',
    N.write(h.files.get('Notes/Farol.md'), { note: 'Versão da nota', tags: ['lugar'] }, yaml),
  );
  await h.sync.syncCatalog('Library.imagelib');
  assert.equal(h.read().note, 'Versão do painel');
  assert.equal(N.parse(h.files.get('Notes/Farol.md'), yaml).state.note, 'Versão da nota');
  assert.equal(h.read().attachedNote.conflict.note.note, 'Versão da nota');
  await h.sync.resolve('Library.imagelib', 'image-id', 'note');
  assert.equal(h.read().note, 'Versão da nota');
  assert.equal(h.read().attachedNote.conflict, undefined);
});
test('conflict resolution refuses stale choices after another note edit', async () => {
  const h = host();
  await h.attach();
  await h.ops.patch('Library.imagelib', ['image-id'], { note: 'Panel' });
  h.files.set(
    'Notes/Farol.md',
    N.write(h.files.get('Notes/Farol.md'), { note: 'Note', tags: ['lugar'] }, yaml),
  );
  await h.sync.syncCatalog('Library.imagelib');
  const latest = N.write(h.files.get('Notes/Farol.md'), { note: 'Later note edit', tags: ['lugar'] }, yaml);
  h.files.set('Notes/Farol.md', latest);
  await assert.rejects(h.sync.resolve('Library.imagelib', 'image-id', 'catalog'), /dados mudaram/);
  assert.equal(h.files.get('Notes/Farol.md'), latest);
  assert.equal(h.read().note, 'Panel');
});
test('choosing a conflict side still retains independent edits in non-conflicting fields', async () => {
  const h = host();
  await h.attach();
  await h.ops.patch('Library.imagelib', ['image-id'], { note: 'Panel', tags: ['new-tag'] });
  h.files.set(
    'Notes/Farol.md',
    N.write(h.files.get('Notes/Farol.md'), { note: 'Note', tags: ['lugar'] }, yaml),
  );
  await h.sync.syncCatalog('Library.imagelib');
  await h.sync.resolve('Library.imagelib', 'image-id', 'note');
  assert.equal(h.read().note, 'Note');
  assert.deepEqual(h.read().tags, ['new-tag']);
});
test('invalid YAML, missing annotation section or changed ownership never overwrite text', async () => {
  for (const mutate of [
    (s) => s.replace('tags:', 'tags: [broken\ntags:'),
    (s) => s.replace('## Anotação', '## Other section'),
    (s) => s.replace('image-id', 'wrong-id'),
  ]) {
    const h = host();
    await h.attach();
    const broken = mutate(h.files.get('Notes/Farol.md'));
    h.files.set('Notes/Farol.md', broken);
    await h.ops.patch('Library.imagelib', ['image-id'], { note: 'Changed' });
    await h.sync.syncCatalog('Library.imagelib');
    assert.equal(h.files.get('Notes/Farol.md'), broken);
    assert.equal(h.read().note, 'Changed');
    assert.ok(h.notices.length);
  }
});
test('editing note during an atomic process is detected and preserves the external change', async () => {
  const h = host();
  await h.attach();
  await h.ops.patch('Library.imagelib', ['image-id'], { note: 'Catalog edit' });
  const external = h.files.get('Notes/Farol.md') + '\nExternal edit';
  h.vault.process = async (f, fn) => {
    h.files.set(f.path, external);
    h.files.set(f.path, fn(external));
  };
  await h.sync.syncCatalog('Library.imagelib');
  assert.equal(h.files.get('Notes/Farol.md'), external);
  assert.match(h.notices[0], /nota mudou/);
});
test('undo restores synchronized annotation in both places, retaining the latest sync baseline', async () => {
  const h = host();
  await h.attach();
  await h.ops.patch('Library.imagelib', ['image-id'], { note: 'Edited' });
  await h.sync.syncCatalog('Library.imagelib');
  await h.ops.undo();
  await h.sync.syncCatalog('Library.imagelib');
  assert.equal(h.read().note, 'Farol de pedra');
  assert.equal(N.parse(h.files.get('Notes/Farol.md'), yaml).state.note, 'Farol de pedra');
});
test('free text outside annotation and YAML stays byte-for-byte intact on annotation-only sync', () => {
  const h = host();
  const item = h.read();
  const text = N.create(item, yaml) + '\n## Desenvolvimento extra\nTexto **livre**\n\n';
  const before = text.slice(text.indexOf(N.END));
  const changed = N.write(text, { note: 'Novo\nparágrafo', tags: item.tags }, yaml);
  assert.equal(changed.slice(changed.indexOf(N.END)), before);
});
test('simultaneous tag changes on both sides combine instead of conflicting', async () => {
  const h = host();
  await h.attach();
  await h.ops.tags('Library.imagelib', ['image-id'], 'from-catalog');
  h.files.set(
    'Notes/Farol.md',
    N.write(h.files.get('Notes/Farol.md'), { note: 'Farol de pedra', tags: ['from-note'] }, yaml),
  );
  await h.sync.syncCatalog('Library.imagelib');
  assert.deepEqual(h.read().tags, ['from-catalog', 'from-note']);
  assert.equal(h.read().attachedNote.conflict, undefined);
});
test('catalog edits made while a note is being written never become conflicts', async () => {
  for (const at of ['read', 'process']) {
    const h = host();
    await h.attach();
    const original = h.vault[at];
    let raced = false;
    h.vault[at] = async (file, ...args) => {
      const result = await original(file, ...args);
      if (!raced && file.path.endsWith('.md')) {
        raced = true;
        await h.ops.patch('Library.imagelib', ['image-id'], { note: 'Second', tags: ['lugar', 'b'] });
      }
      return result;
    };
    await h.ops.patch('Library.imagelib', ['image-id'], { note: 'First', tags: ['lugar', 'a'] });
    await h.sync.syncCatalog('Library.imagelib');
    await h.sync.syncCatalog('Library.imagelib');
    assert.equal(h.read().attachedNote.conflict, undefined, at);
    assert.equal(h.read().note, 'Second');
    assert.deepEqual(N.parse(h.files.get('Notes/Farol.md'), yaml).state, {
      note: 'Second',
      tags: h.read().tags,
    });
    assert.ok(!h.notices.length, h.notices.join());
  }
});
test('annotations that would change the note structure are refused on both paths', async () => {
  for (const note of ['Intro\n\n## Ideas\nImportant', 'See\n```\nabc', '<!-- grimarium:annotation:end -->']) {
    const h = host();
    await h.attach();
    const before = h.files.get('Notes/Farol.md');
    await h.ops.patch('Library.imagelib', ['image-id'], { note });
    await h.sync.syncCatalog('Library.imagelib');
    assert.equal(h.read().note, note);
    assert.equal(h.files.get('Notes/Farol.md'), before);
    assert.ok(h.sync.failure('Library.imagelib', 'image-id'));
    const fresh = host();
    await fresh.ops.patch('Library.imagelib', ['image-id'], { note });
    await assert.rejects(fresh.attach());
    assert.equal(fresh.files.has('Notes/Farol.md'), false);
  }
});
test('an open code block in the note does not pull later sections into the catalog', async () => {
  const h = host();
  await h.attach();
  const text = h.files.get('Notes/Farol.md');
  h.files.set('Notes/Farol.md', text.replace('Farol de pedra', '```\ntyping') + 'Free chapter\n');
  await h.sync.syncCatalog('Library.imagelib');
  assert.equal(h.read().note, 'Farol de pedra');
  assert.equal(h.notices.length, 0, 'no popup while typing');
  h.files.set('Notes/Farol.md', text.replace('Farol de pedra', '```\ntyping\n```') + 'Free chapter\n');
  await h.sync.syncCatalog('Library.imagelib');
  assert.equal(h.read().note, '```\ntyping\n```');
  assert.equal(h.sync.failure('Library.imagelib', 'image-id'), undefined);
});
test('Windows device names are not used as note names', () => {
  assert.equal(N.noteName('CON.png'), '_CON');
  assert.equal(N.noteName('Concord.png'), 'Concord');
});
