// AGPL-3.0-only. Original code by OpenAI Codex; refactored and corrected by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
// Upstream attribution in ATTRIBUTION.md.
const { addIcon, setIcon, parseYaml, stringifyYaml, Modal, Plugin } = require('obsidian');
const C = require('./catalog');
const O = require('./operations');
const N = require('./notes');
const I18N = require('./i18n');
const NEWS = require('./news');
const ICON_SVG = require('./icon');
const D = require('./drop');
const { LibraryTree } = require('./explorer');
const { ReferenceKeeper, follow } = require('./references');
const { LibraryView } = require('./library-view');
const { LibrarySettings } = require('./settings');
const { ActionsView, InspectorView, PanelHost } = require('./panels');
const { ICON, TYPE, INSPECTOR, ACTIONS, t, Notice } = require('./host');

class ImageLibraryPlugin extends Plugin {
  async onload() {
    this.preferences = this.loadData ? (await this.loadData()) || {} : {};
    I18N.setLanguage(this.preferences.language);
    const { vault, workspace } = this.app,
      notice = (message) => new Notice(message);
    this.operations = new O.Operations({
      read: (path) => vault.read(this.catalogFile(path)),
      write: (path, text, expected) => this.writeCatalog(path, text, expected),
    });
    this.references = new ReferenceKeeper({
      vault,
      operations: this.operations,
      notice,
      renamed: (moves) => this.noteSync.moved(moves, follow),
    });
    this.noteSync = new N.NoteSync({
      vault,
      operations: this.operations,
      yaml: { parse: parseYaml, stringify: stringifyYaml, t },
      notice,
      settled: () => this.references.settled(),
      changed: (path, id) => {
        for (const view of this.libraryViews(path)) if (view.selectedId === id) view.refreshDetail();
      },
    });
    this.libraryTree = new LibraryTree({ vault, workspace, notice, icon: (el) => setIcon(el, ICON) });

    addIcon(ICON, ICON_SVG);
    this.registerView(ACTIONS, (leaf) => new ActionsView(leaf));
    this.registerView(INSPECTOR, (leaf) => new InspectorView(leaf));
    this.registerView(TYPE, (leaf) => new LibraryView(leaf, this));
    this.registerExtensions(['imagelib'], TYPE);
    this.addSettingTab(new LibrarySettings(this.app, this));
    this.addCommands();
    this.registerEvent(
      workspace.on('active-leaf-change', (leaf) => {
        if (workspace.layoutReady && leaf?.view?.getViewType() === 'markdown')
          this.restoreOutline(leaf).catch((e) => new Notice(e.message));
      }),
    );
    this.watchedWindows = new WeakSet();
    this.watchWindow(window);
    this.registerEvent(workspace.on('window-open', (_, win) => this.watchWindow(win)));
    this.registerEvent(workspace.on('window-close', (_, win) => this.libraryTree.unwatch(win?.document)));
    // While loading, Obsidian reports every existing file as created; listen only to real changes.
    workspace.onLayoutReady(() => this.start().catch((e) => new Notice(e.message)));
  }

  onunload() {
    this.stopping = true;
    clearTimeout(this.treeTimer);
    this.references?.stop();
    this.noteSync?.stop();
    this.libraryTree?.stop();
    for (const leaf of this.app.workspace.getLeavesOfType(ACTIONS)) this.restorePane(leaf);
  }

  addCommands() {
    this.newsCommand = this.addCommand({
      id: 'whats-new',
      name: t('Novidades desta versão'),
      callback: () => this.showNews(),
    });
    this.createCommand = this.addCommand({
      id: 'create-image-library',
      name: t('Criar biblioteca Grimarium'),
      callback: () => this.createLibrary(),
    });
    this.assetsCommand = this.addCommand({
      id: 'toggle-library-assets',
      name: t('Mostrar/ocultar pastas de imagens no explorador'),
      callback: () => this.libraryTree.showAssets(!this.libraryTree.assetsVisible),
    });
    this.ribbonEl = this.addRibbonIcon(ICON, t('Criar biblioteca Grimarium'), () => this.createLibrary());
  }

  async start() {
    if (this.stopping) return;
    const { vault } = this.app;
    for (const event of ['create', 'modify', 'delete'])
      this.registerEvent(
        vault.on(event, (file) => {
          this.noteSync.schedule(file.path);
          // Ordinary note edits cannot change the explorer grouping.
          if (event !== 'modify' || /\.imagelib$|\.notes\.md$/i.test(file.path)) this.scheduleTree();
        }),
      );
    this.registerEvent(
      vault.on('rename', (file, old) => {
        this.references.rename(old, file.path);
        this.scheduleTree();
      }),
    );
    await Promise.all([this.libraryTree.refresh(), this.restorePanes(), this.announceVersion()]);
    await this.noteSync.scan();
    for (const path of [...this.noteSync.catalogs.keys()]) await this.noteSync.syncCatalog(path);
  }

  scheduleTree() {
    clearTimeout(this.treeTimer);
    this.treeTimer = setTimeout(() => this.libraryTree.refresh().catch((e) => new Notice(e.message)), 250);
  }

  async announceVersion() {
    if (!this.loadData || !this.saveData) return;
    const settings = (await this.loadData()) || {};
    if (settings.lastNewsVersion === NEWS.version) return;
    new Notice(
      'Grimarium ' + NEWS.version + ': ' + t(NEWS.summary) + t(' Veja Novidades no menu Biblioteca.'),
    );
    await this.saveData({ ...settings, lastNewsVersion: NEWS.version });
  }

  // Tabs restored in the background are placeholders until shown, not library views.
  libraryViews(path) {
    return this.app.workspace
      .getLeavesOfType(TYPE)
      .map((leaf) => leaf.view)
      .filter((view) => view instanceof LibraryView && (path === undefined || view.file?.path === path));
  }

  guideUrl() {
    return I18N.language() === 'pt-BR' ? NEWS.guide : NEWS.guide.replace('GUIDE.pt-BR.md', 'GUIDE.md');
  }

  async setLanguage(language, persist = true) {
    I18N.setLanguage(language);
    if (this.newsCommand) this.newsCommand.name = t('Novidades desta versão');
    if (this.createCommand) this.createCommand.name = t('Criar biblioteca Grimarium');
    if (this.assetsCommand) this.assetsCommand.name = t('Mostrar/ocultar pastas de imagens no explorador');
    this.ribbonEl?.setAttribute('aria-label', t('Criar biblioteca Grimarium'));
    if (persist && this.saveData) {
      const data = this.loadData ? (await this.loadData()) || {} : {};
      await this.saveData({ ...data, language: I18N.language() });
    }
    for (const view of this.libraryViews()) {
      view.detailId = null;
      view.render();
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
      href: this.guideUrl(),
    });
    modal.contentEl.createEl('br');
    modal.contentEl.createEl('a', { text: t('Histórico completo no GitHub'), href: NEWS.releases });
    modal.open();
  }

  catalogFile(path) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!file) throw Error(t('Catálogo não encontrado: ') + path);
    return file;
  }

  // Storage behind Operations: replaces `expected` atomically and shows the result in every open view.
  async writeCatalog(path, text, expected) {
    const file = this.catalogFile(path),
      { vault } = this.app;
    const previous = this.libraryViews(path).map((view) => ({
      view,
      data: view.data,
      last: view.lastSavedData,
    }));
    // Mark our own pending write before Vault emits modify, as TextFileView expects.
    for (const { view } of previous) {
      view.data = text;
      view.lastSavedData = text;
    }
    try {
      await vault.process(file, (current) => {
        if (current !== expected) throw new O.Conflict('O catálogo mudou durante a operação: ' + path);
        return text;
      });
    } catch (error) {
      for (const { view, data, last } of previous) {
        view.data = data;
        view.lastSavedData = last;
      }
      throw error;
    }
    this.noteSync.written(path, C.parseCatalog(text), text);
    for (const view of this.libraryViews(path)) view.applyCatalog(text);
  }

  watchWindow(win) {
    if (!win?.document?.body || this.watchedWindows.has(win)) return;
    this.watchedWindows.add(win);
    for (const type of ['dragover', 'drop'])
      this.registerDomEvent(win, type, (e) => this.interceptDrop(e), true);
    this.libraryTree.watch(win.document);
  }

  // Obsidian handles drops on ancestors of the view first; claim those aimed at a library.
  interceptDrop(e) {
    const view = this.libraryViews().find((v) => v.containerEl?.contains(e.target));
    if (!view?.catalogData) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'drop' && !D.isCard(e.dataTransfer)) view.receive(e.dataTransfer);
  }

  async ensureFolder(path) {
    let at = '';
    for (const part of path.split('/')) {
      if (!part) continue;
      at = at ? at + '/' + part : part;
      if (!this.app.vault.getAbstractFileByPath(at)) await this.app.vault.createFolder(at);
    }
  }

  // Compared without case: Windows and macOS treat Farol.md and farol.md as the same file.
  async availablePath(name) {
    const taken = new Set(this.app.vault.getFiles().map((f) => f.path.toLowerCase()));
    let path = name;
    for (let n = 1; taken.has(path.toLowerCase()) || this.app.vault.getAbstractFileByPath(path); n++)
      path = name.replace(/(\.[^.]+)$/, ' ' + n + '$1');
    return path;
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
