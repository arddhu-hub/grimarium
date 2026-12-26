// AGPL-3.0-only. Original code by OpenAI Codex under direction of Arddhu; split into modules in 1.4.3.
// Duplicates, integrity and export; mixed into LibraryView.
const { createHash } = require('node:crypto');
const { Modal } = require('obsidian');
const Desktop = require('./desktop');
const { t, Notice, button } = require('./host');
const { FilePicker } = require('./modals');

module.exports = {
  async duplicateOf(bytes, hash) {
    for (const item of this.catalogData.items) {
      const states = [item, ...(item.versions || [])];
      for (const state of states) {
        const file = this.app.vault.getAbstractFileByPath(state.file);
        if (!file) continue;
        const content = await this.app.vault.readBinary(file);
        if (content.byteLength !== bytes.byteLength) continue;
        if (createHash('sha256').update(Buffer.from(content)).digest('hex') === hash) return item;
      }
    }
    return null;
  },

  async findDuplicates() {
    new Notice(t('Verificando conteúdo das imagens…'));
    const hashes = new Map(),
      missing = [];
    for (const item of this.catalogData.items) {
      const file = this.app.vault.getAbstractFileByPath(item.file);
      if (!file) {
        missing.push(item);
        continue;
      }
      const hash = createHash('sha256')
        .update(Buffer.from(await this.app.vault.readBinary(file)))
        .digest('hex');
      const group = hashes.get(hash) || [];
      group.push(item);
      hashes.set(hash, group);
    }
    const groups = [...hashes.values()].filter((g) => g.length > 1);
    const modal = new Modal(this.app);
    modal.contentEl.createEl('h3', { text: t('Duplicatas por conteúdo') });
    modal.contentEl.createEl('p', { text: groups.length + t(' grupo(s). Nenhum arquivo foi removido.') });
    for (const group of groups) {
      const section = modal.contentEl.createDiv('ail-report-group');
      for (const item of group)
        button(section, item.name + (item.trashed ? t(' (lixeira)') : ''), () => {
          this.showTrash = !!item.trashed;
          this.query = '';
          this.selectedId = item.id;
          this.selectedIds = new Set([item.id]);
          this.render();
          this.showDetail();
          modal.close();
        });
    }
    if (missing.length)
      modal.contentEl.createEl('p', {
        text: missing.length + t(' arquivo(s) ausente(s); use Verificar integridade.'),
      });
    modal.open();
  },

  async checkIntegrity() {
    const modal = new Modal(this.app);
    modal.contentEl.createEl('h3', { text: t('Integridade da biblioteca') });
    let count = 0;
    const seen = new Set();
    for (const item of this.catalogData.items)
      for (const state of [item, ...(item.versions || [])])
        for (const key of ['file', 'thumbnail']) {
          const missing = state[key];
          if (!missing || seen.has(missing) || this.app.vault.getAbstractFileByPath(missing)) continue;
          seen.add(missing);
          count++;
          const line = modal.contentEl.createDiv('ail-report-group');
          line.createEl('p', {
            text: item.name + ' · ' + (state.label || 'Atual') + ' · ' + key + ': ' + missing,
          });
          button(line, t('Localizar arquivo'), () =>
            new FilePicker(
              this.app,
              this.imageFiles(),
              async (file) => {
                await this.relocate(missing, file);
                modal.close();
                this.checkIntegrity();
              },
              t('Localizar ') + key,
            ).open(),
          );
        }
    modal.contentEl.createEl('p', {
      text: count
        ? count + t(' referência(s) ausente(s). Nenhum arquivo foi apagado.')
        : t('Todos os arquivos e miniaturas foram encontrados.'),
    });
    modal.open();
  },

  async relocate(missing, file) {
    const bytes = await this.app.vault.readBinary(file),
      bitmap = await createImageBitmap(new Blob([bytes]));
    const dimensions = {
      width: bitmap.width,
      height: bitmap.height,
      size: bytes.byteLength,
      hash: createHash('sha256').update(Buffer.from(bytes)).digest('hex'),
      hashAlgorithm: 'sha256',
    };
    bitmap.close();
    await this.plugin.operations.transaction([this.file.path], t('Relocalizar arquivo'), (docs) => {
      for (const item of docs[this.file.path].items)
        for (const state of [item, ...(item.versions || [])]) {
          if (state.file === missing) {
            state.file = file.path;
            Object.assign(state, dimensions);
            state.thumbnail = file.path;
            delete state.palette;
          } else if (state.thumbnail === missing) state.thumbnail = file.path;
        }
    });
    await this.reloadCatalog();
    if (this.selectedId) this.showDetail(false);
  },

  exportSelection() {
    const items = JSON.parse(JSON.stringify(this.selectedItems()));
    if (!items.length) return;
    const modal = new Modal(this.app);
    modal.contentEl.createEl('h3', { text: t('Exportar ') + items.length + t(' imagem(ns)') });
    const label = modal.contentEl.createEl('label', { text: t('Incluir JSON com metadados ') });
    const metadata = label.createEl('input', { type: 'checkbox' });
    metadata.checked = true;
    button(modal.contentEl, t('Baixar ZIP'), async () => {
      const entries = await Desktop.exportEntries(this.app.vault, items, metadata.checked);
      Desktop.downloadZip(entries, this.root.ownerDocument);
      modal.close();
      new Notice(t('Download ZIP iniciado'));
    });
    modal.contentEl.createEl('p', { text: t('Ou exportar para uma pasta dentro do vault:') });
    const folder = modal.contentEl.createEl('input', {
      type: 'text',
      attr: { 'aria-label': t('Pasta de exportação dentro do vault') },
    });
    folder.value = t('Exportações/Grimarium');
    button(modal.contentEl, t('Exportar no vault'), async () => {
      const entries = await Desktop.exportEntries(this.app.vault, items, metadata.checked);
      const destination = await Desktop.exportToVault(this.app.vault, entries, folder.value);
      modal.close();
      new Notice(t('Exportado para ') + destination);
    });
    modal.open();
  },
};
