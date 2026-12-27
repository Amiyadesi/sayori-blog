import { SAY, DISCOVERIES, FILES, SYSTEM } from './p34-desk-script.js?v=20261227-lift';
import { addFound, writeMemory } from './p34-desk-memory.js?v=20261227-lift';

export function hintTier(elapsedMs, failures, t = [20000, 45000, 80000], f = [3, 6, 9]) {
  let tier = 0;
  for (let i = 0; i < 3; i++) {
    if (elapsedMs >= t[i] || failures >= f[i]) tier++;
    else break;
  }
  return tier;
}

export function parseRun(text) {
  const value = text.trim();
  if (/^0617-still$/i.test(value)) return 'still';
  if (value.replace(/[\s-]/g, '') === '3152') return 'chimes';
  // People type a path the way they know it: ~/.drafts, .drafts/, cd .drafts
  const name = value.replace(/^(?:cd|open|run|start)\s+/i, '').replace(/^(?:~\/|\.\/)/, '').replace(/^\.drafts\/(?=.)/, '').replace(/\/$/, '').toLowerCase();
  const actions = { 'brick.exe': 'brick', 'tty.17': 'tty', '.drafts': 'drafts', drafts: 'drafts', 'unsent.txt': 'letter', 'v18.exe': 'v18', do_not_open: 'locked', '投诉记录.log': 'complaints' };
  return Object.hasOwn(actions, name) ? actions[name] : '';
}

export function createShell({ root, life, site, reduced, ui, fx, getMemory, setMemory, speak, pool, onTTY, onDrafts, hasDrafts, onRun, onShutdown, getPhase }) {
  const wallpaper = document.createElement('div'); wallpaper.className = 'p34-wallpaper'; wallpaper.hidden = true; root.prepend(wallpaper);
  const bar = document.createElement('div'); bar.className = 'p34-taskbar'; bar.hidden = true;
  bar.innerHTML = '<button type="button" class="p34-start"></button><div class="p34-task-windows"></div><div class="p34-task-goal"></div><button type="button" class="p34-found"></button><span class="p34-face"></span><time class="p34-clock"></time>';
  root.append(bar);
  const start = bar.querySelector('.p34-start'), windows = bar.querySelector('.p34-task-windows'), goalNode = bar.querySelector('.p34-task-goal'), foundButton = bar.querySelector('.p34-found'), face = bar.querySelector('.p34-face'), clock = bar.querySelector('.p34-clock');
  start.textContent = SYSTEM.taskbar.start;
  let goal = 'wake', goalValue = '', tip = '', frozenClock = false, menu, lastProp = -Infinity, blankClicks = [], date = new Date(), promised = false, broken = false, pianoSaid = false;
  let discoverySpeaking = false, lastInput = performance.now(), wasHidden = false, links = new Set();
  const hostRestore = [], hints = new Map(), crossed = new Set(), activeGlow = new Set();
  const thresholds = [5, 10, 20, 30];
  const count = () => (getMemory().found >>> 0).toString(2).replace(/0/g, '').length;
  const initialCount = count();
  thresholds.filter(n => n <= initialCount).forEach(n => crossed.add(n));
  const quote = item => {
    const line = item.say[0];
    return typeof line === 'string' ? line : line?.[site] || line?.say || '';
  };
  function refresh() {
    const n = count();
    foundButton.textContent = innerWidth <= 640 ? `${n}/30` : SYSTEM.taskbar.found.replace('{n}', n);
    face.textContent = n >= 5 ? (face.textContent || '(・_・)') : '';
    goalNode.textContent = tip || (SYSTEM.goals[goal] || '').replace('{n}', goalValue);
    goalNode.classList.toggle('p34-tip', !!tip);
  }
  function react(value) {
    if (count() >= 5) { face.textContent = value; life.timeout(() => { face.textContent = '(・_・)'; }, 2000); }
  }
  function discover(id) {
    const index = DISCOVERIES.findIndex(item => item.id === id);
    if (index < 0) return false;
    const bit = 2 ** index, memory = getMemory();
    if (memory.found & bit) return false;
    const before = count(); setMemory(addFound(memory, bit)); writeMemory(getMemory()); refresh();
    foundButton.classList.remove('p34-counter-flash'); void foundButton.offsetWidth; foundButton.classList.add('p34-counter-flash');
    if (!discoverySpeaking) {
      discoverySpeaking = true;
      void speak(DISCOVERIES[index].say).finally(() => { discoverySpeaking = false; });
    }
    for (const n of thresholds) if (before < n && count() >= n && !crossed.has(n)) {
      crossed.add(n); void speak(SAY.unlock[n]);
      if (n === 30) showStamp();
    }
    return true;
  }
  function showStamp() {
    if (root.querySelector('#p34-stamp')) return;
    const stamp = ui.windowBox('p34-stamp', SYSTEM.stamp.title, 'p34-document p34-stamp');
    stamp.querySelector('.p34-content').textContent = SYSTEM.stamp.text;
  }
  function complaintLog() {
    root.querySelector('#p34-complaints')?.remove();
    const win = ui.windowBox('p34-complaints', FILES.complaintsTitle, 'p34-document');
    const content = win.querySelector('.p34-content');
    DISCOVERIES.forEach((item, index) => {
      const row = document.createElement('div'), has = getMemory().found & (2 ** index);
      row.className = 'p34-complaint'; row.textContent = `#${String(index + 1).padStart(2, '0')} ${has ? `${item.log} ——「${quote(item)}」` : '？？？'}`; content.append(row);
    });
  }
  function setGoal(key, value = '') { goal = key; goalValue = value; refresh(); }
  function updateClock() {
    if (!frozenClock) {
      const now = new Date(); clock.textContent = `06/17 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    }
    life.timeout(updateClock, 1000);
  }
  let windowSignature = '';
  function refreshWindows() {
    const list = [...root.querySelectorAll('.p34-window')].filter(win => !win.hidden);
    const signature = JSON.stringify(list.map(win => [win.id, win.style.zIndex, win.dataset.title]));
    if (signature === windowSignature) return;
    windowSignature = signature;
    windows.replaceChildren();
    const active = list.reduce((best, win) => !best || Number(win.style.zIndex) > Number(best.style.zIndex) ? win : best, null);
    for (const [index, win] of list.entries()) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = win.dataset.title || win.id;
      button.dataset.windowIndex = String(index);
      button.classList.toggle('p34-active-window', win === active); windows.append(button);
    }
  }
  life.listen(windows, 'click', event => {
    const button = event.target.closest('button[data-window-index]');
    if (button) ui.focus([...root.querySelectorAll('.p34-window')].filter(win => !win.hidden)[Number(button.dataset.windowIndex)]);
  });
  const observer = new MutationObserver(records => {
    if (records.some(record => !bar.contains(record.target) && (record.type !== 'attributes' || record.target.classList.contains('p34-window')))) refreshWindows();
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style', 'hidden'] });
  life.onCleanup(() => observer.disconnect());
  function closeMenu() { menu?.remove(); menu = null; }
  function openMenu() {
    if (menu) return closeMenu();
    menu = document.createElement('div'); menu.className = 'p34-start-menu'; root.append(menu);
    const items = [
      [SYSTEM.taskbar.menu.complaints, complaintLog],
      ...(hasDrafts() ? [[SYSTEM.taskbar.menu.drafts, onDrafts]] : []),
      [SYSTEM.taskbar.menu.tty, onTTY],
      [SYSTEM.taskbar.menu.run, runDialog],
      [SYSTEM.taskbar.menu.shutdown, onShutdown],
    ];
    for (const [label, action] of items) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = label; menu.append(button);
      life.listen(button, 'click', () => { closeMenu(); action(); });
    }
    life.listen(menu, 'keydown', event => {
      const buttons = [...menu.querySelectorAll('button')], index = buttons.indexOf(document.activeElement);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus(); }
      if (event.key === 'Escape') { closeMenu(); start.focus(); }
    });
    menu.querySelector('button').focus();
  }
  life.listen(start, 'click', openMenu);
  life.listen(foundButton, 'click', complaintLog);
  life.listen(document, 'pointerdown', event => { if (menu && !menu.contains(event.target) && event.target !== start) closeMenu(); }, { capture: true });
  function runDialog() {
    root.querySelector('#p34-run')?.remove();
    const win = ui.windowBox('p34-run', SYSTEM.run.title, 'p34-document');
    const form = document.createElement('form'), label = document.createElement('label'), input = document.createElement('input'), ok = document.createElement('button'), cancel = document.createElement('button'), error = document.createElement('div');
    label.textContent = SYSTEM.run.label; input.setAttribute('aria-label', SYSTEM.run.label); input.autocomplete = 'off';
    ok.type = 'submit'; ok.textContent = SYSTEM.run.ok; cancel.type = 'button'; cancel.textContent = SYSTEM.run.cancel; ok.className = cancel.className = 'p34-action';
    form.append(label, input, ok, cancel, error); win.querySelector('.p34-content').append(form);
    life.listen(cancel, 'click', () => win.remove());
    life.listen(input, 'keydown', event => { if (event.key === 'Escape') win.remove(); });
    life.listen(form, 'submit', event => {
      event.preventDefault(); const action = parseRun(input.value);
      if (!action || onRun(action) === false) { error.textContent = SYSTEM.run.notFound.replace('{x}', input.value); return; }
      win.remove();
    });
    input.focus();
  }
  function targets(config) {
    const result = config.glow?.() || [];
    return result instanceof Element ? [result] : [...result].filter(Boolean);
  }
  function advance(id) {
    const hint = hints.get(id);
    if (!hint) return;
    const next = hintTier(performance.now() - hint.start, hint.failures, hint.t, hint.f);
    while (hint.tier < next) {
      hint.tier++;
      if (hint.tier === 1) {
        const updateGlow = () => {
          if (hints.get(id) !== hint) return;
          const current = targets(hint);
          for (const el of activeGlow) if (!current.includes(el)) { el.classList.remove('p34-hint-glow'); activeGlow.delete(el); }
          for (const el of current) { el.classList.add('p34-hint-glow'); activeGlow.add(el); }
          life.timeout(updateGlow, 250);
        };
        updateGlow();
      }
      if (hint.tier === 2 && hint.line) void speak(hint.line);
      if (hint.tier === 3) { tip = hint.tip || ''; refresh(); }
    }
  }
  const hintApi = {
    arm(id, config) {
      hintApi.clear(id);
      const hint = { ...config, start: performance.now(), failures: 0, tier: 0, t: config.t || [20000, 45000, 80000], f: config.f || [3, 6, 9] };
      hints.set(id, hint);
      hint.t.forEach(ms => { if (Number.isFinite(ms)) life.timeout(() => advance(id), ms); });
    },
    fail(id) { const hint = hints.get(id); if (hint) { hint.failures++; advance(id); } },
    clear(id) {
      const hint = hints.get(id); if (!hint) return;
      for (const el of activeGlow) { el.classList.remove('p34-hint-glow'); } activeGlow.clear();
      if (hint.tier === 3) { tip = ''; refresh(); }
      hints.delete(id);
    },
    clearAll() { for (const id of [...hints.keys()]) hintApi.clear(id); },
  };
  const selector = site === 'home'
    ? '.entries .entry, .date-main, .page-title .title-text, .music-btn, .desk-piano, #sticker-heart, .desk-odd-object, .page-holes span, .side-note, .side-note-tear'
    : '.desk-nav a, .desk-quick-links a, article.post-row h2 a, article h2 a, h1, time, .desk-avatar';
  let props = [];
  const proxies = new Map();
  function hitProp(x, y) {
    const hits = [...props].reverse().filter(el => {
      if (!el.isConnected) return false;
      const r = el.getBoundingClientRect();
      return r.width && r.height && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
    return hits.find(el => el.matches('.side-note-tear')) || hits.find(el => el.matches('.side-note')) || hits[0];
  }
  function poke(el) {
    if (!el) {
      const now = performance.now(); blankClicks = blankClicks.filter(time => now - time <= 3000); blankClicks.push(now);
      if (blankClicks.length >= 5) discover('blank');
      if (now - lastProp >= 4000) { lastProp = now; void speak(pool(SAY.props.blank)); }
      return;
    }
    react('(｀へ´)');
    if (promised && !broken) { broken = true; void speak(SAY.promise.broken); }
    let lines, id;
    if (el.matches('.entries .entry, .desk-nav a, .desk-quick-links a, article.post-row h2 a, article h2 a')) {
      // Her six home lines follow the original entries. Games was added later and uses the shared line.
      const list = [...document.querySelectorAll(site === 'home' ? '.entries .entry:not([href^="https://game.sayori.org"])' : '.desk-nav a, .desk-quick-links a, article.post-row h2 a, article h2 a')];
      const index = list.indexOf(el); links.add(el); id = 'link';
      if (links.size >= (site === 'home' ? 6 : 3)) discover('allLinks');
      lines = site === 'home' ? [SAY.props.home.entries[index] || SAY.props.home.entryOther[0]] : pool(SAY.props.blog.links);
    } else if (el.matches('.date-main, time')) {
      date.setDate(date.getDate() + 1); const value = `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`;
      el.textContent = value; id = value === '06/17' ? 'date0617' : 'date'; discover('date');
      lines = value === '06/17' ? SAY.props.home.date0617 : SAY.props[site].date;
    } else if (el.matches('.page-title .title-text, h1')) {
      id = 'title'; lines = SAY.props[site].title;
      if (!el.children.length) {
        el.replaceChildren(...[...el.textContent].map(char => {
          const span = document.createElement('span'); span.textContent = char; span.style.display = 'inline-block'; return span;
        }));
      }
      [...el.children].forEach(node => { node.style.transform = `rotate(${Math.round(Math.random() * 12 - 6)}deg)`; });
    } else if (el.matches('.music-btn, .desk-piano')) {
      id = 'music'; const playing = fx.toggleMusic();
      if (el.matches('.desk-piano') && !pianoSaid) { pianoSaid = true; lines = SAY.props.home.piano; }
      else lines = playing ? SAY.props.home.music : SAY.props.home.musicOff;
    } else if (el.matches('#sticker-heart')) lines = SAY.props.home.heart;
    else if (el.matches('.desk-odd-object, .desk-avatar')) { id = 'corner'; lines = SAY.props[site][site === 'home' ? 'corner' : 'avatar']; }
    else if (el.matches('.page-holes span')) lines = SAY.props.home.holes;
    else if (el.matches('.side-note-tear')) { id = 'noteTear'; lines = SAY.props.home.noteTear; el.closest('.side-note')?.classList.add('p34-note-tear'); }
    else if (el.matches('.side-note')) { id = 'notePeek'; lines = pool(SAY.props.home.notePeek); el.classList.add('p34-note-peek'); }
    if (id) discover(id);
    if (el && !reduced) fx.shake(el);
    if (el.matches('.side-note, .side-note-tear')) life.timeout(() => {
      (el.closest('.side-note') || el).classList.remove('p34-note-peek', 'p34-note-tear');
    }, 600);
    if (lines && performance.now() - lastProp >= 1500) { lastProp = performance.now(); void speak(lines); }
  }
  life.listen(document, 'click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || root.contains(link) || wallpaper.hidden === false || getPhase() === 'ending') return;
    event.preventDefault(); event.stopImmediatePropagation(); poke(link);
  }, { capture: true });
  life.listen(wallpaper, 'click', event => {
    if (event.target !== wallpaper) return;
    const el = hitProp(event.clientX, event.clientY); poke(el);
    if (!el && !reduced) {
      const ripple = document.createElement('span'); ripple.className = 'p34-ripple'; ripple.style.left = `${event.clientX}px`; ripple.style.top = `${event.clientY}px`; wallpaper.append(ripple); life.timeout(() => ripple.remove(), 500);
    }
  });
  for (const type of ['wheel', 'touchmove']) life.listen(wallpaper, type, event => { event.preventDefault(); discover('scroll'); }, { passive: false });
  life.listen(root, 'contextmenu', event => { event.preventDefault(); discover('rightClick'); });
  let touchSerial = 0, touches = 0;
  life.listen(root, 'pointerdown', event => {
    lastInput = performance.now();
    if (event.pointerType !== 'touch') return;
    touches++; if (touches >= 2 && event.target === wallpaper) discover('keys');
    const serial = ++touchSerial; life.timeout(() => { if (serial === touchSerial) discover('rightClick'); }, 600);
  });
  for (const type of ['pointerup', 'pointercancel']) life.listen(root, type, event => { if (event.pointerType === 'touch') { touches = Math.max(0, touches - 1); touchSerial++; } });
  life.listen(root, 'pointermove', event => { lastInput = performance.now(); if (event.pointerType === 'touch') touchSerial++; });
  let keys = [];
  life.listen(window, 'keydown', event => {
    lastInput = performance.now();
    if (event.target.matches('input, textarea')) return;
    keys = keys.filter(time => lastInput - time < 2000); keys.push(lastInput);
    if (keys.length >= 10) discover('keys');
  });
  life.listen(window, 'resize', () => discover('resize'));
  life.listen(document, 'visibilitychange', () => {
    if (document.hidden) wasHidden = true;
    else if (wasHidden) { wasHidden = false; discover('away'); }
  });
  function idleTick() { if (performance.now() - lastInput >= 30000) discover('idle'); life.timeout(idleTick, 1000); }
  idleTick();
  try {
    if (performance.getEntriesByType('navigation')[0]?.type === 'reload' && sessionStorage.getItem('p34-desk-alive')) discover('reload');
    sessionStorage.setItem('p34-desk-alive', '1');
  } catch {}
  let dimmed = [];
  function release() {
    for (const node of dimmed) {
      const transition = node.style.transition; node.style.transition = 'filter .5s'; node.style.filter = 'none';
      hostRestore.push(() => { node.style.transition = transition; });
    }
    root.classList.add('p34-leaving');
  }
  function takeover() {
    const hadTakeover = document.documentElement.hasAttribute('data-p34-takeover');
    const previousTakeover = document.documentElement.getAttribute('data-p34-takeover');
    document.documentElement.dataset.p34Takeover = '';
    hostRestore.push(() => {
      if (hadTakeover) document.documentElement.setAttribute('data-p34-takeover', previousTakeover);
      else delete document.documentElement.dataset.p34Takeover;
    });
    for (const node of [...document.body.children]) {
      if (node === root) continue;
      const inert = node.inert, filter = node.style.filter;
      node.inert = true; node.style.filter = 'grayscale(.55) contrast(1.05)';
      hostRestore.push(() => { node.inert = inert; node.style.filter = filter; }); dimmed.push(node);
    }
    for (const node of [document.documentElement, document.body]) {
      const overflow = node.style.overflow; node.style.overflow = 'hidden'; hostRestore.push(() => { node.style.overflow = overflow; });
    }
    function registerProp(el) {
      if (proxies.has(el) || root.contains(el)) return;
      props.push(el);
      if (el.matches('.entries .entry, .desk-nav a, .desk-quick-links a, article.post-row h2 a, article h2 a')) {
        if (!el.classList.contains('p34-locked')) { el.classList.add('p34-locked'); hostRestore.push(() => el.classList.remove('p34-locked')); }
      }
      if (!el.classList.contains('p34-shake')) hostRestore.push(() => el.classList.remove('p34-shake'));
      if (el.matches('.side-note')) hostRestore.push(() => el.classList.remove('p34-note-peek', 'p34-note-tear'));
      if (el.matches('.page-title .title-text, h1')) {
        const children = [...el.childNodes];
        const transforms = [...el.children].map(child => [child, child.style.transform]);
        hostRestore.push(() => { el.replaceChildren(...children); transforms.forEach(([child, transform]) => { child.style.transform = transform; }); });
      }
      if (el.matches('.date-main, time')) {
        const children = [...el.childNodes]; hostRestore.push(() => el.replaceChildren(...children));
      }
      const proxy = document.createElement('button'); proxy.type = 'button'; proxy.className = 'p34-prop-proxy';
      proxy.setAttribute('aria-label', el.getAttribute('aria-label') || el.textContent.trim() || '页面物件');
      function placeProxy() {
        const rect = el.getBoundingClientRect();
        Object.assign(proxy.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
      }
      placeProxy(); life.listen(proxy, 'focus', placeProxy);
      life.listen(proxy, 'click', () => { if (el.isConnected) poke(el); }); wallpaper.append(proxy); proxies.set(el, proxy);
    }
    document.querySelectorAll(selector).forEach(registerProp);
    const notes = document.querySelector('#side-notes-layer');
    if (notes) {
      const noteObserver = new MutationObserver(() => {
        for (const [el, proxy] of proxies) if (!el.isConnected) { proxy.remove(); proxies.delete(el); }
        props = props.filter(el => el.isConnected);
        notes.querySelectorAll('.side-note, .side-note-tear').forEach(registerProp);
      });
      noteObserver.observe(notes, { childList: true, subtree: true });
      life.onCleanup(() => noteObserver.disconnect());
    }
    wallpaper.hidden = false; bar.hidden = false; if (count() >= 30) showStamp(); refresh(); refreshWindows(); updateClock();
  }
  life.onCleanup(() => { hintApi.clearAll(); hostRestore.reverse().forEach(restore => restore()); });
  refresh();
  return { takeover, release, discover, count, complaintLog, hints: hintApi, setGoal, react, setPromised: () => { promised = true; }, freezeClock: value => { frozenClock = value; }, get goal() { return goal; }, get tip() { return tip; } };
}
