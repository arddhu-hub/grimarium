// AGPL-3.0-only. Original code by OpenAI Codex; reformatted by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
function cropRect(start, end, width, height) {
  const x = Math.max(0, Math.min(width - 1, Math.floor(Math.min(start.x, end.x)))),
    y = Math.max(0, Math.min(height - 1, Math.floor(Math.min(start.y, end.y))));
  return {
    x,
    y,
    width: Math.max(1, Math.min(width - x, Math.ceil(Math.max(start.x, end.x)) - x)),
    height: Math.max(1, Math.min(height - y, Math.ceil(Math.max(start.y, end.y)) - y)),
  };
}
function board(items, uuid, t = (value) => value) {
  const nodes = [],
    edges = [];
  const cols = Math.min(3, Math.max(1, items.length));
  items.forEach((item, index) => {
    const x = (index % cols) * 560,
      y = Math.floor(index / cols) * 820;
    const imageId = uuid();
    nodes.push({ id: imageId, type: 'file', file: item.file, x, y, width: 480, height: 420 });
    const textId = uuid();
    nodes.push({
      id: textId,
      type: 'text',
      text:
        item.name +
        '\n\n' +
        (item.note || '') +
        (item.tags.length ? '\n\n' + item.tags.map((t) => '#' + t).join(' ') : '') +
        (item.source?.pageUrl || item.source?.imageUrl
          ? '\n\n' + t('Origem: ') + (item.source.pageUrl || item.source.imageUrl)
          : ''),
      x,
      y: y + 450,
      width: 480,
      height: 190,
    });
    edges.push({ id: uuid(), fromNode: imageId, fromSide: 'bottom', toNode: textId, toSide: 'top' });
    if (item.attachedNote) {
      const noteId = uuid();
      nodes.push({
        id: noteId,
        type: 'file',
        file: item.attachedNote.path,
        x,
        y: y + 670,
        width: 480,
        height: 100,
      });
      edges.push({ id: uuid(), fromNode: textId, fromSide: 'bottom', toNode: noteId, toSide: 'top' });
    }
  });
  return { nodes, edges };
}
module.exports = { cropRect, board };
