// AGPL-3.0-only. Original code by OpenAI Codex under direction of Arddhu; split into modules in 1.4.3.
// Inspector panel and image actions; mixed into LibraryView.
const { randomUUID } = require('node:crypto');
const { Menu, setIcon } = require('obsidian');
const C = require('./catalog');
const Desktop = require('./desktop');
const I18N = require('./i18n');
const { t, Notice, button } = require('./host');
const { NotePicker } = require('./modals');

module.exports = {
  renderDetail() {
    this.detail.empty();
    this.detail.addClass('ail-inspector');
    const item = this.catalogData.items.find((i) => i.id === this.selectedId);
    if (!item) {
      this.detail.createEl('p', { text: t('Selecione uma imagem na biblioteca.') });
      return;
    }
    const section = (title) => {
      const el = this.detail.createDiv('ail-section');
      if (title) el.createDiv({ cls: 'ail-section-title', text: t(title) });
      return el;
    };
    const save = (patch) => this.updateItem(item.id, patch).catch((e) => new Notice(e.message));
    const preview = this.detail.createDiv('ail-top-preview');
    const previewImage = preview.createEl('img', {
      cls: 'ail-preview',
      attr: {
        src: this.resource(item.file),
        alt: item.name,
        tabindex: '0',
        role: 'button',
        'aria-label': t('Abrir imagem'),
      },
    });
    previewImage.onclick = () => this.zoomImage(item);
    previewImage.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') this.zoomImage(item);
    };
    const header = section();
    const name = header.createEl('input', {
      cls: 'ail-item-name',
      attr: { 'aria-label': t('Nome da imagem'), title: t('Editar nome') },
    });
    name.value = item.name;
    name.onchange = () => save({ name: name.value });
    const stars = header.createDiv('ail-stars');
    const paintStars = () => {
      stars.empty();
      for (let n = 1; n <= 5; n++) {
        const b = button(stars, n <= (item.stars || 0) ? '★' : '☆', async () => {
          await save({ stars: this.catalogData.items.find((i) => i.id === item.id).stars === n ? 0 : n });
          item.stars = this.catalogData.items.find((i) => i.id === item.id).stars;
          paintStars();
        });
        b.setAttribute('aria-label', n + t(' estrelas'));
      }
    };
    paintStars();

    const paletteSection = section(t('Paleta'));
    const palette = paletteSection.createDiv('ail-palette');
    const paintPalette = (colors) => {
      palette.empty();
      for (const hex of colors) {
        const swatch = palette.createEl('button', {
          attr: { title: hex, 'aria-label': t('Copiar cor ') + hex },
        });
        swatch.style.backgroundColor = hex;
        swatch.onclick = () =>
          navigator.clipboard
            .writeText(hex)
            .then(() => new Notice(t('Cor copiada: ') + hex))
            .catch((e) => new Notice(e.message));
      }
    };
    if (item.palette?.length) paintPalette(item.palette);
    else {
      paletteSection.createDiv({ cls: 'ail-muted', text: t('Paleta ainda não calculada.') });
      button(paletteSection, t('Extrair cores'), async () => {
        const colors = await this.extractPalette(item);
        await save({ palette: colors });
        this.showDetail(false);
      });
    }
    const tagsSection = section('Tags');
    const chips = tagsSection.createDiv('ail-tags');
    const tagInput = tagsSection.createEl('input', {
      attr: { placeholder: t('Adicionar tag…'), 'aria-label': t('Adicionar tag') },
    });
    const id = 'ail-tags-' + randomUUID();
    const dl = tagsSection.createEl('datalist', { attr: { id } });
    for (const t of new Set(this.catalogData.items.flatMap((i) => i.tags)))
      dl.createEl('option', { value: t });
    tagInput.setAttribute('list', id);
    const current = () => this.catalogData?.items.find((i) => i.id === item.id);
    const paint = () => {
      chips.empty();
      for (const tag of current()?.tags || []) {
        const chip = chips.createEl('span', { cls: 'ail-tag', text: tag });
        const remove = button(chip, '×', async () => {
          await this.updateItem(item.id, { tags: current().tags.filter((t) => t !== tag) });
          paint();
        });
        remove.setAttribute('aria-label', t('Remover tag ') + tag);
      }
    };
    const commitTags = async () => {
      const text = tagInput.value.trim();
      if (!text) return;
      tagInput.value = '';
      try {
        await this.updateItem(item.id, { tags: C.tags([...(current()?.tags || []), text].join(',')) });
        paint();
      } catch (error) {
        tagInput.value = text;
        new Notice(error.message);
      }
    };
    tagInput.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        commitTags();
      }
    };
    tagInput.onchange = commitTags;
    tagInput.onblur = commitTags;
    paint();
    const noteSection = section(t('Anotação'));
    const note = noteSection.createEl('textarea', {
      attr: { placeholder: t('Por que você salvou esta imagem?'), 'aria-label': t('Anotação') },
    });
    note.value = item.note || '';
    note.onchange = () => save({ note: note.value });
    const attached = section(t('Nota da imagem'));
    if (item.attachedNote) {
      button(attached, t('Abrir nota'), () => this.imageNote(item));
      if (item.attachedNote.conflict) {
        attached.createDiv({
          cls: 'ail-sync-warning',
          text: t('Anotação ou tags têm um conflito. Os dois lados foram preservados.'),
        });
        button(attached, t('Resolver conflito'), () => this.resolveNote(item));
      } else
        attached.createDiv({
          cls: 'ail-muted',
          text: t('Anotação e tags sincronizadas com a nota. Outros textos permanecem livres.'),
        });
    } else
      attached.createDiv({
        cls: 'ail-muted',
        text: t('Crie uma nota opcional para desenvolver esta referência.'),
      });
    const info = section(t('Informações'));
    const list = info.createEl('dl', { cls: 'ail-info' });
    const row = (key, value) => {
      list.createEl('dt', { text: t(key) });
      list.createEl('dd', { text: value });
    };
    row(t('Dimensões'), `${item.width || '?'} × ${item.height || '?'}`);
    row(
      t('Formato'),
      `${item.file.split('.').pop().toUpperCase()} · ${Math.round((item.size || 0) / 1024)} kB`,
    );
    row(
      t('Adicionada'),
      new Date(item.importedAt).toLocaleDateString(I18N.locale(), {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    );
    let origin = item.source?.pageUrl || item.source?.imageUrl || '';
    try {
      origin = new URL(origin).hostname;
    } catch {}
    row(t('Origem'), origin || t('Não informada'));
    const sources = info.createEl('details', { cls: 'ail-source-editor' });
    sources.createEl('summary', { text: t('Editar origem') });
    const fields = {};
    for (const [key, label] of [
      ['pageUrl', t('Página / pin de origem')],
      ['imageUrl', t('URL do arquivo de imagem')],
    ]) {
      sources.createEl('label', { text: label });
      const f = sources.createEl('input');
      f.value = item.source?.[key] || '';
      fields[key] = f;
      f.onchange = () => save({ source: { pageUrl: fields.pageUrl.value, imageUrl: fields.imageUrl.value } });
    }
    if (item.versions?.length) {
      const versions = section(t('Versões'));
      for (const version of item.versions) {
        const b = button(
          versions,
          (item.activeVersion === version.id ? '✓ ' : '') + version.label,
          async () => {
            await this.plugin.operations.activate(this.file.path, item.id, version.id);
            await this.reloadCatalog();
            this.showDetail(false);
          },
        );
        b.title = version.file;
      }
    }
    const actionHost = this.actionsEl || this.detail;
    if (this.actionsEl) this.actionsEl.empty();
    const actions = actionHost.createDiv('ail-actions');
    for (const [label, icon, fn] of this.imageActions(item)) {
      const compact = new Map([
        [t('Mostrar na pasta'), t('Mostrar pasta')],
        [t('Girar à esquerda'), t('Girar esq.')],
        [t('Girar à direita'), t('Girar dir.')],
      ]);
      const b = button(actions, compact.get(label) || label, fn);
      b.setAttribute('title', label);
      const span = b.createSpan({ cls: 'ail-action-icon' });
      setIcon(span, icon);
      b.prepend(span);
    }
    if (item.links.length) {
      const links = section(t('Notas conectadas'));
      for (const link of item.links)
        button(links, link, () => this.app.workspace.openLinkText(link, this.file.path));
    }
  },

  imageActions(item) {
    const current = () => this.catalogData.items.find((i) => i.id === item.id) || item;
    return [
      [
        t('Copiar origem'),
        'link-2',
        async () => {
          const source = current().source || {},
            url = source.pageUrl || source.imageUrl;
          if (!url) throw Error(t('Esta imagem não tem origem informada'));
          await this.clipboard().writeText(url);
          new Notice(t('Origem copiada'));
        },
      ],
      [t('Ver imagem'), 'external-link', () => this.openImageTab(current())],
      [
        t('Conectar'),
        'link',
        () =>
          new NotePicker(this.app, async (f) => {
            const links = [...new Set([...current().links, f.path])];
            await this.updateItem(item.id, { links });
            this.showDetail(false);
          }).open(),
      ],
      [t('Inserir'), 'clipboard-copy', () => this.copyImageEmbed(current())],
      [t('Criar Canvas'), 'layout-dashboard', () => this.createBoard([current()])],
      [t('Abrir imagem'), 'zoom-in', () => this.zoomImage(current())],
      [t('Mostrar na pasta'), 'folder-open', () => Desktop.reveal(this.app.vault, current().file)],
      [t('Copiar imagem'), 'copy', () => this.copyNativeImage(current())],
      [t('Girar à esquerda'), 'rotate-ccw', () => this.rotateImage(current(), -1)],
      [t('Girar à direita'), 'rotate-cw', () => this.rotateImage(current(), 1)],
      [
        item.attachedNote ? t('Abrir nota') : t('Criar nota'),
        'file-pen-line',
        () => this.imageNote(current()),
      ],
      ['Marcar detalhe', 'scan', () => this.cropImage(current())],
      [t('Nova versão'), 'images', () => this.pickVersion(current())],
      [
        current().trashed ? t('Restaurar') : t('Lixeira'),
        current().trashed ? 'archive-restore' : 'trash-2',
        async () => {
          await this.plugin.operations.trash(this.file.path, [item.id], !!current().trashed);
          await this.reloadCatalog();
          this.clearSelection();
        },
      ],
    ];
  },

  clipboard() {
    return this.detail?.ownerDocument?.defaultView?.navigator?.clipboard || navigator.clipboard;
  },

  contextMenu(event, item) {
    const menu = new Menu();
    for (const [label, icon, fn] of this.imageActions(item))
      menu.addItem((entry) =>
        entry
          .setTitle(label)
          .setIcon(icon)
          .onClick(() =>
            Promise.resolve()
              .then(fn)
              .catch((e) => new Notice(e.message)),
          ),
      );
    menu.addSeparator();
    for (const [label, fn] of [
      [t('Adicionar tags à seleção'), () => this.batchTags()],
      [t('Remover tags da seleção'), () => this.batchTags(true)],
      [t('Mover seleção'), () => this.moveSelection()],
      [t('Exportar seleção'), () => this.exportSelection()],
      [this.showTrash ? t('Restaurar seleção') : t('Enviar seleção à lixeira'), () => this.trashSelection()],
      [t('Desfazer'), () => this.undo()],
    ])
      menu.addItem((entry) =>
        entry.setTitle(label).onClick(() =>
          Promise.resolve()
            .then(fn)
            .catch((e) => new Notice(e.message)),
        ),
      );
    menu.showAtMouseEvent(event);
  },
};
