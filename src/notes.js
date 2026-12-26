// AGPL-3.0-only. Original code by OpenAI Codex; modified by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
const START = '<!-- grimarium:annotation:start -->';
const END = '<!-- grimarium:annotation:end -->';
// `quiet` problems are shown in the inspector only: they are normal while someone is still typing.
const problem = (message, quiet = false) => Object.assign(Error(message), { quiet });
const unsupported = (quiet) =>
  problem(
    'A anotação tem um título ## ou um bloco de código aberto. Use ### ou feche o bloco para sincronizar com a nota.',
    quiet,
  );
const sameTags = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const C = require('./catalog');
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
      fence = null,
      opened = 0;
    for (const line of text.slice(offset).split(/(?<=\n)/)) {
      const match = /^ {0,3}(`{3,}|~{3,})/.exec(line);
      if (match) {
        if (!fence) {
          fence = match[1];
          opened = offset;
        } else if (match[1][0] === fence[0] && match[1].length >= fence.length) fence = null;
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
    // An unclosed code block would swallow every following section into the annotation.
    if (fence && opened >= start && opened < end) throw unsupported(true);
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
  const rest = text.slice(parsed.end);
  const result =
    front +
    text.slice(parsed.frontEnd, parsed.start) +
    '\n' +
    next.note +
    (parsed.legacy ? '\n' : '\n\n') +
    rest;
  // Never store text that reads back differently or moves the boundary of the free sections.
  let check;
  try {
    check = parse(result, yaml);
  } catch {
    throw unsupported();
  }
  if (!equal(check.state, { note: next.note, tags: tags(next.tags) }) || result.slice(check.end) !== rest)
    throw unsupported();
  return result;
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
  if (catalog.note === note.note || note.note === baseline.note) result.note = catalog.note;
  else if (catalog.note === baseline.note) result.note = note.note;
  else conflicts.push('note');
  // Tags are a set: additions and removals from both sides combine, so they never conflict.
  const kept = (tag) =>
    !baseline.tags.includes(tag) || (catalog.tags.includes(tag) && note.tags.includes(tag));
  result.tags = sameTags(catalog.tags, note.tags)
    ? copy(catalog.tags)
    : [...new Set([...catalog.tags, ...note.tags])].filter(kept);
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
    C.embed(item.file),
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
  if (!base || /^[a-f\d-]{24,}$/i.test(base)) return t('Referência de imagem');
  // Device names cannot be files on Windows.
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base) ? '_' + base : base;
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
const key = (path, id) => path + '\n' + id;
class NoteSync {
  constructor({ vault, operations, yaml, notice = () => {}, changed = () => {}, settled = async () => {} }) {
    Object.assign(this, { vault, operations, yaml, notice, changed, settled });
    this.queue = Promise.resolve();
    this.catalogs = new Map();
    this.pending = new Map();
    this.failures = new Map();
    this.reported = new Map();
    this.stopped = false;
  }
  enqueue(fn) {
    const task = this.queue.then(fn);
    this.queue = task.catch(() => {});
    return task;
  }
  // Remembers which notes a catalog owns and returns the records whose note is behind.
  index(path, doc, text) {
    const notes = [],
      behind = [];
    for (const item of doc.items) {
      if (!item.attachedNote) continue;
      notes.push({ id: item.id, path: item.attachedNote.path });
      if (!item.attachedNote.sync || !equal(state(item), item.attachedNote.sync)) behind.push(item.id);
    }
    this.catalogs.set(path, { notes, text });
    return behind;
  }
  async scan() {
    for (const file of this.vault.getFiles().filter((f) => f.extension === 'imagelib'))
      try {
        const text = await this.vault.read(file),
          doc = JSON.parse(text);
        if (doc.type === 'arddhu-image-library') this.index(file.path, doc, text);
      } catch {}
  }
  // A file changed in the vault. Notes synchronize alone; an outside catalog edit synchronizes everything.
  schedule(path) {
    if (/\.imagelib$/i.test(path)) this.request(path, [], true);
    else
      for (const [catalog, { notes }] of this.catalogs) {
        const ids = notes.filter((n) => n.path === path).map((n) => n.id);
        if (ids.length) this.request(catalog, ids);
      }
  }
  request(catalog, ids, external = false) {
    if (this.stopped || (!ids.length && !external)) return;
    const waiting = this.pending.get(catalog);
    this.pending.set(catalog, {
      ids: new Set([...(waiting?.ids || []), ...ids]),
      external: external || !!waiting?.external,
    });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      const work = [...this.pending];
      this.pending.clear();
      for (const [path, { ids, external }] of work)
        this.syncCatalog(path, [...ids], external).catch((e) => this.notice(e.message));
    }, 250);
  }
  // Called after our own catalog writes.
  written(path, doc, text) {
    this.request(path, this.index(path, doc, text));
  }
  forget(path) {
    this.catalogs.delete(path);
    this.pending.delete(path);
  }
  moved(moves, follow) {
    for (const map of [this.failures, this.reported])
      for (const [at, value] of [...map]) {
        const [path, id] = at.split('\n');
        map.delete(at);
        map.set(key(follow(path, moves), id), value);
      }
    this.catalogs = new Map(
      [...this.catalogs].map(([path, { notes, text }]) => [
        follow(path, moves),
        { text, notes: notes.map((n) => ({ ...n, path: follow(n.path, moves) })) },
      ]),
    );
    this.pending = new Map([...this.pending].map(([path, ids]) => [follow(path, moves), ids]));
  }
  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.pending.clear();
  }
  failure(path, id) {
    return this.failures.get(key(path, id))?.message;
  }
  fail(path, item, error) {
    const at = key(path, item.id);
    const fresh = this.failures.get(at)?.message !== error.message;
    this.failures.set(at, error);
    if (!error.quiet) this.report(at, item.name + ': ' + error.message);
    if (fresh) this.changed(path, item.id);
  }
  report(at, message) {
    if (this.reported.get(at) === message) return;
    this.reported.set(at, message);
    this.notice(message);
  }
  succeed(path, id) {
    const at = key(path, id);
    this.reported.delete(at);
    if (this.failures.delete(at)) this.changed(path, id);
  }

  // Without `ids`, synchronizes every note. With `external`, does so only if someone else changed the file.
  async syncCatalog(path, ids = null, external = false) {
    let since = this.operations.mark;
    const locate = () => {
      path = this.operations.trace(path, since);
      since = this.operations.mark;
    };
    return this.enqueue(async () => {
      await this.settled();
      if (this.stopped) return;
      locate();
      const read = since; // Before reading: what follows may still carry paths from this moment.
      const file = this.vault.getAbstractFileByPath(path);
      if (!file) return this.forget(path);
      const text = await this.vault.read(file);
      if (external && text !== this.catalogs.get(path)?.text) ids = null;
      if (ids && !ids.length) return;
      let doc;
      try {
        doc = C.parseCatalog(text);
      } catch {
        return; // Half-synchronized or incompatible: the library view explains it.
      }
      this.index(path, doc, text);
      const targets = doc.items.filter((i) => i.attachedNote && (!ids || ids.includes(i.id)));
      const outcomes = [];
      for (const item of targets)
        try {
          outcomes.push(await this.reconcile(item, read));
        } catch (error) {
          locate();
          this.fail(path, item, error);
        }
      locate();
      await this.record(path, outcomes, read);
      locate();
      for (const outcome of outcomes)
        if (outcome.conflict)
          this.report(
            key(path, outcome.id),
            'Conflito na nota de ' + outcome.name + '. Abra Resolver na imagem; nenhum lado foi substituído.',
          );
        else this.succeed(path, outcome.id);
    });
  }

  // Brings one note up to date and describes what the catalog must record. Never writes the catalog.
  async reconcile(item, since, preference) {
    const notePath = this.operations.trace(item.attachedNote.path, since),
      noteFile = this.vault.getAbstractFileByPath(notePath);
    if (!noteFile) throw Error('Nota anexada ausente: ' + notePath);
    const text = await this.vault.read(noteFile),
      parsed = parse(text, this.yaml);
    if (parsed.data.grimarium?.imageId !== item.id)
      throw Error('O identificador da nota não corresponde à imagem');
    const baseline = item.attachedNote.sync,
      catalog = state(item),
      note = parsed.state;
    if (!baseline) throw Error('Sincronização sem referência inicial; reanexe a nota');
    const merged = merge(baseline, catalog, note);
    if (preference) {
      const conflict = item.attachedNote.conflict;
      if (!conflict || !equal(conflict.catalog, catalog) || !equal(conflict.note, note))
        throw Error('Os dados mudaram. Abra novamente a resolução de conflito.');
      for (const field of merged.conflicts)
        merged.state[field] = copy((preference === 'note' ? note : catalog)[field]);
      merged.conflicts = [];
    }
    const outcome = { id: item.id, name: item.name, notePath: item.attachedNote.path, seen: catalog };
    if (merged.conflicts.length) return { ...outcome, conflict: { catalog, note, fields: merged.conflicts } };
    const next = merged.state,
      formatted = modernize(text, this.yaml);
    if (!equal(note, next) || formatted !== text) {
      const replacement = write(formatted, next, this.yaml);
      const replace = (current) => {
        if (current !== text) throw Error('A nota mudou durante a sincronização. Tente novamente.');
        return replacement;
      };
      if (this.vault.process) await this.vault.process(noteFile, replace);
      else await this.vault.modify(noteFile, replace(await this.vault.read(noteFile)));
    }
    return { ...outcome, next };
  }

  // One catalog write for the whole round.
  async record(path, outcomes, since) {
    const touched = new Set();
    const apply = (docs) => {
      touched.clear();
      const items = new Map(docs[path].items.map((i) => [i.id, i]));
      for (const outcome of outcomes) {
        const item = items.get(outcome.id);
        if (!item?.attachedNote) continue;
        const now = (notePath) => this.operations.trace(notePath, since);
        if (now(item.attachedNote.path) !== now(outcome.notePath)) continue;
        const attached = item.attachedNote,
          before = JSON.stringify([item.note, item.tags, attached]);
        if (outcome.conflict) {
          if (equal(state(item), outcome.seen)) attached.conflict = outcome.conflict;
        } else {
          // The catalog may have been edited while the note was being written: `next` is what the
          // note holds now, so merge it with the newer catalog instead of reporting a conflict.
          const { state: result, conflicts } = merge(outcome.seen, state(item), outcome.next);
          for (const field of ['note', 'tags']) {
            if (conflicts.includes(field)) continue;
            if (field === 'note' ? item.note !== result.note : !sameTags(item.tags, result.tags))
              item[field] = copy(result[field]);
            attached.sync[field] = copy(outcome.next[field]);
          }
          if (!conflicts.length) delete attached.conflict;
        }
        if (JSON.stringify([item.note, item.tags, attached]) !== before) touched.add(item.id);
      }
    };
    if (!outcomes.length) return;
    const requested = this.operations.mark;
    const { docs } = await this.operations.transaction([path], 'Sincronizar nota', apply, { history: false });
    const doc = docs[path];
    path = this.operations.trace(path, requested);
    for (const id of touched) this.changed(path, id);
    // Whatever the catalog gained meanwhile still has to reach the notes.
    const ids = new Set(outcomes.filter((o) => !o.conflict).map((o) => o.id));
    this.request(
      path,
      this.index(path, doc, JSON.stringify(doc, null, 2)).filter((id) => ids.has(id)),
    );
  }

  resolve(path, id, side) {
    return this.enqueue(async () => {
      await this.settled();
      const since = this.operations.mark,
        item = await this.item(path, id);
      if (!item.attachedNote) throw Error('Imagem sem nota anexada');
      const outcome = await this.reconcile(item, since, side);
      await this.record(path, [outcome], since);
      this.succeed(path, id);
    });
  }
  async item(path, id) {
    const file = this.vault.getAbstractFileByPath(path);
    if (!file) throw Error('Biblioteca não encontrada');
    const item = C.parseCatalog(await this.vault.read(file)).items.find((i) => i.id === id);
    if (!item) throw Error('Imagem não encontrada');
    return item;
  }
  async attach(path, id, notePath) {
    return this.enqueue(async () => {
      const item = await this.item(path, id);
      if (item.attachedNote && this.vault.getAbstractFileByPath(item.attachedNote.path))
        return item.attachedNote.path;
      if (this.vault.getAbstractFileByPath(notePath)) throw Error('Já existe uma nota nesse caminho');
      const text = create(item, this.yaml);
      if (!equal(parse(text, this.yaml).state, state(item))) throw unsupported();
      await this.vault.create(notePath, text);
      await this.operations.transaction([path], 'Criar nota da imagem', (docs) => {
        const current = docs[path].items.find((i) => i.id === id);
        if (
          !current ||
          current.attachedNote?.path !== item.attachedNote?.path ||
          !equal(state(current), state(item))
        )
          throw Error('A imagem mudou; a nota criada foi preservada.');
        current.attachedNote = {
          path: notePath,
          sync: state(item),
          ...(item.attachedNote ? { recoveredFrom: copy(item.attachedNote) } : {}),
        };
      });
      this.succeed(path, id);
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
