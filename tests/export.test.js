const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { exportEntries, exportToVault, zip, crc32, downloadZip } = require('../src/desktop');
const item = {
  id: 'stable-id',
  name: 'Referência: / monstro.jpg',
  file: 'Library.assets/real.png',
  tags: ['criatura'],
  note: 'Anotação',
  source: { pageUrl: 'https://example.com/pin' },
};
function host() {
  const bytes = new Uint8Array([137, 80, 78, 71]);
  const files = new Map([[item.file, bytes]]);
  return {
    files,
    vault: {
      getAbstractFileByPath: (p) => (files.has(p) ? { path: p } : null),
      readBinary: async () => bytes.buffer,
      createFolder: async (p) => {
        assert.ok(!files.has(p));
        files.set(p, 'folder');
      },
      createBinary: async (p, b) => {
        assert.ok(!files.has(p));
        files.set(p, new Uint8Array(b));
      },
    },
  };
}
test('ZIP exports preserve bytes and UTF-8 metadata, validated by Python zipfile including CRC', async () => {
  const { vault } = host();
  const entries = await exportEntries(vault, [item], true);
  const archive = Buffer.from(await zip(entries).arrayBuffer());
  const result = JSON.parse(
    execFileSync(
      'python',
      [
        '-c',
        "import sys,zipfile,io,json;z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()));assert z.testzip() is None;print(json.dumps({'names':z.namelist(),'image':list(z.read(z.namelist()[0])),'metadata':json.loads(z.read('catalog.json'))}))",
      ],
      { input: archive, encoding: 'utf8' },
    ),
  );
  assert.equal(result.names.length, 2);
  assert.deepEqual(result.image, [137, 80, 78, 71]);
  assert.equal(result.metadata.items[0].note, 'Anotação');
  assert.equal(result.metadata.items[0].source.pageUrl, item.source.pageUrl);
  assert.equal(result.metadata.items[0].exportedFile, result.names[0]);
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  assert.equal((await exportEntries(vault, [item], false)).length, 1);
});
test('vault export uses only Vault APIs, makes unique folders and rejects traversal', async () => {
  const { vault, files } = host();
  const entries = await exportEntries(vault, [item], true);
  const first = await exportToVault(vault, entries, 'Exports');
  const second = await exportToVault(vault, entries, 'Exports');
  assert.notEqual(first, second);
  assert.deepEqual([...files.get(first + '/' + entries[0].name)], [137, 80, 78, 71]);
  assert.ok(files.has(first + '/catalog.json'));
  const before = files.size;
  for (const path of ['../Outside', 'C:/Outside', '/Outside', 'A/../B'])
    await assert.rejects(exportToVault(vault, entries, path));
  assert.equal(files.size, before);
  await assert.rejects(exportToVault(vault, [{ name: '../escape.png', data: new Uint8Array() }], 'Exports'));
  assert.equal(files.size, before);
});
test('ZIP download uses a local Blob URL and releases it after the download starts', () => {
  let clicked = false,
    removed = false,
    revoked = false,
    cleanup;
  const anchor = {
    click() {
      clicked = true;
      assert.equal(revoked, false);
    },
    remove() {
      removed = true;
    },
  };
  const doc = {
    defaultView: {
      URL: { createObjectURL: () => 'blob:local', revokeObjectURL: () => (revoked = true) },
      setTimeout: (fn) => (cleanup = fn),
    },
    createElement: () => anchor,
    body: { appendChild() {} },
  };
  downloadZip([], doc);
  assert.ok(clicked && removed);
  assert.equal(anchor.href, 'blob:local');
  assert.match(anchor.download, /\.zip$/);
  cleanup();
  assert.ok(revoked);
});
test('distributed plugin never imports the Node filesystem module', () => {
  assert.doesNotMatch(
    fs.readFileSync('dist/main.js', 'utf8'),
    /require\s*\(\s*['"](?:node:)?fs(?:\/promises)?['"]/,
  );
});
