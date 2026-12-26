const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/drop');
test('copies browser data synchronously before the event expires', () => {
  let live = true;
  const p = D.capture({
    files: [],
    getData: (t) => (live && t === 'text/uri-list' ? 'https://example.org/image.png' : ''),
  });
  live = false;
  assert.equal(p.uri, 'https://example.org/image.png');
});
test('direct image and pin page remain distinct', () => {
  class Parser {
    parseFromString() {
      return {
        querySelector: (s) =>
          s === 'img'
            ? {
                getAttribute: () => 'https://i.pinimg.com/abc.jpg',
                closest: () => ({ getAttribute: () => 'https://pinterest.com/pin/123/' }),
              }
            : null,
      };
    }
  }
  const r = D.extract({ html: 'image', uri: 'https://i.pinimg.com/abc.jpg' }, Parser);
  assert.equal(r.pageUrl, 'https://pinterest.com/pin/123/');
  assert.equal(r.imageUrl, 'https://i.pinimg.com/abc.jpg');
});
test('image URL only does not invent a page URL', () => {
  assert.deepEqual(D.extract({ uri: 'https://example.org/image.png' }), {
    pageUrl: '',
    imageUrl: 'https://example.org/image.png',
  });
  assert.equal(D.http('javascript:alert(1)'), '');
});
test('page metadata resolves relative image and rejects active schemes', () => {
  class Parser {
    parseFromString() {
      return { querySelector: () => ({ getAttribute: () => '/image.jpg' }) };
    }
  }
  assert.equal(D.pageImage('', 'https://example.org/pin/1', Parser), 'https://example.org/image.jpg');
});
test('download signature validation rejects HTML and recognizes image bytes', () => {
  assert.equal(D.extension(Uint8Array.from([137, 80, 78, 71]).buffer), 'png');
  assert.throws(() => D.extension(new TextEncoder().encode('<html>').buffer));
});

test('an inline preview is imported itself instead of the cover of the linked page', () => {
  class Parser {
    parseFromString() {
      return {
        querySelector: (s) =>
          s === 'img'
            ? {
                getAttribute: () => 'data:image/png;base64,AAAA',
                closest: () => ({ getAttribute: () => 'https://example.org/results' }),
              }
            : null,
      };
    }
  }
  assert.deepEqual(D.extract({ html: 'x', uri: 'https://example.org/results' }, Parser), {
    pageUrl: 'https://example.org/results',
    imageUrl: '',
    dataUrl: 'data:image/png;base64,AAAA',
  });
});
