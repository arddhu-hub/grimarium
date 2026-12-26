const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const crypto = require('node:crypto');
const C = require('../src/catalog');
test('isolated host: import, deduplicate, persist and reopen without plugin storage', async () => {
  const files = new Map();
  const notices = [];
  let factory, modalFactory, menuFactory;
  const globalEvents = {};
  class Plugin {
    addSettingTab() {}
    registerDomEvent(el, event, handler, capture) {
      assert.equal(capture, true);
      globalEvents[event] = handler;
    }
    registerView(t, f) {
      factory = f;
    }
    registerExtensions() {}
    addCommand() {}
    addRibbonIcon() {}
    registerEvent() {}
    register() {}
  }
  class TextFileView {
    constructor() {
      this.app = app;
    }
    register() {}
  }
  const vault = {
    read: async (f) => files.get(f.path),
    readBinary: async (f) => files.get(f.path),
    getFiles: () => [
      { path: 'Library.imagelib', extension: 'imagelib' },
      { path: 'Other.assets/photo.png', extension: 'png' },
    ],
    getAbstractFileByPath: (p) => (files.has(p) ? { path: p } : null),
    createFolder: async (p) => files.set(p, 'folder'),
    createBinary: async (p, b) => files.set(p, Buffer.from(b)),
    modify: async (f, s) => files.set(f.path, s),
    on: () => () => {},
  };
  const workspaceEvents = {};
  const app = {
    vault,
    workspace: {
      layoutReady: true,
      getLeavesOfType: () => [],
      onLayoutReady: (f) => f(),
      on: (event, callback) => {
        workspaceEvents[event] = callback;
      },
    },
  };
  const host = {
    addIcon() {},
    setIcon() {},
    PluginSettingTab: class {},
    Plugin,
    ItemView: class {},
    TextFileView,
    Notice: class {
      constructor(s) {
        notices.push(s);
      }
    },
    Modal: class {
      constructor() {
        return modalFactory();
      }
    },
    Menu: class {
      constructor() {
        return menuFactory();
      }
    },
    FuzzySuggestModal: class {},
    normalizePath: (p) => p.replace(/^\//, ''),
  };
  const sandbox = {
    window: {},
    setTimeout: () => 0,
    clearTimeout() {},
    module: { exports: {} },
    require: (n) => (n === 'obsidian' ? host : n === 'node:crypto' ? crypto : C),
    Buffer,
    Blob,
    createImageBitmap: async () => ({ width: 800, height: 400, close() {} }),
    document: {
      head: { appendChild() {} },
      createElement: () => ({
        getContext: () => ({ drawImage() {} }),
        toBlob: (fn) => fn(new Blob(['thumb'])),
      }),
    },
  };
  vm.runInNewContext(fs.readFileSync('dist/main.js', 'utf8'), sandbox);
  const plugin = new sandbox.module.exports();
  plugin.app = app;
  await plugin.onload();
  await plugin.setLanguage('pt-BR', false);
  let routed = 0,
    blocked = 0;
  const dropTarget = {};
  const dropView = {
    catalogData: {},
    containerEl: { contains: (target) => target === dropTarget },
    receive: () => routed++,
  };
  app.workspace.getLeavesOfType = () => [{ view: dropView }];
  globalEvents.drop({
    type: 'drop',
    target: dropTarget,
    dataTransfer: {},
    preventDefault() {
      blocked++;
    },
    stopImmediatePropagation() {
      blocked++;
    },
  });
  assert.equal(routed, 1);
  assert.equal(blocked, 2);
  globalEvents.drop({
    type: 'drop',
    target: {},
    preventDefault() {
      throw Error('Outside drop must remain native');
    },
  });
  app.workspace.getLeavesOfType = () => [];
  const originalFiles = vault.getFiles;
  vault.getFiles = () => [
    { path: 'Moved/Library.imagelib', extension: 'imagelib' },
    { path: 'Library.assets/12345678-1234-1234-1234-123456789012.jpg', extension: 'jpg' },
  ];
  plugin.refreshAssetVisibility();
  assert.ok(plugin.hiddenAssetPaths.has('Library.assets'));
  vault.getFiles = originalFiles;
  plugin.refreshAssetVisibility();
  assert.ok(plugin.hiddenAssetPaths.has('Library.assets'));
  assert.ok(!plugin.hiddenAssetPaths.has('Other.assets'));
  plugin.assetsVisible = true;
  plugin.refreshAssetVisibility();
  assert.equal(plugin.hiddenAssetPaths.size, 0);
  let opened = false,
    revealed = false;
  const sidebar = {
    view: { contentEl: {} },
    setViewState: async (state) => {
      assert.equal(state.type, 'arddhu-image-inspector');
      opened = true;
    },
  };
  app.workspace.getRightLeaf = () => sidebar;
  app.workspace.revealLeaf = async (leaf) => {
    assert.equal(leaf, sidebar);
    revealed = true;
  };
  assert.equal(await plugin.inspector(), sidebar.view);
  assert.ok(opened && revealed);
  assert.equal(await plugin.inspector(false), undefined);
  const mainDoc = {},
    popDoc = {};
  sidebar.view.containerEl = { ownerDocument: mainDoc };
  const popLeaf = {
    view: { containerEl: { ownerDocument: popDoc } },
    setViewState: async (state) => assert.equal(state.type, 'arddhu-image-inspector'),
  };
  const owner = { contentEl: { ownerDocument: popDoc }, leaf: { getContainer: () => ({}) } };
  app.workspace.getLeavesOfType = () => [sidebar];
  app.workspace.createLeafBySplit = (leaf, direction) => {
    assert.equal(leaf, owner.leaf);
    assert.equal(direction, 'vertical');
    return popLeaf;
  };
  app.workspace.revealLeaf = async (leaf) => assert.equal(leaf, popLeaf);
  assert.equal(await plugin.inspector(true, owner), popLeaf.view);
  app.workspace.getLeavesOfType = (t) => (t === 'arddhu-image-inspector' ? [sidebar] : []);
  await plugin.restoreOutline({ view: { containerEl: { ownerDocument: popDoc } } });
  app.workspace.getLeavesOfType = () => [];
  let panelType = 'file-properties';
  const props = {
    view: { containerEl: { ownerDocument: popDoc }, contentEl: { empty() {} } },
    getViewState: () => ({ type: 'file-properties', active: false }),
    setViewState: async (state) => {
      panelType = state.type;
    },
  };
  app.workspace.getLeavesOfType = (t) => (t === panelType ? [props] : []);
  app.workspace.revealLeaf = async (leaf) => assert.equal(leaf, props);
  assert.equal(await plugin.actionsPanel(owner, true), props.view);
  assert.equal(panelType, 'arddhu-image-actions');
  assert.equal(props.view.libraryOwner, owner);
  await plugin.clearActions(owner);
  assert.equal(panelType, 'file-properties');
  app.workspace.getLeavesOfType = () => [];
  const view = factory({});
  view.file = { path: 'Library.imagelib', basename: 'Library', parent: { path: '' } };
  view.catalogData = C.createCatalog();
  files.set('Library.imagelib', JSON.stringify(view.catalogData, null, 2));
  view.renderGrid = () => {};
  const file = { name: 'Example.png', arrayBuffer: async () => new Uint8Array([137, 80, 78, 71]).buffer };
  await view.importFile(file);
  await view.importFile(file);
  const saved = files.get('Library.imagelib');
  const reopened = C.parseCatalog(saved);
  assert.equal(reopened.items.length, 1);
  assert.equal(reopened.items[0].width, 800);
  assert.ok(Buffer.isBuffer(files.get(reopened.items[0].file)));
  assert.ok(files.has(reopened.items[0].thumbnail));
  assert.equal(view.getIcon(), 'arddhu-grimoire');
  class El {
    constructor(tag = '', opts = {}) {
      this.tag = tag;
      this.opts = opts;
      this.children = [];
      this.value = '';
      this.style = { setProperty() {} };
      this.dataset = {};
      this.events = {};
    }
    empty() {
      this.children = [];
    }
    createEl(tag, opts) {
      const e = new El(tag, opts);
      this.children.push(e);
      return e;
    }
    createDiv(opts) {
      return this.createEl('div', typeof opts === 'string' ? { cls: opts } : opts);
    }
    createSpan(opts) {
      return this.createEl('span', opts);
    }
    setAttribute(key, value) {
      if (key === 'data-item-id') this.dataset.itemId = value;
    }
    prepend() {}
    toggleClass() {}
    addEventListener(event, fn) {
      this.events[event] = fn;
    }
  }
  El.prototype.addClass = function () {};
  const descendants = (el) => el.children.flatMap((c) => [c, ...descendants(c)]);
  view.resource = (p) => p;
  view.detail = new El();
  view.selectedId = view.catalogData.items[0].id;
  view.renderDetail();
  const annotation = descendants(view.detail).find((e) => e.tag === 'textarea');
  annotation.value = 'Anotação da criatura';
  const actionBar = descendants(view.detail).find((e) => e.opts.cls === 'ail-actions');
  assert.ok(!actionBar.children.some((e) => e.opts.text === 'Salvar'));
  await annotation.onchange();
  assert.equal(C.parseCatalog(files.get('Library.imagelib')).items[0].note, 'Anotação da criatura');
  let copied = '';
  view.detail.ownerDocument = {
    defaultView: {
      navigator: {
        clipboard: {
          writeText: async (text) => {
            copied = text;
          },
        },
      },
    },
  };
  await actionBar.children[3].onclick();
  assert.equal(copied, `![[${view.catalogData.items[0].file}]]`);
  assert.ok(!descendants(view.detail).some((e) => /18\+/.test(e.opts.text || '')));
  let imageOpened = null;
  const imageLeaf = {
    openFile: async (file) => {
      imageOpened = file;
    },
  };
  view.leaf = { parent: {} };
  app.workspace.createLeafInTabGroup = (parent) => {
    assert.equal(parent, view.leaf.parent);
    return imageLeaf;
  };
  await actionBar.children[1].onclick();
  assert.equal(imageOpened.path, view.catalogData.items[0].file);
  assert.equal(view.file.path, 'Library.imagelib');
  view.grid = new El();
  view.grid.scrollTop = 0;
  Object.getPrototypeOf(view).renderGrid.call(view);
  const meta = view.grid.children[0].children.find((e) => e.opts.cls === 'ail-card-meta');
  assert.equal(meta.children.find((e) => e.opts.cls === 'ail-card-note').opts.text, 'Anotação da criatura');
  const tagInput = descendants(view.detail).find((e) => e.opts.attr?.['aria-label'] === 'Adicionar tag');
  assert.ok(tagInput);
  tagInput.value = 'monstros';
  await tagInput.onchange();
  assert.deepEqual(C.parseCatalog(files.get('Library.imagelib')).items[0].tags, ['monstros']);
  assert.equal(view.lastSavedData, files.get('Library.imagelib'));
  assert.equal(view.data, view.lastSavedData);
  const stars = descendants(view.detail).find((e) => e.opts.cls === 'ail-stars');
  await stars.children[3].onclick();
  assert.equal(C.parseCatalog(files.get('Library.imagelib')).items[0].stars, 4);
  await stars.children[3].onclick();
  assert.equal(C.parseCatalog(files.get('Library.imagelib')).items[0].stars, 0);
  const chips = descendants(view.detail).find((e) => e.opts.cls === 'ail-tags');
  await chips.children[0].children[0].onclick();
  assert.deepEqual(C.parseCatalog(files.get('Library.imagelib')).items[0].tags, []);
  tagInput.value = 'orc, referência';
  await tagInput.onblur();
  assert.deepEqual(C.parseCatalog(files.get('Library.imagelib')).items[0].tags, ['orc', 'referência']);
  for (const mode of ['mosaic', 'grid', 'list']) {
    view.catalogData.display.viewMode = mode;
    Object.getPrototypeOf(view).renderGrid.call(view);
    assert.equal(view.grid.children.filter((e) => e.opts.cls === 'ail-card').length, 1);
    if (mode === 'list') assert.equal(view.grid.children[0].opts.cls, 'ail-list-header');
  }
  view.catalogData.display.viewMode = 'grid';
  // Double-click must survive the first click without replacing the gallery nodes.
  const proto = Object.getPrototypeOf(view);
  const originalDetail = view.showDetail;
  view.showDetail = async () => {};
  const originalZoom = view.zoomImage;
  let zoomed = null;
  view.zoomImage = (item) => {
    zoomed = item.id;
  };
  proto.renderGrid.call(view);
  const firstCard = view.grid.children[0];
  firstCard.onclick({});
  assert.equal(view.grid.children[0], firstCard);
  firstCard.ondblclick({ preventDefault() {} });
  assert.equal(zoomed, view.catalogData.items[0].id);
  const preview = descendants(view.detail).find((e) => e.opts.cls === 'ail-preview');
  preview.onclick();
  assert.equal(zoomed, view.catalogData.items[0].id);
  view.zoomImage = originalZoom;
  view.showDetail = originalDetail;
  // Zoom navigation works against the current visible order and resets the transform.
  let zoomModal;
  const ZoomModal = class {
    constructor() {
      zoomModal = this;
      this.contentEl = new El();
      this.modalEl = new El();
      this.keys = {};
      this.scope = { register: (_, key, fn) => (this.keys[key] = fn) };
    }
    open() {}
    close() {}
  };
  modalFactory = () => new ZoomModal();
  const extra = { ...view.catalogData.items[0], id: 'extra', name: 'Second image', file: 'second.png' };
  view.catalogData.items.push(extra);
  view.zoomImage(view.catalogData.items[0]);
  const zoomImg = descendants(zoomModal.contentEl).find((e) => e.tag === 'img');
  zoomModal.keys.ArrowRight();
  assert.equal(zoomImg.src, 'second.png');
  assert.match(zoomImg.style.transform, /scale\(1\)/);
  zoomModal.keys.ArrowLeft();
  assert.equal(zoomImg.src, view.catalogData.items[0].file);
  view.catalogData.items.pop();
  // Zoom tools use the displayed image, including after next/previous navigation.
  const oldNote = view.imageNote,
    oldCrop = view.cropImage;
  let noteTarget, detailTarget;
  view.imageNote = async (item) => {
    noteTarget = item.id;
  };
  view.cropImage = async (item) => {
    detailTarget = item.id;
  };
  view.catalogData.items.push(extra);
  view.zoomImage(view.catalogData.items[0]);
  zoomModal.keys.ArrowRight();
  const zoomTools = descendants(zoomModal.contentEl).find((e) => e.opts.cls === 'ail-zoom-tools');
  await zoomTools.children[0].onclick();
  await zoomTools.children[1].onclick();
  assert.equal(noteTarget, 'extra');
  assert.equal(detailTarget, 'extra');
  view.imageNote = oldNote;
  view.cropImage = oldCrop;
  view.catalogData.items.pop();
  // Plain clicks replace selection; Ctrl toggles; Shift extends a range.
  const selectionDetail = view.showDetail;
  view.showDetail = async () => {};
  view.catalogData.items.push(extra);
  view.selectedIds.clear();
  view.selectItem(view.catalogData.items[0], {}, view.grid.children[0]);
  view.selectItem(extra, {});
  assert.deepEqual([...view.selectedIds], ['extra']);
  view.selectItem(view.catalogData.items[0], { ctrlKey: true });
  assert.equal(view.selectedIds.size, 2);
  view.selectItem(extra, { ctrlKey: true });
  assert.equal(view.selectedIds.size, 1);
  view.selectItem(extra, { shiftKey: true });
  assert.equal(view.selectedIds.size, 2);
  view.catalogData.items.pop();
  view.selectedIds.delete(extra.id);
  view.selectedId = view.catalogData.items[0].id;
  view.showDetail = selectionDetail;
  // Context menu exposes batch actions alongside image actions.
  let context;
  const ContextMenu = class {
    constructor() {
      context = this;
      this.labels = [];
      this.handlers = [];
    }
    addItem(fn) {
      const entry = {
        setTitle: (t) => {
          this.labels.push(t);
          return entry;
        },
        setIcon: () => entry,
        onClick: (fn) => {
          this.handlers.push(fn);
          return entry;
        },
      };
      fn(entry);
    }
    addSeparator() {}
    showAtMouseEvent() {}
  };
  menuFactory = () => new ContextMenu();
  view.contextMenu({}, view.catalogData.items[0]);
  assert.ok(context.labels.includes('Mostrar na pasta'));
  assert.ok(context.labels.includes('Exportar seleção'));
  assert.ok(!context.labels.includes('Salvar'));
  // Right-click copy in zoom targets the navigated reference, not the initial image.
  const originalCopy = view.copyNativeImage;
  let copiedImage;
  view.copyNativeImage = async (item) => {
    copiedImage = item.id;
  };
  view.catalogData.items.push(extra);
  view.zoomImage(view.catalogData.items[0]);
  zoomModal.keys.ArrowRight();
  const viewport = descendants(zoomModal.contentEl).find((e) => e.opts.cls === 'ail-zoom-viewport');
  let zoomPrevented = 0;
  viewport.oncontextmenu({
    preventDefault() {
      zoomPrevented++;
    },
    stopPropagation() {
      zoomPrevented++;
    },
  });
  assert.deepEqual(context.labels, ['Copiar imagem']);
  await context.handlers[0]();
  assert.equal(copiedImage, 'extra');
  assert.equal(zoomPrevented, 2);
  view.copyNativeImage = originalCopy;
  view.catalogData.items.pop();
  const originalHash = view.catalogData.items[0].hash;
  delete view.catalogData.items[0].hash;
  delete view.catalogData.items[0].hashAlgorithm;
  assert.equal(
    (
      await view.duplicateOf(
        await file.arrayBuffer(),
        crypto
          .createHash('sha256')
          .update(Buffer.from(await file.arrayBuffer()))
          .digest('hex'),
      )
    ).id,
    view.catalogData.items[0].id,
  );
  view.catalogData.items[0].hash = originalHash;
  view.catalogData.items[0].hashAlgorithm = 'sha256';
  const originalPath = view.catalogData.items[0].file;
  await view.updateItem(view.selectedId, { file: 'missing.png', thumbnail: 'missing.thumb.png' });
  await view.relocate('missing.png', { path: originalPath });
  assert.equal(view.catalogData.items[0].file, originalPath);
  assert.equal(view.catalogData.items[0].thumbnail, originalPath);
  assert.equal(view.catalogData.items[0].hashAlgorithm, 'sha256');
  await plugin.operations.undo();
  await view.reloadCatalog();
  assert.equal(view.catalogData.items[0].file, 'missing.png');
  await plugin.operations.undo();
  await view.reloadCatalog();
  assert.equal(view.catalogData.items[0].file, originalPath);
  plugin.inspectorOwner = view;
  view.clearSelection();
  assert.equal(view.selectedId, null);
  assert.equal(plugin.inspectorOwner, null);
  assert.equal(view.detail.children[0].opts.text, 'Selecione uma imagem na biblioteca.');
  const inspectorLeaf = { view: { contentEl: new El() } };
  const outlineLeaf = {};
  let restored = false;
  app.workspace.getLeavesOfType = (t) =>
    t === 'outline' ? [outlineLeaf] : t === 'arddhu-image-inspector' ? [inspectorLeaf] : [];
  app.workspace.revealLeaf = async (leaf) => {
    assert.equal(leaf, outlineLeaf);
    restored = true;
  };
  await plugin.restoreOutline();
  assert.ok(restored);
  assert.equal(inspectorLeaf.view.contentEl.children[0].opts.text, 'Selecione uma imagem na biblioteca.');
  restored = false;
  workspaceEvents['active-leaf-change']({ view: { getViewType: () => 'arddhu-image-inspector' } });
  assert.equal(restored, false);
  workspaceEvents['active-leaf-change']({ view: { getViewType: () => 'markdown' } });
  await Promise.resolve();
  assert.equal(restored, true);
  await Promise.resolve();
  app.workspace.layoutReady = false;
  restored = false;
  await plugin.restoreOutline();
  assert.equal(restored, false);
  app.workspace.layoutReady = true;
  app.workspace.getLeavesOfType = (t) =>
    t === 'arddhu-image-inspector' ? [{ view: {} }] : t === 'outline' ? [outlineLeaf] : [];
  await plugin.restoreOutline();
  assert.equal(plugin.restoringOutline, false);
  reopened.items[0].note = 'Persisted annotation';
  reopened.items[0].tags = ['reference'];
  view.catalogData = reopened;
  await view.persist();
  assert.equal(C.parseCatalog(files.get('Library.imagelib')).items[0].note, 'Persisted annotation');
  const before = files.size;
  await assert.rejects(() => view.importFile({ name: 'movie.mp4' }));
  assert.equal(files.size, before);
  const listeners = {};
  view.contentEl = { addClass() {} };
  view.render = () => {};
  view.registerDomEvent = (el, name, handler, capture) => {
    assert.equal(capture, true);
    listeners[name] = handler;
  };
  await view.onOpen();
  let prevented = false,
    stopped = false,
    received = false;
  view.receive = () => {
    received = true;
  };
  listeners.drop({
    preventDefault() {
      prevented = true;
    },
    stopImmediatePropagation() {
      stopped = true;
    },
    dataTransfer: {},
  });
  assert.ok(prevented && stopped && received);
  const second = factory({});
  const catalogFile = { path: 'Second.imagelib', basename: 'Second', parent: { path: '' } };
  second.file = catalogFile;
  second.catalogData = C.createCatalog();
  files.set('Second.imagelib', JSON.stringify(second.catalogData, null, 2));
  second.renderGrid = () => {
    throw Error('Closed view must not render');
  };
  sandbox.createImageBitmap = async () => {
    second.file = null;
    second.clear();
    return { width: 800, height: 400, close() {} };
  };
  await second.importFile(file);
  assert.equal(C.parseCatalog(files.get('Second.imagelib')).items.length, 1);
});
