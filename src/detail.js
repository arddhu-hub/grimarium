// AGPL-3.0-only. Original code by OpenAI Codex under direction of Arddhu; split into modules in 1.4.3.
// Commented reference details; mixed into LibraryView.
const { randomUUID } = require('node:crypto');
const { Modal, normalizePath } = require('obsidian');
const Creation = require('./creation');
const { t, Notice, button } = require('./host');

module.exports = {
  async cropImage(item) {
    const file = this.app.vault.getAbstractFileByPath(item.file);
    if (!file) throw Error(t('Imagem ausente'));
    const bitmap = await createImageBitmap(new Blob([await this.app.vault.readBinary(file)]));
    const modal = new Modal(this.app);
    modal.modalEl.addClass('ail-crop-modal');
    modal.contentEl.createEl('h3', { text: t('Detalhe de referência') });
    modal.contentEl.createEl('p', {
      text: t(
        'Marque uma área e explique o detalhe. A referência e o comentário serão acrescentados à nota, preservando a imagem original.',
      ),
    });
    const canvas = modal.contentEl.createEl('canvas', {
      cls: 'ail-crop-stage',
      attr: { 'aria-label': t('Arraste para marcar um detalhe') },
    });
    const scale = Math.min(900 / bitmap.width, 560 / bitmap.height, 1);
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    let start = null,
      end = null,
      drag = false,
      closed = false;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      if (start && end) {
        const box = Creation.cropRect(start, end, bitmap.width, bitmap.height);
        ctx.strokeStyle = '#bda1f5';
        ctx.lineWidth = 2;
        ctx.strokeRect(box.x * scale, box.y * scale, box.width * scale, box.height * scale);
      }
    };
    const point = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(bitmap.width, ((e.clientX - rect.left) * bitmap.width) / rect.width)),
        y: Math.max(0, Math.min(bitmap.height, ((e.clientY - rect.top) * bitmap.height) / rect.height)),
      };
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      start = point(e);
      end = start;
      drag = true;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      draw();
    });
    const move = (e) => {
      if (!drag) return;
      e.preventDefault();
      end = point(e);
      draw();
    };
    const finish = (e) => {
      if (!drag) return;
      end = point(e);
      drag = false;
      draw();
    };
    // Document listeners also handle release outside the stage if pointer capture
    // is unavailable. Use the modal's document for detached Obsidian windows.
    const doc = canvas.ownerDocument;
    doc.addEventListener('pointermove', move, true);
    doc.addEventListener('pointerup', finish, true);
    canvas.addEventListener('pointercancel', () => {
      drag = false;
    });
    const comment = modal.contentEl.createEl('textarea', {
      attr: { placeholder: t('Comentário sobre este detalhe'), 'aria-label': t('Comentário do detalhe') },
    });
    const save = button(modal.contentEl, t('Adicionar à nota'), async () => {
      if (!start || !end) throw Error(t('Selecione uma área da imagem'));
      const rect = Creation.cropRect(start, end, bitmap.width, bitmap.height);
      if (rect.width < 3 || rect.height < 3) throw Error(t('Selecione uma área maior'));
      if (!comment.value.trim()) throw Error(t('Escreva um comentário para o detalhe'));
      save.disabled = true;
      try {
        const target = await this.imageNote(item, false, true);
        if (!target || closed) return;
        const output = canvas.ownerDocument.createElement('canvas');
        output.width = rect.width;
        output.height = rect.height;
        output
          .getContext('2d')
          .drawImage(bitmap, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
        const blob = await new Promise((resolve) => output.toBlob(resolve, 'image/png'));
        if (!blob) throw Error(t('Falha ao criar detalhe'));
        const id = randomUUID(),
          dir = normalizePath((this.file.parent?.path || '') + '/' + this.file.basename + '.assets');
        await this.plugin.ensureFolder(dir);
        const path = dir + '/' + id + '.png';
        await this.app.vault.createBinary(path, await blob.arrayBuffer());
        const noteFile = this.app.vault.getAbstractFileByPath(target);
        if (!noteFile) throw Error(t('A nota foi movida; o detalhe foi preservado em ') + path);
        const addition =
          '\n\n## ' + t('Detalhe de referência') + '\n\n![[' + path + ']]\n\n' + comment.value.trim() + '\n';
        if (this.app.vault.process) await this.app.vault.process(noteFile, (text) => text + addition);
        else {
          const text = await this.app.vault.read(noteFile);
          await this.app.vault.modify(noteFile, text + addition);
        }
        await this.plugin.operations.transaction([this.file.path], t('Adicionar detalhe'), (docs) => {
          const record = docs[this.file.path].items.find((i) => i.id === item.id);
          if (!record) throw Error(t('Imagem removida do catálogo; a nota e o detalhe foram preservados'));
          record.crops ??= [];
          record.crops.push({
            id,
            file: path,
            sourceFile: item.file,
            rect,
            comment: comment.value.trim(),
            notePath: target,
            createdAt: new Date().toISOString(),
          });
        });
        modal.close();
        await this.reloadCatalog();
        new Notice(t('Detalhe comentado adicionado à nota'));
      } finally {
        save.disabled = false;
      }
    });
    modal.onClose = () => {
      closed = true;
      doc.removeEventListener('pointermove', move, true);
      doc.removeEventListener('pointerup', finish, true);
      bitmap.close();
    };
    modal.open();
    draw();
  },
};
