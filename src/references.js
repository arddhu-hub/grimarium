// AGPL-3.0-only. Written with Claude (Anthropic) under direction of Arddhu, 2026-12-26.
// Vault renames applied to every catalog, open or closed.
const C = require('./catalog');

const step = (path, [from, to]) =>
  path === from ? to : path.startsWith(from + '/') ? to + path.slice(from.length) : path;
const follow = (path, moves) => (typeof path === 'string' ? moves.reduce(step, path) : path);

// Obsidian reports a folder rename once for the folder and again for every file beneath it.
function compress(moves) {
  const kept = [];
  for (const move of moves)
    if (!kept.some((parent) => move[0].startsWith(parent[0] + '/') && step(move[0], parent) === move[1]))
      kept.push(move);
  return kept;
}

function remapCatalog(doc, moves) {
  let changed = false;
  const fix = (owner, key, valid = C.safePath) => {
    const next = follow(owner[key], moves);
    if (next === owner[key] || !valid(next)) return;
    owner[key] = next;
    changed = true;
  };
  const markdown = (path) => C.safePath(path) && path.toLowerCase().endsWith('.md');
  for (const item of doc.items) {
    for (const state of [item, ...(item.versions || [])]) {
      fix(state, 'file');
      if (state.thumbnail) fix(state, 'thumbnail');
    }
    for (const index of item.links.keys()) fix(item.links, index);
    if (item.attachedNote) fix(item.attachedNote, 'path', markdown);
    for (const crop of item.crops || []) for (const key of ['file', 'sourceFile', 'notePath']) fix(crop, key);
  }
  return changed;
}

class ReferenceKeeper {
  constructor({ vault, operations, notice, renamed = () => {} }) {
    Object.assign(this, { vault, operations, notice, renamed });
    this.moves = [];
    this.running = Promise.resolve();
  }
  // Renames arrive synchronously in bursts; acting before the burst ends would use stale paths.
  rename(from, to) {
    const move = [from, to];
    if (compress([...this.moves, move]).length === this.moves.length) return;
    this.moves.push(move);
    this.operations.moves.push(move);
    this.timer ??= setTimeout(() => this.flush(), 0);
  }
  settled() {
    return this.moves.length ? this.flush() : this.running;
  }
  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    const { moves } = this;
    this.moves = [];
    if (moves.length)
      this.running = this.running.then(() => this.apply(moves)).catch((e) => this.notice(e.message));
    return this.running;
  }
  async apply(moves) {
    this.renamed(moves);
    await this.operations.remapHistory(moves);
    const needles = moves.map(([from]) => JSON.stringify(from).slice(1, -1));
    for (const file of this.vault.getFiles().filter((f) => f.extension === 'imagelib'))
      try {
        const text = await this.vault.read(file);
        if (!needles.some((needle) => text.includes(needle))) continue;
        await this.operations.transaction(
          [file.path],
          'Atualizar caminhos',
          (docs) => remapCatalog(docs[file.path], moves),
          { history: false },
        );
      } catch (error) {
        // One unreadable catalog must not stop the others from being repaired.
        this.notice(file.path + ': ' + error.message);
      }
  }
  stop() {
    clearTimeout(this.timer);
    this.timer = null;
    this.moves = [];
  }
}

module.exports = { follow, compress, remapCatalog, ReferenceKeeper };
