// AGPL-3.0-only. Original code by OpenAI Codex; reformatted by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
// All file reads/writes use the Obsidian Vault API.
function electron() {
  return require('electron');
}
function reveal(vault, file) {
  const full = vault.adapter.getFullPath?.(file);
  if (!full) throw Error('Esta biblioteca precisa estar em um vault local');
  electron().shell.showItemInFolder(full);
}
async function copyImage(vault, item, pngBytes) {
  const file = vault.getAbstractFileByPath(item.file);
  if (!file) throw Error('Imagem não encontrada');
  const bytes = pngBytes || (await vault.readBinary(file));
  const image = electron().nativeImage.createFromBuffer(Buffer.from(bytes));
  if (image.isEmpty()) throw Error('Não foi possível copiar este formato de imagem');
  electron().clipboard.writeImage(image);
}
function safeName(text) {
  return (
    String(text)
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
      .replace(/[. ]+$/, '')
      .slice(0, 100) || 'Imagem'
  );
}
async function exportEntries(vault, items, includeMetadata) {
  const entries = [],
    metadata = [],
    names = new Set();
  for (const item of items) {
    const file = vault.getAbstractFileByPath(item.file);
    if (!file) throw Error('Arquivo ausente: ' + item.file);
    const ext = /\.[a-z0-9]+$/i.exec(item.file)?.[0] || '.png';
    const base = safeName((item.name || 'Imagem').replace(/\.[^.]+$/, '')) + '-' + safeName(item.id);
    let name = base + ext,
      index = 1;
    while (names.has(name.toLowerCase())) name = base + '-' + index++ + ext;
    names.add(name.toLowerCase());
    entries.push({ name, data: new Uint8Array(await vault.readBinary(file)) });
    metadata.push({ ...item, exportedFile: name });
  }
  if (includeMetadata)
    entries.push({
      name: 'catalog.json',
      data: new TextEncoder().encode(
        JSON.stringify(
          { type: 'grimarium-export', schema: 1, exportedAt: new Date().toISOString(), items: metadata },
          null,
          2,
        ),
      ),
    });
  return entries;
}
// ZIP STORE: UTF-8 names, CRC32, no redundant recompression of images.
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function zip(entries) {
  if (entries.length > 65535) throw Error('Exporte menos arquivos por vez (limite ZIP: 65535)');
  const parts = [],
    directory = [];
  let offset = 0,
    centralSize = 0;
  for (const { name, data } of entries) {
    const filename = new TextEncoder().encode(name);
    if (filename.length > 65535 || data.byteLength > 0xffffffff) throw Error('Arquivo excede o limite ZIP');
    const crc = crc32(data),
      local = new Uint8Array(30 + filename.length),
      l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true);
    l.setUint16(6, 0x800, true);
    l.setUint16(12, 33, true);
    l.setUint32(14, crc, true);
    l.setUint32(18, data.byteLength, true);
    l.setUint32(22, data.byteLength, true);
    l.setUint16(26, filename.length, true);
    local.set(filename, 30);
    const central = new Uint8Array(46 + filename.length),
      c = new DataView(central.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x800, true);
    c.setUint16(14, 33, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, data.byteLength, true);
    c.setUint32(24, data.byteLength, true);
    c.setUint16(28, filename.length, true);
    c.setUint32(42, offset, true);
    central.set(filename, 46);
    parts.push(local, data);
    directory.push(central);
    offset += local.length + data.byteLength;
    centralSize += central.length;
    if (offset + centralSize + 22 > 0xffffffff) throw Error('Exporte uma seleção menor (limite ZIP: 4 GiB)');
  }
  const end = new Uint8Array(22),
    view = new DataView(end.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, entries.length, true);
  view.setUint16(10, entries.length, true);
  view.setUint32(12, centralSize, true);
  view.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type: 'application/zip' });
}
function downloadZip(entries, doc) {
  const win = doc.defaultView,
    url = win.URL.createObjectURL(zip(entries)),
    anchor = doc.createElement('a');
  anchor.href = url;
  anchor.download = 'Grimarium-' + new Date().toISOString().replace(/[:.]/g, '-') + '.zip';
  anchor.hidden = true;
  doc.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    win.setTimeout(() => win.URL.revokeObjectURL(url), 60000);
  }
}
async function exportToVault(vault, entries, parent) {
  parent = parent.trim().replace(/\/$/, '');
  if (!parent || /^[\\/]|:|\\/.test(parent) || parent.split('/').some((p) => !p || p === '.' || p === '..'))
    throw Error('Informe uma pasta relativa à raiz do vault');
  for (const { name } of entries)
    if (/[<>:"/\\|?*\x00-\x1f]/.test(name) || name === '.' || name === '..' || /[. ]$/.test(name))
      throw Error('Nome de exportação inválido');
  let at = '';
  for (const part of parent.split('/')) {
    at = at ? at + '/' + part : part;
    if (!vault.getAbstractFileByPath(at)) await vault.createFolder(at);
  }
  const base = parent + '/Grimarium-' + new Date().toISOString().replace(/[:.]/g, '-');
  let destination = base,
    index = 1;
  while (vault.getAbstractFileByPath(destination)) destination = base + '-' + index++;
  await vault.createFolder(destination);
  try {
    for (const { name, data } of entries)
      await vault.createBinary(destination + '/' + name, data.slice().buffer);
  } catch (error) {
    throw Error(error.message + ' (exportação parcial em ' + destination + ')');
  }
  return destination;
}
module.exports = { reveal, copyImage, exportEntries, zip, crc32, downloadZip, exportToVault };
