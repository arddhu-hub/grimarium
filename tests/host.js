// AGPL-3.0-only. Written with Claude (Anthropic) under direction of Arddhu, 2026-12-26.
// A small Obsidian stand-in that runs the BUILT plugin on a real DOM implementation. It copies the host
// behavior that has caused defects: saving on close, rename bursts, create events while loading, and
// placeholder views. It is still a model; tests/obsidian exercises the installed application.
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { Window } = require('happy-dom');
const YAML = require('yaml');
const C = require('../src/catalog');

const LIBRARY = 'arddhu-image-library';
const PNG = [137, 80, 78, 71];
const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

function image(n, extra = {}) {
  const base = `Worlds/Atlas.assets/${n}`;
  return {
    id: 'id-' + n,
    name: `Image ${n}.png`,
    file: base + '.png',
    thumbnail: base + '.thumb.png',
    width: 400,
    height: 300,
    size: 10,
    note: 'note ' + n,
    tags: ['base'],
    links: [],
    source: { pageUrl: '', imageUrl: '' },
    importedAt: '2026-12-01T00:00:00Z',
    ...extra,
  };
}

function noteText(item) {
  return `---\ntags:\n  - base\ngrimarium:\n  imageId: ${item.id}\n  annotationHeading: Annotation\n---\n\n## Annotation\n\n${item.note}\n\n## Development\n\nfree text\n`;
}

async function createHost({ items = 3, notes = 0, language = 'en', files = {}, delay = 0 } = {}) {
  const window = new Window({ url: 'http://localhost/' }),
    { document } = window;
  const content = new Map(),
    nodes = new Map(),
    listeners = {},
    notices = [],
    menus = [],
    modals = [],
    clipboard = [];
  const pause = () => (delay ? tick(delay) : Promise.resolve());

  // --- Vault: one TFile/TFolder object per path, mutated on rename like the real one.
  const describe = (node, path) => {
    const name = path.split('/').pop();
    node.path = path;
    node.name = name;
    if (!node.children) {
      node.extension = name.includes('.') ? name.split('.').pop() : '';
      node.basename = name.replace(/\.[^.]+$/, '');
      node.parent = { path: path.split('/').slice(0, -1).join('/') };
    }
    return node;
  };
  const addFolders = (path) => {
    const parts = path.split('/').slice(0, -1);
    for (let n = 1; n <= parts.length; n++) {
      const folder = parts.slice(0, n).join('/');
      if (!nodes.has(folder)) nodes.set(folder, describe({ children: [] }, folder));
    }
  };
  const put = (path, data) => {
    addFolders(path);
    if (!nodes.has(path)) nodes.set(path, describe({}, path));
    content.set(path, data);
    return nodes.get(path);
  };
  const emit = (name, ...args) => (listeners[name] || []).forEach((fn) => fn(...args));
  const vault = {
    on: (name, fn) => ((listeners[name] ??= []).push(fn), { name, fn }),
    getFiles: () => [...nodes.values()].filter((n) => !n.children),
    getMarkdownFiles: () => vault.getFiles().filter((f) => f.extension === 'md'),
    getAbstractFileByPath: (path) => nodes.get(path) || null,
    getResourcePath: (file) => 'app://local/' + file.path,
    async read(file) {
      await pause();
      if (!content.has(file.path)) throw Error('ENOENT: ' + file.path);
      return content.get(file.path);
    },
    async readBinary(file) {
      host.binaryReads++;
      return content.get(file.path);
    },
    async modify(file, text) {
      await pause();
      if (!content.has(file.path)) throw Error('ENOENT: ' + file.path);
      content.set(file.path, text);
      host.writes.push(file.path);
      emit('modify', file);
    },
    async process(file, fn) {
      await pause();
      await vault.modify(file, fn(content.get(file.path)));
    },
    async create(path, text) {
      if (nodes.has(path)) throw Error('File already exists.');
      const file = put(path, text);
      emit('create', file);
      return file;
    },
    createBinary: (path, data) => vault.create(path, data),
    async createFolder(path) {
      addFolders(path + '/x');
    },
    async delete(file) {
      nodes.delete(file.path);
      content.delete(file.path);
      emit('delete', file);
    },
    // The folder event fires while the children still have their old paths.
    async rename(node, to) {
      const from = node.path;
      const move = (entry, next) => {
        const old = entry.path;
        nodes.delete(old);
        nodes.set(next, describe(entry, next));
        if (content.has(old)) {
          content.set(next, content.get(old));
          content.delete(old);
        }
        emit('rename', entry, old);
      };
      const children = [...nodes.values()].filter((n) => n.path.startsWith(from + '/'));
      addFolders(to);
      move(node, to);
      for (const child of children) move(child, to + child.path.slice(from.length));
    },
  };

  // --- DOM helpers Obsidian adds to elements.
  const proto = window.HTMLElement.prototype;
  Object.assign(proto, {
    empty() {
      this.replaceChildren();
    },
    addClass(...names) {
      this.classList.add(...names);
    },
    toggleClass(name, on) {
      this.classList.toggle(name, on);
    },
    appendText(text) {
      this.appendChild(document.createTextNode(text));
    },
    createEl(tag, options = {}) {
      const el = document.createElement(tag);
      if (options.cls) el.className = options.cls;
      if (options.text !== undefined) el.textContent = options.text;
      for (const key of ['type', 'placeholder', 'href', 'value'])
        if (options[key] !== undefined) el[key] = options[key];
      for (const [key, value] of Object.entries(options.attr || {})) el.setAttribute(key, value);
      this.appendChild(el);
      return el;
    },
    createDiv(options) {
      return this.createEl('div', typeof options === 'string' ? { cls: options } : options);
    },
    createSpan(options) {
      return this.createEl('span', options);
    },
    isShown() {
      return this.isConnected && !this.hidden;
    },
  });

  class Component {
    cleanups = [];
    register(fn) {
      this.cleanups.push(fn);
    }
    registerEvent(ref) {
      this.register(() => (listeners[ref?.name] = (listeners[ref?.name] || []).filter((f) => f !== ref?.fn)));
    }
    registerDomEvent(el, name, fn, options) {
      el.addEventListener(name, fn, options);
      this.register(() => el.removeEventListener(name, fn, options));
    }
    unload() {
      this.onunload?.();
      for (const fn of this.cleanups.splice(0)) fn();
    }
  }
  class ItemView extends Component {
    constructor(leaf) {
      super();
      this.leaf = leaf;
      this.app = app;
      this.containerEl = document.createElement('div');
      this.contentEl = this.containerEl.createDiv();
    }
    getViewType() {
      return this.leaf.state.type;
    }
    getState() {
      return {};
    }
    async setState() {}
    async onOpen() {}
    async onClose() {}
  }
  // Mirrors TextFileView: closing saves getViewData() whenever it differs from the last text read.
  class TextFileView extends ItemView {
    file = null;
    data = null;
    lastSavedData = null;
    async load(file) {
      if (this.file) await this.onUnloadFile(this.file);
      this.file = file;
      this.lastSavedData = this.data = await vault.read(file);
      this.setViewData(this.data, true);
    }
    async save(clear) {
      if (!this.file || !content.has(this.file.path)) return;
      const text = this.getViewData();
      if (this.lastSavedData === text || this.lastSavedData === null) return;
      this.data = this.lastSavedData = text;
      await vault.modify(this.file, text);
      if (clear) this.clear();
    }
    async onUnloadFile() {
      await this.save(true);
    }
    async changed(file) {
      if (file !== this.file) return;
      const text = await vault.read(file);
      if (text === this.lastSavedData) return;
      this.data = this.lastSavedData = text;
      this.setViewData(text, false);
    }
  }

  const factories = {},
    leaves = [];
  const root = { name: 'root' },
    right = { name: 'right', collapsed: false };
  function createLeaf(split) {
    const leaf = {
      view: null,
      state: { type: 'empty' },
      parent: {},
      getRoot: () => split,
      getContainer: () => root,
      getViewState: () => ({
        type: leaf.state.type,
        state: leaf.view?.getState?.() || leaf.state.state,
      }),
      async setViewState(state) {
        await leaf.close();
        leaf.state = state;
        leaf.view = factories[state.type]?.(leaf) || new ItemView(leaf);
        document.body.appendChild(leaf.view.containerEl);
        await leaf.view.onOpen();
        await leaf.view.setState(state.state || {}, {});
      },
      async openFile(file) {
        const type = file.extension === 'imagelib' ? LIBRARY : 'markdown';
        if (leaf.state.type !== type) await leaf.setViewState({ type });
        if (leaf.view.load) await leaf.view.load(file);
        workspace.events['active-leaf-change']?.(leaf);
      },
      // The view leaves the leaf and is unloaded before its file is, as in the real close().
      async close() {
        const { view } = leaf;
        leaf.view = null;
        view?.containerEl?.remove();
        view?.unload?.();
        if (view?.file) {
          const { file } = view;
          await view.onUnloadFile(file);
          view.file = null;
        }
      },
      async detach() {
        leaves.splice(leaves.indexOf(leaf), 1);
        await leaf.close();
      },
    };
    leaves.push(leaf);
    return leaf;
  }
  const workspace = {
    layoutReady: false,
    rootSplit: root,
    rightSplit: right,
    events: {},
    waiting: [],
    revealed: [],
    on(name, fn) {
      workspace.events[name] = fn;
    },
    onLayoutReady: (fn) => (workspace.layoutReady ? fn() : workspace.waiting.push(fn)),
    getLeavesOfType: (type) => leaves.filter((l) => l.state.type === type),
    getLeaf: () => createLeaf(root),
    getRightLeaf: () => createLeaf(right),
    createLeafBySplit: (leaf) => createLeaf(leaf.getRoot()),
    createLeafInTabGroup: () => createLeaf(root),
    setActiveLeaf() {},
    openLinkText() {},
    async revealLeaf(leaf) {
      right.collapsed = false;
      workspace.revealed.push(leaf.state.type);
    },
  };
  listeners.modify = [(file) => leaves.forEach((l) => l.view?.changed?.(file))];

  class Modal {
    constructor() {
      this.modalEl = document.createElement('div');
      this.contentEl = this.modalEl.createDiv();
      this.keys = {};
      this.scope = { register: (_, key, fn) => (this.keys[key] = fn) };
      modals.push(this);
    }
    open() {
      document.body.appendChild(this.modalEl);
      this.onOpen?.();
    }
    close() {
      this.modalEl.remove();
      this.onClose?.();
    }
  }
  class Menu {
    entries = [];
    constructor() {
      menus.push(this);
    }
    addItem(build) {
      const entry = {
        setTitle: (title) => ((entry.title = title), entry),
        setIcon: () => entry,
        onClick: (fn) => ((entry.click = fn), entry),
      };
      build(entry);
      this.entries.push(entry);
    }
    addSeparator() {}
    showAtMouseEvent() {}
  }
  class Plugin extends Component {
    settings = { lastNewsVersion: 'test', language };
    addSettingTab() {}
    addCommand(command) {
      return command;
    }
    addRibbonIcon() {
      return document.createElement('button');
    }
    registerView(type, factory) {
      factories[type] = factory;
      this.register(() => delete factories[type]);
    }
    registerExtensions() {}
    async loadData() {
      return { ...this.settings };
    }
    async saveData(data) {
      this.settings = data;
    }
  }
  const obsidian = {
    Plugin,
    ItemView,
    TextFileView,
    Modal,
    Menu,
    PluginSettingTab: class {},
    FuzzySuggestModal: class extends Modal {},
    Notice: class {
      constructor(text) {
        notices.push(text);
      }
    },
    addIcon() {},
    setIcon() {},
    parseYaml: YAML.parse,
    stringifyYaml: YAML.stringify,
    normalizePath: (path) => path.replace(/^\/+/, ''),
    requestUrl: async (request) => host.request(request),
  };
  const app = { vault, workspace, internalPlugins: { getPluginById: () => ({ enabled: true }) } };

  // --- Initial content
  const catalog = C.createCatalog();
  catalog.items = Array.from({ length: items }, (_, n) => image(n));
  catalog.items.slice(0, notes).forEach((item, n) => {
    const path = `Worlds/Atlas.notes/Image ${n}.md`;
    item.attachedNote = { path, sync: { note: item.note, tags: ['base'] } };
    put(path, noteText(item));
  });
  for (const item of catalog.items) {
    put(item.file, Uint8Array.from([...PNG, 1, ...Buffer.from(item.id)]).buffer);
    put(item.thumbnail, Uint8Array.from([...PNG, 2]).buffer);
  }
  put('Worlds/Atlas.imagelib', JSON.stringify(catalog, null, 2));
  put('Inbox.md', '# Inbox\n');
  for (const [path, data] of Object.entries(files)) put(path, data);

  const canvas = document.createElement.bind(document);
  document.createElement = (tag, ...rest) => {
    const el = canvas(tag, ...rest);
    if (tag === 'canvas') {
      el.getContext = () => ({ drawImage() {}, translate() {}, rotate() {} });
      el.toBlob = (done) => done(new Blob(['thumb']));
    }
    return el;
  };
  const host = {
    window,
    document,
    app,
    vault,
    workspace,
    content,
    notices,
    menus,
    modals,
    clipboard,
    writes: [],
    binaryReads: 0,
    request: async () => ({ status: 404, headers: {} }),
    put,
    leaves,
    createLeaf,
    text: (path) => content.get(path),
    catalog: (path = 'Worlds/Atlas.imagelib') => JSON.parse(content.get(path)),
    item: (n = 0, path) => host.catalog(path).items[n],
    node: (path) => nodes.get(path),
    async open(path = 'Worlds/Atlas.imagelib', leaf = createLeaf(root)) {
      await leaf.openFile(nodes.get(path));
      return leaf.view;
    },
    select: (selector) => document.querySelector(selector),
    all: (selector) => [...document.querySelectorAll(selector)],
    card: (n) => document.querySelector(`[data-item-id="id-${n}"]`),
    click(el, options = {}) {
      el.dispatchEvent(
        new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...options }),
      );
    },
    button: (label, scope = document) =>
      [...scope.querySelectorAll('button')].find((b) => b.textContent.trim() === label),
    settle: (ms = 330) => tick(ms),
  };

  Object.defineProperty(window.navigator, 'clipboard', {
    value: { writeText: async (text) => clipboard.push(text) },
    configurable: true,
  });
  const sandbox = {
    window,
    document,
    navigator: window.navigator,
    DOMParser: window.DOMParser,
    module: { exports: {} },
    require: (name) => ({ obsidian, 'node:crypto': crypto })[name],
    createImageBitmap: async () => ({ width: 800, height: 400, close() {} }),
    ...{ Buffer, Blob, URL, TextEncoder, fetch, setTimeout, clearTimeout, console },
  };
  vm.runInNewContext(fs.readFileSync(__dirname + '/../dist/main.js', 'utf8'), sandbox);
  host.plugin = new sandbox.module.exports();
  host.plugin.app = app;
  await host.plugin.onload();
  // The real vault announces every existing file while it loads.
  for (const file of vault.getFiles()) emit('create', file);
  workspace.layoutReady = true;
  for (const fn of workspace.waiting) fn();
  await tick(5 + delay * 20);
  host.writes.length = 0;
  return host;
}

module.exports = { createHost, tick, image, LIBRARY, PNG };
