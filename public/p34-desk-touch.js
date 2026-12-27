import { SYSTEM } from './p34-desk-script.js?v=20261228-body';

// What an eraser, a lamp or a roll of tape does to anything at all. None of these know what the thing is for.
const HOLE = 30;

function textNodes(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), list = [];
  while (walker.nextNode()) if (walker.currentNode.data.trim()) list.push(walker.currentNode);
  return list;
}
function charRects(node) {
  const range = document.createRange(), list = [];
  for (let i = 0; i < node.data.length; i++) { range.setStart(node, i); range.setEnd(node, i + 1); const r = range.getBoundingClientRect(); if (r.width) list.push({ i, x: r.left + r.width / 2, y: r.top + r.height / 2 }); }
  return list;
}
export function nearestText(el, x, y) {
  let best = null, distance = Infinity;
  for (const node of textNodes(el)) for (const c of charRects(node)) { const d = Math.hypot(c.x - x, c.y - y); if (d < distance) { distance = d; best = node; } }
  return best;
}
// First character of every row the browser actually drew.
export function firstOfRows(el) {
  const rows = []; let y = -Infinity;
  for (const node of textNodes(el)) for (const c of charRects(node)) if (c.y - y > 6 && node.data[c.i].trim()) { rows.push(node.data[c.i]); y = c.y; }
  return rows.join('');
}

export function createTouch({ root, life, reduced, fx, ui }) {
  const holes = new WeakMap(), knocks = new WeakMap(), pageText = new Map(), pageLook = new Map();
  const onPage = el => !root.contains(el);
  // The real page gets everything back.
  function keepText(node) { if (!root.contains(node) && !pageText.has(node)) pageText.set(node, node.data); }
  function keepLook(el) { if (onPage(el) && !pageLook.has(el)) pageLook.set(el, [el.getAttribute('style'), el.hasAttribute('class') ? [...el.classList].filter(name => !name.startsWith('p34-')).join(' ') : null]); }
  life.onCleanup(() => {
    pageText.forEach((data, node) => { node.data = data; });
    pageLook.forEach(([style, klass], el) => { for (const [name, value] of [['style', style], ['class', klass]]) value === null ? el.removeAttribute(name) : el.setAttribute(name, value); });
  });
  const mark = (el, name, on = true) => { keepLook(el); el.classList.toggle(name, on); };
  const still = el => !!el.closest('.p34-iced, .p34-taped');

  const strips = new Map();
  // Tape stays on what it was put on, wherever that goes, until the last strip is off.
  function strip(el, x, y) {
    const tape = document.createElement('button'); tape.type = 'button'; tape.className = 'p34-strip'; tape.setAttribute('aria-label', `撕掉${SYSTEM.keep.tape}`);
    const inside = root.contains(el) && !el.matches('.p34-file'), r = el.getBoundingClientRect(), at = [x - r.left - 30, y - r.top - 10]; inside ? el.append(tape) : root.append(tape);
    if (inside) Object.assign(tape.style, { left: `${at[0]}px`, top: `${at[1]}px` });
    else {
      tape.style.position = 'fixed';
      const follow = () => { if (!tape.isConnected) return; const q = el.getBoundingClientRect(); tape.hidden = !el.isConnected || !q.width; Object.assign(tape.style, { left: `${q.left + at[0]}px`, top: `${q.top + at[1]}px` }); life.raf(follow); };
      follow();
    }
    strips.set(el, (strips.get(el) || 0) + 1); mark(el, 'p34-taped');
    life.listen(tape, 'pointerdown', event => event.stopPropagation());
    life.listen(tape, 'click', event => { event.stopPropagation(); fx.tone(330, .06, 'square'); tape.remove(); const left = strips.get(el) - 1; strips.set(el, left); if (!left) mark(el, 'p34-taped', false); });
  }
  function freeze(el, { ms = 0, onThaw } = {}) {
    mark(el, 'p34-iced'); knocks.set(el, 0); const content = el.querySelector(':scope > .p34-content'); if (content) content.inert = true;
    const guard = document.createElement('button'); guard.type = 'button'; guard.className = 'p34-ice'; guard.setAttribute('aria-label', `敲开${SYSTEM.keep.amber}`);
    const inside = root.contains(el) && !el.matches('.p34-file'); inside ? el.append(guard) : root.append(guard);
    const follow = () => { if (!guard.isConnected) return; if (!inside) { const r = el.getBoundingClientRect(); Object.assign(guard.style, { position: 'fixed', left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px`, inset: 'auto', translate: '0' }); guard.style.left = `${r.left - 4}px`; guard.style.top = `${r.top - 4}px`; } life.timeout(follow, 200); };
    follow();
    const thaw = () => { if (!guard.isConnected) return; guard.remove(); mark(el, 'p34-iced', false); if (content) content.inert = false; fx.tone(760, .12, 'triangle'); onThaw?.(); };
    life.listen(guard, 'pointerdown', event => event.stopPropagation());
    life.listen(guard, 'click', event => { event.stopPropagation(); const n = knocks.get(el) + 1; knocks.set(el, n); guard.dataset.knocks = String(n); fx.shake(guard); fx.tone(360 + n * 70, .06, 'triangle'); if (n >= 3) thaw(); });
    if (ms) life.timeout(thaw, ms);
  }
  // Up to the ceiling, and down again when it pops.
  function float(el) {
    if (el.classList.contains('p34-floating')) return;
    mark(el, 'p34-floating'); const r = el.getBoundingClientRect(), up = Math.min(innerHeight * .7, Math.max(24, r.top - 10));
    el.style.setProperty('--rise', `${-up}px`); const skin = document.createElement('button'); skin.type = 'button'; skin.className = 'p34-skin'; skin.setAttribute('aria-label', `戳破${SYSTEM.keep.bubble}`);
    const inside = root.contains(el) && !el.matches('.p34-file'); if (inside) el.append(skin); else { root.append(skin); const place = () => { if (!skin.isConnected) return; const q = el.getBoundingClientRect(); Object.assign(skin.style, { position: 'fixed', inset: 'auto', left: `${q.left - 12}px`, top: `${q.top - 12}px`, width: `${q.width + 24}px`, height: `${q.height + 24}px` }); life.raf(place); }; place(); }
    life.listen(skin, 'pointerdown', event => event.stopPropagation());
    life.listen(skin, 'click', event => { event.stopPropagation(); skin.remove(); mark(el, 'p34-floating', false); fx.tone(880, .05, 'triangle'); if (!reduced) { mark(el, 'p34-dropping'); life.timeout(() => { mark(el, 'p34-dropping', false); if (el.matches('.p34-window')) ui.rattle(el); }, 420); } });
  }
  // The hole is a real one: what is behind it can be seen and clicked.
  function hole(win, x, y) {
    const r = win.getBoundingClientRect(), list = holes.get(win) || []; list.push([x - r.left, y - r.top]); holes.set(win, list.slice(-7)); cut(win);
  }
  function cut(win) {
    const list = holes.get(win); if (!list) return;
    const w = win.offsetWidth + 6, h = win.offsetHeight + 6, ring = ([cx, cy]) => Array.from({ length: 19 }, (_, i) => { const a = i / 18 * Math.PI * 2; return `${(cx + Math.cos(a) * HOLE * (i % 2 ? .93 : 1)).toFixed(1)}px ${(cy + Math.sin(a) * HOLE * (i % 2 ? .93 : 1)).toFixed(1)}px`; });
    const frame = [`-3px -3px`, `${w}px -3px`, `${w}px ${h}px`, `-3px ${h}px`, `-3px -3px`];
    win.style.clipPath = `polygon(evenodd, ${[...frame, ...list.flatMap(at => [...ring(at), '-3px -3px'])].join(', ')})`;
  }
  life.listen(root, 'p34:sized', event => cut(event.target));
  function rub(el, x, y) {
    let gone = 0;
    for (const node of textNodes(el)) {
      const near = charRects(node).filter(c => Math.hypot(c.x - x, c.y - y) < HOLE * .8 && node.data[c.i].trim()).map(c => c.i); if (!near.length) continue;
      keepText(node); node.data = [...Array(node.data.length).keys()].map(i => near.includes(i) ? (node.data.charCodeAt(i) > 255 ? '\u3000' : '\u00a0') : node.data[i]).join(''); gone += near.length;
    }
    return gone;
  }
  // An input laid exactly over the words it changes.
  function edit(rect, value, commit, { size = 15, label = SYSTEM.file.edit } = {}) {
    root.querySelector('.p34-edit')?.remove();
    const input = document.createElement('input'); input.className = 'p34-edit'; input.value = value; input.maxLength = 60; input.spellcheck = false; input.setAttribute('aria-label', label);
    const width = Math.min(innerWidth - 24, Math.max(110, rect.width + 22)); Object.assign(input.style, { left: `${Math.max(8, Math.min(innerWidth - width - 8, rect.left - 6))}px`, top: `${Math.max(4, Math.min(innerHeight - 80, rect.top - 4))}px`, width: `${width}px`, fontSize: `${Math.max(14, Math.min(30, size))}px` });
    root.append(input); input.focus({ preventScroll: true }); input.select(); let done = false;
    const finish = keep => { if (done) return; done = true; const text = input.value; input.remove(); if (keep && text !== value) commit(text); };
    life.listen(input, 'keydown', event => { event.stopPropagation(); if (event.key === 'Enter') { event.preventDefault(); finish(true); } if (event.key === 'Escape') finish(false); });
    life.listen(input, 'blur', () => finish(true));
  }
  function write(el, x, y, done) {
    const node = nearestText(el, x, y); if (!node) return false;
    const range = document.createRange(); range.selectNodeContents(node); const holder = node.parentElement;
    edit(range.getBoundingClientRect(), node.data.trim(), text => { if (!node.isConnected) return; keepText(node); node.data = text; done(text); }, { size: parseFloat(getComputedStyle(holder).fontSize) });
    return true;
  }
  function light(el) { mark(el, 'p34-lit'); life.timeout(() => mark(el, 'p34-lit', false), 6000); }
  function wire(el) {
    mark(el, 'p34-wire'); const r = el.getBoundingClientRect(), tag = document.createElement('code'); tag.className = 'p34-wire-tag';
    tag.textContent = `${el.localName}${el.id ? `#${el.id}` : ''}${[...el.classList].filter(name => !/p34-(wire|iced|taped|lit)/.test(name)).slice(0, 2).map(name => `.${name}`).join('')} ${Math.round(r.width)}×${Math.round(r.height)}`;
    Object.assign(tag.style, { left: `${Math.max(4, Math.min(innerWidth - 240, r.left))}px`, top: `${Math.max(4, r.top - 24)}px` }); root.append(tag); life.timeout(() => { mark(el, 'p34-wire', false); tag.remove(); }, 4200);
  }
  function roll(el, on = !el.classList.contains('p34-rolled')) { mark(el, 'p34-rolled', on); el.dispatchEvent(new CustomEvent('p34:sized', { bubbles: true })); }
  return { strip, freeze, float, hole, rub, edit, write, light, wire, roll, still, keepLook, keepText, mark };
}
