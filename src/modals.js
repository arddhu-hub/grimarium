// AGPL-3.0-only. Original code by OpenAI Codex; modified and moved to this module by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
const { FuzzySuggestModal, Modal } = require('obsidian');
const { t, Notice, button } = require('./host');

class NotePicker extends FuzzySuggestModal {
  constructor(app, done) {
    super(app);
    this.done = done;
  }
  getItems() {
    return this.app.vault.getMarkdownFiles();
  }
  getItemText(f) {
    return f.path;
  }
  onChooseItem(f) {
    this.done(f);
  }
}

class FilePicker extends FuzzySuggestModal {
  constructor(app, items, done, title) {
    super(app);
    this.items = items;
    this.done = done;
    this.setPlaceholder?.(title || t('Escolher arquivo'));
  }
  getItems() {
    return this.items;
  }
  getItemText(f) {
    return f.path;
  }
  onChooseItem(f) {
    Promise.resolve(this.done(f)).catch((e) => new Notice(e.message));
  }
}

class InputModal extends Modal {
  constructor(app, title, done, metadata = false) {
    super(app);
    this.title = title;
    this.done = done;
    this.metadata = metadata;
  }
  onOpen() {
    this.contentEl.createEl('h3', { text: this.title });
    const input = this.contentEl.createEl('input', { type: 'text' });
    let check;
    if (this.metadata) {
      const label = this.contentEl.createEl('label', { text: t('Incluir JSON com metadados') });
      check = label.createEl('input', { type: 'checkbox' });
      check.checked = true;
      input.hidden = true;
    }
    const submit = async () => {
      const value = this.metadata ? check.checked : input.value.trim();
      if (!this.metadata && !value) return;
      await this.done(value);
      this.close();
    };
    button(this.contentEl, t('Confirmar'), submit);
    input.onkeydown = (e) => {
      if (e.key === 'Enter') submit().catch((err) => new Notice(err.message));
    };
    input.focus();
  }
}

module.exports = { NotePicker, FilePicker, InputModal };
