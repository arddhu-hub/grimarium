// AGPL-3.0-only. Original code by OpenAI Codex; modified by Claude (Anthropic) in 1.4.3. Both under direction of Arddhu.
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
const EDGE = 28;
function install(grid, { getIds, change, finish }) {
  const doc = grid?.ownerDocument,
    win = doc?.defaultView;
  if (!doc?.addEventListener || !win) return () => {};
  let drag = null,
    overlay = null,
    suppress = false,
    cancelled = false,
    timer,
    frame;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  // The start stays attached to the content, so scrolling extends the rectangle.
  const box = () => {
    const r = grid.getBoundingClientRect();
    return rectangle(
      { x: drag.start.x - grid.scrollLeft, y: drag.start.y - grid.scrollTop },
      { x: clamp(drag.pointer.x, r.left, r.right), y: clamp(drag.pointer.y, r.top, r.bottom) },
    );
  };
  const remove = () => {
    overlay?.remove();
    overlay = null;
    win.cancelAnimationFrame?.(frame);
    frame = null;
    grid.classList.remove('ail-box-selecting');
  };
  const update = () => {
    const area = box(),
      r = grid.getBoundingClientRect();
    if (!overlay) {
      overlay = doc.createElement('div');
      overlay.className = 'ail-marquee';
      overlay.setAttribute('aria-hidden', 'true');
      doc.body.appendChild(overlay);
    }
    const left = Math.max(area.left, r.left),
      top = Math.max(area.top, r.top);
    Object.assign(overlay.style, {
      left: left + 'px',
      top: top + 'px',
      width: Math.max(0, Math.min(area.right, r.right) - left) + 'px',
      height: Math.max(0, Math.min(area.bottom, r.bottom) - top) + 'px',
    });
    const cards = [...grid.querySelectorAll('.ail-card[data-item-id]')].map((card) => ({
      id: card.getAttribute('data-item-id'),
      rect: card.getBoundingClientRect(),
    }));
    drag.ids = hitIds(cards, area, drag.base, drag.additive);
    change(new Set(drag.ids));
  };
  const autoscroll = () => {
    frame = null;
    if (!drag?.active) return;
    const r = grid.getBoundingClientRect(),
      y = drag.pointer.y;
    const speed =
      y < r.top + EDGE ? (y - r.top - EDGE) / 2 : y > r.bottom - EDGE ? (y - r.bottom + EDGE) / 2 : 0;
    if (!speed) return;
    const before = grid.scrollTop;
    grid.scrollTop += clamp(speed, -30, 30);
    if (grid.scrollTop !== before) frame = win.requestAnimationFrame(autoscroll);
  };
  const move = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const origin = drag.pointer;
    drag.pointer = { x: e.clientX, y: e.clientY };
    if (!drag.active && Math.hypot(e.clientX - drag.origin.x, e.clientY - drag.origin.y) < 5) {
      drag.pointer = origin;
      return;
    }
    drag.active = true;
    e.preventDefault();
    grid.classList.add('ail-box-selecting');
    update();
    if (!frame && win.requestAnimationFrame) frame = win.requestAnimationFrame(autoscroll);
  };
  const scroll = () => {
    if (drag?.active) update();
  };
  // The click that follows a drag must not clear what the drag just selected.
  const swallowClick = () => {
    suppress = true;
    win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      suppress = false;
    }, 0);
  };
  const end = (e, cancel = false) => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    if (drag.active && !cancel && e) move(e);
    const state = drag;
    drag = null;
    remove();
    try {
      grid.releasePointerCapture(state.id);
    } catch {}
    if (!state.active) return;
    if (cancel) change(new Set(state.base));
    else swallowClick();
    finish(new Set(cancel ? state.base : state.ids));
  };
  const down = (e) => {
    if (e.button !== 0 || drag || e.target.closest('.ail-card,.ail-list-header,button,input,textarea,a'))
      return;
    const r = grid.getBoundingClientRect();
    if (e.clientX >= r.left + grid.clientWidth || e.clientY >= r.top + grid.clientHeight) return;
    const pointer = { x: e.clientX, y: e.clientY };
    drag = {
      id: e.pointerId,
      origin: pointer,
      pointer,
      start: { x: pointer.x + grid.scrollLeft, y: pointer.y + grid.scrollTop },
      base: [...getIds()],
      additive: e.ctrlKey || e.metaKey || e.shiftKey,
      active: false,
      ids: new Set(),
    };
    cancelled = false;
    try {
      grid.setPointerCapture(e.pointerId);
    } catch {}
  };
  const up = (e) => {
      if (cancelled) swallowClick();
      cancelled = false;
      end(e);
    },
    cancel = (e) => end(e, true),
    blur = () => end(null, true),
    key = (e) => {
      if (e.key !== 'Escape' || !drag?.active) return;
      e.preventDefault();
      e.stopPropagation();
      cancelled = true;
      end(null, true);
    },
    click = (e) => {
      if (!suppress) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      suppress = false;
    };
  const listeners = [
    [grid, 'pointerdown', down],
    [grid, 'click', click, true],
    [grid, 'scroll', scroll],
    [doc, 'pointermove', move, { passive: false }],
    [doc, 'pointerup', up, true],
    [doc, 'pointercancel', cancel, true],
    [doc, 'keydown', key, true],
    [win, 'blur', blur],
  ];
  for (const [target, ...args] of listeners) target.addEventListener(...args);
  return () => {
    drag = null;
    remove();
    win.clearTimeout(timer);
    for (const [target, ...args] of listeners) target.removeEventListener(...args);
  };
}
module.exports = { rectangle, hitIds, install };
