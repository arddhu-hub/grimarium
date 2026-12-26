// AGPL-3.0-only. OpenAI Codex under direction of Arddhu.
const START = '<!-- grimarium:annotation:start -->';
const END = '<!-- grimarium:annotation:end -->';
const copy = (x) => JSON.parse(JSON.stringify(x));
function tags(value) {
  if (value === undefined || value === null) return [];
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[,\s]+/) : null;
  if (!list || list.some((t) => typeof t !== 'string'))
    throw Error('Tags da nota devem ser texto ou uma lista de textos');
  return [...new Set(list.map((t) => t.trim().replace(/^#/, '')).filter(Boolean))];
}
function state(item) {
  return { note: String(item.note || '').replace(/\r\n/g, '\n'), tags: tags(item.tags) };
}
function equal(a, b) {
  return a.note === b.note && JSON.stringify([...a.tags].sort()) === JSON.stringify([...b.tags].sort());
}
function parse(text, yaml) {
  const front = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!front) throw Error('A nota anexada precisa manter o YAML inicial');
  const data = yaml.parse(front[1]);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('YAML da nota inválido');
  const a = text.indexOf(START, front[0].length),
    b = text.indexOf(END, a + START.length);
  let start,
    end,
    legacy = false;
  if (a >= 0 || text.includes(END)) {
    if (
      a < 0 ||
      b < 0 ||
      text.indexOf(START, a + START.length) >= 0 ||
      text.indexOf(END, b + END.length) >= 0
    )
      throw Error('Mantenha um único par de marcadores da Anotação na nota');
    start = a + START.length;
    end = b;
    legacy = true;
  } else {
    // Only a level-two managed heading delimits the short annotation. Ignore
    // heading-like text inside fenced code blocks and preserve every other section.
    const headings = [];
    let offset = front[0].length,
      fence = null;
    for (const line of text.slice(offset).split(/(?<=\n)/)) {
      const match = /^ {0,3}(`{3,}|~{3,})/.exec(line);
      if (match) {
        if (!fence) fence = match[1];
        else if (match[1][0] === fence[0] && match[1].length >= fence.length) fence = null;
      } else if (!fence) {
        const h = /^##[ \t]+(.+?)\s*\r?\n?$/.exec(line);
        if (h) headings.push({ label: h[1], offset, end: offset + line.length });
      }
      offset += line.length;
    }
    const label = data.grimarium?.annotationHeading || 'Annotation';
    const found = headings.filter((h) => h.label === label);
    if (found.length !== 1) throw Error('Mantenha um único título da seção de anotação na nota');
    const heading = found[0];
    start = heading.end;
    end = headings.find((h) => h.offset > heading.offset)?.offset ?? text.length;
  }
  const raw = text.slice(start, end);
  const note = raw
    .replace(/^\r?\n/, '')
    .replace(legacy ? /\r?\n$/ : /(?:\r?\n){1,2}$/, '')
    .replace(/\r\n/g, '\n');
  return { data, state: { note, tags: tags(data.tags) }, frontEnd: front[0].length, start, end, legacy };
}
function write(text, next, yaml) {
  if (next.note.includes(START) || next.note.includes(END))
    throw Error('A anotação não pode conter marcadores internos de sincronização');
  const parsed = parse(text, yaml);
  const data = { ...parsed.data, tags: tags(next.tags) };
  const front =
    JSON.stringify(parsed.state.tags) === JSON.stringify(next.tags)
      ? text.slice(0, parsed.frontEnd)
      : '---\n' + yaml.stringify(data).trimEnd() + '\n---\n';
  return (
    front +
    text.slice(parsed.frontEnd, parsed.start) +
    '\n' +
    next.note +
    (parsed.legacy ? '\n' : '\n\n') +
    text.slice(parsed.end)
  );
}
function modernize(text, yaml) {
  const parsed = parse(text, yaml);
  if (!parsed.legacy) return text;
  const before = text.slice(parsed.frontEnd, parsed.start - START.length);
  const heading = /^##[ \t]+(.+?)\s*\r?\n[ \t\r\n]*$/m.exec(before);
  if (!heading || heading.index + heading[0].length !== before.length) return text;
  const data = { ...parsed.data, grimarium: { ...parsed.data.grimarium, annotationHeading: heading[1] } };
  const body = text
    .slice(parsed.frontEnd)
    .replace(START + '\r\n', '')
    .replace(START + '\n', '')
    .replace(END + '\r\n', '')
    .replace(END + '\n', '');
  // Refuse inline/custom marker layouts rather than rewrite arbitrary prose.
  if (body.includes(START) || body.includes(END)) return text;
  return '---\n' + yaml.stringify(data).trimEnd() + '\n---\n' + body;
}
function merge(baseline, catalog, note) {
  const result = {},
    conflicts = [];
  for (const key of ['note', 'tags']) {
    const same = (a, b) =>
      key === 'tags' ? JSON.stringify([...a].sort()) === JSON.stringify([...b].sort()) : a === b;
    if (same(catalog[key], note[key])) result[key] = copy(catalog[key]);
    else if (same(catalog[key], baseline[key])) result[key] = copy(note[key]);
    else if (same(note[key], baseline[key])) result[key] = copy(catalog[key]);
    else conflicts.push(key);
  }
  return { state: result, conflicts };
}
function create(item, yaml) {
  const t = yaml.t || ((value) => value);
  const current = state(item),
    source = item.source?.pageUrl || item.source?.imageUrl;
  const heading = t('Anotação');
  return [
    '---',
    yaml
      .stringify({ tags: current.tags, grimarium: { imageId: item.id, annotationHeading: heading } })
      .trimEnd(),
    '---',
    '',
    '# ' + noteTitle(item, t),
    '',
    '![[' + item.file + ']]',
    '',
    source
      ? '[' + t('Ver origem') + '](' + source.replace(/[\s()]/g, (c) => encodeURIComponent(c)) + ')'
      : '',
    '',
    '## ' + heading,
    '',
    current.note,
    '',
    '## ' + t('Desenvolvimento'),
    '',
    '',
  ].join('\n');
}
function noteName(name, t = (x) => x) {
  const base = String(name || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/[. ]+$/, '')
    .slice(0, 100);
  return !base || /^[a-f\d-]{24,}$/i.test(base) ? t('Referência de imagem') : base;
}
function noteTitle(item, t = (x) => x) {
  const base = noteName(item.name, t);
  if (base !== t('Referência de imagem')) return base;
  const label = (item.tags || [])
    .slice(0, 2)
    .join(' - ')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/[. ]+$/, '')
    .slice(0, 60);
  return base + (label ? ' - ' + label : '');
}
class NoteSync {
  constructor({ vault, operations, yaml, notice = () => {}, changed = () => {} }) {
    Object.assign(this, { vault, operations, yaml, notice, changed });
    this.queue = Promise.resolve();
    this.catalogs = new Map();
    this.pending = new Set();
    this.reported = new Set();
    this.stopped = false;
  }
  enqueue(fn) {
    const task = this.queue.then(fn);
    this.queue = task.catch(() => {});
    return task;
  }
  index(path, doc) {
    this.catalogs.set(
      path,
      doc.items.filter((i) => i.attachedNote).map((i) => ({ id: i.id, path: i.attachedNote.path })),
    );
  }
  async scan() {
    for (const file of this.vault.getFiles().filter((f) => f.extension === 'imagelib'))
      try {
        const doc = JSON.parse(await this.vault.read(file));
        if (doc.type === 'arddhu-image-library') this.index(file.path, doc);
      } catch {}
  }
  schedule(path) {
    if (this.stopped) return;
    for (const [catalog, notes] of this.catalogs)
      if (path === catalog || notes.some((n) => n.path === path)) this.pending.add(catalog);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      const paths = [...this.pending];
      this.pending.clear();
      for (const catalog of paths) this.syncCatalog(catalog).catch((e) => this.notice(e.message));
    }, 250);
  }
  stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.pending.clear();
  }
  rename(oldPath, newPath) {
    return this.enqueue(async () => {
      if (this.catalogs.has(oldPath)) {
        this.catalogs.set(newPath, this.catalogs.get(oldPath));
        this.catalogs.delete(oldPath);
      }
      const fix = (path) =>
        path === oldPath || path?.startsWith(oldPath + '/') ? newPath + path.slice(oldPath.length) : path;
      for (const [catalog, notes] of this.catalogs) {
        if (!notes.some((n) => fix(n.path) !== n.path)) continue;
        const result = await this.operations.transaction(
          [catalog],
          'Atualizar caminho da nota',
          (docs) => {
            for (const item of docs[catalog].items) {
              if (item.attachedNote) item.attachedNote.path = fix(item.attachedNote.path);
              for (const crop of item.crops || []) crop.notePath = fix(crop.notePath);
            }
          },
          { history: false },
        );
        this.index(catalog, result.docs[catalog]);
      }
    });
  }
  async syncCatalog(path) {
    return this.enqueue(async () => {
      if (this.stopped) return;
      const file = this.vault.getAbstractFileByPath(path);
      if (!file) return;
      const doc = JSON.parse(await this.vault.read(file));
      this.index(path, doc);
      for (const item of doc.items.filter((i) => i.attachedNote))
        try {
          await this.syncItem(path, item.id);
        } catch (e) {
          const key = path + item.id + e.message;
          if (!this.reported.has(key)) {
            this.reported.add(key);
            this.notice(item.name + ': ' + e.message);
          }
        }
    });
  }
  async snapshot(path, id) {
    const file = this.vault.getAbstractFileByPath(path);
    if (!file) throw Error('Biblioteca não encontrada');
    const doc = JSON.parse(await this.vault.read(file));
    const item = doc.items.find((i) => i.id === id);
    if (!item?.attachedNote) throw Error('Imagem sem nota anexada');
    const noteFile = this.vault.getAbstractFileByPath(item.attachedNote.path);
    if (!noteFile) throw Error('Nota anexada ausente: ' + item.attachedNote.path);
    const text = await this.vault.read(noteFile);
    const parsed = parse(text, this.yaml);
    if (parsed.data.grimarium?.imageId !== id)
      throw Error('O identificador da nota não corresponde à imagem');
    return { item, noteFile, text, note: parsed.state, catalog: state(item) };
  }
  async syncItem(path, id, preference) {
    const snapshot = await this.snapshot(path, id),
      { item, noteFile, text, note, catalog } = snapshot;
    const baseline = item.attachedNote.sync;
    if (!baseline) throw Error('Sincronização sem referência inicial; reanexe a nota');
    const merged = merge(baseline, catalog, note);
    if (preference) {
      const conflict = item.attachedNote.conflict;
      if (!conflict || !equal(conflict.catalog, catalog) || !equal(conflict.note, note))
        throw Error('Os dados mudaram. Abra novamente a resolução de conflito.');
      const selected = preference === 'note' ? note : catalog;
      for (const field of merged.conflicts) merged.state[field] = copy(selected[field]);
      merged.conflicts = [];
    }
    if (merged.conflicts.length) {
      const conflict = { catalog, note, fields: merged.conflicts };
      if (JSON.stringify(item.attachedNote.conflict) !== JSON.stringify(conflict))
        await this.commit(path, id, snapshot, (current) => {
          current.attachedNote.conflict = conflict;
        });
      const key = path + id + JSON.stringify(conflict);
      if (!this.reported.has(key)) {
        this.reported.add(key);
        this.notice(
          'Conflito na nota de ' + item.name + '. Abra Resolver na imagem; nenhum lado foi substituído.',
        );
      }
      return { conflict };
    }
    const next = merged.state;
    const formatted = modernize(text, this.yaml);
    if (!equal(note, next) || formatted !== text) {
      const replacement = write(formatted, next, this.yaml);
      const replace = (current) => {
        if (current !== text) throw Error('A nota mudou durante a sincronização. Tente novamente.');
        return replacement;
      };
      if (this.vault.process) await this.vault.process(noteFile, replace);
      else {
        const current = await this.vault.read(noteFile);
        await this.vault.modify(noteFile, replace(current));
      }
    }
    if (!equal(catalog, next) || !equal(baseline, next) || item.attachedNote.conflict)
      await this.commit(path, id, snapshot, (current) => {
        current.note = next.note;
        current.tags = next.tags;
        current.attachedNote.sync = copy(next);
        delete current.attachedNote.conflict;
      });
    return { state: next };
  }
  async commit(path, id, snapshot, edit) {
    const result = await this.operations.transaction(
      [path],
      'Sincronizar nota',
      (docs) => {
        const current = docs[path].items.find((i) => i.id === id);
        if (
          !current?.attachedNote ||
          current.attachedNote.path !== snapshot.item.attachedNote.path ||
          !equal(state(current), snapshot.catalog)
        )
          throw Error('A imagem mudou durante a sincronização. Tente novamente.');
        edit(current);
      },
      { history: false },
    );
    this.index(path, result.docs[path]);
    this.changed(path, id);
  }
  resolve(path, id, side) {
    return this.enqueue(() => this.syncItem(path, id, side));
  }
  async attach(path, id, notePath) {
    return this.enqueue(async () => {
      const catalog = JSON.parse(await this.vault.read(this.vault.getAbstractFileByPath(path))),
        item = catalog.items.find((i) => i.id === id);
      if (!item) throw Error('Imagem não encontrada');
      if (item.attachedNote && this.vault.getAbstractFileByPath(item.attachedNote.path))
        return item.attachedNote.path;
      if (this.vault.getAbstractFileByPath(notePath)) throw Error('Já existe uma nota nesse caminho');
      await this.vault.create(notePath, create(item, this.yaml));
      const result = await this.operations.transaction([path], 'Criar nota da imagem', (docs) => {
        const current = docs[path].items.find((i) => i.id === id);
        if (
          !current ||
          current.attachedNote?.path !== item.attachedNote?.path ||
          (current.attachedNote && this.vault.getAbstractFileByPath(current.attachedNote.path)) ||
          !equal(state(current), state(item))
        )
          throw Error('A imagem mudou; a nota criada foi preservada.');
        current.attachedNote = {
          path: notePath,
          sync: state(item),
          ...(item.attachedNote ? { recoveredFrom: copy(item.attachedNote) } : {}),
        };
      });
      this.index(path, result.docs[path]);
      return notePath;
    });
  }
}
module.exports = {
  START,
  END,
  tags,
  state,
  equal,
  parse,
  write,
  modernize,
  merge,
  create,
  noteName,
  noteTitle,
  NoteSync,
};
