// AGPL-3.0-only. Original code by OpenAI Codex; modified and moved to this module by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
// Files, clipboard and public URLs into a catalog; mixed into LibraryView.
const { randomUUID, createHash } = require('node:crypto');
const { requestUrl } = require('obsidian');
const C = require('./catalog');
const D = require('./drop');
const { t, Notice } = require('./host');

module.exports = {
  // The destination is the library that received the images, even if this tab shows another one later.
  receive(data) {
    const payload = D.capture(data),
      target = this.file;
    this.importQueue = this.importQueue
      .then(async () => {
        const source = D.extract(payload, DOMParser);
        let count = 0;
        for (const file of payload.files) {
          try {
            const result = await this.importFile(file, source, target);
            if (!result.duplicate) count++;
          } catch (e) {
            new Notice(file.name + ': ' + e.message);
          }
        }
        if (!payload.files.length) {
          if (!source.imageUrl && !source.pageUrl && !source.dataUrl)
            throw Error(
              t(
                'O arraste não trouxe arquivo nem URL de imagem. Tente copiar a imagem ou arrastar a imagem aberta em outra aba.',
              ),
            );
          new Notice(t('Baixando imagem…'));
          const result = await this.importRemote(source, target);
          if (!result.duplicate) count++;
        }
        if (count) new Notice(count + t(' imagens processadas'));
      })
      .catch((e) => new Notice(t('Não foi possível importar: ') + e.message));
    return this.importQueue;
  },

  async importRemote({ dataUrl, ...source }, target) {
    if (dataUrl) {
      const response = await fetch(dataUrl),
        bytes = await response.arrayBuffer();
      return this.importFile({ name: t('Imagem'), arrayBuffer: async () => bytes }, source, target);
    }
    const url = source.imageUrl || source.pageUrl;
    const response = await requestUrl({ url, throw: false });
    if (response.status < 200 || response.status >= 300)
      throw Error(
        t('O site respondeu HTTP ') + response.status + t('. Tente arrastar a imagem aberta diretamente.'),
      );
    const type = response.headers['content-type'] || response.headers['Content-Type'] || '';
    if (type.includes('text/html')) {
      if (source.imageUrl) throw Error(t('A URL da imagem entregou uma página, não uma imagem'));
      const imageUrl = D.pageImage(response.text, url, DOMParser);
      if (!imageUrl)
        throw Error(t('A página não forneceu uma imagem pública. Abra a imagem e arraste novamente.'));
      return this.importRemote({ pageUrl: url, imageUrl }, target);
    }
    // An address that turned out to be the image itself is not evidence of a source page.
    if (source.pageUrl === url) source.pageUrl = '';
    source.imageUrl = url;
    let name;
    try {
      name = decodeURIComponent(new URL(url).pathname.split('/').pop());
    } catch {}
    return this.importFile(
      { name: name || t('Imagem'), arrayBuffer: async () => response.arrayBuffer },
      source,
      target,
    );
  },

  async importFile(file, source = { pageUrl: '', imageUrl: '' }, target = this.file) {
    if (!target) throw Error(t('Abra um catálogo válido'));
    const bytes = await file.arrayBuffer(),
      ext = D.extension(bytes);
    const name = file.name.replace(/\.(png|jpe?g|jfif|gif|webp|bmp)$/i, '') + '.' + ext;
    const hash = createHash('sha256').update(Buffer.from(bytes)).digest('hex');
    // While a tab changes files the view is empty; the catalog on disk is always available.
    const shown = () => target === this.file && !!this.catalogData;
    const catalog = shown() ? this.catalogData : C.parseCatalog(await this.app.vault.read(target));
    const duplicate = await this.duplicateOf(bytes, hash, catalog.items);
    if (duplicate) {
      if (shown()) await this.focusItem(duplicate);
      new Notice(
        t('Imagem já existente') + (duplicate.trashed ? t(' na lixeira') : '') + ': ' + duplicate.name,
      );
      return { duplicate: true, item: duplicate };
    }
    const record = {
      id: randomUUID(),
      name,
      ...(await this.storeVariant(bytes, ext, target)),
      note: '',
      tags: [],
      links: [],
      source: { pageUrl: source.pageUrl || '', imageUrl: source.imageUrl || '' },
      importedAt: new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
    };
    await this.plugin.operations.transaction([target.path], t('Importar imagem'), (docs) => {
      docs[target.path].items.push(record);
    });
    return { duplicate: false, item: record };
  },

  async focusItem(item) {
    this.showTrash = !!item.trashed;
    this.query = '';
    this.selectedId = item.id;
    this.selectedIds = new Set([item.id]);
    if (!this.root) return;
    this.render();
    await this.showDetail();
  },
};
