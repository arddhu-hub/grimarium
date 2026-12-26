// AGPL-3.0-only. OpenAI Codex under direction of Arddhu.
function rectangle(a, b) {
  return {
    left: Math.min(a.x, b.x),
    top: Math.min(a.y, b.y),
    right: Math.max(a.x, b.x),
    bottom: Math.max(a.y, b.y),
  };
}
function hitIds(cards, box, base = [], additive = false) {
  const ids = new Set(additive ? base : []);
  for (const { id, rect } of cards)
    if (
      rect.width !== 0 &&
      rect.height !== 0 &&
      rect.right > box.left &&
      rect.left < box.right &&
      rect.bottom > box.top &&
      rect.top < box.bottom
    )
      ids.add(id);
  return ids;
}
function install(grid, { getIds, change, finish }) {
  const doc = grid?.ownerDocument,
    win = doc?.defaultView;
  if (!doc?.addEventListener || !win) return () => {};
  let drag = null,
    overlay = null,
    suppress = false,
    timer;
  const point = (e) => {
    const r = grid.getBoundingClientRect();
    return {
      x: Math.max(r.left, Math.min(r.right, e.clientX)),
      y: Math.max(r.top, Math.min(r.bottom, e.clientY)),
    };
  };
  const remove = () => {
    overlay?.remove();
    overlay = null;
    grid.classList.remove('ail-box-selecting');
  };
  const move = (e) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const end = point(e);
    if (!drag.active && Math.hypot(end.x - drag.start.x, end.y - drag.start.y) < 5) return;
    drag.active = true;
    e.preventDefault();
    grid.classList.add('ail-box-selecting');
    const box = rectangle(drag.start, end);
    if (!overlay) {
      overlay = doc.createElement('div');
      overlay.className = 'ail-marquee';
      overlay.setAttribute('aria-hidden', 'true');
      doc.body.appendChild(overlay);
    }
    Object.assign(overlay.style, {
      left: box.left + 'px',
      top: box.top + 'px',
      width: box.right - box.left + 'px',
      height: box.bottom - box.top + 'px',
    });
    const cards = [...grid.querySelectorAll('.ail-card[data-item-id]')].map((card) => ({
      id: card.getAttribute('data-item-id'),
      rect: card.getBoundingClientRect(),
    }));
    drag.ids = hitIds(cards, box, drag.base, drag.additive);
    change(new Set(drag.ids));
  };
  const end = (e, cancel = false) => {
    if (!drag || (e && e.pointerId !== drag.pointer)) return;
    const state = drag;
    if (state.active && !cancel && e) move(e);
    drag = null;
    remove();
    try {
      grid.releasePointerCapture(state.pointer);
    } catch {}
    if (state.active) {
      if (cancel) change(new Set(state.base));
      else {
        suppress = true;
        win.clearTimeout(timer);
        timer = win.setTimeout(() => {
          suppress = false;
        }, 0);
      }
      finish(new Set(cancel ? state.base : state.ids));
    }
  };
  const down = (e) => {
    if (e.button !== 0 || drag || e.target.closest('.ail-card,.ail-list-header,button,input,textarea,a'))
      return;
    const r = grid.getBoundingClientRect();
    if (e.clientX >= r.left + grid.clientWidth || e.clientY >= r.top + grid.clientHeight) return;
    drag = {
      pointer: e.pointerId,
      start: point(e),
      base: [...getIds()],
      additive: e.ctrlKey || e.metaKey || e.shiftKey,
      active: false,
      ids: new Set(),
    };
    try {
      grid.setPointerCapture(e.pointerId);
    } catch {}
  };
  const up = (e) => end(e),
    cancel = (e) => end(e, true),
    blur = () => end(null, true),
    click = (e) => {
      if (suppress) {
        e.preventDefault();
        e.stopImmediatePropagation();
        suppress = false;
      }
    };
  grid.addEventListener('pointerdown', down);
  grid.addEventListener('click', click, true);
  doc.addEventListener('pointermove', move, { passive: false });
  doc.addEventListener('pointerup', up, true);
  doc.addEventListener('pointercancel', cancel, true);
  win.addEventListener('blur', blur);
  return () => {
    drag = null;
    remove();
    win.clearTimeout(timer);
    grid.removeEventListener('pointerdown', down);
    grid.removeEventListener('click', click, true);
    doc.removeEventListener('pointermove', move);
    doc.removeEventListener('pointerup', up, true);
    doc.removeEventListener('pointercancel', cancel, true);
    win.removeEventListener('blur', blur);
  };
}
module.exports = { rectangle, hitIds, install };
