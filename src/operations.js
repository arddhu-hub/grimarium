// AGPL-3.0-only. Original code by OpenAI Codex; modified by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
const C = require('./catalog');
const { remapCatalog, follow } = require('./references');
const clone = (value) => JSON.parse(JSON.stringify(value));
function content(text) {
  const doc = C.parseCatalog(text);
  delete doc.display;
  for (const item of doc.items)
    if (item.attachedNote) {
      delete item.attachedNote.sync;
      delete item.attachedNote.conflict;
    }
  return JSON.stringify(doc);
}
const imageFields = ['file', 'thumbnail', 'hash', 'hashAlgorithm', 'width', 'height', 'size', 'palette'];
function imageState(item) {
  return Object.fromEntries(imageFields.filter((k) => item[k] !== undefined).map((k) => [k, clone(item[k])]));
}
function applyImage(item, state) {
  for (const k of imageFields) delete item[k];
  Object.assign(item, imageState(state));
}
function selectIds(ids, id, items, { toggle = false, range = false, anchor } = {}) {
  const next = new Set(ids);
  const keys = items.map((i) => i.id);
  if (range && keys.includes(anchor)) {
    const a = keys.indexOf(anchor),
      b = keys.indexOf(id);
    for (const key of keys.slice(Math.min(a, b), Math.max(a, b) + 1)) next.add(key);
  } else if (toggle) {
    if (next.has(id)) next.delete(id);
    else next.add(id);
  } else return new Set([id]);
  return next;
}
const RETRIES = 3;
class Conflict extends Error {}

// The only path that writes catalogs. `storage.write(path, text, expected)` must refuse to
// write when the stored text is no longer `expected`, by throwing `storage.Conflict`.
class Operations {
  constructor(storage) {
    this.storage = storage;
    this.history = [];
    this.moves = [];
    this.queue = Promise.resolve();
  }
  // Work requested before a rename may run after it: `trace(path, since)` tells where the file is now.
  get mark() {
    return this.moves.length;
  }
  trace(path, since) {
    return follow(path, this.moves.slice(since));
  }
  enqueue(fn) {
    const task = this.queue.then(fn);
    this.queue = task.catch(() => {});
    return task;
  }
  async writeAll(paths, before, after, changedMessage, at) {
    const written = [];
    try {
      for (const path of paths) {
        if (after[path] === before[path]) continue;
        if ((await this.storage.read(at(path))) !== before[path])
          throw new Conflict(changedMessage + at(path));
        await this.storage.write(at(path), after[path], before[path]);
        written.push(path);
      }
    } catch (error) {
      const failures = [];
      for (const path of [...written].reverse())
        try {
          await this.storage.write(at(path), before[path], after[path]);
        } catch {
          failures.push(path);
        }
      if (failures.length)
        throw Error('Falha ao reverter: ' + failures.join(', ') + '. ' + error.message, { cause: error });
      throw error;
    }
    return written;
  }
  // `edit` may run again when another program changes the file meanwhile, so it must only touch `docs`.
  // `docs` keeps the requested paths as keys even if a catalog is renamed meanwhile.
  async transaction(paths, label, edit, options = {}) {
    const since = this.mark,
      at = (path) => this.trace(path, since);
    return this.enqueue(async () => {
      paths = [...new Set(paths)];
      for (let attempt = 1; ; attempt++) {
        const before = {},
          docs = {};
        for (const path of paths) {
          before[path] = await this.storage.read(at(path));
          docs[path] = C.parseCatalog(before[path]);
        }
        const result = await edit(docs);
        const after = {};
        for (const path of paths) {
          after[path] = JSON.stringify(docs[path], null, 2);
          C.parseCatalog(after[path]);
        }
        try {
          const written = await this.writeAll(
            paths,
            before,
            after,
            'O catálogo mudou durante a operação: ',
            at,
          );
          if (written.length && options.history !== false) {
            const current = (texts) =>
              Object.fromEntries(Object.entries(texts).map(([path, text]) => [at(path), text]));
            this.history.push({ label, before: current(before), after: current(after) });
            if (this.history.length > 20) this.history.shift();
          }
          return { docs, result };
        } catch (error) {
          if (!(error instanceof Conflict) || attempt >= RETRIES) throw error;
        }
      }
    });
  }
  async display(path, patch) {
    return this.transaction([path], 'Exibição', (docs) => Object.assign(docs[path].display, clone(patch)), {
      history: false,
    });
  }
  // Undo snapshots follow renamed files, otherwise a rename would disable every earlier Undo.
  remapHistory(moves) {
    return this.enqueue(() => {
      const remap = (texts) =>
        Object.fromEntries(
          Object.entries(texts).map(([path, text]) => {
            const doc = JSON.parse(text);
            remapCatalog(doc, moves);
            return [follow(path, moves), JSON.stringify(doc, null, 2)];
          }),
        );
      this.history = this.history.map((entry) => ({
        ...entry,
        before: remap(entry.before),
        after: remap(entry.after),
      }));
    });
  }
  async undo() {
    return this.enqueue(async () => {
      const entry = this.history.at(-1);
      if (!entry) throw Error('Nenhuma ação para desfazer nesta sessão');
      const current = {},
        restored = {};
      for (const path of Object.keys(entry.after)) {
        current[path] = await this.storage.read(path);
        if (content(current[path]) !== content(entry.after[path]))
          throw Error(
            'O catálogo mudou desde a ação. Desfazer foi bloqueado para preservar essas alterações.',
          );
        const doc = C.parseCatalog(entry.before[path]),
          now = C.parseCatalog(current[path]);
        doc.display = now.display;
        for (const item of doc.items) {
          const active = now.items.find((i) => i.id === item.id);
          if (item.attachedNote && active?.attachedNote?.path === item.attachedNote.path) {
            item.attachedNote.sync = active.attachedNote.sync;
            delete item.attachedNote.conflict;
          }
        }
        restored[path] = JSON.stringify(doc, null, 2);
      }
      // Reverse order: moved records return to their source before leaving the destination.
      await this.writeAll(
        Object.keys(entry.before).reverse(),
        current,
        restored,
        'O catálogo mudou durante a restauração: ',
        (path) => path,
      );
      this.history.pop();
      return entry;
    });
  }
  async patch(path, ids, patch, label = 'Editar imagem') {
    return this.transaction([path], label, (docs) => {
      for (const item of docs[path].items.filter((i) => ids.includes(i.id))) {
        Object.assign(item, clone(patch), { modifiedAt: new Date().toISOString() });
      }
    });
  }
  async tags(path, ids, text, remove = false) {
    return this.transaction([path], remove ? 'Remover tags' : 'Adicionar tags', (docs) => {
      const tags = C.tags(text);
      for (const item of docs[path].items.filter((i) => ids.includes(i.id)))
        item.tags = remove
          ? item.tags.filter((t) => !tags.includes(t))
          : C.tags([...item.tags, ...tags].join(','));
    });
  }
  async trash(path, ids, restore = false) {
    return this.patch(
      path,
      ids,
      { trashed: !restore, trashedAt: restore ? null : new Date().toISOString() },
      restore ? 'Restaurar imagens' : 'Enviar à lixeira',
    );
  }
  async move(source, target, ids) {
    if (source === target) throw Error('Escolha outra biblioteca');
    // Destination first: an interruption between both writes duplicates records instead of losing them.
    return this.transaction([target, source], 'Mover entre bibliotecas', (docs) => {
      const moving = docs[source].items.filter((i) => ids.includes(i.id));
      if (moving.some((i) => docs[target].items.some((t) => t.id === i.id)))
        throw Error('A biblioteca de destino já contém um destes registros');
      // Keep real file paths unchanged: existing note embeds and Canvas nodes stay valid.
      docs[target].items.push(...moving);
      docs[source].items = docs[source].items.filter((i) => !ids.includes(i.id));
    });
  }
  async version(path, id, state, label, uuid) {
    return this.transaction([path], 'Criar versão', (docs) => {
      const item = docs[path].items.find((i) => i.id === id);
      if (!item) throw Error('Imagem não encontrada');
      item.versions ??= [];
      if (!item.versions.length)
        item.versions.push({
          id: 'original',
          label: 'Original',
          createdAt: item.importedAt,
          ...imageState(item),
        });
      const version = { id: uuid, label, createdAt: new Date().toISOString(), ...state };
      item.versions.push(version);
      item.activeVersion = uuid;
      applyImage(item, version);
    });
  }
  async activate(path, id, versionId) {
    return this.transaction([path], 'Trocar versão', (docs) => {
      const item = docs[path].items.find((i) => i.id === id),
        version = item?.versions?.find((v) => v.id === versionId);
      if (!version) throw Error('Versão não encontrada');
      applyImage(item, version);
      item.activeVersion = versionId;
    });
  }
}
module.exports = { Operations, Conflict, selectIds, imageState };
