// AGPL-3.0-only. OpenAI Codex under direction of Arddhu, 2026-11-27.
function http(value, base) {
  try {
    const u = new URL(value, base);
    return /^https?:$/.test(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
}
function capture(data) {
  const read = (t) => {
    try {
      return data.getData(t) || '';
    } catch {
      return '';
    }
  };
  return {
    files: Array.from(data.files || []),
    html: read('text/html'),
    uri: read('text/uri-list'),
    text: read('text/plain'),
  };
}
function extract(payload, Parser) {
  const urls = (payload.uri || payload.text || '')
    .split(/\r?\n/)
    .filter((s) => !s.startsWith('#'))
    .map((s) => http(s.trim()))
    .filter(Boolean);
  let pageUrl = '',
    imageUrl = '';
  if (payload.html) {
    const doc = new Parser().parseFromString(payload.html, 'text/html');
    const img = doc.querySelector('img');
    const anchor = img?.closest('a') || doc.querySelector('a');
    pageUrl = http(anchor?.getAttribute('href'));
    imageUrl = http(img?.getAttribute('src'), pageUrl || urls[0]);
  }
  imageUrl = imageUrl || urls.find((u) => /\.(png|jpe?g|gif|webp|bmp)(?:[?#]|$)/i.test(u)) || '';
  pageUrl = pageUrl || urls.find((u) => u !== imageUrl) || '';
  return { pageUrl, imageUrl };
}
function pageImage(html, base, Parser) {
  const doc = new Parser().parseFromString(html, 'text/html');
  return http(
    doc.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
      doc.querySelector('meta[name="twitter:image"]')?.getAttribute('content'),
    base,
  );
}
function extension(bytes) {
  const b = new Uint8Array(bytes);
  if (b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71) return 'png';
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return 'jpg';
  const s = String.fromCharCode(...b.slice(0, 12));
  if (s.startsWith('GIF8')) return 'gif';
  if (s.startsWith('RIFF') && s.slice(8) === 'WEBP') return 'webp';
  if (s.startsWith('BM')) return 'bmp';
  throw Error('A resposta não contém uma imagem compatível');
}
module.exports = { http, capture, extract, pageImage, extension };
