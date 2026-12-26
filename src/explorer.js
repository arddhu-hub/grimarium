// AGPL-3.0-only. Original code by OpenAI Codex; modified by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
// Presentation only: Markdown files keep their real paths and native vault behavior.
function children(doc, vault) {
  const seen = new Set();
  return (doc?.items || []).flatMap((item) => {
    const path = item.attachedNote?.path;
    if (!path || seen.has(path) || !vault.getAbstractFileByPath(path)) return [];
    seen.add(path);
    return [{ path, label: path.split('/').pop().replace(/\.md$/i, '') }];
  });
}
const UUID_IMAGE = /^[0-9a-f-]{36}(?:\.thumb)?\.(png|jpe?g|jfif|gif|webp|bmp)$/i;
const folderOf = (path) => path.split('/').slice(0, -1).join('/');
function ownedFiles(doc) {
  const paths = [];
  for (const item of doc.items || []) {
    for (const state of [item, ...(item.versions || [])]) paths.push(state.file, state.thumbnail);
    for (const crop of item.crops || []) paths.push(crop.file);
  }
  return paths.filter(Boolean);
}

class LibraryTree {
  constructor({ vault, workspace, notice, icon = () => {} }) {
    Object.assign(this, { vault, workspace, notice, icon });
    this.parsed = new Map();
    this.catalogs = new Map();
    this.documents = new Map();
    this.open = new Set();
    this.files = [];
    this.emptyFolderNotes = new Set();
    this.assetFolders = new Set();
    this.assetsVisible = false;
    this.stopped = false;
    this.revision = 0;
  }
  async parse(file) {
    const stamp = file.stat && file.stat.mtime + ':' + file.stat.size,
      known = this.parsed.get(file.path);
    if (stamp && known?.stamp === stamp) return known.doc;
    let doc = null;
    try {
      const data = JSON.parse(await this.vault.read(file));
      if (data.type === 'arddhu-image-library') doc = data;
    } catch {}
    this.parsed.set(file.path, { stamp, doc });
    return doc;
  }
  async refresh() {
    const revision = ++this.revision,
      files = this.vault.getFiles(),
      emptyFolderNotes = new Set(),
      catalogs = new Map(),
      owned = new Set(),
      assets = new Set();
    for (const file of files.filter((f) => f.extension === 'imagelib')) {
      const base = file.path.replace(/\.imagelib$/, ''),
        index = base + '.notes/' + base.split('/').pop() + '.notes.md',
        indexFile = this.vault.getAbstractFileByPath(index);
      if (indexFile)
        try {
          if (!(await this.vault.read(indexFile)).trim()) emptyFolderNotes.add(index);
        } catch {}
      const doc = await this.parse(file);
      if (!doc) continue;
      catalogs.set(file.path, children(doc, this.vault));
      assets.add(base + '.assets');
      for (const path of ownedFiles(doc)) {
        owned.add(path);
        if (folderOf(path).endsWith('.assets')) assets.add(folderOf(path));
      }
    }
    if (this.stopped || revision !== this.revision) return;
    for (const path of this.parsed.keys()) if (!files.some((f) => f.path === path)) this.parsed.delete(path);
    Object.assign(this, { files, emptyFolderNotes, catalogs });
    // Anything the user added to an image folder keeps that folder visible.
    this.assetFolders = new Set(
      [...assets].filter((folder) =>
        this.onlyContains(folder, (path) => owned.has(path) || UUID_IMAGE.test(path.split('/').pop())),
      ),
    );
    for (const doc of this.documents.keys()) this.render(doc);
  }
  onlyContains(folder, accepted) {
    const contents = this.files.filter((f) => f.path.startsWith(folder + '/'));
    if (!contents.length || !contents.every((f) => accepted(f.path))) return false;
    const emptyChild = (entry) =>
      !!entry?.children?.some((child) => child.children && (!child.children.length || emptyChild(child)));
    return !emptyChild(this.vault.getAbstractFileByPath(folder));
  }
  showAssets(visible) {
    this.assetsVisible = visible;
    for (const doc of this.documents.keys()) this.render(doc);
  }
  watch(doc) {
    if (this.documents.has(doc) || !doc.defaultView?.MutationObserver) return;
    const observer = new doc.defaultView.MutationObserver(() => this.render(doc));
    this.documents.set(doc, { observer });
    observer.observe(doc.body, { childList: true, subtree: true });
    this.render(doc);
  }
  unwatch(doc) {
    this.documents.get(doc)?.observer.disconnect();
    this.documents.delete(doc);
  }
  decorate(doc) {
    for (const title of doc.querySelectorAll('.nav-file-title[data-path$=".imagelib"]')) {
      if (title.querySelector('.ail-file-icon')) continue;
      const icon = doc.createElement('span');
      icon.className = 'tree-item-icon ail-file-icon';
      this.icon(icon);
      title.prepend(icon);
    }
  }
  render(doc) {
    const state = this.documents.get(doc);
    if (!state || this.stopped) return;
    // Obsidian has no public API for explorer children. Scope this adapter to its
    // observed DOM and fall back to ordinary files if a future version changes it.
    this.decorate(doc);
    const hidden = new Set(),
      live = new Set();
    for (const title of doc.querySelectorAll(
      '.workspace-leaf-content[data-type="file-explorer"] .nav-file-title[data-path$=".imagelib"]',
    )) {
      const path = title.getAttribute('data-path'),
        notes = this.catalogs.get(path) || [],
        parent = title.parentElement;
      if (!parent?.classList.contains('nav-file')) continue;
      live.add(parent);
      parent.classList.toggle('ail-library-parent', notes.length > 0);
      let group = parent.querySelector(':scope > .ail-library-notes'),
        toggle = title.querySelector('.ail-library-toggle');
      if (!notes.length) {
        group?.remove();
        toggle?.remove();
        continue;
      }
      for (const note of notes) hidden.add(note.path);
      if (!toggle) {
        toggle = doc.createElement('button');
        toggle.className = 'ail-library-toggle';
        toggle.type = 'button';
        toggle.setAttribute('aria-label', path.replace(/\.imagelib$/, ''));
        toggle.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.open.has(path) ? this.open.delete(path) : this.open.add(path);
          this.render(doc);
        };
        title.prepend(toggle);
      }
      const expanded = this.open.has(path);
      toggle.setAttribute('aria-expanded', String(expanded));
      const glyph = expanded ? '▾' : '▸';
      if (toggle.textContent !== glyph) toggle.textContent = glyph;
      if (!group) {
        group = doc.createElement('div');
        group.className = 'ail-library-notes';
        group.setAttribute('role', 'group');
        parent.appendChild(group);
      }
      group.hidden = !expanded;
      const key = JSON.stringify(notes);
      if (group.dataset.notes !== key) {
        group.replaceChildren();
        group.dataset.notes = key;
        for (const note of notes) {
          const row = doc.createElement('button');
          row.type = 'button';
          row.className = 'ail-library-note';
          row.textContent = note.label;
          row.title = note.path;
          row.onclick = (e) => {
            e.stopPropagation();
            const file = this.vault.getAbstractFileByPath(note.path);
            if (file)
              Promise.resolve(
                this.workspace.getLeaf(e.ctrlKey || e.metaKey ? 'tab' : false).openFile(file),
              ).catch((error) => this.notice(error.message));
          };
          group.appendChild(row);
        }
      }
    }
    for (const group of doc.querySelectorAll('.ail-library-notes'))
      if (!live.has(group.parentElement)) group.remove();
    // Hide a note folder only when every file beneath it is represented in this explorer.
    const folders = new Set();
    for (const path of hidden) {
      const parts = path.split('/');
      while (parts.pop() && parts.length) folders.add(parts.join('/'));
    }
    const hiddenFolders = new Set([...(this.assetsVisible ? [] : this.assetFolders)]);
    for (const folder of folders)
      if (this.onlyContains(folder, (path) => hidden.has(path) || this.emptyFolderNotes.has(path)))
        hiddenFolders.add(folder);
    for (const title of doc.querySelectorAll(
      '.workspace-leaf-content[data-type="file-explorer"] .nav-file-title[data-path],.workspace-leaf-content[data-type="file-explorer"] .nav-folder-title[data-path]',
    )) {
      const parent = title.parentElement;
      if (!parent) continue;
      parent.classList.toggle(
        'ail-grouped-hidden',
        (title.classList.contains('nav-folder-title') ? hiddenFolders : hidden).has(
          title.getAttribute('data-path'),
        ),
      );
      if (parent.classList.contains('ail-library-parent') && !live.has(parent))
        parent.classList.remove('ail-library-parent');
    }
  }
  stop() {
    this.stopped = true;
    for (const doc of [...this.documents.keys()]) {
      this.unwatch(doc);
      for (const el of doc.querySelectorAll('.ail-library-notes,.ail-library-toggle,.ail-file-icon'))
        el.remove();
      for (const el of doc.querySelectorAll('.ail-library-parent,.ail-grouped-hidden'))
        el.classList.remove('ail-library-parent', 'ail-grouped-hidden');
    }
  }
}
module.exports = { children, LibraryTree };
