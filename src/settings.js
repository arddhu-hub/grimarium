// AGPL-3.0-only. Original code by OpenAI Codex; modified and moved to this module by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
const { PluginSettingTab } = require('obsidian');
const I18N = require('./i18n');
const NEWS = require('./news');
const { t, button } = require('./host');

class LibrarySettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const el = this.containerEl;
    el.empty();
    el.createEl('h2', { text: 'Grimarium ' + NEWS.version });
    el.createEl('label', { text: t('Idioma da interface') });
    const language = el.createEl('select');
    language.createEl('option', { value: 'en', text: 'English' });
    language.createEl('option', { value: 'pt-BR', text: 'Português' });
    language.value = I18N.language();
    language.onchange = async () => {
      await this.plugin.setLanguage(language.value);
      this.display();
    };
    button(el, t('Novidades desta versão'), () => this.plugin.showNews());
    el.createEl('a', {
      text: t('Guia de uso'),
      href: this.plugin.guideUrl(),
    });
    el.createEl('p', {
      text: t(
        'Projeto e manutenção: Arddhu. Codificação própria e adaptações pelo OpenAI Codex e, a partir da 1.4.3, também pelo Claude (Anthropic), sob direção de Arddhu.',
      ),
    });
    el.createEl('p', {
      text: t(
        'Baseado no Grimorio © 2026 Frederick Andrade Pérez (Dohkku). AGPL-3.0-only, sem garantia. Você pode modificar e redistribuir sob essa licença. O texto completo está em LICENSE.md na pasta do plugin; procedência em ATTRIBUTION.md.',
      ),
    });
    el.createEl('a', { text: t('Código original do Grimorio'), href: 'https://github.com/Dohkku/grimorio' });
  }
}

module.exports = { LibrarySettings };
