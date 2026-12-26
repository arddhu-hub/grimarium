// AGPL-3.0-only. Original code by OpenAI Codex; modified and moved to this module by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
// Inspector panel and image actions; mixed into LibraryView.
const { randomUUID } = require('node:crypto');
const { Menu, setIcon } = require('obsidian');
const C = require('./catalog');
const Desktop = require('./desktop');
const I18N = require('./i18n');
const { t, Notice, button } = require('./host');
const { NotePicker } = require('./modals');

module.exports = {
  // Each part repaints itself from the current record. Fields are created once per image and never
  // replaced while in use, so a background synchronization cannot swallow what is being typed.
  renderDetail() {
    const id = this.selectedId,
      host = this.detail,
      current = () => this.itemById(id);
    host.empty();
    host.addClass('ail-inspector');
    this.actionsEl?.empty();
    this.detailParts = [];
    this.detailId = null;
    if (!current()) {
      host.createEl('p', { text: t('Selecione uma imagem na biblioteca.') });
      return;
    }
    this.detailId = id;
    const section = (title, parent = host) => {
      const el = parent.createDiv('ail-section');
      if (title) el.createDiv({ cls: 'ail-section-title', text: t(title) });
      return el;
    };
    // Repaints only when the values it shows have changed.
    const part = (values, paint) => {
      let shown;
      const refresh = () => {
        const item = current(),
          next = item && JSON.stringify(values(item));
        if (!item || next === shown) return;
        shown = next;
        paint(item);
      };
      this.detailParts.push(refresh);
      refresh();
    };
    const save = (patch) =>
      this.updateItem(id, patch).then(
        () => true,
        (e) => {
          new Notice(e.message);
          return false;
        },
      );
    const field = (el, value, commit) => {
      let base = value(current());
      el.value = base;
      el.onchange = async () => {
        const previous = base,
          typed = el.value;
        base = typed;
        if (!(await commit(typed)) && base === typed) base = previous;
      };
      this.detailParts.push(() => {
        const item = current();
        if (!item || el.value !== base) return; // Unsaved typing wins over a repaint.
        base = value(item);
        if (el.value !== base) el.value = base;
      });
    };

    const preview = host.createDiv('ail-top-preview').createEl('img', {
      cls: 'ail-preview',
      attr: { tabindex: '0', role: 'button', 'aria-label': t('Abrir imagem') },
    });
    preview.onclick = () => this.zoomImage(current());
    preview.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') this.zoomImage(current());
    };
    part(
      (item) => [this.resource(item.file), item.name],
      (item) => {
        preview.setAttribute('src', this.resource(item.file));
        preview.setAttribute('alt', item.name);
      },
    );

    const header = section();
    field(
      header.createEl('input', {
        cls: 'ail-item-name',
        attr: { 'aria-label': t('Nome da imagem'), title: t('Editar nome') },
      }),
      (item) => item.name,
      (name) => save({ name }),
    );
    const stars = header.createDiv('ail-stars');
    const starButtons = [1, 2, 3, 4, 5].map((n) => {
      const b = button(stars, '☆', () => save({ stars: current().stars === n ? 0 : n }));
      b.setAttribute('aria-label', n + t(' estrelas'));
      return b;
    });
    part(
      (item) => item.stars || 0,
      (item) => starButtons.forEach((b, n) => (b.textContent = n < (item.stars || 0) ? '★' : '☆')),
    );

    const palette = section(t('Paleta')).createDiv();
    part(
      (item) => item.palette,
      (item) => this.paintPalette(palette, item, save),
    );
    this.renderTagEditor(section('Tags'), id, part);

    field(
      section(t('Anotação')).createEl('textarea', {
        attr: { placeholder: t('Por que você salvou esta imagem?'), 'aria-label': t('Anotação') },
      }),
      (item) => item.note || '',
      (note) => save({ note }),
    );
    const attached = section(t('Nota da imagem')).createDiv();
    part(
      (item) => [item.attachedNote?.path, item.attachedNote?.conflict, this.syncFailure(id)],
      (item) => this.paintNoteStatus(attached, item),
    );
    this.renderInformation(section(t('Informações')), field, part, save, current);

    const versions = host.createDiv();
    part(
      (item) => [item.versions, item.activeVersion],
      (item) => {
        versions.empty();
        if (!item.versions?.length) return;
        const list = section(t('Versões'), versions);
        for (const version of item.versions)
          button(list, (item.activeVersion === version.id ? '✓ ' : '') + version.label, () =>
            this.plugin.operations.activate(this.file.path, id, version.id),
          ).title = version.file;
      },
    );
    const actions = (this.actionsEl || host).createDiv('ail-actions');
    part(
      (item) => [!!item.attachedNote, !!item.trashed],
      (item) => this.paintActions(actions, item),
    );
    const links = host.createDiv();
    part(
      (item) => item.links,
      (item) => {
        links.empty();
        if (!item.links.length) return;
        const list = section(t('Notas conectadas'), links);
        for (const link of item.links)
          button(list, link, () => this.app.workspace.openLinkText(link, this.file.path));
      },
    );
  },

  refreshDetail() {
    if (!this.detailId || this.plugin.inspectorOwner !== this) return;
    for (const refresh of this.detailParts) refresh();
  },

  syncFailure(id) {
    return this.file && this.plugin.noteSync?.failure(this.file.path, id);
  },

  paintPalette(host, item, save) {
    host.empty();
    if (!item.palette?.length) {
      host.createDiv({ cls: 'ail-muted', text: t('Paleta ainda não calculada.') });
      button(host, t('Extrair cores'), async () => save({ palette: await this.extractPalette(item) }));
      return;
    }
    const palette = host.createDiv('ail-palette');
    for (const hex of item.palette) {
      const swatch = button(palette, '', async () => {
        await this.clipboard().writeText(hex);
        new Notice(t('Cor copiada: ') + hex);
      });
      swatch.setAttribute('title', hex);
      swatch.setAttribute('aria-label', t('Copiar cor ') + hex);
      swatch.style.backgroundColor = hex;
    }
  },

  renderTagEditor(host, id, part) {
    const current = () => this.itemById(id)?.tags || [];
    const chips = host.createDiv('ail-tags');
    const input = host.createEl('input', {
      attr: { placeholder: t('Adicionar tag…'), 'aria-label': t('Adicionar tag') },
    });
    const listId = 'ail-tags-' + randomUUID(),
      suggestions = host.createEl('datalist', { attr: { id: listId } });
    input.setAttribute('list', listId);
    part(
      (item) => item.tags,
      (item) => {
        chips.empty();
        for (const tag of item.tags) {
          const chip = chips.createEl('span', { cls: 'ail-tag', text: tag });
          button(chip, '×', () =>
            this.updateItem(id, { tags: current().filter((value) => value !== tag) }),
          ).setAttribute('aria-label', t('Remover tag ') + tag);
        }
        suggestions.empty();
        for (const tag of new Set(this.catalogData.items.flatMap((i) => i.tags)))
          suggestions.createEl('option', { value: tag });
      },
    );
    const commit = async () => {
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      try {
        await this.updateItem(id, { tags: C.tags([...current(), text].join(',')) });
      } catch (error) {
        if (!input.value) input.value = text;
        new Notice(error.message);
      }
    };
    input.onkeydown = (e) => {
      if ((e.key === 'Enter' && !e.isComposing) || e.key === ',') {
        e.preventDefault();
        commit();
      }
    };
    input.onchange = commit;
    input.onblur = commit;
  },

  paintNoteStatus(host, item) {
    host.empty();
    const muted = (text) => host.createDiv({ cls: 'ail-muted', text });
    if (!item.attachedNote) return muted(t('Crie uma nota opcional para desenvolver esta referência.'));
    button(host, t('Abrir nota'), () => this.imageNote(item));
    const failure = this.syncFailure(item.id);
    if (item.attachedNote.conflict) {
      host.createDiv({
        cls: 'ail-sync-warning',
        text: t('Anotação ou tags têm um conflito. Os dois lados foram preservados.'),
      });
      button(host, t('Resolver conflito'), () => this.resolveNote(item));
    } else if (failure)
      host.createDiv({ cls: 'ail-sync-warning', text: t('Sem sincronizar: ') + I18N.message(failure) });
    else muted(t('Anotação e tags sincronizadas com a nota. Outros textos permanecem livres.'));
  },

  renderInformation(host, field, part, save, current) {
    const list = host.createEl('dl', { cls: 'ail-info' });
    part(
      (item) => [item.width, item.height, item.file, item.size, item.importedAt, item.source],
      (item) => {
        list.empty();
        const row = (key, value) => {
          list.createEl('dt', { text: key });
          list.createEl('dd', { text: value });
        };
        row(t('Dimensões'), `${item.width || '?'} × ${item.height || '?'}`);
        row(
          t('Formato'),
          `${item.file.split('.').pop().toUpperCase()} · ${Math.round((item.size || 0) / 1024)} kB`,
        );
        const imported = new Date(item.importedAt);
        row(
          t('Adicionada'),
          imported.toLocaleDateString(I18N.locale(), { day: 'numeric', month: 'short', year: 'numeric' }),
        );
        let origin = item.source?.pageUrl || item.source?.imageUrl || '';
        try {
          origin = new URL(origin).hostname;
        } catch {}
        row(t('Origem'), origin || t('Não informada'));
      },
    );
    const editor = host.createEl('details', { cls: 'ail-source-editor' });
    editor.createEl('summary', { text: t('Editar origem') });
    for (const [key, label] of [
      ['pageUrl', t('Página / pin de origem')],
      ['imageUrl', t('URL do arquivo de imagem')],
    ]) {
      editor.createEl('label', { text: label });
      field(
        editor.createEl('input'),
        (item) => item.source?.[key] || '',
        (value) => save({ source: { pageUrl: '', imageUrl: '', ...current().source, [key]: value } }),
      );
    }
  },

  paintActions(host, item) {
    host.empty();
    const compact = new Map([
      [t('Mostrar na pasta'), t('Mostrar pasta')],
      [t('Girar à esquerda'), t('Girar esq.')],
      [t('Girar à direita'), t('Girar dir.')],
    ]);
    for (const [label, icon, fn] of this.imageActions(item)) {
      const b = button(host, compact.get(label) || label, fn);
      b.setAttribute('title', label);
      const span = b.createSpan({ cls: 'ail-action-icon' });
      setIcon(span, icon);
      b.prepend(span);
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
