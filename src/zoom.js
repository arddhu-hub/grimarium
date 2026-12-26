// AGPL-3.0-only. Original code by OpenAI Codex; modified and moved to this module by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
// Zoom with navigation; mixed into LibraryView.
const { Menu, Modal } = require('obsidian');
const { t, Notice, button } = require('./host');

module.exports = {
  zoomImage(item) {
    const modal = new Modal(this.app);
    modal.modalEl.addClass('ail-lightbox');
    const viewport = modal.contentEl.createDiv('ail-zoom-viewport');
    const img = viewport.createEl('img', {
      attr: { src: this.resource(item.file), alt: item.name, draggable: 'false' },
    });
    let scale = 1,
      x = 0,
      y = 0,
      drag = null,
      noteButton;
    const items = this.visibleItems();
    let index = items.findIndex((i) => i.id === item.id);
    const caption = modal.contentEl.createDiv({ cls: 'ail-lightbox-caption', text: item.name });
    const noteLabel = () =>
      item.attachedNote && this.app.vault.getAbstractFileByPath(item.attachedNote.path)
        ? t('Abrir nota')
        : t('Criar nota');
    const navigate = (offset) => {
      if (!items.length) return;
      index = (index + offset + items.length) % items.length;
      item = items[index];
      img.src = this.resource(item.file);
      img.alt = item.name;
      caption.textContent = item.name + ' · ' + (index + 1) + '/' + items.length;
      if (noteButton) noteButton.textContent = noteLabel();
      scale = 1;
      x = 0;
      y = 0;
      drag = null;
      paint();
    };
    const paint = () => {
      img.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
      viewport.style.cursor = drag ? 'grabbing' : scale > 1 ? 'grab' : 'zoom-in';
    };
    viewport.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        const rect = viewport.getBoundingClientRect();
        const px = e.clientX - rect.left - rect.width / 2,
          py = e.clientY - rect.top - rect.height / 2;
        const next = Math.max(
          1,
          Math.min(12, scale * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.002)),
        );
        const ratio = next / scale;
        x = px - (px - x) * ratio;
        y = py - (py - y) * ratio;
        scale = next;
        if (scale === 1) {
          x = 0;
          y = 0;
        }
        paint();
      },
      { passive: false },
    );
    viewport.onpointerdown = (e) => {
      if (e.button !== 0 || scale === 1) return;
      e.preventDefault();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      viewport.setPointerCapture(e.pointerId);
      paint();
    };
    viewport.onpointermove = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      x += e.clientX - drag.x;
      y += e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      paint();
    };
    const endDrag = () => {
      drag = null;
      paint();
    };
    viewport.onpointerup = endDrag;
    viewport.onpointercancel = endDrag;
    viewport.onlostpointercapture = endDrag;
    viewport.ondblclick = () => {
      scale = 1;
      x = 0;
      y = 0;
      paint();
    };
    paint();
    viewport.oncontextmenu = (event) => {
      event.preventDefault();
      event.stopPropagation();
      const target = this.catalogData.items.find((i) => i.id === item.id) || item;
      const menu = new Menu();
      menu.addItem((entry) =>
        entry
          .setTitle(t('Copiar imagem'))
          .setIcon('copy')
          .onClick(() =>
            Promise.resolve()
              .then(() => this.copyNativeImage(target))
              .catch((error) => new Notice(error.message)),
          ),
      );
      menu.showAtMouseEvent(event);
    };
    modal.contentEl.createDiv({
      cls: 'ail-zoom-help',
      text: t('Role para ampliar/reduzir · Arraste para mover · Duplo clique para ajustar'),
    });
    const tools = modal.contentEl.createDiv('ail-zoom-tools');
    noteButton = button(tools, noteLabel(), () => {
      modal.close();
      return this.imageNote(item, true, true);
    });
    button(tools, t('Marcar detalhe'), () => {
      modal.close();
      return this.cropImage(item);
    });
    const navigation = modal.contentEl.createDiv('ail-zoom-navigation');
    button(navigation, t('← Anterior'), () => navigate(-1));
    button(navigation, t('Próxima →'), () => navigate(1));
    modal.scope.register([], 'ArrowLeft', () => {
      navigate(-1);
      return false;
    });
    modal.scope.register([], 'ArrowRight', () => {
      navigate(1);
      return false;
    });
    modal.open();
  },
};
