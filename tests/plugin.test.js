// AGPL-3.0-only. Written with Claude (Anthropic) under direction of Arddhu, 2026-12-26.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHost, tick, PNG, LIBRARY } = require('./host');

const picture = (name, ...bytes) => ({
  name,
  arrayBuffer: async () => Uint8Array.from([...PNG, 9, ...bytes]).buffer,
});
const drop = (...files) => ({ files, getData: () => '' });
const tagField = (h) => h.select('.ail-inspector input[aria-label="Add tag"]');
const enter = (h, el) =>
  el.dispatchEvent(new h.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));

test('closing an unreadable catalog leaves its bytes untouched', async () => {
  const h = await createHost();
  const good = h.text('Worlds/Atlas.imagelib');
  const broken = {
    'Future.imagelib': good.replace('"schema": 1', '"schema": 2'),
    'OneBad.imagelib': good.replace('Worlds/Atlas.assets/1.png', 'a:b.png'),
    'Cut.imagelib': good.slice(0, -40),
  };
  for (const [path, text] of Object.entries(broken)) {
    h.put(path, text);
    const view = await h.open(path);
    assert.ok(view.error, path);
    await view.leaf.detach();
    assert.equal(h.text(path), text, path);
  }
  // The same tab moving on to a valid library.
  const view = await h.open('Cut.imagelib');
  await view.leaf.openFile(h.node('Worlds/Atlas.imagelib'));
  assert.equal(h.text('Cut.imagelib'), broken['Cut.imagelib']);
  assert.equal(h.text('Worlds/Atlas.imagelib'), good);
  assert.equal(h.all('.ail-card').length, 3);
});

for (const open of [false, true])
  for (const notes of [0, 2])
    test(`renaming the library folder keeps every path (open: ${open}, notes: ${notes})`, async () => {
      const h = await createHost({ notes, delay: 1 });
      if (open) await h.open();
      await h.vault.rename(h.node('Worlds'), 'Realms');
      await h.settle(500);
      const { items } = h.catalog('Realms/Atlas.imagelib');
      for (const item of items) {
        assert.ok(h.node(item.file), item.file);
        assert.ok(h.node(item.thumbnail));
        if (item.attachedNote) assert.ok(h.node(item.attachedNote.path));
      }
      assert.ok(!h.notices.some((n) => /missing|not found/i.test(n)), h.notices.join());
      if (open) assert.match(h.card(0).querySelector('img').getAttribute('src'), /Realms/);
    });

test('renaming in the middle of edits and synchronization loses nothing', async () => {
  for (let moment = 0; moment < 24; moment += 2) {
    const h = await createHost({ notes: 3, delay: 1 });
    const view = await h.open();
    const edit = view.updateItem('id-0', { note: 'edited ' + moment, tags: ['base', 'x'] });
    await tick(moment);
    await h.vault.rename(h.node('Worlds'), 'Realms');
    await edit;
    await h.settle(400);
    const { items } = h.catalog('Realms/Atlas.imagelib');
    assert.ok(items.every((i) => h.node(i.file) && (!i.attachedNote || h.node(i.attachedNote.path))));
    assert.equal(items[0].note, 'edited ' + moment);
    assert.equal(items[0].attachedNote.conflict, undefined);
    assert.match(h.text('Realms/Atlas.notes/Image 0.md'), new RegExp('edited ' + moment + '\\n'));
    assert.ok(!h.notices.some((n) => /not found|missing|changed/i.test(n)), moment + h.notices.join());
  }
});

test('imports stay in the library that received them after the tab moves on', async () => {
  const h = await createHost({ files: { 'Other.imagelib': '' }, delay: 1 });
  h.content.set('Other.imagelib', JSON.stringify({ ...h.catalog(), items: [] }));
  const view = await h.open();
  const importing = view.receive(drop(...Array.from({ length: 6 }, (_, n) => picture(`new${n}.png`, n))));
  await tick(5);
  await view.leaf.openFile(h.node('Other.imagelib'));
  await importing;
  assert.equal(h.catalog().items.length, 9);
  assert.equal(h.catalog('Other.imagelib').items.length, 0);
  // Also while the view is between two files.
  view.catalogData = null;
  await view.importFile(picture('late.png', 99), undefined, view.file);
  assert.equal(h.catalog('Other.imagelib').items.at(-1).name, 'late.png');
});

test('import deduplicates by content, stores real files and trusts the signature, not the name', async () => {
  const h = await createHost({ items: 1 });
  const view = await h.open();
  await view.receive(
    drop(picture('scan.jfif', 1), picture('again.png', 1), {
      name: 'movie.mp4',
      arrayBuffer: async () => Buffer.from('....ftyp'),
    }),
  );
  const { items } = h.catalog();
  assert.equal(items.length, 2);
  assert.equal(items[1].name, 'scan.png');
  assert.match(items[1].file, /^Worlds\/Atlas\.assets\/[\da-f-]{36}\.png$/);
  assert.equal(items[1].width, 800);
  assert.ok(h.node(items[1].file) && h.node(items[1].thumbnail));
  assert.ok(h.notices.some((n) => /already/i.test(n)));
  assert.ok(h.notices.some((n) => n.startsWith('movie.mp4: The content is not')));
});

test('a downloaded image without extension does not invent a source page', async () => {
  const h = await createHost({ items: 0 });
  const view = await h.open();
  h.request = async () => ({
    status: 200,
    headers: { 'content-type': 'image/png' },
    arrayBuffer: Uint8Array.from([...PNG, 3]).buffer,
  });
  await view.receive({
    files: [],
    getData: (t) => (t === 'text/uri-list' ? 'https://example.org/photo-1?w=8' : ''),
  });
  assert.deepEqual(h.item(0).source, { pageUrl: '', imageUrl: 'https://example.org/photo-1?w=8' });
});

test('dragging a card carries the original, and dropping it back is not an import', async () => {
  const h = await createHost();
  await h.open();
  const data = new Map();
  const event = new h.window.Event('dragstart', { bubbles: true });
  event.dataTransfer = { setData: (type, value) => data.set(type, value) };
  assert.equal(h.card(1).querySelector('img').draggable, false);
  h.card(1).dispatchEvent(event);
  assert.equal(data.get('text/plain'), '![[Worlds/Atlas.assets/1.png]]');
  const back = new h.window.Event('drop', { bubbles: true, cancelable: true });
  back.dataTransfer = { types: [...data.keys()], files: [], getData: (type) => data.get(type) || '' };
  h.card(0).dispatchEvent(back);
  await tick(20);
  assert.ok(back.defaultPrevented);
  assert.ok(!h.notices.some((n) => /import/i.test(n)));
});

test('plain click replaces, Ctrl toggles, Shift extends, empty space clears', async () => {
  const h = await createHost();
  const view = await h.open();
  const ids = () => [...view.selectedIds].sort().join();
  h.click(h.card(0));
  h.click(h.card(1));
  assert.equal(ids(), 'id-1');
  h.click(h.card(0), { ctrlKey: true });
  assert.equal(ids(), 'id-0,id-1');
  h.click(h.card(1), { ctrlKey: true });
  assert.equal(ids(), 'id-0');
  h.click(h.card(2), { shiftKey: true });
  assert.equal(ids(), 'id-0,id-1,id-2');
  assert.equal(h.card(2).getAttribute('aria-pressed'), 'true');
  h.click(h.select('.ail-grid'));
  assert.equal(ids(), '');
  assert.ok(h.select('.ail-selection-bar').hidden);
});

test('a double-click opens the first clicked image even when the gallery moves underneath', async () => {
  const h = await createHost();
  const view = await h.open();
  let zoomed;
  view.zoomImage = (item) => (zoomed = item.id);
  h.click(h.card(2));
  h.click(h.card(1), { detail: 2 });
  h.card(1).dispatchEvent(new h.window.MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  assert.equal(zoomed, 'id-2');
  assert.deepEqual([...view.selectedIds], ['id-2']);
  // The bar that just appeared may be under the pointer: its buttons must ignore the second click.
  let pressed = false;
  h.button('Trash', h.select('.ail-selection-bar')).onclick = () => (pressed = true);
  h.click(h.card(2));
  h.click(h.button('Trash', h.select('.ail-selection-bar')), { detail: 2 });
  assert.equal(pressed, false);
});

test('sorting by a column keeps the selection and persists the order', async () => {
  const h = await createHost();
  const view = await h.open();
  await view.saveDisplay({ viewMode: 'list' });
  h.click(h.card(1));
  h.click(h.button('Name', h.select('.ail-list-header')));
  await tick(10);
  h.click(h.button('Name ↑', h.select('.ail-list-header')));
  await tick(10);
  assert.deepEqual([...view.selectedIds], ['id-1']);
  assert.deepEqual(h.catalog().display.sort, { key: 'name', direction: 'desc' });
  assert.deepEqual(
    h.all('.ail-card').map((c) => c.dataset.itemId),
    ['id-2', 'id-1', 'id-0'],
  );
});

test('every view mode renders the same cards; unchanged cards keep their elements', async () => {
  const h = await createHost();
  const view = await h.open();
  for (const viewMode of ['mosaic', 'list', 'grid']) {
    await view.saveDisplay({ viewMode });
    assert.equal(h.all('.ail-card').length, 3);
    assert.equal(!!h.select('.ail-list-header'), viewMode === 'list');
  }
  const [a, b] = [h.card(0), h.card(1)];
  await view.updateItem('id-0', { note: 'changed', tags: ['new'] });
  assert.equal(h.card(0), a);
  assert.equal(h.card(1), b);
  assert.equal(a.querySelector('.ail-card-note').textContent, 'changed');
  assert.equal(a.querySelector('.ail-card-tag').textContent, 'new');
  view.query = 'changed';
  view.renderGrid();
  assert.equal(h.all('.ail-card').length, 1);
  view.query = '';
  view.renderGrid();
  assert.deepEqual(
    h.all('.ail-card').map((c) => c.dataset.itemId),
    ['id-0', 'id-1', 'id-2'],
  );
});

test('typing two tags in a row keeps the field, the focus and both tags', async () => {
  const h = await createHost({ notes: 1, delay: 2 });
  await h.open();
  h.click(h.card(0));
  await tick(20);
  const input = tagField(h);
  input.focus();
  input.value = 'village';
  enter(h, input);
  await tick(3);
  input.value = 'har';
  await tick(80);
  assert.equal(tagField(h), input);
  assert.equal(h.document.activeElement, input);
  assert.equal(input.value, 'har');
  input.value = 'harbor';
  enter(h, input);
  await h.settle();
  assert.deepEqual(h.item(0).tags, ['base', 'village', 'harbor']);
  assert.equal(h.item(0).attachedNote.conflict, undefined);
  assert.match(h.text('Worlds/Atlas.notes/Image 0.md'), /harbor/);
});

test('inspector edits annotation, stars, name and sources, and removes tags', async () => {
  const h = await createHost();
  const view = await h.open();
  h.click(h.card(0));
  await tick(10);
  const note = h.select('.ail-inspector textarea');
  note.value = 'A creature';
  await note.onchange();
  assert.equal(h.item(0).note, 'A creature');
  const stars = h.all('.ail-stars button');
  h.click(stars[3]);
  await tick(10);
  assert.equal(h.item(0).stars, 4);
  assert.equal(stars.map((b) => b.textContent).join(''), '★★★★☆');
  h.click(stars[3]);
  await tick(10);
  assert.equal(h.item(0).stars, 0);
  const page = h.select('.ail-source-editor input');
  page.value = 'https://example.org/pin';
  await page.onchange();
  assert.equal(h.item(0).source.pageUrl, 'https://example.org/pin');
  h.click(h.select('.ail-inspector .ail-tag button'));
  await tick(10);
  assert.deepEqual(h.item(0).tags, []);
  assert.equal(h.all('.ail-inspector .ail-tag').length, 0);
  await view.undo();
  assert.deepEqual(h.item(0).tags, ['base']);
});

test('text being typed is not replaced when the note changes elsewhere', async () => {
  const h = await createHost({ notes: 1 });
  await h.open();
  h.click(h.card(0));
  await tick(10);
  const field = h.select('.ail-inspector textarea');
  field.value = 'still typing';
  const path = 'Worlds/Atlas.notes/Image 0.md';
  await h.vault.modify(h.node(path), h.text(path).replace('  - base', '  - base\n  - fromnote'));
  await h.settle();
  assert.equal(field.value, 'still typing');
  assert.deepEqual(h.item(0).tags, ['base', 'fromnote']);
  assert.match(h.select('.ail-inspector .ail-tags').textContent, /fromnote/);
});

test('bulk tags reach only the selection and write the catalog a bounded number of times', async () => {
  const h = await createHost({ items: 40, notes: 30 });
  const view = await h.open();
  view.selectedIds = new Set(Array.from({ length: 30 }, (_, n) => 'id-' + n));
  view.paintSelectionBar();
  const input = h.select('.ail-batch-tags input');
  input.focus();
  input.value = 'shared, shared';
  enter(h, input);
  await h.settle(600);
  const { items } = h.catalog();
  assert.ok(items.slice(0, 30).every((i) => i.tags.join() === 'base,shared'));
  assert.ok(items.slice(30).every((i) => i.tags.join() === 'base'));
  assert.match(h.text('Worlds/Atlas.notes/Image 29.md'), /shared/);
  assert.match(h.text('Worlds/Atlas.notes/Image 29.md'), /free text/);
  assert.equal(h.writes.filter((p) => p.endsWith('.imagelib')).length, 2);
  assert.equal(h.select('.ail-batch-tags input'), input);
  assert.equal(input.value, '');
  await view.undo();
  await h.settle(600);
  assert.ok(h.catalog().items.every((i) => i.tags.join() === 'base'));
  assert.ok(!h.text('Worlds/Atlas.notes/Image 29.md').includes('shared'));
});

test('selection outside the active filter is announced', async () => {
  const h = await createHost();
  const view = await h.open();
  h.click(h.card(0));
  view.query = '"image 2"';
  view.renderGrid();
  assert.match(h.select('.ail-selection-bar span').textContent, /1 selected · 1 outside the filter/);
});

test('display changes and edits made together are both kept', async () => {
  const h = await createHost({ delay: 1 });
  const view = await h.open();
  await Promise.all([
    view.updateItem('id-0', { stars: 5 }),
    view.saveDisplay({ name: false }),
    view.updateItem('id-1', { stars: 4 }),
    view.saveDisplay({ thumbnailSize: 240 }),
  ]);
  const { items, display } = h.catalog();
  assert.deepEqual([items[0].stars, items[1].stars, display.name, display.thumbnailSize], [5, 4, false, 240]);
});

test('zoom follows navigation, and its menu and tools act on the displayed image', async () => {
  const h = await createHost();
  const view = await h.open();
  const acted = [];
  view.copyNativeImage = async (item) => acted.push('copy ' + item.id);
  view.imageNote = async (item) => acted.push('note ' + item.id);
  view.cropImage = async (item) => acted.push('detail ' + item.id);
  view.zoomImage(view.catalogData.items[0]);
  const { keys, contentEl } = h.modals.at(-1);
  keys.ArrowRight();
  assert.match(contentEl.querySelector('img').src, /1\.png$/);
  contentEl
    .querySelector('.ail-zoom-viewport')
    .dispatchEvent(new h.window.MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  assert.deepEqual(
    h.menus.at(-1).entries.map((e) => e.title),
    ['Copy image'],
  );
  await h.menus.at(-1).entries[0].click();
  h.click(h.button('Create note', contentEl));
  h.click(h.button('Mark detail', contentEl));
  await tick(5);
  assert.deepEqual(acted, ['copy id-1', 'note id-1', 'detail id-1']);
});

test('card context menu keeps image and batch actions', async () => {
  const h = await createHost();
  await h.open();
  h.card(1).dispatchEvent(new h.window.MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  const titles = h.menus.at(-1).entries.map((e) => e.title);
  for (const title of ['Copy image', 'Export selection', 'Undo']) assert.ok(titles.includes(title), title);
});

test('missing files can be located again, and that can be undone', async () => {
  const h = await createHost();
  const view = await h.open();
  await view.updateItem('id-0', { file: 'gone.png', thumbnail: 'gone.thumb.png' });
  await view.relocate('gone.png', h.node('Worlds/Atlas.assets/0.png'));
  assert.equal(h.item(0).file, 'Worlds/Atlas.assets/0.png');
  assert.equal(h.item(0).hashAlgorithm, 'sha256');
  await view.undo();
  assert.equal(h.item(0).file, 'gone.png');
});

test('a sync problem is shown on the image instead of claiming it is synchronized', async () => {
  const h = await createHost({ notes: 1 });
  await h.open();
  h.click(h.card(0));
  await tick(10);
  const status = () => h.select('.ail-inspector').textContent;
  assert.match(status(), /sync with the note/);
  const path = 'Worlds/Atlas.notes/Image 0.md',
    text = h.text(path);
  await h.vault.modify(h.node(path), text.replace('## Annotation', '## Mine'));
  await h.settle();
  assert.match(status(), /Not synchronized: Keep exactly one annotation/);
  await h.vault.modify(h.node(path), text);
  await h.settle();
  assert.match(status(), /sync with the note/);
});

test('closing the library saves the field in use and gives the Properties pane back', async () => {
  const h = await createHost();
  const properties = h.createLeaf(h.workspace.rightSplit);
  await properties.setViewState({ type: 'file-properties', state: { pinned: 'mine' } });
  const view = await h.open();
  h.click(h.card(0));
  await tick(10);
  assert.equal(properties.state.type, 'arddhu-image-actions');
  const note = h.select('.ail-inspector textarea');
  note.focus();
  note.value = 'unsaved';
  note.addEventListener('blur', () => note.dispatchEvent(new h.window.Event('change')));
  await view.leaf.detach();
  assert.equal(h.item(0).note, 'unsaved');
  assert.equal(properties.state.type, 'file-properties');
  assert.match(h.select('.ail-inspector').textContent, /Select an image/);
  assert.ok(!h.notices.some((n) => /null|undefined/.test(n)), h.notices.join());
});

test('disabling the plugin restores the pane and removes explorer changes', async () => {
  const h = await createHost();
  const properties = h.createLeaf(h.workspace.rightSplit);
  await properties.setViewState({ type: 'file-properties' });
  await h.open();
  h.click(h.card(0));
  await tick(10);
  h.plugin.unload();
  await tick(10);
  assert.equal(properties.state.type, 'file-properties');
  assert.equal(h.plugin.libraryTree.documents.size, 0);
});

test('actions never hide the inspector behind a shared tab group', async () => {
  const h = await createHost();
  const properties = h.createLeaf(h.workspace.rightSplit);
  await properties.setViewState({ type: 'file-properties' });
  h.workspace.getRightLeaf = () =>
    Object.assign(h.createLeaf(h.workspace.rightSplit), { parent: properties.parent });
  const view = await h.open();
  h.click(h.card(0));
  await tick(10);
  assert.equal(properties.state.type, 'file-properties');
  assert.equal(h.workspace.getLeavesOfType('arddhu-image-actions').length, 1);
  view.clearSelection();
  await tick(5);
  assert.equal(h.workspace.getLeavesOfType('arddhu-image-actions').length, 1);
  await view.leaf.detach();
  assert.equal(h.workspace.getLeavesOfType('arddhu-image-actions').length, 0);
});

test('a pane left behind by an earlier session is returned at startup', async () => {
  const h = await createHost();
  const leaf = h.createLeaf(h.workspace.rightSplit);
  await leaf.setViewState({ type: 'arddhu-image-actions', state: { previous: { type: 'backlink' } } });
  await h.plugin.restorePanes();
  assert.equal(leaf.state.type, 'backlink');
});

test('opening a note restores the outline without reopening a closed sidebar', async () => {
  const h = await createHost();
  await h.createLeaf(h.workspace.rightSplit).setViewState({ type: 'outline' });
  const view = await h.open();
  h.click(h.card(0));
  await tick(10);
  h.workspace.revealed.length = 0;
  await h.open('Inbox.md');
  assert.equal(view.selectedIds.size, 1, 'library still on screen');
  view.containerEl.hidden = true;
  h.workspace.rightSplit.collapsed = true;
  await h.open('Inbox.md');
  await tick(5);
  assert.equal(view.selectedIds.size, 0);
  assert.deepEqual(h.workspace.revealed, []);
  h.workspace.rightSplit.collapsed = false;
  h.click(h.card(0));
  await tick(5);
  await h.open('Inbox.md');
  await tick(5);
  assert.equal(h.workspace.revealed.at(-1), 'outline');
});

test('changing the language skips tabs that are not loaded and never touches user data', async () => {
  const h = await createHost();
  await h.open();
  const before = h.text('Worlds/Atlas.imagelib');
  h.leaves.push({ state: { type: LIBRARY }, view: { getViewType: () => LIBRARY } });
  await h.plugin.setLanguage('pt-BR');
  assert.ok(h.button('Importar imagens'));
  assert.equal(h.plugin.settings.language, 'pt-BR');
  assert.equal(h.text('Worlds/Atlas.imagelib'), before);
});

test('loading a vault does not scan it once per file', async () => {
  const files = Object.fromEntries(Array.from({ length: 300 }, (_, n) => [`Notes/n${n}.md`, 'x']));
  const h = await createHost({ files });
  let scans = 0;
  const original = h.vault.getFiles;
  h.vault.getFiles = () => (scans++, original());
  for (let n = 0; n < 50; n++) await h.vault.create(`Notes/new${n}.md`, 'x');
  await h.settle();
  assert.ok(scans < 5, `${scans} scans`);
});

test('duplicate checks read only files of the same size', async () => {
  const h = await createHost({ items: 3 });
  const view = await h.open();
  for (const item of view.catalogData.items) h.node(item.file).stat = { size: 5000 };
  await view.importFile(picture('unique.png', 7));
  assert.equal(h.binaryReads, 0);
});
