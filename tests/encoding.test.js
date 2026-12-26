const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
test('ASCII bundle reconstructs correct Unicode labels and no gallery license button', () => {
  const raw = fs.readFileSync('dist/main.js', 'utf8');
  assert.ok(!/[^\x00-\x7f]/.test(raw));
  const s = raw.replace(/\\u([0-9a-f]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  for (const word of ['Anotação', 'Descrição', 'vínculos', 'Adicionar tag…', "button(chip, '×'"])
    assert.ok(s.includes(word), word);
  assert.ok(!/[\u00c3\u00c2][\u0080-\u00bf]/.test(s));
  assert.ok(!s.includes("button(bar,'Sobre /"));
  assert.ok(s.includes('class LibrarySettings'));
});
