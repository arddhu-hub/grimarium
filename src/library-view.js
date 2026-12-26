// AGPL-3.0-only. Original code by OpenAI Codex under direction of Arddhu; split into modules in 1.4.3.
// The .imagelib document view: gallery, selection and batch actions.
const { randomUUID } = require('node:crypto');
const { TextFileView, setIcon } = require('obsidian');
const C = require('./catalog');
const I18N = require('./i18n');
const O = require('./operations');
const Selection = require('./selection');
const { ICON, TYPE, t, Notice, button } = require('./host');
const { FilePicker, InputModal } = require('./modals');

class LibraryView extends TextFileView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.query = '';
    this.importQueue = Promise.resolve();
    this.selectedIds = new Set();
    this.showTrash = false;
    this.batchTagDraft = '';
    this.batchTagsBusy = false;
  }

  getIcon() {
    return ICON;
  }

  getViewType() {
    return TYPE;
  }

  getDisplayText() {
    return this.file?.basename || t('Biblioteca de imagens');
  }

  getViewData() {
    return JSON.stringify(this.catalogData, null, 2);
  }

  setViewData(text) {
    try {
      this.catalogData = C.parseCatalog(text);
      this.error = null;
    } catch (e) {
      this.error = e.message;
      this.catalogData = null;
    }
    if (this.root) this.render();
  }

  clear() {
    this.catalogData = null;
    this.root?.empty();
  }

  async onOpen() {
    this.register(() => this.marqueeCleanup?.());
    this.root = this.contentEl;
    this.plugin.watchWindow?.(this.root.ownerDocument?.defaultView);
    this.root.addClass('ail');
    this.render();
    const Observer = this.root.ownerDocument?.defaultView?.ResizeObserver;
    if (Observer) {
      let previous = 0;
      const observer = new Observer((entries) => {
        const width = entries[0]?.contentRect.width;
        if (width !== previous) {
          previous = width;
          this.layoutMosaic();
        }
      });
      observer.observe(this.root);
      this.register(() => observer.disconnect());
    }

    this.registerDomEvent(
      this.root,
      'dragover',
      (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
      },
      true,
    );
    this.registerDomEvent(
      this.root,
      'drop',
      (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.receive(e.dataTransfer);
      },
      true,
    );
    this.registerDomEvent(
      this.root,
      'paste',
      (e) => {
        if (e.clipboardData && !e.target.closest('input,textarea,[contenteditable=true]')) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.receive(e.clipboardData);
        }
      },
      true,
    );
  }

  async persist(file = this.file, doc = this.catalogData) {
    if (!file || !doc) throw Error(t('Catálogo fechado antes da gravação'));
    const text = JSON.stringify(doc, null, 2),
      previous = this.lastSavedData;
    if (this.file === file && this.catalogData === doc) {
      this.data = text;
      this.lastSavedData = text;
    }
    try {
      await this.app.vault.modify(file, text);
    } catch (error) {
      if (this.lastSavedData === text) this.lastSavedData = previous;
      throw error;
    }
  }

  async updateItem(id, patch) {
    if (!this.catalogData?.items.some((i) => i.id === id))
      throw Error(t('Imagem não disponível neste catálogo'));
    const result = await this.plugin.operations.patch(this.file.path, [id], patch);
    this.catalogData = result.docs[this.file.path];
    this.data = JSON.stringify(this.catalogData, null, 2);
    this.lastSavedData = this.data;
    this.renderGrid();
    await this.plugin.noteSync?.syncCatalog(this.file.path);
  }

  render() {
    this.marqueeCleanup?.();
    this.root.empty();
    if (!this.catalogData) {
      this.root.createEl('p', { text: this.error || t('Abrindo catálogo…') });
      return;
    }
    const bar = this.root.createDiv('ail-toolbar');
    const search = bar.createEl('input', {
      type: 'search',
      placeholder: t('Buscar nome, anotações, tags, origem ou vínculos'),
    });
    search.value = this.query;
    search.oninput = () => {
      this.query = search.value;
      this.renderGrid();
    };
    button(bar, t('Importar imagens'), () => {
      const f = document.createElement('input');
      f.type = 'file';
      f.multiple = true;
      f.accept = 'image/png,image/jpeg,image/webp,image/gif,image/bmp';
      f.onchange = () => this.receive({ files: f.files, getData: () => '' });
      f.click();
    });
    const modes = bar.createDiv('ail-view-modes');
    for (const [mode, label, icon] of [
      ['mosaic', t('Mosaico proporcional'), 'panels-top-left'],
      ['grid', t('Grade'), 'layout-grid'],
      ['list', t('Lista'), 'list'],
    ]) {
      const b = button(modes, '', async () => {
        this.catalogData.display.viewMode = mode;
        await this.persist();
        this.renderGrid();
        for (const control of modes.children) control.setAttribute('aria-pressed', String(control === b));
      });
      setIcon(b, icon);
      b.setAttribute('aria-label', label);
      b.setAttribute('title', label);
      b.setAttribute('aria-pressed', String((this.catalogData.display.viewMode || 'grid') === mode));
    }
    const slider = bar.createEl('input', {
      type: 'range',
      attr: { min: '120', max: '360', 'aria-label': t('Tamanho das miniaturas') },
    });
    slider.value = this.catalogData.display.thumbnailSize;
    slider.oninput = () => {
      this.catalogData.display.thumbnailSize = Number(slider.value);
      this.applySize();
    };
    slider.onchange = () => this.persist();
    const toggles = bar.createDiv('ail-gallery-toggles');
    this.galleryToggles = toggles;
    const options = bar.createEl('details', { cls: 'ail-display-options' });
    const summary = options.createEl('summary', { text: t('Exibir') });
    summary.setAttribute('aria-label', t('Opções de exibição e colunas'));
    this.displayOptions = options;
    const panel = options.createDiv('ail-display-menu');
    for (const [key, label] of [
      ['name', t('Nomes')],
      ['tags', 'Tags'],
      ['note', t('Descrição')],
    ]) {
      const l = toggles.createEl('label');
      const c = l.createEl('input', { type: 'checkbox' });
      c.checked = this.catalogData.display[key];
      l.appendText(t(label));
      c.onchange = () => {
        this.catalogData.display[key] = c.checked;
        this.persist();
        this.renderGrid();
      };
    }
    panel.createDiv({ cls: 'ail-menu-heading', text: t('Colunas da lista') });
    for (const [key, label] of C.columns) {
      const l = panel.createEl('label');
      const c = l.createEl('input', { type: 'checkbox' });
      c.checked = C.visibleColumns(this.catalogData.display).some((v) => v[0] === key);
      l.appendText(t(label));
      c.onchange = () => {
        const chosen = C.visibleColumns(this.catalogData.display).map((v) => v[0]);
        this.catalogData.display.listColumns = c.checked ? [...chosen, key] : chosen.filter((v) => v !== key);
        this.persist();
        this.renderGrid();
      };
    }
    const tools = bar.createEl('details', { cls: 'ail-display-options ail-tools' });
    tools.createEl('summary', { text: t('Biblioteca') });
    const toolsMenu = tools.createDiv('ail-display-menu');
    button(toolsMenu, this.showTrash ? t('Voltar às imagens') : t('Lixeira'), () => {
      this.showTrash = !this.showTrash;
      this.clearSelection();
      this.render();
    });
    button(toolsMenu, t('Novidades'), () => this.plugin.showNews());
    button(toolsMenu, t('Desfazer'), () => this.undo());
    button(toolsMenu, t('Verificar integridade'), () => this.checkIntegrity());
    button(toolsMenu, t('Detectar duplicatas'), () => this.findDuplicates());
    if (this.showTrash) {
      const trashBar = this.root.createDiv('ail-trash-banner');
      trashBar.createSpan({ text: t('Lixeira · os arquivos originais estão preservados') });
      button(trashBar, t('Voltar à biblioteca'), () => {
        this.showTrash = false;
        this.clearSelection();
        this.render();
      });
    }
    this.selectionBar = this.root.createDiv('ail-selection-bar');
    const body = this.root.createDiv('ail-body');
    this.grid = body.createDiv('ail-grid');
    this.grid.onclick = (e) => {
      if (!e.target.closest('.ail-card')) this.clearSelection();
    };
    this.applySize();
    this.renderGrid();
    if (this.selectedId) this.showDetail(false);
    this.marqueeCleanup = Selection.install(this.grid, {
      getIds: () => this.selectedIds,
      change: (ids) => {
        this.selectedIds = ids;
        this.updateSelectionCards();
      },
      finish: (ids) => {
        this.selectedIds = ids;
        this.selectedId = [...ids].at(-1) || null;
        this.selectionAnchor = this.selectedId;
        this.paintSelectionBar();
        if (this.selectedId) this.showDetail().catch((error) => new Notice(error.message));
        else this.clearSelection(true);
      },
    });
  }

  applySize() {
    this.root.style.setProperty('--ail-size', this.catalogData.display.thumbnailSize + 'px');
    this.layoutMosaic();
  }

  layoutMosaic() {
    if (this.catalogData?.display.viewMode !== 'mosaic' || !this.grid?.clientWidth || !this.mosaicCards)
      return;
    const layout = C.mosaicLayout(
      this.mosaicCards.map((c) => c.item),
      this.grid.clientWidth - 20,
      this.catalogData.display.thumbnailSize,
    );
    layout.forEach((box, index) => {
      const { card, img } = this.mosaicCards[index];
      card.style.width = box.width + 'px';
      img.style.height = box.height + 'px';
    });
  }

  resource(path) {
    const f = this.app.vault.getAbstractFileByPath(path);
    return f ? this.app.vault.getResourcePath(f) : '';
  }

  renderGrid() {
    if (!this.grid) return;
    const scroll = this.grid.scrollTop;
    this.grid.empty();
    const display = this.catalogData.display,
      mode = display.viewMode || 'grid';
    this.grid.setAttribute('data-mode', mode);
    if (this.displayOptions) this.displayOptions.hidden = mode !== 'list';
    this.mosaicCards = [];
    if (this.galleryToggles) this.galleryToggles.hidden = mode === 'list';
    const columns = C.visibleColumns(display);
    if (mode === 'list') {
      const template = ['var(--ail-list-thumb)', ...columns.map((c) => c[2])].join(' ');
      this.grid.style.setProperty('--ail-list-columns', template);
      this.grid.style.setProperty(
        '--ail-list-width',
        `calc(var(--ail-list-thumb) + ${columns.reduce((sum, c) => sum + (parseInt(c[2].replace('minmax(', ''), 10) || 180), 16 + columns.length * 10)}px)`,
      );
      const head = this.grid.createDiv('ail-list-header');
      head.createSpan({ text: t('Imagem') });
      for (const [key, label] of columns) {
        const active = display.sort?.key === key;
        const cell = button(
          head,
          t(label) + (active ? (display.sort.direction === 'desc' ? ' ↓' : ' ↑') : ''),
          async () => {
            display.sort = { key, direction: active && display.sort.direction === 'asc' ? 'desc' : 'asc' };
            await this.persist();
            this.renderGrid();
          },
        );
        cell.setAttribute('aria-label', t('Ordenar por ') + t(label));
        cell.setAttribute('title', t('Ordenar por ') + t(label));
      }
    }
    const items = this.visibleItems();
    this.paintSelectionBar();
    for (const item of items) {
      const card = this.grid.createEl('button', { cls: 'ail-card' });
      card.setAttribute('data-item-id', item.id);
      const img = card.createEl('img', {
        attr: { src: this.resource(item.thumbnail || item.file), loading: 'lazy', alt: item.name },
      });
      card.setAttribute('aria-pressed', String(this.selectedIds.has(item.id)));
      card.createSpan({
        cls: 'ail-card-check',
        text: this.selectedIds.has(item.id) ? '✓' : '',
        attr: { 'aria-hidden': 'true' },
      });
      img.onerror = () => {
        img.removeAttribute('src');
        img.alt = t('Arquivo indisponível: ') + item.file;
      };
      if (mode === 'list') {
        for (const [key] of columns) {
          let text = '';
          switch (key) {
            case 'type':
              text = item.file.split('.').pop().toUpperCase();
              break;
            case 'dimensions':
              text = `${item.width} × ${item.height}`;
              break;
            case 'size':
              text = Math.round(item.size / 1024) + ' kB';
              break;
            case 'stars':
              text = '★'.repeat(item.stars || 0);
              break;
            case 'importedAt':
              text = new Date(item.importedAt).toLocaleDateString(I18N.locale());
              break;
            case 'tags':
              text = item.tags.join(', ');
              break;
            case 'source':
              text = item.source?.pageUrl || item.source?.imageUrl || '';
              break;
            default:
              text = item[key] || '';
          }
          card.createSpan({ cls: 'ail-list-cell ail-list-' + key, text, attr: { title: text } });
        }
      } else {
        const metadata = card.createDiv('ail-card-meta');
        if (display.name)
          metadata.createDiv({ cls: 'ail-card-name', text: item.name, attr: { title: item.name } });
        if (display.tags) {
          const tags = metadata.createDiv('ail-card-tags');
          for (const tag of item.tags) tags.createSpan({ cls: 'ail-card-tag', text: tag });
        }
        if (display.note)
          metadata.createDiv({
            cls: 'ail-card-note',
            text: item.note || '',
            attr: { title: item.note || '' },
          });
      }
      if (mode === 'mosaic') this.mosaicCards.push({ item, card, img });
      if (this.selectedIds.has(item.id)) card.addClass('is-selected');
      card.onclick = (e) => this.selectItem(item, e, card);
      card.ondblclick = (e) => {
        e.preventDefault();
        this.selectedIds.add(item.id);
        this.selectedId = item.id;
        this.updateSelectionCards();
        this.paintSelectionBar();
        this.showDetail(false).catch((error) => new Notice(error.message));
        this.zoomImage(item);
      };
      card.oncontextmenu = (e) => {
        e.preventDefault();
        if (!this.selectedIds.has(item.id)) this.selectItem(item, {}, card);
        this.contextMenu(e, item);
      };
      card.draggable = true;
      card.ondragstart = (e) => e.dataTransfer.setData('text/plain', `![[${item.file}]]`);
    }
    this.layoutMosaic();
    this.grid.scrollTop = scroll;
  }

  async showDetail(reveal = true) {
    if (!this.catalogData) return;
    const inspector = await this.plugin.inspector(reveal, this);
    if (!inspector) return;
    this.plugin.inspectorOwner = this;
    inspector.libraryOwner = this;
    this.detail = inspector.contentEl;
    const panel = await this.plugin.actionsPanel(this, reveal);
    this.actionsEl = panel?.contentEl;
    this.renderDetail();
  }

  clearSelection(preserveCards = false) {
    this.selectedId = null;
    this.selectedIds.clear();
    this.plugin.clearActions(this).catch((e) => new Notice(e.message));
    if (this.plugin.inspectorOwner === this) {
      this.detail?.empty();
      this.detail?.createEl('p', { text: t('Selecione uma imagem na biblioteca.') });
      this.plugin.inspectorOwner = null;
    }
    if (preserveCards) {
      this.updateSelectionCards();
      this.paintSelectionBar();
    } else this.renderGrid();
  }

  visibleItems() {
    return C.sortItems(
      C.filterItems(
        this.catalogData.items.filter((i) => !!i.trashed === this.showTrash),
        this.query,
      ),
      this.catalogData.display.sort,
    );
  }

  selectedItems() {
    return this.catalogData.items.filter((i) => this.selectedIds.has(i.id));
  }

  selectItem(item, event = {}, card) {
    if (event.detail > 1) return;
    this.selectedIds = O.selectIds(this.selectedIds, item.id, this.visibleItems(), {
      toggle: !!(event.ctrlKey || event.metaKey),
      range: event.shiftKey,
      anchor: this.selectionAnchor,
    });
    if (!event.shiftKey) this.selectionAnchor = item.id;
    this.selectedId = this.selectedIds.has(item.id) ? item.id : [...this.selectedIds].at(-1) || null;
    // Keep cards alive between clicks so native double-click detection works.
    this.updateSelectionCards();
    if (card) card.toggleClass?.('is-selected', this.selectedIds.has(item.id));
    this.paintSelectionBar();
    if (this.selectedId) this.showDetail().catch((error) => new Notice(error.message));
    else this.clearSelection(true);
  }

  updateSelectionCards() {
    for (const el of this.grid?.children || []) {
      const selected = this.selectedIds.has(el.dataset?.itemId);
      el.toggleClass?.('is-selected', selected);
      if (el.dataset?.itemId) {
        el.setAttribute('aria-pressed', String(selected));
        const check = el.querySelector?.('.ail-card-check');
        if (check) check.textContent = selected ? '✓' : '';
      }
    }
  }

  paintSelectionBar() {
    if (!this.selectionBar) return;
    this.selectionBar.empty();
    const count = this.selectedItems().length;
    this.selectionBar.hidden = !count;
    if (!count) return;
    this.selectionBar.createSpan({ text: count + t(' selecionada(s)') });
    button(this.selectionBar, this.query.trim() ? t('Selecionar resultados') : t('Selecionar todas'), () => {
      this.selectedIds = new Set(this.visibleItems().map((i) => i.id));
      this.renderGrid();
    });
    if (!count) return;
    button(this.selectionBar, t('Limpar seleção'), () => this.clearSelection());
    const form = this.selectionBar.createDiv('ail-batch-tags');
    const input = form.createEl('input', {
      type: 'text',
      attr: {
        placeholder: t('Tag para as selecionadas…'),
        'aria-label': t('Adicionar tags às imagens selecionadas'),
      },
    });
    input.value = this.batchTagDraft;
    const id = 'ail-batch-tags-' + randomUUID(),
      suggestions = form.createEl('datalist', { attr: { id } });
    for (const tag of [...new Set(this.catalogData.items.flatMap((i) => i.tags))].sort((a, b) =>
      a.localeCompare(b, I18N.locale()),
    ))
      suggestions.createEl('option', { value: tag });
    input.setAttribute('list', id);
    const apply = form.createEl('button', { type: 'button', text: t('Aplicar tags') });
    apply.disabled = this.batchTagsBusy;
    input.oninput = () => {
      this.batchTagDraft = input.value;
    };
    const submit = async () => {
      if (this.batchTagsBusy) return;
      const text = input.value.trim();
      if (!C.tags(text).length) {
        input.focus();
        return;
      }
      this.batchTagsBusy = true;
      apply.disabled = true;
      try {
        if (await this.applyBatchTags(text)) new Notice(t('Tags aplicadas às imagens selecionadas.'));
      } catch (error) {
        new Notice(error.message);
      } finally {
        this.batchTagsBusy = false;
        apply.disabled = false;
        const current = this.selectionBar.querySelector?.('.ail-batch-tags button');
        if (current) current.disabled = false;
      }
    };
    apply.onclick = submit;
    input.onkeydown = (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        submit();
      }
    };
    button(this.selectionBar, t('Mover'), () => this.moveSelection());
    button(this.selectionBar, t('Prancha'), () => this.createBoard(this.selectedItems()));
    button(this.selectionBar, t('Exportar'), () => this.exportSelection());
    button(this.selectionBar, this.showTrash ? t('Restaurar') : t('Lixeira'), () => this.trashSelection());
  }

  async reloadCatalog() {
    const text = await this.app.vault.read(this.file);
    this.catalogData = C.parseCatalog(text);
    this.data = text;
    this.lastSavedData = text;
    this.renderGrid();
  }

  async undo() {
    const entry = await this.plugin.operations.undo();
    await this.reloadCatalog();
    this.clearSelection();
    new Notice(t('Desfeito: ') + t(entry.label));
  }

  async applyBatchTags(text, remove = false, ids = [...this.selectedIds]) {
    if (!ids.length || !C.tags(text).length) return false;
    await this.plugin.operations.tags(this.file.path, ids, text, remove);
    this.batchTagDraft = '';
    await this.reloadCatalog();
    await this.plugin.noteSync?.syncCatalog(this.file.path);
    if (this.selectedId) await this.showDetail(false);
    return true;
  }

  batchTags(remove = false) {
    const ids = [...this.selectedIds];
    new InputModal(
      this.app,
      remove ? t('Remover tags (separadas por vírgula)') : t('Adicionar tags (separadas por vírgula)'),
      (text) => this.applyBatchTags(text, remove, ids),
    ).open();
  }

  async trashSelection() {
    const ids = [...this.selectedIds];
    if (!ids.length) return;
    await this.plugin.operations.trash(this.file.path, ids, this.showTrash);
    await this.reloadCatalog();
    this.clearSelection();
    new Notice(
      this.showTrash ? t('Imagens restauradas') : t('Imagens na lixeira. Os arquivos foram preservados.'),
    );
  }

  moveSelection() {
    const ids = [...this.selectedIds],
      source = this.file.path;
    const files = this.app.vault.getFiles().filter((f) => f.extension === 'imagelib' && f.path !== source);
    if (!files.length) {
      new Notice(t('Crie outra biblioteca antes de mover imagens.'));
      return;
    }
    new FilePicker(
      this.app,
      files,
      async (target) => {
        await this.plugin.operations.move(source, target.path, ids);
        await this.reloadCatalog();
        this.clearSelection();
        new Notice(t('Registros movidos; caminhos e vínculos preservados.'));
      },
      t('Mover para biblioteca'),
    ).open();
  }
}
Object.assign(
  LibraryView.prototype,
  require('./inspector'),
  require('./image-tools'),
  require('./detail'),
  require('./zoom'),
  require('./maintenance'),
  require('./importer'),
);

module.exports = { LibraryView };
