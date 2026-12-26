// AGPL-3.0-only. OpenAI Codex under direction of Arddhu.
const C = require('./catalog');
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
class Operations {
  constructor(storage) {
    this.storage = storage;
    this.history = [];
    this.queue = Promise.resolve();
  }
  enqueue(fn) {
    const task = this.queue.then(fn);
    this.queue = task.catch(() => {});
    return task;
  }
  async transaction(paths, label, edit, options = {}) {
    return this.enqueue(async () => {
      paths = [...new Set(paths)];
      const before = {},
        docs = {};
      for (const path of paths) {
        before[path] = await this.storage.read(path);
        docs[path] = C.parseCatalog(before[path]);
      }
      const result = await edit(docs);
      const after = {};
      for (const path of paths) {
        after[path] = JSON.stringify(docs[path], null, 2);
        C.parseCatalog(after[path]);
      }
      const written = [];
      try {
        for (const path of paths) {
          if (after[path] === before[path]) continue;
          if ((await this.storage.read(path)) !== before[path])
            throw Error('O catálogo mudou durante a operação: ' + path);
          await this.storage.write(path, after[path]);
          written.push(path);
        }
      } catch (error) {
        const failures = [];
        for (const path of written.reverse())
          try {
            await this.storage.write(path, before[path]);
          } catch (e) {
            failures.push(path);
          }
        if (failures.length) throw Error('Falha ao reverter: ' + failures.join(', ') + '. ' + error.message);
        throw error;
      }
      if (written.length && options.history !== false) {
        this.history.push({ label, before, after });
        if (this.history.length > 20) this.history.shift();
      }
      return { docs, result };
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
      const written = [];
      try {
        for (const path of Object.keys(entry.before)) {
          if ((await this.storage.read(path)) !== current[path])
            throw Error('O catálogo mudou durante a restauração: ' + path);
          await this.storage.write(path, restored[path]);
          written.push(path);
        }
      } catch (error) {
        for (const path of written) await this.storage.write(path, current[path]);
        throw error;
      }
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
    return this.transaction([source, target], 'Mover entre bibliotecas', (docs) => {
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
module.exports = { Operations, selectIds, imageState };
