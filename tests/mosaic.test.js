const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mosaicLayout } = require('../src/catalog');
test('mosaic fills complete rows with proportional images at different widths and sizes', () => {
  const items = Array.from({ length: 26 }, (_, i) => ({
    width: [600, 736, 1200][i % 3],
    height: [1200, 1104, 900][i % 3],
  }));
  for (const width of [320, 780, 1200])
    for (const size of [120, 240, 360]) {
      const boxes = mosaicLayout(items, width, size);
      assert.equal(boxes.length, items.length);
      let used = 0,
        height = boxes[0].height,
        count = 0;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        assert.ok(b.width > 0 && b.width <= width);
        assert.ok(b.height > 0);
        assert.ok(Math.abs((b.width - 12 + 0.05) / b.height - items[i].width / items[i].height) < 0.001);
        if (count && (b.height !== height || used + 10 + b.width > width + 0.01)) {
          assert.ok(width - used < 1, `row leaves ${width - used}px`);
          used = 0;
          count = 0;
          height = b.height;
        }
        used += b.width + (count++ ? 10 : 0);
        assert.ok(used <= width + 0.01);
      }
    }
});
test('mosaic resizing changes width as well as height and avoids stretching a sparse last row', () => {
  const items = Array.from({ length: 20 }, () => ({ width: 600, height: 1200 }));
  const small = mosaicLayout(items, 800, 120),
    large = mosaicLayout(items, 800, 360);
  assert.ok(large[0].width > small[0].width);
  assert.ok(large[0].height > small[0].height);
  assert.equal(mosaicLayout(items.slice(0, 1), 800, 180)[0].height, 180);
});
