// AGPL-3.0-only. Original code by OpenAI Codex under direction of Arddhu; split into modules in 1.4.3.
// Shared identifiers and small UI helpers.
const { Notice: ObsidianNotice } = require('obsidian');
const I18N = require('./i18n');

const ICON = 'arddhu-grimoire';
const TYPE = 'arddhu-image-library';
const INSPECTOR = 'arddhu-image-inspector';
const ACTIONS = 'arddhu-image-actions';
const t = (value) => I18N.translate(value);

class Notice extends ObsidianNotice {
  constructor(message, ...args) {
    super(I18N.message(message), ...args);
  }
}

function button(el, text, fn) {
  const b = el.createEl('button', { text: t(text) });
  b.onclick = () =>
    Promise.resolve()
      .then(fn)
      .catch((e) => new Notice(e.message));
  return b;
}

module.exports = { ICON, TYPE, INSPECTOR, ACTIONS, t, Notice, button };
