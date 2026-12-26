// AGPL-3.0-only. Original code by OpenAI Codex; modified by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
function http(value, base) {
  try {
    const u = new URL(value, base);
    return /^https?:$/.test(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
}
// Marks our own cards, so dropping one back on a library is not taken for an import.
const CARD_DRAG = 'application/x-grimarium-card';
const isCard = (data) => Array.from(data?.types || []).includes(CARD_DRAG);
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
    imageUrl = '',
    dataUrl = '';
  if (payload.html) {
    const doc = new Parser().parseFromString(payload.html, 'text/html');
    const img = doc.querySelector('img');
    const anchor = img?.closest('a') || doc.querySelector('a');
    pageUrl = http(anchor?.getAttribute('href'));
    const src = img?.getAttribute('src') || '';
    imageUrl = http(src, pageUrl || urls[0]);
    // An inline preview is the image that was dragged; the page behind it may show another one.
    if (/^data:image\//i.test(src)) dataUrl = src;
  }
  if (!dataUrl)
    imageUrl = imageUrl || urls.find((u) => /\.(png|jpe?g|gif|webp|bmp)(?:[?#]|$)/i.test(u)) || '';
  pageUrl = pageUrl || urls.find((u) => u !== imageUrl) || '';
  return dataUrl ? { pageUrl, imageUrl, dataUrl } : { pageUrl, imageUrl };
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
  throw Error('O conteúdo não é uma imagem PNG, JPEG, WebP, GIF ou BMP');
}
module.exports = { CARD_DRAG, isCard, http, capture, extract, pageImage, extension };
