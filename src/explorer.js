// AGPL-3.0-only. OpenAI Codex under direction of Arddhu.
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
class LibraryTree {
  constructor({ vault, workspace, notice }) {
    Object.assign(this, { vault, workspace, notice });
    this.catalogs = new Map();
    this.documents = new Map();
    this.open = new Set();
    this.stopped = false;
    this.revision = 0;
  }
  async refresh() {
    const revision = ++this.revision,
      files = this.vault.getFiles(),
      emptyFolderNotes = new Set(),
      entries = await Promise.all(
        files
          .filter((f) => f.extension === 'imagelib')
          .map(async (f) => {
            const folder = f.path.replace(/\.imagelib$/, '.notes'),
              index = folder + '/' + folder.split('/').pop() + '.md',
              indexFile = this.vault.getAbstractFileByPath(index);
            if (indexFile)
              try {
                if (!(await this.vault.read(indexFile)).trim()) emptyFolderNotes.add(index);
              } catch {}
            try {
              const data = JSON.parse(await this.vault.read(f));
              return data.type === 'arddhu-image-library' ? [f.path, children(data, this.vault)] : null;
            } catch {
              return null;
            }
          }),
      );
    if (this.stopped || revision !== this.revision) return;
    this.files = files;
    this.emptyFolderNotes = emptyFolderNotes;
    this.catalogs = new Map(entries.filter(Boolean));
    for (const doc of this.documents.keys()) this.render(doc);
  }
  watch(doc) {
    if (this.documents.has(doc) || !doc.defaultView?.MutationObserver) return;
    const observer = new doc.defaultView.MutationObserver(() => this.render(doc));
    this.documents.set(doc, { observer });
    observer.observe(doc.body, { childList: true, subtree: true });
    this.render(doc);
  }
  render(doc) {
    const state = this.documents.get(doc);
    if (!state || this.stopped) return;
    // Obsidian has no public API for explorer children. Scope this adapter to its
    // observed DOM and fall back to ordinary files if a future version changes it.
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
    const hiddenFolders = new Set();
    // Hide an otherwise empty note folder only when every file beneath it is
    // represented in this explorer. Mixed folders remain ordinary vault folders.
    const folders = new Set();
    for (const path of hidden) {
      const parts = path.split('/');
      parts.pop();
      while (parts.length) {
        folders.add(parts.join('/'));
        parts.pop();
      }
    }
    const files = this.files || [];
    for (const folder of folders) {
      const contents = files.filter((f) => f.path.startsWith(folder + '/'));
      if (contents.length && contents.every((f) => hidden.has(f.path) || this.emptyFolderNotes?.has(f.path)))
        hiddenFolders.add(folder);
    }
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
    for (const [doc, { observer }] of this.documents) {
      observer.disconnect();
      for (const el of doc.querySelectorAll('.ail-library-notes,.ail-library-toggle')) el.remove();
      for (const el of doc.querySelectorAll('.ail-library-parent,.ail-grouped-hidden'))
        el.classList.remove('ail-library-parent', 'ail-grouped-hidden');
    }
    this.documents.clear();
  }
}
module.exports = { children, LibraryTree };
