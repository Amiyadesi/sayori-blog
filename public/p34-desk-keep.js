import { SAY, KEEPSAKES, SYSTEM } from './p34-desk-script.js?v=20261227-lift';
import { ENDING_BITS } from './p34-desk-memory.js?v=20261227-lift';

export const KEEP_IDS = Object.values(KEEPSAKES);
export const V18_AT = 4;
export function ownedKeepsakes(endings) {
  return Object.entries(KEEPSAKES).filter(([ending]) => endings & ENDING_BITS[ending]).map(([, id]) => id);
}

const art = {
  pencil: '<path fill="#ff2e4d" d="M9 33L31 11l6 6-22 22z"/><path fill="#fff3c4" d="M9 33l6 6-9 3z"/><path d="M27 15l6 6"/>',
  amber: '<path fill="#ffb300" d="M12 10l15-4 13 11-3 17-17 6-13-12z"/><path d="M20 18l6 5-3 7M26 23l7-2"/>',
  eraser: '<path fill="#ff7eaa" d="M6 28L26 11l14 9-20 17z"/><path fill="#fff" d="M6 28l6-5 14 9-6 5z"/>',
  ring: '<path fill="none" stroke-width="9" d="M16 11a16 16 0 1 0 16 0"/><path fill="none" stroke="#d98a4e" stroke-width="5" d="M16 11a16 16 0 1 0 16 0"/><path fill="#ffb300" stroke-width="1.6" d="M30 34l8-6 3 5-8 6z"/>',
  lamp: '<path fill="#ffe9a8" stroke="none" d="M20 22L6 42h32z"/><path fill="none" d="M12 41h24M24 41l9-14-8-12"/><path fill="#ffb300" d="M12 17L22 5l11 8-7 10z"/>',
  glass: '<path fill="#dff4f6" d="M10 8l24 3 6 15-13 16L8 30z"/><path fill="none" stroke="#fff" d="M17 15l-4 13M24 15l-6 19"/>',
  bubble: '<circle fill="#dffcff" cx="24" cy="24" r="17"/><path fill="none" stroke="#fff" d="M14 23a10 10 0 0 1 8-9"/>',
  tape: '<path fill="#ffb300" d="M22 41h21v-7H31z"/><circle fill="#ffb300" cx="21" cy="24" r="17"/><circle fill="#fff" cx="21" cy="24" r="7"/>',
};
export function keepIcon(id) {
  return `<svg viewBox="0 0 48 48" aria-hidden="true" stroke="#111" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${art[id]}</svg>`;
}

// Eight places on the desk. An ending fills one; an empty place gives half a hint about how.
export function createShelf({ root, life, reduced, ui, shell, fx, speak, pool, getOwned, onUse }) {
  const shelf = document.createElement('div'); shelf.className = 'p34-shelf'; shelf.hidden = true; root.append(shelf);
  const cells = new Map();
  let holding = '', said = -Infinity;
  const inside = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

  function render() {
    const owned = getOwned();
    for (const id of KEEP_IDS) {
      const old = cells.get(id), has = owned.includes(id);
      if (old && old.classList.contains('p34-keep-empty') !== has) continue;
      const cell = document.createElement('button'); cell.type = 'button'; cell.dataset.keep = id; cell.className = has ? 'p34-keep' : 'p34-keep p34-keep-empty';
      cell.setAttribute('aria-label', has ? SYSTEM.keep[id] : SYSTEM.keep.empty); cell.innerHTML = keepIcon(id);
      old ? old.replaceWith(cell) : shelf.append(cell); cells.set(id, cell);
      if (has) carry(id, cell);
      else life.listen(cell, 'click', () => { fx.shake(cell); chat(SAY.hub.empty[id]); });
    }
  }
  function chat(lines) { const now = performance.now(); if (now - said < 2500) return; said = now; void speak(lines); }
  function carry(id, cell) {
    let from = null, moved = false;
    life.listen(cell, 'pointerdown', event => { if (from || event.pointerType === 'mouse' && event.button !== 0) return; from = { id: event.pointerId, x: event.clientX, y: event.clientY }; moved = false; cell.setPointerCapture(event.pointerId); });
    life.listen(cell, 'pointermove', event => {
      if (from?.id !== event.pointerId) return;
      const x = event.clientX - from.x, y = event.clientY - from.y;
      if (!moved && Math.hypot(x, y) < (event.pointerType === 'touch' ? 12 : 6)) return;
      if (!moved) release();
      moved = true; cell.classList.add('p34-keep-carried'); cell.style.translate = `${x}px ${y}px`;
    });
    const home = () => { from = null; cell.classList.remove('p34-keep-carried'); cell.style.translate = ''; };
    life.listen(cell, 'pointerup', event => { if (from?.id !== event.pointerId) return; const drop = moved; home(); if (drop) use(id, event.clientX, event.clientY, inside(shelf.getBoundingClientRect(), event.clientX, event.clientY)); });
    life.listen(cell, 'lostpointercapture', event => { if (from?.id === event.pointerId) home(); });
    life.listen(cell, 'click', event => { if (moved && event.detail) { moved = false; return; } hold(id); });
  }
  // Without dragging: pick it up, then confirm on whatever has the focus, or tap the place. That tap must not also press what is there.
  function hold(id) {
    if (holding === id) return release();
    release(); holding = id; cells.get(id).classList.add('p34-keep-held'); fx.tone(440, .05, 'triangle'); root.classList.add('p34-holding');
    cells.get(id).setAttribute('aria-description', SYSTEM.keep.held.replace('{x}', SYSTEM.keep[id]));
  }
  function release() { if (!holding) return; const cell = cells.get(holding); cell.classList.remove('p34-keep-held'); cell.removeAttribute('aria-description'); holding = ''; root.classList.remove('p34-holding'); }
  life.listen(window, 'keydown', event => {
    if (!holding || event.target.matches?.('input, textarea')) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); return release(); }
    const el = document.activeElement;
    if (event.key !== 'Enter' && event.key !== ' ' || !root.contains(el) || el.closest('.p34-shelf')) return;
    event.preventDefault(); event.stopImmediatePropagation(); const r = el.getBoundingClientRect(), id = holding; release(); use(id, r.left + r.width / 2, r.top + r.height / 2);
  }, { capture: true });
  let swallow = false;
  life.listen(root, 'pointerdown', event => {
    swallow = false;
    if (!holding || event.target.closest('.p34-shelf, .p34-taskbar')) return;
    event.preventDefault(); event.stopImmediatePropagation(); const id = holding; release(); swallow = true; use(id, event.clientX, event.clientY);
  }, { capture: true });
  life.listen(root, 'click', event => { if (!swallow) return; swallow = false; event.preventDefault(); event.stopImmediatePropagation(); }, { capture: true });
  // Over the shelf it may just be going back, so a miss there is silent.
  function use(id, x, y, quiet = false) {
    if (onUse(id, x, y)) { fx.tone(620, .08, 'triangle'); return true; }
    if (quiet) return false;
    fx.tone(180, .06, 'square'); if (!reduced) fx.shake(cells.get(id)); chat(SAY.use.nothing[id]); return false;
  }

  return {
    render, release,
    show() { render(); shelf.hidden = false; },
    // The windows of a finished route shrink into their place on the desk.
    async take(id, windows) {
      render(); shelf.hidden = false;
      const cell = cells.get(id), r = cell.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      cell.classList.add('p34-keep-new');
      if (!reduced) windows.forEach((win, i) => life.timeout(() => { const w = win.getBoundingClientRect(); win.style.transformOrigin = `${x - w.left}px ${y - w.top}px`; win.classList.add('p34-folding'); }, i * 80));
      await life.wait(reduced ? 0 : 520 + windows.length * 80);
      windows.forEach(win => win.remove()); cell.classList.remove('p34-keep-new'); fx.tone(784, .16, 'triangle');
    },
    place: id => cells.get(id)?.getBoundingClientRect(), state: () => ({ owned: getOwned(), holding, hidden: shelf.hidden }),
  };
}
