const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cropRect, board } = require('../src/creation');
test('crop coordinates support reverse drags, clamp bounds and preserve source coordinates', () => {
  assert.deepEqual(cropRect({ x: 95, y: 80 }, { x: 10, y: 20 }, 100, 100), {
    x: 10,
    y: 20,
    width: 85,
    height: 60,
  });
  assert.deepEqual(cropRect({ x: -10, y: -20 }, { x: 120, y: 200 }, 100, 80), {
    x: 0,
    y: 0,
    width: 100,
    height: 80,
  });
  assert.deepEqual(cropRect({ x: 100, y: 100 }, { x: 100, y: 100 }, 100, 100), {
    x: 99,
    y: 99,
    width: 1,
    height: 1,
  });
});
test('native Canvas board links image, comment and attached note with unique IDs and no overlap', () => {
  let id = 0;
  const items = Array.from({ length: 7 }, (_, n) => ({
    id: String(n),
    file: 'Images/' + n + '.png',
    name: 'Personagem ' + n,
    note: 'Comentário ' + n,
    tags: ['fantasia'],
    source: { pageUrl: 'https://example.com/' + n },
    attachedNote: n % 2 ? { path: 'Notes/' + n + '.md' } : null,
  }));
  const result = board(items, () => String(id++));
  assert.equal(
    new Set([...result.nodes, ...result.edges].map((n) => n.id)).size,
    result.nodes.length + result.edges.length,
  );
  const images = result.nodes.filter((n) => n.type === 'file' && n.file.startsWith('Images/'));
  assert.equal(images.length, 7);
  assert.equal(result.nodes.filter((n) => n.type === 'text').length, 7);
  assert.equal(result.nodes.filter((n) => n.type === 'file' && n.file.startsWith('Notes/')).length, 3);
  for (const edge of result.edges) {
    assert.ok(result.nodes.some((n) => n.id === edge.fromNode));
    assert.ok(result.nodes.some((n) => n.id === edge.toNode));
  }
  for (let i = 0; i < result.nodes.length; i++)
    for (let j = i + 1; j < result.nodes.length; j++) {
      const a = result.nodes[i],
        b = result.nodes[j];
      assert.ok(
        a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y,
      );
    }
  assert.match(result.nodes.find((n) => n.type === 'text').text, /Comentário 0/);
  assert.match(result.nodes.find((n) => n.type === 'text').text, /Origem: https:\/\/example.com\/0/);
});
