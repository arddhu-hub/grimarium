// AGPL-3.0-only. Original code by OpenAI Codex under direction of Arddhu; split into modules in 1.4.3.
// Side panels and how they share the sidebar; `PanelHost` is mixed into the plugin.
const { ItemView } = require('obsidian');
const { ICON, INSPECTOR, ACTIONS, t } = require('./host');

class ActionsView extends ItemView {
  getViewType() {
    return ACTIONS;
  }
  getDisplayText() {
    return t('Ações da imagem');
  }
  getIcon() {
    return 'sliders-horizontal';
  }
  async onOpen() {
    this.contentEl.addClass('ail-inspector');
    this.contentEl.addClass('ail-actions-panel');
  }
}

class InspectorView extends ItemView {
  constructor(leaf) {
    super(leaf);
  }
  getViewType() {
    return INSPECTOR;
  }
  getDisplayText() {
    return t('Imagem selecionada');
  }
  getIcon() {
    return ICON;
  }
  async onOpen() {
    this.contentEl.addClass('ail-inspector');
    this.contentEl.createEl('p', { text: t('Selecione uma imagem na biblioteca.') });
  }
}

const PanelHost = {
  async actionsPanel(owner, reveal) {
    const ws = this.app.workspace,
      doc = owner.contentEl?.ownerDocument;
    let leaf = ws.getLeavesOfType(ACTIONS).find((l) => !doc || l.view.containerEl?.ownerDocument === doc);
    if (!leaf && reveal) {
      leaf = ws
        .getLeavesOfType('file-properties')
        .find((l) => !doc || l.view.containerEl?.ownerDocument === doc);
      if (leaf) {
        leaf.ailPreviousState = leaf.getViewState();
      } else {
        const inspector = ws
          .getLeavesOfType(INSPECTOR)
          .find((l) => !doc || l.view.containerEl?.ownerDocument === doc);
        if (!inspector) return null;
        leaf = ws.createLeafBySplit(inspector, 'horizontal', false);
      }
      await leaf.setViewState({ type: ACTIONS, active: false });
    }
    if (leaf) {
      leaf.view.libraryOwner = owner;
      if (reveal) await ws.revealLeaf(leaf);
    }
    return leaf?.view;
  },

  async clearActions(owner) {
    for (const leaf of this.app.workspace.getLeavesOfType(ACTIONS)) {
      if (leaf.view.libraryOwner !== owner) continue;
      leaf.view.libraryOwner = null;
      leaf.view.contentEl?.empty();
      if (leaf.ailPreviousState) {
        const state = leaf.ailPreviousState;
        leaf.ailPreviousState = null;
        await leaf.setViewState(state);
      }
    }
    owner.actionsEl = null;
  },

  async inspector(reveal = true, owner) {
    const workspace = this.app.workspace,
      doc = owner?.contentEl?.ownerDocument;
    let leaf = workspace
      .getLeavesOfType(INSPECTOR)
      .find((l) => !doc || l.view.containerEl?.ownerDocument === doc);
    if (!leaf && reveal) {
      const container = owner?.leaf?.getContainer?.();
      leaf =
        container && container !== workspace.rootSplit
          ? workspace.createLeafBySplit(owner.leaf, 'vertical', false)
          : workspace.getRightLeaf(false);
      if (!leaf) return null;
      await leaf.setViewState({ type: INSPECTOR, active: false });
    }
    if (leaf && reveal) await workspace.revealLeaf(leaf);
    return leaf?.view;
  },

  async restoreOutline(sourceLeaf) {
    if (this.restoringOutline || !this.app.workspace.layoutReady) return;
    const doc = sourceLeaf?.view?.containerEl?.ownerDocument;
    const leaves = this.app.workspace
      .getLeavesOfType(INSPECTOR)
      .filter((l) => !doc || l.view.containerEl?.ownerDocument === doc);
    if (!leaves.length) return;
    this.restoringOutline = true;
    try {
      for (const leaf of leaves) leaf.view.libraryOwner?.clearSelection();
      for (const leaf of leaves) {
        const el = leaf.view?.contentEl;
        if (!el?.empty) continue;
        el.empty();
        el.createEl('p', { text: t('Selecione uma imagem na biblioteca.') });
      }
      const outline = this.app.workspace
        .getLeavesOfType('outline')
        .find((l) => !doc || l.view.containerEl?.ownerDocument === doc);
      if (outline) {
        await this.app.workspace.revealLeaf(outline);
        return;
      }
      if (this.app.internalPlugins?.getPluginById('outline')?.enabled)
        await leaves[0].setViewState({ type: 'outline', active: false });
    } finally {
      this.restoringOutline = false;
    }
  },
};

module.exports = { ActionsView, InspectorView, PanelHost };
