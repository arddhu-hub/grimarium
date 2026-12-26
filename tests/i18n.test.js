const { test } = require('node:test');
const assert = require('node:assert/strict');
const I = require('../src/i18n');
const N = require('../src/notes');
const YAML = require('yaml');
test('English is the default and Portuguese can be selected without changing user content', () => {
  I.setLanguage(undefined);
  assert.equal(I.language(), 'en');
  assert.equal(I.translate('Criar nota'), 'Create note');
  assert.equal(I.translate('Recortar'), 'Crop');
  assert.equal(I.translate('Nome inventado pelo usuário'), 'Nome inventado pelo usuário');
  assert.equal(I.locale(), 'en-US');
  I.setLanguage('pt-BR');
  assert.equal(I.translate('Criar nota'), 'Criar nota');
  assert.equal(I.locale(), 'pt-BR');
  I.setLanguage('en');
});
test('image-note sections follow their creation language without visible technical markers', () => {
  const item = {
    id: 'i',
    file: 'Images/demo.png',
    note: 'A user description',
    tags: ['custom'],
    source: { pageUrl: 'https://example.com' },
  };
  I.setLanguage('en');
  const english = N.create(item, { parse: YAML.parse, stringify: YAML.stringify, t: I.translate });
  assert.match(english, /## Annotation/);
  assert.match(english, /## Development/);
  assert.match(english, /\[View source\]\(https/);
  assert.ok(!english.includes(N.START));
  I.setLanguage('pt-BR');
  const portuguese = N.create(item, { parse: YAML.parse, stringify: YAML.stringify, t: I.translate });
  assert.match(portuguese, /## Anotação/);
  assert.equal(N.parse(portuguese, { parse: YAML.parse }).state.note, 'A user description');
  assert.equal(N.parse(english, { parse: YAML.parse }).state.note, 'A user description');
  I.setLanguage('en');
});
test('service error notices translate without translating the image name', () => {
  I.setLanguage('en');
  assert.equal(
    I.message('Minha imagem: A nota mudou durante a sincronização. Tente novamente.'),
    'Minha imagem: The note changed during synchronization. Try again.',
  );
});
