// AGPL-3.0-only. Original code by OpenAI Codex; modified by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
const { tokens } = require('../vendor/query');
function createCatalog() {
  return {
    type: 'arddhu-image-library',
    schema: 1,
    display: { thumbnailSize: 180, name: true, tags: true, note: true },
    items: [],
  };
}
function parseCatalog(text) {
  const doc = JSON.parse(text);
  if (doc.type !== 'arddhu-image-library' || doc.schema !== 1 || !Array.isArray(doc.items))
    throw Error('Catálogo incompatível');
  const ids = new Set();
  for (const i of doc.items) {
    if (!i.id || ids.has(i.id) || !safePath(i.file) || !Array.isArray(i.tags) || !Array.isArray(i.links))
      throw Error('Registro inválido');
    if (i.thumbnail && !safePath(i.thumbnail)) throw Error('Miniatura inválida');
    if (
      i.versions !== undefined &&
      (!Array.isArray(i.versions) ||
        i.versions.some((v) => !v.id || !safePath(v.file) || (v.thumbnail && !safePath(v.thumbnail))))
    )
      throw Error('Versão inválida');
    if (
      i.attachedNote &&
      (!safePath(i.attachedNote.path) || !i.attachedNote.path.toLowerCase().endsWith('.md'))
    )
      throw Error('Nota anexada inválida');
    if (
      i.crops !== undefined &&
      (!Array.isArray(i.crops) ||
        i.crops.some((c) => !safePath(c.file) || !safePath(c.sourceFile) || !safePath(c.notePath)))
    )
      throw Error('Recorte inválido');
    ids.add(i.id);
  }
  doc.display = { ...createCatalog().display, ...doc.display };
  doc.display.thumbnailSize = Math.max(120, Math.min(360, Number(doc.display.thumbnailSize) || 180));
  return doc;
}
function safePath(p) {
  return (
    typeof p === 'string' &&
    p.length > 0 &&
    !/^[\\/]|:|\\/.test(p) &&
    !p.split('/').some((x) => x === '..' || x === '.' || !x)
  );
}
// Wikilinks cannot contain # ^ | [ ]; a percent-encoded Markdown embed can.
function embed(path) {
  return /[#^|[\]]/.test(path)
    ? '![](' + path.split('/').map(encodeURIComponent).join('/') + ')'
    : '![[' + path + ']]';
}
function filterItems(items, query) {
  return items.filter((i) =>
    tokens(query.toLowerCase()).every((t) => {
      if (t.startsWith('tag:')) return i.tags.some((v) => v.toLowerCase() === t.slice(4));
      if (t.startsWith('-tag:')) return !i.tags.some((v) => v.toLowerCase() === t.slice(5));
      return [i.name, i.note, i.file, i.source?.pageUrl, i.source?.imageUrl, ...i.tags, ...i.links]
        .join(' ')
        .toLowerCase()
        .includes(t);
    }),
  );
}
// Port of Grimorio image_ops.rs::make_thumb sizing: preserve aspect, never upscale.
function thumbSize(w, h, max = 360) {
  if (w <= 0 || h <= 0) throw Error('Dimensões inválidas');
  const scale = Math.min(1, max / Math.max(w, h));
  return [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))];
}
function tags(text) {
  return [
    ...new Set(
      text
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
}
function paletteColors(rgba) {
  const bins = new Map();
  for (let n = 0; n < rgba.length; n += 4) {
    if (rgba[n + 3] < 128) continue;
    const rgb = [rgba[n], rgba[n + 1], rgba[n + 2]].map((c) => Math.min(255, Math.floor(c / 32) * 32 + 16));
    const hex = '#' + rgb.map((c) => c.toString(16).padStart(2, '0')).join('');
    bins.set(hex, (bins.get(hex) || 0) + 1);
  }
  return [...bins]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([hex]) => hex);
}
const columns = [
  ['name', 'Nome', 'minmax(180px,1fr)'],
  ['tags', 'Tags', '160px'],
  ['note', 'Anotação', '200px'],
  ['type', 'Tipo', '48px'],
  ['dimensions', 'Dimensões', '110px'],
  ['size', 'Tamanho', '75px'],
  ['stars', 'Estrelas', '85px'],
  ['importedAt', 'Adicionada', '100px'],
  ['source', 'Origem', '160px'],
];
function visibleColumns(display) {
  const chosen = Array.isArray(display.listColumns)
    ? display.listColumns
    : ['name', 'type', 'dimensions', 'size', 'stars', 'importedAt'];
  return chosen.map((key) => columns.find((c) => c[0] === key)).filter(Boolean);
}
function sortItems(items, sort) {
  if (!sort?.key) return items;
  const value = (i) => {
    switch (sort.key) {
      case 'type':
        return i.file.split('.').pop();
      case 'dimensions':
        return (i.width || 0) * (i.height || 0);
      case 'size':
      case 'stars':
        return i[sort.key] || 0;
      case 'tags':
        return i.tags.join(', ');
      case 'source':
        return i.source?.pageUrl || i.source?.imageUrl || '';
      default:
        return i[sort.key] || '';
    }
  };
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const x = value(a.item),
        y = value(b.item);
      return (
        (typeof x === 'number'
          ? x - y
          : String(x).localeCompare(String(y), 'pt-BR', { numeric: true, sensitivity: 'base' })) *
          (sort.direction === 'desc' ? -1 : 1) || a.index - b.index
      );
    })
    .map((v) => v.item);
}
function mosaicLayout(items, width, target, gap = 10) {
  if (width <= 0) return [];
  const out = [];
  let row = [];
  let sum = 0;
  const flush = (last = false) => {
    const fitted = Math.max(1, (width - gap * (row.length - 1) - 12 * row.length) / sum);
    const height = last ? Math.min(target, fitted) : fitted;
    for (const entry of row) out.push({ width: Math.max(1, height * entry.ratio + 12 - 0.05), height });
    row = [];
    sum = 0;
  };
  for (const item of items) {
    const ratio = Math.max(0.1, Math.min(10, (item.width || 1) / (item.height || 1)));
    row.push({ ratio });
    sum += ratio;
    if (sum * target + 12 * row.length + gap * (row.length - 1) >= width) flush();
  }
  if (row.length) flush(true);
  return out;
}
module.exports = {
  createCatalog,
  parseCatalog,
  safePath,
  embed,
  filterItems,
  thumbSize,
  tags,
  paletteColors,
  columns,
  visibleColumns,
  sortItems,
  mosaicLayout,
};
