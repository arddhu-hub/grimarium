// AGPL-3.0-only. Original code by OpenAI Codex under direction of Arddhu; split into modules in 1.4.3.
// Files, clipboard and public URLs into a catalog; mixed into LibraryView.
const { randomUUID, createHash } = require('node:crypto');
const { normalizePath, requestUrl } = require('obsidian');
const C = require('./catalog');
const D = require('./drop');
const { t, Notice, button } = require('./host');

module.exports = {
  receive(data) {
    const payload = D.capture(data);
    this.importQueue = this.importQueue
      .then(async () => {
        const source = D.extract(payload, DOMParser);
        let count = 0;
        for (const file of payload.files) {
          try {
            const result = await this.importFile(file, source);
            if (!result?.duplicate) count++;
          } catch (e) {
            new Notice(file.name + ': ' + e.message);
          }
        }
        if (!payload.files.length) {
          if (!source.imageUrl && !source.pageUrl)
            throw Error(
              t(
                'O arraste não trouxe arquivo nem URL de imagem. Tente copiar a imagem ou arrastar a imagem aberta em outra aba.',
              ),
            );
          new Notice(t('Baixando imagem…'));
          await this.importRemote(source);
          count++;
        }
        if (count) new Notice(count + t(' imagens processadas'));
      })
      .catch((e) => new Notice(t('Não foi possível importar: ') + e.message));
  },

  async importRemote(source) {
    let target = source.imageUrl || source.pageUrl;
    const response = await requestUrl({ url: target, throw: false });
    if (response.status < 200 || response.status >= 300)
      throw Error(
        t('O site respondeu HTTP ') + response.status + t('. Tente arrastar a imagem aberta diretamente.'),
      );
    const type = response.headers['content-type'] || response.headers['Content-Type'] || '';
    if (type.includes('text/html')) {
      if (source.imageUrl) throw Error(t('A URL da imagem entregou uma página, não uma imagem'));
      source.pageUrl = target;
      source.imageUrl = D.pageImage(response.text, target, DOMParser);
      if (!source.imageUrl)
        throw Error(t('A página não forneceu uma imagem pública. Abra a imagem e arraste novamente.'));
      return this.importRemote(source);
    }
    source.imageUrl = target;
    const ext = D.extension(response.arrayBuffer);
    let name;
    try {
      name = decodeURIComponent(new URL(target).pathname.split('/').pop());
    } catch {}
    name = (name || t('Imagem')).replace(/\.[^.]+$/, '') + '.' + ext;
    await this.importFile({ name, arrayBuffer: async () => response.arrayBuffer }, source);
  },

  async importFile(file, source = { pageUrl: '', imageUrl: '' }) {
    if (!this.catalogData || !this.file) throw Error(t('Abra um catálogo válido'));
    const catalogFile = this.file,
      catalogData = this.catalogData;
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'].includes(ext)) throw Error(t('Formato não suportado'));
    const bytes = await file.arrayBuffer();
    const hash = createHash('sha256').update(Buffer.from(bytes)).digest('hex');
    const duplicate = await this.duplicateOf(bytes, hash);
    if (duplicate) {
      this.showTrash = !!duplicate.trashed;
      this.query = '';
      this.selectedId = duplicate.id;
      this.selectedIds = new Set([duplicate.id]);
      if (this.root) {
        this.render();
        await this.showDetail();
      }
      new Notice(
        t('Imagem já existente') + (duplicate.trashed ? t(' na lixeira') : '') + ': ' + duplicate.name,
      );
      return { duplicate: true, item: duplicate };
    }
    const bitmap = await createImageBitmap(new Blob([bytes]));
    const [w, h] = C.thumbSize(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
    const width = bitmap.width,
      height = bitmap.height;
    bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error(t('Falha ao gerar miniatura'));
    const parent = catalogFile.parent?.path || '';
    const dir = normalizePath(parent + '/' + catalogFile.basename + '.assets');
    await this.plugin.ensureFolder(dir);
    const id = randomUUID();
    const path = dir + '/' + id + '.' + ext,
      thumbnail = dir + '/' + id + '.thumb.png';
    await this.app.vault.createBinary(path, bytes);
    await this.app.vault.createBinary(thumbnail, await blob.arrayBuffer());
    const record = {
      id,
      name: file.name,
      file: path,
      thumbnail,
      hash,
      hashAlgorithm: 'sha256',
      width,
      height,
      size: bytes.byteLength,
      note: '',
      tags: [],
      links: [],
      source,
      importedAt: new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
    };
    const result = await this.plugin.operations.transaction(
      [catalogFile.path],
      t('Importar imagem'),
      (docs) => {
        docs[catalogFile.path].items.push(record);
      },
    );
    if (this.file === catalogFile && this.catalogData) {
      this.catalogData = result.docs[catalogFile.path];
      this.data = JSON.stringify(this.catalogData, null, 2);
      this.lastSavedData = this.data;
      this.renderGrid();
    }
  },
};
