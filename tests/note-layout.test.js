const { test } = require('node:test');
const assert = require('node:assert/strict');
const N = require('../src/notes');
const YAML = require('yaml');
const yaml = { parse: YAML.parse, stringify: YAML.stringify };
test('hash image names receive readable tag-based note titles', () => {
  assert.equal(
    N.noteTitle({ name: '77e8c0b0b08e2f645d3ffbada44fde95.jpg', tags: ['roupas'] }, (x) =>
      x === 'Referência de imagem' ? 'Image reference' : x,
    ),
    'Image reference - roupas',
  );
  assert.equal(N.noteTitle({ name: 'Ciri armor.jpg', tags: ['roupas'] }), 'Ciri armor');
});
test('readable note names replace raw hashes but preserve descriptive titles', () => {
  assert.equal(
    N.noteName('77e8c0b0b08e2f645d3ffbada44fde95.jpg', () => 'Image reference'),
    'Image reference',
  );
  assert.equal(N.noteName('Valley guardian.jpg'), 'Valley guardian');
});
test('new notes use readable sections and compact source link, no visible markers', () => {
  const note = N.create(
    {
      id: 'i',
      name: 'Guardian',
      file: 'assets/a.png',
      note: 'Armor detail',
      tags: ['npc'],
      source: { imageUrl: 'https://example.com/a.png' },
    },
    yaml,
  );
  assert.ok(!note.includes(N.START));
  assert.match(note, /# Guardian/);
  const updated = N.write(note, { note: 'New annotation\n### Secondary detail\nText', tags: ['npc'] }, yaml);
  assert.equal(N.parse(updated, yaml).state.note, 'New annotation\n### Secondary detail\nText');
  assert.ok(updated.endsWith('## Desenvolvimento\n\n'));
});
test('legacy migration preserves annotation, free development text, source and custom metadata', () => {
  const old =
    '---\ntags: [npc]\ncustom: preserved\ngrimarium:\n  imageId: i\n---\n\n![[assets/a.png]]\n\n## Annotation\n' +
    N.START +
    '\nArmor\n' +
    N.END +
    '\n\n## Development\nFree prose\n';
  const result = N.modernize(old, yaml);
  assert.ok(!result.includes(N.START));
  assert.deepEqual(N.parse(result, yaml).state, { note: 'Armor', tags: ['npc'] });
  assert.equal(N.parse(result, yaml).data.custom, 'preserved');
  assert.ok(result.endsWith('## Development\nFree prose\n'));
  assert.throws(() => N.parse(old.replace(N.END, ''), yaml));
});
test('section sync ignores heading-like code and rejects missing or duplicate managed heading', () => {
  const base = N.create(
    { id: 'i', name: 'Guardian', file: 'assets/a.png', note: '```md\n## Anotação\n```', tags: [] },
    yaml,
  );
  assert.equal(N.parse(base, yaml).state.note, '```md\n## Anotação\n```');
  assert.throws(() => N.parse(base + '\n## Anotação\nDuplicate', yaml));
});
