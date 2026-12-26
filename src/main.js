// Grimarium: adaptations and original code by OpenAI Codex under direction of Arddhu.
// AGPL-3.0-only; upstream attribution in ATTRIBUTION.md.
const { addIcon, setIcon, parseYaml, stringifyYaml, Modal, Plugin } = require('obsidian');
const C = require('./catalog');
const O = require('./operations');
const N = require('./notes');
const I18N = require('./i18n');
const NEWS = require('./news');
const ICON_SVG = require('./icon');
const { LibraryTree } = require('./explorer');
const { LibraryView } = require('./library-view');
const { LibrarySettings } = require('./settings');
const { ActionsView, InspectorView, PanelHost } = require('./panels');
const { ICON, TYPE, INSPECTOR, ACTIONS, t, Notice, button } = require('./host');

class ImageLibraryPlugin extends Plugin {
  async onload() {
    this.preferences = this.loadData ? (await this.loadData()) || {} : {};
    I18N.setLanguage(this.preferences.language);
    this.operations = new O.Operations({
      read: async (path) => {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!file) throw Error(t('Catálogo não encontrado: ') + path);
        return this.app.vault.read(file);
      },
      write: (path, text) => this.writeCatalog(path, text),
    });
    this.noteSync = new N.NoteSync({
      vault: this.app.vault,
      operations: this.operations,
      yaml: { parse: parseYaml, stringify: stringifyYaml, t },
      notice: (message) => new Notice(message),
      changed: (path, id) => {
        for (const leaf of this.app.workspace.getLeavesOfType(TYPE)) {
          const view = leaf.view;
          if (
            view.file?.path === path &&
            view.selectedId === id &&
            view.detail &&
            this.inspectorOwner === view
          )
            view.showDetail(false).catch((e) => new Notice(e.message));
        }
      },
    });
    this.register(() => this.noteSync.stop());
    this.registerEvent(this.app.vault.on('modify', (file) => this.noteSync.schedule(file.path)));
    this.registerEvent(
      this.app.vault.on('rename', (file, old) =>
        this.noteSync.rename(old, file.path).catch((e) => new Notice(e.message)),
      ),
    );
    this.registerEvent(this.app.vault.on('delete', (file) => this.noteSync.schedule(file.path)));
    this.registerEvent(
      this.app.vault.on('create', (file) => {
        this.noteSync.schedule(file.path);
        if (file.extension === 'imagelib') this.noteSync.scan().catch((e) => new Notice(e.message));
      }),
    );
    this.app.workspace.onLayoutReady(() =>
      this.noteSync
        .scan()
        .then(() =>
          Promise.all([...this.noteSync.catalogs.keys()].map((path) => this.noteSync.syncCatalog(path))),
        )
        .catch((e) => new Notice(e.message)),
    );
    this.newsCommand = this.addCommand({
      id: 'whats-new',
      name: t('Novidades desta versão'),
      callback: () => this.showNews(),
    });
    this.addSettingTab(new LibrarySettings(this.app, this));
    addIcon(ICON, ICON_SVG);
    this.registerView(ACTIONS, (leaf) => new ActionsView(leaf));
    this.registerView(INSPECTOR, (leaf) => new InspectorView(leaf));
    this.registerView(TYPE, (leaf) => new LibraryView(leaf, this));
    this.registerExtensions(['imagelib'], TYPE);
    this.createCommand = this.addCommand({
      id: 'create-image-library',
      name: t('Criar biblioteca Grimarium'),
      callback: () => this.createLibrary(),
    });
    this.ribbonEl = this.addRibbonIcon(ICON, t('Criar biblioteca Grimarium'), () => this.createLibrary());
    this.registerEvent(
      this.app.workspace.on('active-leaf-change', (leaf) => {
        const type = leaf?.view?.getViewType();
        if (this.app.workspace.layoutReady && type === 'markdown')
          this.restoreOutline(leaf).catch((e) => new Notice(e.message));
      }),
    );
    const intercept = (e) => {
      const view = this.app.workspace
        .getLeavesOfType(TYPE)
        .map((l) => l.view)
        .find((v) => v.containerEl?.contains(e.target));
      if (!view || !view.catalogData) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type === 'drop') view.receive(e.dataTransfer);
    };
    this.libraryTree = new LibraryTree({
      vault: this.app.vault,
      workspace: this.app.workspace,
      notice: (message) => new Notice(message),
    });
    this.register(() => this.libraryTree.stop());
    this.app.workspace.onLayoutReady(() => this.libraryTree.refresh());
    for (const event of ['create', 'modify', 'delete', 'rename'])
      this.registerEvent(
        this.app.vault.on(event, () => {
          clearTimeout(this.treeRefresh);
          this.treeRefresh = setTimeout(
            () => this.libraryTree.refresh().catch((e) => new Notice(e.message)),
            250,
          );
        }),
      );
    this.register(() => clearTimeout(this.treeRefresh));
    this.dropInterceptor = intercept;
    this.watchedWindows = new WeakSet();
    this.watchWindow(window);
    this.registerEvent(
      this.app.workspace.on('window-open', (...args) => {
        for (const arg of args) {
          const win = arg?.win || arg?.doc?.defaultView;
          if (win) this.watchWindow(win);
        }
      }),
    );
    this.hiddenAssetPaths = new Set();
    this.addCommand({
      id: 'toggle-library-assets',
      name: t('Mostrar/ocultar pastas de imagens no explorador'),
      callback: () => {
        this.assetsVisible = !this.assetsVisible;
        this.refreshAssetVisibility();
      },
    });
    this.app.workspace.onLayoutReady(() => {
      this.refreshAssetVisibility();
      if (this.loadData && this.saveData)
        this.loadData()
          .then(async (data) => {
            const settings = data || {};
            if (settings.lastNewsVersion !== NEWS.version) {
              new Notice(
                'Grimarium ' +
                  NEWS.version +
                  ': ' +
                  t(NEWS.summary) +
                  t(' Veja Novidades no menu Biblioteca.'),
              );
              await this.saveData({ ...settings, lastNewsVersion: NEWS.version });
            }
          })
          .catch((e) => new Notice(e.message));
    });
    for (const event of ['create', 'delete', 'rename'])
      this.registerEvent(this.app.vault.on(event, () => this.refreshAssetVisibility()));
    this.registerEvent(
      this.app.vault.on('rename', (file, old) => {
        for (const leaf of this.app.workspace.getLeavesOfType(TYPE)) {
          const v = leaf.view;
          if (!v.catalogData) continue;
          let changed = false;
          const fix = (p) =>
            p === old || p?.startsWith(old + '/') ? ((changed = true), file.path + p.slice(old.length)) : p;
          for (const i of v.catalogData.items) {
            i.file = fix(i.file);
            i.thumbnail = fix(i.thumbnail);
            for (const version of i.versions || []) {
              version.file = fix(version.file);
              version.thumbnail = fix(version.thumbnail);
            }
            i.links = i.links.map(fix);
            if (i.attachedNote) i.attachedNote.path = fix(i.attachedNote.path);
            for (const crop of i.crops || []) crop.file = fix(crop.file);
          }
          if (changed) {
            v.persist();
            v.renderGrid();
          }
        }
      }),
    );
  }

  guideUrl() {
    return I18N.language() === 'pt-BR' ? NEWS.guide : NEWS.guide.replace('GUIDE.pt-BR.md', 'GUIDE.md');
  }

  async setLanguage(language, persist = true) {
    I18N.setLanguage(language);
    if (this.newsCommand) this.newsCommand.name = t('Novidades desta versão');
    if (this.createCommand) this.createCommand.name = t('Criar biblioteca Grimarium');
    this.ribbonEl?.setAttribute('aria-label', t('Criar biblioteca Grimarium'));
    if (persist && this.saveData) {
      const data = this.loadData ? (await this.loadData()) || {} : {};
      await this.saveData({ ...data, language: I18N.language() });
    }
    for (const leaf of this.app.workspace.getLeavesOfType(TYPE)) {
      leaf.view.render();
    }
    if (persist) new Notice(t('Idioma alterado'));
  }

  showNews() {
    const modal = new Modal(this.app);
    modal.contentEl.createEl('h2', { text: 'Grimarium ' + NEWS.version + ' · ' + t(NEWS.title) });
    for (const [title, text] of NEWS.items) {
      modal.contentEl.createEl('h3', { text: t(title) });
      modal.contentEl.createEl('p', { text: t(text) });
    }
    modal.contentEl.createEl('a', {
      text: t('Guia de uso'),
      href: this.plugin ? this.plugin.guideUrl() : this.guideUrl(),
    });
    modal.contentEl.createEl('br');
    modal.contentEl.createEl('a', { text: t('Histórico completo no GitHub'), href: NEWS.releases });
    modal.open();
  }

  async writeCatalog(path, text) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!file) throw Error(t('Catálogo não encontrado: ') + path);
    const views = this.app.workspace
      .getLeavesOfType(TYPE)
      .map((l) => l.view)
      .filter((v) => v.file?.path === path);
    const previous = views.map((view) => ({ view, data: view.data, last: view.lastSavedData }));
    // Mark our own pending write before Vault emits modify, as TextFileView expects.
    for (const view of views) {
      view.data = text;
      view.lastSavedData = text;
    }
    try {
      await this.app.vault.modify(file, text);
    } catch (error) {
      for (const state of previous) {
        state.view.data = state.data;
        state.view.lastSavedData = state.last;
      }
      throw error;
    }
    this.syncCatalog(path, text);
  }

  syncCatalog(path, text) {
    this.noteSync?.index(path, C.parseCatalog(text));
    this.noteSync?.schedule(path);
    for (const leaf of this.app.workspace.getLeavesOfType(TYPE)) {
      const view = leaf.view;
      if (view.file?.path === path) {
        view.catalogData = C.parseCatalog(text);
        view.data = text;
        view.lastSavedData = text;
        if (view.root) view.renderGrid();
      }
    }
  }

  watchWindow(win) {
    if (!win || !this.watchedWindows || this.watchedWindows.has(win)) return;
    this.watchedWindows.add(win);
    this.registerDomEvent(win, 'dragover', this.dropInterceptor, true);
    this.registerDomEvent(win, 'drop', this.dropInterceptor, true);
    const doc = win.document;
    if (!doc?.body) return;
    this.libraryTree?.watch(doc);
    this.explorerDocuments ??= new Set();
    this.explorerDocuments.add(doc);
    this.register(() => {
      this.explorerDocuments.delete(doc);
      for (const el of doc.querySelectorAll('.ail-hidden-assets')) el.classList.remove('ail-hidden-assets');
    });
    const decorate = () => {
      this.applyAssetVisibility(doc);
      for (const title of doc.querySelectorAll('.nav-file-title[data-path$=".imagelib"]')) {
        if (title.querySelector('.ail-file-icon')) continue;
        const icon = doc.createElement('span');
        icon.className = 'tree-item-icon ail-file-icon';
        setIcon(icon, ICON);
        title.prepend(icon);
      }
    };
    decorate();
    const observer = new win.MutationObserver(decorate);
    observer.observe(doc.body, { childList: true, subtree: true });
    this.register(() => observer.disconnect());
  }

  refreshAssetVisibility() {
    const paths = new Set();
    for (const file of this.app.vault.getFiles()) {
      if (file.extension === 'imagelib') paths.add(file.path.replace(/\.imagelib$/, '.assets'));
      const parts = file.path.split('/');
      const index = parts.findIndex((p) => p.endsWith('.assets'));
      if (index >= 0 && /^[0-9a-f-]{36}(?:\.thumb)?\.(png|jpe?g|gif|webp|bmp)$/i.test(parts.at(-1)))
        paths.add(parts.slice(0, index + 1).join('/'));
    }
    this.hiddenAssetPaths = this.assetsVisible ? new Set() : paths;
    for (const doc of this.explorerDocuments || []) this.applyAssetVisibility(doc);
  }

  applyAssetVisibility(doc) {
    for (const title of doc.querySelectorAll(
      '.workspace-leaf-content[data-type="file-explorer"] .nav-folder-title[data-path]',
    ))
      title.parentElement?.classList.toggle(
        'ail-hidden-assets',
        !!this.hiddenAssetPaths?.has(title.getAttribute('data-path')),
      );
  }

  async ensureFolder(path) {
    let at = '';
    for (const part of path.split('/')) {
      if (!part) continue;
      at = at ? at + '/' + part : part;
      if (!this.app.vault.getAbstractFileByPath(at)) await this.app.vault.createFolder(at);
    }
  }

  async availablePath(name) {
    let p = name,
      n = 1;
    while (this.app.vault.getAbstractFileByPath(p)) p = name.replace(/(\.[^.]+)$/, ' ' + n++ + '$1');
    return p;
  }

  async createLibrary() {
    try {
      const path = await this.availablePath(t('Biblioteca de imagens.imagelib'));
      const f = await this.app.vault.create(path, JSON.stringify(C.createCatalog(), null, 2));
      await this.app.workspace.getLeaf('tab').openFile(f);
    } catch (e) {
      new Notice(e.message);
    }
  }
}
Object.assign(ImageLibraryPlugin.prototype, PanelHost);

module.exports = ImageLibraryPlugin;
