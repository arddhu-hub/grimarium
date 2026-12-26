// AGPL-3.0-only. Original code by OpenAI Codex; modified and moved to this module by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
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
  // What this pane replaced travels with the workspace, so a restart can still give it back.
  getState() {
    return { ...super.getState?.(), previous: this.previous };
  }
  async setState(state, result) {
    this.previous = state?.previous;
    await super.setState?.(state, result);
  }
}

class InspectorView extends ItemView {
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

const CREATED = 'created';
const inDocument = (doc) => (leaf) => !doc || leaf.view.containerEl?.ownerDocument === doc;

const PanelHost = {
  async actionsPanel(owner, reveal) {
    const ws = this.app.workspace,
      here = inDocument(owner.contentEl?.ownerDocument);
    let leaf = ws.getLeavesOfType(ACTIONS).find(here);
    if (!leaf && reveal) {
      let previous = CREATED;
      const inspector = ws.getLeavesOfType(INSPECTOR).find(here);
      if (!inspector) return null;
      // A tab beside the inspector would hide it, so only a separate Properties pane is borrowed.
      leaf = ws.getLeavesOfType('file-properties').find((l) => here(l) && l.parent !== inspector.parent);
      if (leaf) previous = leaf.getViewState();
      else {
        leaf = ws.createLeafBySplit(inspector, 'horizontal', false);
      }
      await leaf.setViewState({ type: ACTIONS, active: false, state: { previous } });
    }
    if (!leaf) return undefined;
    // Revealing may replace a deferred view, so the owner is recorded afterwards.
    if (reveal) await ws.revealLeaf(leaf);
    leaf.view.libraryOwner = owner;
    return leaf.view;
  },

  // Returns the pane to what it showed before Grimarium used it.
  async restorePane(leaf, leaving = true) {
    const previous = leaf.view.previous ?? leaf.getViewState().state?.previous;
    if (previous === CREATED) return leaving ? leaf.detach() : undefined;
    if (previous) return leaf.setViewState(previous);
    // Panes taken over by versions before 1.4.3 did not record what they replaced.
    if (!this.app.workspace.getLeavesOfType('file-properties').length)
      return leaf.setViewState({ type: 'file-properties', active: false });
  },

  async restorePanes() {
    for (const leaf of this.app.workspace.getLeavesOfType(ACTIONS))
      if (!leaf.view.libraryOwner) await this.restorePane(leaf);
  },

  // The library no longer has a selected image or, when `leaving`, is not in use anymore.
  async releasePanels(owner, leaving = false) {
    if (this.inspectorOwner === owner) {
      this.inspectorOwner = null;
      owner.detail?.empty();
      owner.detail?.createEl('p', { text: t('Selecione uma imagem na biblioteca.') });
    }
    owner.detailId = null;
    owner.actionsEl = null;
    for (const leaf of this.app.workspace.getLeavesOfType(ACTIONS)) {
      if (leaf.view.libraryOwner !== owner) continue;
      if (leaving) leaf.view.libraryOwner = null;
      leaf.view.contentEl?.empty();
      await this.restorePane(leaf, leaving);
    }
  },

  async inspector(reveal = true, owner) {
    const workspace = this.app.workspace;
    let leaf = workspace.getLeavesOfType(INSPECTOR).find(inDocument(owner?.contentEl?.ownerDocument));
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

  // Going to a note gives the sidebar back to the outline, unless the library is still on screen.
  async restoreOutline(sourceLeaf) {
    const workspace = this.app.workspace;
    if (this.restoringOutline || !workspace.layoutReady) return;
    const here = inDocument(sourceLeaf?.view?.containerEl?.ownerDocument);
    const leaves = workspace.getLeavesOfType(INSPECTOR).filter(here);
    if (!leaves.length || leaves.some((leaf) => leaf.view.libraryOwner?.isVisible?.())) return;
    this.restoringOutline = true;
    try {
      for (const leaf of leaves) {
        const owner = leaf.view.libraryOwner;
        leaf.view.libraryOwner = null;
        if (owner) owner.clearSelection(true);
      }
      if (leaves[0].getRoot?.()?.collapsed) return; // Never reopen a sidebar the user closed.
      const outline = workspace.getLeavesOfType('outline').find(here);
      if (outline) await workspace.revealLeaf(outline);
      else if (this.app.internalPlugins?.getPluginById('outline')?.enabled)
        await leaves[0].setViewState({ type: 'outline', active: false });
    } finally {
      this.restoringOutline = false;
    }
  },
};

module.exports = { ActionsView, InspectorView, PanelHost };
