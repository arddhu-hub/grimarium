// AGPL-3.0-only. Original code by OpenAI Codex; modified and moved to this module by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
// The .imagelib document view: gallery, selection and batch actions.
const { randomUUID } = require('node:crypto');
const { TextFileView, setIcon } = require('obsidian');
const C = require('./catalog');
const D = require('./drop');
const I18N = require('./i18n');
const O = require('./operations');
const Selection = require('./selection');
const { ICON, TYPE, t, Notice, button } = require('./host');
const { FilePicker, InputModal } = require('./modals');

const CARD_DRAG = D.CARD_DRAG;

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
    // Obsidian saves this on close. An unreadable catalog must go back exactly as it came.
    return this.catalogData
      ? JSON.stringify(this.catalogData, null, 2)
      : (this.rawText ?? this.lastSavedData ?? '');
  }

  setViewData(text, clear = true) {
    const display = JSON.stringify(this.catalogData?.display);
    this.rawText = text;
    try {
      this.catalogData = C.parseCatalog(text);
      this.error = null;
    } catch (e) {
      this.error = e.message;
      this.catalogData = null;
    }
    if (!this.root) return;
    if (!clear && this.grid && display === JSON.stringify(this.catalogData?.display)) {
      this.renderGrid();
      this.refreshDetail();
    } else this.render();
  }

  // Adopts a catalog text that is already on disk.
  applyCatalog(text) {
    this.catalogData = C.parseCatalog(text);
    this.rawText = text;
    this.data = text;
    this.lastSavedData = text;
    if (!this.root) return;
    this.renderGrid();
    this.refreshDetail();
  }

  clear() {
    this.catalogData = null;
    this.grid = null;
    this.root?.empty();
  }

  async onUnloadFile(file) {
    // Leaving a field normally saves it; do so while this catalog is still the open one.
    const active = this.detail?.ownerDocument?.activeElement;
    if (active && this.plugin.inspectorOwner === this && this.detail.contains(active)) active.blur();
    await this.pendingSave;
    await super.onUnloadFile?.(file);
    this.selectedId = null;
    this.selectedIds = new Set();
    this.selectionAnchor = null;
    this.query = '';
    this.showTrash = false;
    this.catalogData = null;
    this.rawText = null;
    this.grid = null;
    await this.plugin.releasePanels(this, true);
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

    // The first click can move the gallery (selection bar, inspector), so the second one may land on a
    // neighbour. Both clicks belong to the card that received the first.
    this.registerDomEvent(
      this.root,
      'click',
      (e) => {
        if (e.detail > 1) {
          if (this.clickedId) {
            e.preventDefault();
            e.stopImmediatePropagation();
          }
        } else this.clickedId = e.target.closest?.('.ail-card')?.getAttribute('data-item-id') || null;
      },
      true,
    );
    this.registerDomEvent(
      this.root,
      'dblclick',
      (e) => {
        if (!this.clickedId) return;
        e.preventDefault();
        this.openCard(this.clickedId);
      },
      true,
    );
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
        if (!D.isCard(e.dataTransfer)) this.receive(e.dataTransfer);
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

  isVisible() {
    return !!this.catalogData && !!this.containerEl?.isShown?.();
  }

  itemById(id) {
    return this.catalogData?.items.find((i) => i.id === id);
  }

  async saveDisplay(patch) {
    if (!this.file || !this.catalogData) throw Error(t('Catálogo fechado antes da gravação'));
    Object.assign(this.catalogData.display, patch);
    this.renderGrid();
    await this.plugin.operations.display(this.file.path, patch);
  }

  updateItem(id, patch) {
    const saving = this.saveItem(id, patch);
    this.pendingSave = saving.catch(() => {});
    return saving;
  }

  async saveItem(id, patch) {
    if (!this.itemById(id)) throw Error(t('Imagem não disponível neste catálogo'));
    const path = this.file.path;
    await this.plugin.operations.patch(path, [id], patch);
    await this.plugin.noteSync?.syncCatalog(path, [id]);
  }

  render() {
    this.marqueeCleanup?.();
    this.root.empty();
    this.gridLayout = null;
    this.barLayout = null;
    if (!this.catalogData) {
      this.grid = null;
      this.selectionBar = null;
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
        await this.saveDisplay({ viewMode: mode });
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
    slider.onchange = () => this.setDisplay({ thumbnailSize: Number(slider.value) });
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
      c.onchange = () => this.setDisplay({ [key]: c.checked });
    }
    panel.createDiv({ cls: 'ail-menu-heading', text: t('Colunas da lista') });
    for (const [key, label] of C.columns) {
      const l = panel.createEl('label');
      const c = l.createEl('input', { type: 'checkbox' });
      c.checked = C.visibleColumns(this.catalogData.display).some((v) => v[0] === key);
      l.appendText(t(label));
      c.onchange = () => {
        const chosen = C.visibleColumns(this.catalogData.display).map((v) => v[0]);
        this.setDisplay({ listColumns: c.checked ? [...chosen, key] : chosen.filter((v) => v !== key) });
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
      if (!e.target.closest('.ail-card,.ail-list-header')) this.clearSelection();
    };
    this.applySize();
    this.renderGrid();
    if (this.selectedId) this.showDetail(false).catch((e) => new Notice(e.message));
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
        else this.clearSelection();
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

  setDisplay(patch) {
    return this.saveDisplay(patch).catch((e) => new Notice(e.message));
  }

  resource(path) {
    const f = this.app.vault.getAbstractFileByPath(path);
    return f ? this.app.vault.getResourcePath(f) : '';
  }

  // Cards are kept and updated in place: focus, scroll and a pending double-click survive every save.
  renderGrid() {
    if (!this.grid || !this.catalogData) return;
    const display = this.catalogData.display,
      mode = display.viewMode || 'grid',
      columns = C.visibleColumns(display),
      scroll = this.grid.scrollTop;
    const layout = JSON.stringify([mode, display.name, display.tags, display.note, columns, display.sort]);
    if (layout !== this.gridLayout) {
      this.gridLayout = layout;
      this.grid.empty();
      this.cards = new Map();
      this.grid.setAttribute('data-mode', mode);
      if (this.displayOptions) this.displayOptions.hidden = mode !== 'list';
      if (this.galleryToggles) this.galleryToggles.hidden = mode === 'list';
      this.gridHeader = mode === 'list' ? this.renderListHeader(columns, display) : null;
    }
    const items = this.visibleItems(),
      wanted = new Set(items.map((i) => i.id));
    for (const [id, entry] of this.cards)
      if (!wanted.has(id)) {
        entry.card.remove();
        this.cards.delete(id);
      }
    let next = this.gridHeader ? this.gridHeader.nextSibling : this.grid.firstChild;
    for (const item of items) {
      let entry = this.cards.get(item.id);
      if (!entry) this.cards.set(item.id, (entry = this.createCard(item.id)));
      this.fillCard(entry, item, mode, columns, display);
      if (entry.card === next) next = next.nextSibling;
      else this.grid.insertBefore(entry.card, next);
    }
    this.mosaicCards = mode === 'mosaic' ? items.map((i) => this.cards.get(i.id)) : [];
    this.updateSelectionCards();
    this.paintSelectionBar();
    this.layoutMosaic();
    this.grid.scrollTop = scroll;
  }

  renderListHeader(columns, display) {
    const template = ['var(--ail-list-thumb)', ...columns.map((c) => c[2])].join(' ');
    this.grid.style.setProperty('--ail-list-columns', template);
    const width = columns.reduce(
      (sum, c) => sum + (parseInt(c[2].replace('minmax(', ''), 10) || 180),
      16 + columns.length * 10,
    );
    this.grid.style.setProperty('--ail-list-width', `calc(var(--ail-list-thumb) + ${width}px)`);
    const head = this.grid.createDiv('ail-list-header');
    head.createSpan({ text: t('Imagem') });
    for (const [key, label] of columns) {
      const active = display.sort?.key === key,
        descending = active && display.sort.direction === 'desc';
      const cell = button(head, t(label) + (active ? (descending ? ' ↓' : ' ↑') : ''), () =>
        this.saveDisplay({ sort: { key, direction: active && !descending ? 'desc' : 'asc' } }),
      );
      cell.setAttribute('aria-label', t('Ordenar por ') + t(label));
      cell.setAttribute('title', t('Ordenar por ') + t(label));
    }
    return head;
  }

  createCard(id) {
    const card = this.grid.createEl('button', { cls: 'ail-card' });
    card.setAttribute('data-item-id', id);
    const img = card.createEl('img', { attr: { loading: 'lazy' } });
    // Obsidian turns a dragged <img> into an embed of its own source, here the thumbnail.
    img.draggable = false;
    card.draggable = true;
    const entry = { card, img, item: null, signature: null };
    entry.check = card.createSpan({ cls: 'ail-card-check', attr: { 'aria-hidden': 'true' } });
    img.onerror = () => {
      img.removeAttribute('src');
      img.alt = t('Arquivo indisponível: ') + entry.item.file;
    };
    card.onclick = (e) => this.selectItem(entry.item, e);
    card.oncontextmenu = (e) => {
      e.preventDefault();
      if (!this.selectedIds.has(id)) this.selectItem(entry.item);
      this.contextMenu(e, entry.item);
    };
    card.ondragstart = (e) => {
      e.dataTransfer.setData('text/plain', C.embed(entry.item.file));
      e.dataTransfer.setData(CARD_DRAG, id);
    };
    return entry;
  }

  fillCard(entry, item, mode, columns, display) {
    entry.item = item;
    const src = this.resource(item.thumbnail || item.file),
      cells = mode === 'list' ? columns.map(([key]) => [key, this.cellText(item, key)]) : null;
    const signature = JSON.stringify([src, item.name, cells || [item.tags, item.note]]);
    if (signature === entry.signature) return;
    entry.signature = signature;
    const { card, img } = entry;
    if (entry.src !== src) {
      entry.src = src;
      img.setAttribute('src', src);
    }
    img.alt = item.name;
    for (const old of [...card.children].slice(2)) old.remove();
    if (cells) {
      for (const [key, text] of cells)
        card.createSpan({ cls: 'ail-list-cell ail-list-' + key, text, attr: { title: text } });
      return;
    }
    const metadata = card.createDiv('ail-card-meta');
    if (display.name)
      metadata.createDiv({ cls: 'ail-card-name', text: item.name, attr: { title: item.name } });
    if (display.tags) {
      const tags = metadata.createDiv('ail-card-tags');
      for (const tag of item.tags) tags.createSpan({ cls: 'ail-card-tag', text: tag });
    }
    if (display.note)
      metadata.createDiv({ cls: 'ail-card-note', text: item.note || '', attr: { title: item.note || '' } });
  }

  cellText(item, key) {
    switch (key) {
      case 'type':
        return item.file.split('.').pop().toUpperCase();
      case 'dimensions':
        return `${item.width} × ${item.height}`;
      case 'size':
        return Math.round(item.size / 1024) + ' kB';
      case 'stars':
        return '★'.repeat(item.stars || 0);
      case 'importedAt':
        return new Date(item.importedAt).toLocaleDateString(I18N.locale());
      case 'tags':
        return item.tags.join(', ');
      case 'source':
        return item.source?.pageUrl || item.source?.imageUrl || '';
      default:
        return item[key] || '';
    }
  }

  openCard(id) {
    const item = this.itemById(id);
    if (!item) return;
    this.selectedIds.add(id);
    this.selectedId = id;
    this.updateSelectionCards();
    this.paintSelectionBar();
    this.showDetail(false).catch((error) => new Notice(error.message));
    this.zoomImage(item);
  }

  async showDetail(reveal = true) {
    if (!this.catalogData) return;
    const inspector = await this.plugin.inspector(reveal, this);
    if (!inspector) return;
    const panel = await this.plugin.actionsPanel(this, reveal);
    if (!this.catalogData) return;
    if (this.plugin.inspectorOwner !== this || this.detail !== inspector.contentEl) this.detailId = null;
    this.plugin.inspectorOwner = this;
    inspector.libraryOwner = this;
    this.detail = inspector.contentEl;
    if (this.actionsEl !== panel?.contentEl) this.detailId = null;
    this.actionsEl = panel?.contentEl;
    if (this.detailId && this.detailId === this.selectedId) this.refreshDetail();
    else this.renderDetail();
  }

  clearSelection(leaving = false) {
    this.selectedId = null;
    this.selectedIds = new Set();
    this.plugin.releasePanels(this, leaving).catch((e) => new Notice(e.message));
    this.updateSelectionCards();
    this.paintSelectionBar();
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

  selectItem(item, event = {}) {
    if (event.detail > 1) return;
    this.selectedIds = O.selectIds(this.selectedIds, item.id, this.visibleItems(), {
      toggle: !!(event.ctrlKey || event.metaKey),
      range: event.shiftKey,
      anchor: this.selectionAnchor,
    });
    if (!event.shiftKey) this.selectionAnchor = item.id;
    this.selectedId = this.selectedIds.has(item.id) ? item.id : [...this.selectedIds].at(-1) || null;
    this.updateSelectionCards();
    this.paintSelectionBar();
    if (this.selectedId) this.showDetail().catch((error) => new Notice(error.message));
    else this.clearSelection();
  }

  updateSelectionCards() {
    for (const [id, entry] of this.cards || []) {
      const selected = this.selectedIds.has(id);
      if (entry.selected === selected) continue;
      entry.selected = selected;
      entry.card.toggleClass('is-selected', selected);
      entry.card.setAttribute('aria-pressed', String(selected));
      entry.check.textContent = selected ? '✓' : '';
    }
  }

  // Rebuilt only when its buttons change, so typing a tag is not interrupted by a save.
  paintSelectionBar() {
    if (!this.selectionBar) return;
    const selected = this.selectedItems(),
      filtered = !!this.query.trim();
    this.selectionBar.hidden = !selected.length;
    const layout = JSON.stringify([this.showTrash, filtered]);
    if (!selected.length) {
      this.barLayout = null;
      this.selectionBar.empty();
      return;
    }
    if (layout !== this.barLayout) {
      this.barLayout = layout;
      this.buildSelectionBar(filtered);
    }
    const outside = selected.filter((i) => !this.cards.has(i.id)).length;
    this.selectionCount.textContent =
      selected.length + t(' selecionada(s)') + (outside ? ' · ' + outside + t(' fora do filtro') : '');
    const known = [...new Set(this.catalogData.items.flatMap((i) => i.tags))].sort((a, b) =>
      a.localeCompare(b, I18N.locale()),
    );
    if (known.join('\n') !== this.suggestedTags) {
      this.suggestedTags = known.join('\n');
      this.tagSuggestions.empty();
      for (const tag of known) this.tagSuggestions.createEl('option', { value: tag });
    }
  }

  buildSelectionBar(filtered) {
    const bar = this.selectionBar;
    bar.empty();
    this.selectionCount = bar.createSpan({ text: '' });
    button(bar, filtered ? t('Selecionar resultados') : t('Selecionar todas'), () => {
      this.selectedIds = new Set(this.visibleItems().map((i) => i.id));
      this.updateSelectionCards();
      this.paintSelectionBar();
    });
    button(bar, t('Limpar seleção'), () => this.clearSelection());
    const form = bar.createDiv('ail-batch-tags');
    const input = form.createEl('input', {
      type: 'text',
      attr: {
        placeholder: t('Tag para as selecionadas…'),
        'aria-label': t('Adicionar tags às imagens selecionadas'),
      },
    });
    input.value = this.batchTagDraft;
    const id = 'ail-batch-tags-' + randomUUID();
    this.tagSuggestions = form.createEl('datalist', { attr: { id } });
    this.suggestedTags = null;
    input.setAttribute('list', id);
    const apply = form.createEl('button', { type: 'button', text: t('Aplicar tags') });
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
        if (await this.applyBatchTags(text)) {
          if (input.value.trim() === text) input.value = '';
          this.batchTagDraft = input.value;
          new Notice(t('Tags aplicadas às imagens selecionadas.'));
        }
      } catch (error) {
        new Notice(error.message);
      } finally {
        this.batchTagsBusy = false;
        apply.disabled = false;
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
    button(bar, t('Mover'), () => this.moveSelection());
    button(bar, t('Prancha'), () => this.createBoard(this.selectedItems()));
    button(bar, t('Exportar'), () => this.exportSelection());
    button(bar, this.showTrash ? t('Restaurar') : t('Lixeira'), () => this.trashSelection());
  }

  async undo() {
    const entry = await this.plugin.operations.undo();
    this.clearSelection();
    new Notice(t('Desfeito: ') + t(entry.label));
  }

  async applyBatchTags(text, remove = false, ids = [...this.selectedIds]) {
    if (!ids.length || !C.tags(text).length) return false;
    const path = this.file.path;
    await this.plugin.operations.tags(path, ids, text, remove);
    await this.plugin.noteSync?.syncCatalog(path, ids);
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
