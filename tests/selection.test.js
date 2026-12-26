const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rectangle, hitIds } = require('../src/selection');
const card = (id, left, top, right, bottom) => ({
  id,
  rect: { left, top, right, bottom, width: right - left, height: bottom - top },
});
test('marquee handles reverse drags and includes intersecting cards only', () => {
  const box = rectangle({ x: 160, y: 160 }, { x: 10, y: 10 }),
    cards = [card('a', 0, 0, 50, 50), card('b', 100, 100, 180, 180), card('c', 200, 200, 250, 250)];
  assert.deepEqual([...hitIds(cards, box)], ['a', 'b']);
});
test('marquee replaces selection normally, adds with modifiers, and excludes zero-area cards', () => {
  const cards = [card('a', 0, 0, 40, 40), card('b', 80, 0, 120, 40), card('hidden', 10, 10, 10, 10)],
    box = rectangle({ x: 1, y: 1 }, { x: 30, y: 30 });
  assert.deepEqual([...hitIds(cards, box, ['b'])], ['a']);
  assert.deepEqual([...hitIds(cards, box, ['b'], true)], ['b', 'a']);
});
