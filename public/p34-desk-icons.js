import { SYSTEM } from './p34-desk-script.js?v=20261228-body';

const words = SYSTEM.file;

// Every file is an icon in the window of its folder, or on the desk itself when it lies in ~.
export function createIcons({ root, life, ui, fx, reduced, files, touch, onOpen, onGive, canTake, isNew }) {
  const desk = document.createElement('div'); desk.className = 'p34-desktop'; desk.dataset.folder = '~'; desk.hidden = true; root.append(desk);
  const windows = new Map(), icons = new Map(), places = new Map();
  let menu = null, showHidden = false;
  const label = node => node.folder ? `${node.name}/` : node.name;
  const visible = folder => files.children(folder).filter(node => showHidden || !node.name.startsWith('.'));

  function home(node) {
    if (places.has(node.id)) return places.get(node.id);
    const taken = [...places.values()], phone = innerWidth <= 640;
    for (let i = 0; i < 40; i++) {
      const at = phone ? { x: innerWidth - 80 - (i % 4) * 76, y: 6 + Math.floor(i / 4) * 66 } : { x: 8 + Math.floor(i / 5) * 84, y: 8 + (i % 5) * 72 };
      if (taken.every(other => Math.hypot(other.x - at.x, other.y - at.y) > 40)) { places.set(node.id, at); return at; }
    }
    return { x: 8, y: 8 };
  }
  function icon(node) {
    let el = icons.get(node.id);
    if (!el) {
      el = document.createElement('button'); el.type = 'button'; el.className = 'p34-file'; el.dataset.file = node.id; icons.set(node.id, el);
      carry(el, node);
      life.listen(el, 'click', () => { if (el.dataset.moved) { delete el.dataset.moved; return; } if (touch.still(el)) return void fx.shake(el); onOpen(node, el); });
      life.listen(el, 'keydown', event => {
        if (event.key === 'F2') { event.preventDefault(); rename(node); }
        if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); event.stopPropagation(); remove(node); }
      });
      life.listen(el, 'contextmenu', event => { event.preventDefault(); event.stopPropagation(); openMenu(node, event.clientX || el.getBoundingClientRect().left, event.clientY || el.getBoundingClientRect().top); });
    }
    const name = label(node); if (el.textContent !== name) el.textContent = name;
    el.dataset.kind = node.folder ? 'folder' : files.opens(node) === 'text' ? 'text' : files.opens(node) === 'lock' ? 'lock' : 'program';
    el.setAttribute('aria-label', words.label.replace('{x}', name)); el.classList.toggle('p34-file-new', isNew(node)); el.classList.toggle('p34-file-v18', node.id === 'v18.exe' && isNew(node)); el.classList.toggle('p34-file-hidden', node.name.startsWith('.'));
    return el;
  }
  function fill(box, folder) {
    const list = visible(folder).map(icon), wanted = new Set(list);
    for (const el of [...box.children]) if (!wanted.has(el)) el.remove();
    list.forEach((el, i) => { if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null); });
  }
  function render() {
    for (const [id, win] of windows) {
      const folder = files.get(id); if (!folder || !win.isConnected) { win.remove(); windows.delete(id); continue; }
      ui.setTitle(win, `${folder.name}/`); fill(win.querySelector('.p34-content'), folder);
    }
    fill(desk, files.root);
    for (const el of desk.children) { const at = home(files.get(el.dataset.file)); el.style.left = `${Math.max(0, Math.min(innerWidth - 76, at.x))}px`; el.style.top = `${Math.max(0, Math.min(innerHeight - 110, at.y))}px`; }
    for (const [id, el] of icons) if (!files.get(id)) { el.remove(); icons.delete(id); }
  }
  function folderWindow(folder) {
    const open = windows.get(folder.id); if (open?.isConnected) { open.hidden = false; ui.focus(open); return open; }
    const win = ui.windowBox(folder.id === '.drafts' ? 'p34-folder' : `p34-folder-${folder.id}`, `${folder.name}/`, 'p34-folder'); win.querySelector('.p34-content').dataset.folder = folder.id;
    windows.set(folder.id, win); render(); return win;
  }

  // ---------- moving ----------
  function under(x, y, skip) {
    const stack = document.elementsFromPoint(x, y).filter(el => el !== skip && root.contains(el));
    const top = stack.find(el => el.closest('.p34-window, .p34-file, .p34-taskbar, .p34-shelf')); if (!top) return { folder: files.root };
    const over = top.closest('.p34-file'); if (over && files.get(over.dataset.file)?.folder) return { folder: files.get(over.dataset.file), icon: over };
    const box = top.closest('[data-folder]') || top.closest('.p34-window')?.querySelector('[data-folder]'); if (box) return { folder: files.get(box.dataset.folder) };
    return { window: top.closest('.p34-window') };
  }
  function carry(el, node) {
    let from = null, ghost = null;
    const end = () => { from = null; ghost?.remove(); ghost = null; el.classList.remove('p34-file-carried'); };
    life.listen(el, 'pointerdown', event => { if (event.button) return; delete el.dataset.moved; from = { id: event.pointerId, x: event.clientX, y: event.clientY }; el.setPointerCapture(event.pointerId); });
    life.listen(el, 'pointermove', event => {
      if (from?.id !== event.pointerId) return;
      if (!ghost) {
        if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < (event.pointerType === 'touch' ? 14 : 7)) return;
        el.dataset.moved = '1';
        if (touch.still(el) || !canTake(node)) { fx.shake(el); return end(); }
        ghost = el.cloneNode(true); ghost.className = 'p34-file p34-file-ghost'; ghost.style.cssText = ''; root.append(ghost); el.classList.add('p34-file-carried');
      }
      ghost.style.left = `${event.clientX}px`; ghost.style.top = `${event.clientY}px`;
    });
    life.listen(el, 'pointerup', event => {
      if (from?.id !== event.pointerId) return; const carried = !!ghost; end(); if (!carried) return;
      const target = under(event.clientX, event.clientY, el);
      if (!target.window && !target.folder) return void fx.shake(el);
      if (target.window) { onGive(node, target.window); return; }
      if (target.folder.id === '~') { places.set(node.id, { x: event.clientX - 38, y: event.clientY - 24 }); if (node.parent === '~') return render(); }
      if (target.folder.id !== node.parent && !files.move(node, target.folder)) fx.shake(el);
    });
    life.listen(el, 'lostpointercapture', end);
  }
  function drop(node, x, y) { places.set(node.id, { x, y }); if (node.parent === '~') render(); else files.move(node, files.root); }

  // ---------- names ----------
  function rename(node) {
    const el = icons.get(node.id); if (!el?.isConnected) return;
    if (touch.still(el) || !canTake(node)) return void fx.shake(el);
    const r = el.getBoundingClientRect();
    touch.edit({ left: r.left + 4, top: r.bottom - 26, width: r.width - 12 }, node.name, name => { if (files.get(node.id) && !files.rename(node, name.trim())) fx.shake(icons.get(node.id)); }, { size: 14, label: words.rename });
  }
  function remove(node) { const el = icons.get(node.id); if (el && touch.still(el) || !canTake(node)) return void (el && fx.shake(el)); if (node.id !== '~') files.remove(node); }
  function closeMenu() { menu?.remove(); menu = null; }
  function openMenu(node, x, y) {
    closeMenu(); menu = document.createElement('div'); menu.className = 'p34-menu'; menu.setAttribute('role', 'menu');
    for (const [text, act] of [[words.open, () => icons.get(node.id)?.click()], [words.rename, () => rename(node)], [words.remove, () => remove(node)]]) {
      const item = document.createElement('button'); item.type = 'button'; item.setAttribute('role', 'menuitem'); item.textContent = text; menu.append(item); life.listen(item, 'click', () => { closeMenu(); act(); });
    }
    root.append(menu); Object.assign(menu.style, { left: `${Math.min(innerWidth - 108, x)}px`, top: `${Math.min(innerHeight - 150, y)}px` }); menu.querySelector('button').focus({ preventScroll: true });
    life.listen(menu, 'keydown', event => { const list = [...menu.children], i = list.indexOf(document.activeElement), step = { ArrowDown: 1, ArrowUp: -1 }[event.key]; if (event.key === 'Escape') { closeMenu(); icons.get(node.id)?.focus(); } if (step) { event.preventDefault(); list[(i + step + list.length) % list.length].focus(); } });
  }
  life.listen(document, 'pointerdown', event => { if (menu && !menu.contains(event.target)) closeMenu(); }, { capture: true });
  life.listen(window, 'resize', render);

  return {
    render, folderWindow, rename, remove, drop, desk,
    show() { desk.hidden = false; render(); },
    el: node => icons.get(node.id), window: id => { const win = windows.get(id); return win?.isConnected ? win : null; },
    // Shaken out: everything loose lands around the window.
    spill(folder, win) {
      const r = win.getBoundingClientRect(), loose = files.children(folder).filter(node => canTake(node, true) && !touch.still(icons.get(node.id) || win));
      loose.forEach((node, i) => { const a = i / Math.max(1, loose.length) * Math.PI * 1.1 - .1, x = r.left + r.width / 2 - 38 + Math.cos(a) * (r.width / 2 + 50), y = r.top + r.height / 2 + Math.sin(a) * (r.height / 2 + 30); places.set(node.id, { x: Math.max(4, Math.min(innerWidth - 80, x)), y: Math.max(4, Math.min(innerHeight - 120, y)) }); });
      loose.forEach(node => files.move(node, files.root));
      if (!reduced) loose.forEach(node => { const el = icons.get(node.id); el?.classList.add('p34-file-thrown'); life.timeout(() => el?.classList.remove('p34-file-thrown'), 500); });
      return loose.length;
    },
    hidden(on) { showHidden = on; render(); },
    state: () => ({ desk: [...desk.children].map(el => el.textContent), windows: [...windows.keys()], showHidden }),
  };
}
