// AGPL-3.0-only. Original code by OpenAI Codex; modified and moved to this module by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
// Operations on one image: copy, versions, rotation, notes, boards; mixed into LibraryView.
const { randomUUID, createHash } = require('node:crypto');
const { Modal, normalizePath } = require('obsidian');
const C = require('./catalog');
const Creation = require('./creation');
const D = require('./drop');
const Desktop = require('./desktop');
const N = require('./notes');
const { t, Notice, button } = require('./host');
const { FilePicker } = require('./modals');

module.exports = {
  async copyNativeImage(item) {
    const file = this.app.vault.getAbstractFileByPath(item.file);
    if (!file) throw Error(t('Imagem não encontrada'));
    const bitmap = await createImageBitmap(new Blob([await this.app.vault.readBinary(file)]));
    const canvas = this.root?.ownerDocument?.createElement('canvas') || document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error(t('Falha ao preparar imagem para copiar'));
    await Desktop.copyImage(this.app.vault, item, await blob.arrayBuffer());
    new Notice(t('Imagem copiada'));
  },

  imageFiles() {
    return this.app.vault.getFiles().filter((f) => /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.path));
  },

  pickVersion(item) {
    const modal = new Modal(this.app);
    modal.contentEl.createEl('h3', { text: t('Adicionar versão preservando o original') });
    const add = async (bytes) => {
      const target = this.file,
        state = await this.storeVariant(bytes, D.extension(bytes), target);
      const label = t('Versão ') + ((this.itemById(item.id)?.versions?.length || 1) + 1);
      await this.plugin.operations.version(target.path, item.id, state, label, randomUUID());
      modal.close();
    };
    button(modal.contentEl, t('Arquivo do computador'), () => {
      const input = (this.root?.ownerDocument || document).createElement('input');
      input.type = 'file';
      input.accept = 'image/png,image/jpeg,image/webp,image/gif,image/bmp';
      input.onchange = async () => {
        try {
          const file = input.files[0];
          if (file) await add(await file.arrayBuffer());
        } catch (e) {
          new Notice(e.message);
        }
      };
      input.click();
    });
    button(modal.contentEl, t('Arquivo do vault'), () =>
      new FilePicker(
        this.app,
        this.imageFiles(),
        async (file) => add(await this.app.vault.readBinary(file)),
        t('Escolher imagem para nova versão'),
      ).open(),
    );
    modal.open();
  },

  // Stores an original and its thumbnail beside `catalog` and describes them as an image state.
  async storeVariant(bytes, ext, catalog) {
    const bitmap = await createImageBitmap(new Blob([bytes]));
    const width = bitmap.width,
      height = bitmap.height;
    const [w, h] = C.thumbSize(width, height);
    const canvas = this.root?.ownerDocument?.createElement('canvas') || document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error(t('Falha na miniatura da versão'));
    const dir = await this.assetFolder(catalog);
    const id = randomUUID(),
      file = dir + '/' + id + '.' + ext,
      thumbnail = dir + '/' + id + '.thumb.png';
    await this.app.vault.createBinary(file, bytes);
    await this.app.vault.createBinary(thumbnail, await blob.arrayBuffer());
    return {
      file,
      thumbnail,
      width,
      height,
      size: bytes.byteLength,
      hash: createHash('sha256').update(Buffer.from(bytes)).digest('hex'),
      hashAlgorithm: 'sha256',
    };
  },

  async assetFolder(catalog) {
    const dir = normalizePath((catalog.parent?.path || '') + '/' + catalog.basename + '.assets');
    await this.plugin.ensureFolder(dir);
    return dir;
  },

  async rotateImage(item, direction) {
    const catalog = this.file;
    const file = this.app.vault.getAbstractFileByPath(item.file);
    if (!file) throw Error(t('Imagem ausente'));
    const bytes = await this.app.vault.readBinary(file);
    const bitmap = await createImageBitmap(new Blob([bytes]));
    const canvas = this.root?.ownerDocument?.createElement('canvas') || document.createElement('canvas');
    canvas.width = bitmap.height;
    canvas.height = bitmap.width;
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((direction * Math.PI) / 2);
    ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error(t('Falha ao girar imagem'));
    const state = await this.storeVariant(await blob.arrayBuffer(), 'png', catalog);
    await this.plugin.operations.version(
      catalog.path,
      item.id,
      state,
      direction > 0 ? t('Rotação 90° direita') : t('Rotação 90° esquerda'),
      randomUUID(),
    );
  },

  async createBoard(items) {
    if (!items.length) throw Error(t('Selecione imagens para a prancha'));
    const path = await this.plugin.availablePath(t('Prancha de criação.canvas'));
    const data = Creation.board(items, () => randomUUID().replaceAll('-', ''), t);
    const file = await this.app.vault.create(path, JSON.stringify(data, null, 2));
    await this.app.workspace.getLeaf('tab').openFile(file);
  },

  async imageNote(item, open = true, automatic = false) {
    const catalogPath = this.file.path;
    let path = this.catalogData.items.find((i) => i.id === item.id)?.attachedNote?.path;
    if (path && !this.app.vault.getAbstractFileByPath(path)) path = null;
    if (!path && automatic) {
      const desired = this.file.path.replace(/\.imagelib$/, '.notes/') + N.noteTitle(item, t) + '.md';
      const target = await this.plugin.availablePath(desired);
      await this.plugin.ensureFolder(target.split('/').slice(0, -1).join('/'));
      path = await this.plugin.noteSync.attach(catalogPath, item.id, target);
    }
    if (!path) {
      path = await new Promise((resolve) => {
        const modal = new Modal(this.app);
        modal.contentEl.createEl('h3', { text: t('Criar nota da imagem') });
        modal.contentEl.createEl('p', {
          text: t('Anotação e tags serão sincronizadas. O restante da nota fica livre.'),
        });
        const name = N.noteTitle(item, t);
        const input = modal.contentEl.createEl('input', {
          type: 'text',
          attr: { 'aria-label': t('Caminho da nova nota') },
        });
        input.value = this.file.path.replace(/\.imagelib$/, '.notes/') + name + '.md';
        button(modal.contentEl, t('Criar nota'), async () => {
          const desired = input.value.trim();
          if (!C.safePath(desired) || !desired.toLowerCase().endsWith('.md'))
            throw Error(t('Use um caminho relativo do vault terminado em .md'));
          const target = await this.plugin.availablePath(desired);
          const folder = target.split('/').slice(0, -1).join('/');
          if (folder) await this.plugin.ensureFolder(folder);
          const created = await this.plugin.noteSync.attach(catalogPath, item.id, target);
          resolve(created);
          modal.close();
        });
        modal.onClose = () => resolve(null);
        modal.open();
        input.focus();
      });
      if (!path) return null;
    }
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!file) throw Error(t('Nota anexada ausente: ') + path);
    if (open) await this.app.workspace.getLeaf('tab').openFile(file);
    return path;
  },

  resolveNote(item) {
    const current = this.catalogData.items.find((i) => i.id === item.id),
      conflict = current?.attachedNote?.conflict;
    if (!conflict) {
      new Notice(t('Nenhum conflito pendente'));
      return;
    }
    const modal = new Modal(this.app);
    modal.contentEl.createEl('h3', { text: t('Resolver anotação e tags') });
    modal.contentEl.createEl('p', {
      text: t(
        'Os textos abaixo foram preservados. A escolha aplica anotação e tags aos dois lados; o restante da nota não é alterado.',
      ),
    });
    for (const [side, label] of [
      ['catalog', t('Biblioteca')],
      ['note', t('Nota Markdown')],
    ]) {
      const section = modal.contentEl.createDiv('ail-conflict-side');
      section.createEl('h4', { text: label });
      section.createEl('pre', { text: conflict[side].note });
      section.createEl('p', { text: t('Tags: ') + conflict[side].tags.join(', ') });
      button(section, t('Usar ') + label, async () => {
        await this.plugin.noteSync.resolve(this.file.path, item.id, side);
        modal.close();
      });
    }
    modal.open();
  },

  async copyImageEmbed(item) {
    const clipboard = this.detail?.ownerDocument?.defaultView?.navigator?.clipboard || navigator.clipboard;
    // Explicit vault-root wikilink remains usable when pasted into any note folder.
    await clipboard.writeText(C.embed(item.file));
    new Notice(t('Imagem copiada para inserir: cole na nota.'));
  },

  async openImageTab(item) {
    const file = this.app.vault.getAbstractFileByPath(item.file);
    if (!file) throw Error(t('Imagem não encontrada'));
    const workspace = this.app.workspace;
    const leaf =
      this.leaf?.parent && workspace.createLeafInTabGroup
        ? workspace.createLeafInTabGroup(this.leaf.parent)
        : workspace.getLeaf('tab');
    await leaf.openFile(file);
    workspace.setActiveLeaf?.(leaf, { focus: true });
  },

  async extractPalette(item) {
    const file = this.app.vault.getAbstractFileByPath(item.file);
    const bytes = await this.app.vault.readBinary(file);
    const bitmap = await createImageBitmap(new Blob([bytes]));
    const [w, h] = C.thumbSize(bitmap.width, bitmap.height, 64);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    return C.paletteColors(ctx.getImageData(0, 0, w, h).data);
  },
};
