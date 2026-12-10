import { SAY, CHIPS, INTENTS, DETAILS, FILES, SYSTEM, ENDINGS } from './p34-desk-script.js?v=20261210-desk';
import { readMemory, recordEnding, writeMemory, FLAG, ENDING_BITS } from './p34-desk-memory.js?v=20261210-desk';
import { createUI } from './p34-desk-ui.js?v=20261210-desk';
import { createBreakout } from './p34-desk-breakout.js?v=20261210-desk';
import { runCommand } from './p34-desk-tty.js?v=20261210-desk';
import { createFx } from './p34-desk-fx.js?v=20261210-desk';

let styleLink, styleLoad, styleWaiters = 0;

export function classifyIntent(text) {
  const detail = DETAILS.find(item => item.test.test(text));
  return { intent: INTENTS.find(item => item.test.test(text))?.id || 'fallback', detail: detail?.id };
}

export async function mountDesk({ site = 'home', isCurrent = () => true } = {}) {
  if (typeof location === 'undefined' || new URLSearchParams(location.search).get('paper') !== '0617') return () => {};
  if (!isCurrent()) return () => {};
  const previous = document.querySelector('#p34-desk');
  if (previous) return () => {};
  if (!styleLoad) {
    styleLink = document.querySelector('link[data-p34-desk-style]') || document.createElement('link');
    if (!styleLink.isConnected) {
      styleLink.rel = 'stylesheet'; styleLink.href = '/p34-desk.css?v=20261210-desk'; styleLink.dataset.p34DeskStyle = '';
      styleLoad = new Promise((resolve, reject) => {
        styleLink.onload = resolve; styleLink.onerror = () => reject(new Error('Desk stylesheet failed')); document.head.append(styleLink);
      });
    } else {
      styleLoad = styleLink.sheet ? Promise.resolve() : new Promise((resolve, reject) => {
        styleLink.addEventListener('load', resolve, { once: true });
        styleLink.addEventListener('error', () => reject(new Error('Desk stylesheet failed')), { once: true });
      });
    }
  }
  const style = styleLink; styleWaiters++;
  try { await styleLoad; } catch (error) { styleWaiters--; if (!styleWaiters) { style.remove(); styleLink = styleLoad = null; } throw error; }
  styleWaiters--;
  if (!isCurrent() || new URLSearchParams(location.search).get('paper') !== '0617') {
    if (!styleWaiters && !document.querySelector('#p34-desk')) { style.remove(); styleLink = styleLoad = null; }
    return () => {};
  }
  if (document.querySelector('#p34-desk')) return () => {};
  document.documentElement.dataset.p34 = 'desk';
  const root = document.createElement('div'); root.id = 'p34-desk'; document.body.append(root);
  const controller = new AbortController(), timers = new Set(), frames = new Set(), cleaners = [];
  let alive = true;
  const life = {
    signal: controller.signal, alive: () => alive,
    listen(target, type, fn, options = {}) { target.addEventListener(type, fn, { ...options, signal: controller.signal }); },
    timeout(fn, ms) { const id = setTimeout(() => { timers.delete(id); if (alive) fn(); }, ms); timers.add(id); return id; },
    wait(ms) { return new Promise(resolve => life.timeout(resolve, ms)); },
    raf(fn) { const id = requestAnimationFrame(time => { frames.delete(id); if (alive) fn(time); }); frames.add(id); },
    onCleanup(fn) { cleaners.push(fn); },
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fx = createFx(life, root, reduced);
  let memory = readMemory(document.cookie).memory, runBits = 0, phase = 'wake', game, folder, lock, tty, runner, views, changeLog;
  let stolen = false, closeCount = 0, linkCount = 0, begCount = 0, caught = false, accepted = false, talkStage = '', pendingAmber = false;
  let gameFlags = {}, gameEvents = new Set(), progress = 0, smashed = 0, waitVersion = 0, cwd = '~', ttyOpened = false;
  let sendTimes = [], spamAt = 0, inputSerial = 0, queue = Promise.resolve();
  const poolTimes = new Map();
  const grudge = memory.last === 'retort', hostChanges = [];
  const remember = (el, className) => { if (el && !el.classList.contains(className)) { el.classList.add(className); hostChanges.push(() => el.classList.remove(className)); } };
  function cleanup() {
    if (!alive) return;
    alive = false; controller.abort(); timers.forEach(clearTimeout); frames.forEach(cancelAnimationFrame); cleaners.forEach(fn => fn());
    hostChanges.reverse().forEach(fn => fn()); root.remove(); style.remove(); if (styleLink === style) styleLink = styleLoad = null; delete document.documentElement.dataset.p34;
    if (window.__p34Desk === debug) delete window.__p34Desk;
  }
  function speak(lines, callback) {
    queue = queue.then(() => life.alive() ? ui.say(lines, callback) : undefined);
    return queue;
  }
  const poolLast = new WeakMap();
  function pool(groups) {
    let index = Math.floor(Math.random() * groups.length);
    if (groups.length > 1 && poolLast.get(groups) === index) index = (index + 1) % groups.length;
    poolLast.set(groups, index); return groups[index];
  }
  function speakPool(key, groups) {
    const now = performance.now();
    if (now - (poolTimes.get(key) ?? -Infinity) < 8000) return;
    poolTimes.set(key, now); void speak(pool(groups));
  }
  function bits() { return runBits; }
  function setFlag(id) { runBits |= FLAG[id] || 0; }
  const ui = createUI({ root, life, site, reduced, onGlyph, onSend, onClose, onChip });
  ui.chat.hidden = true;
  const tab = document.createElement('button'); tab.type = 'button'; tab.className = 'p34-tab'; tab.textContent = '>_'; tab.setAttribute('aria-label', '打开终端'); tab.hidden = true; root.append(tab);
  life.listen(tab, 'click', toggleTTY);
  life.listen(window, 'keydown', event => { if (event.key === '`' && (!event.target.matches('input, textarea') || tty?.contains(event.target))) { event.preventDefault(); toggleTTY(); } });
  life.listen(document, 'click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || root.contains(link) || phase === 'ending') return;
    linkCount++;
    if (linkCount <= 2) { event.preventDefault(); event.stopImmediatePropagation(); void speak(SAY.tourist.link[linkCount - 1]); }
    else { event.preventDefault(); event.stopImmediatePropagation(); const href = link.href; cleanup(); location.assign(href); }
  }, { capture: true });
  function showChips(items) { ui.setChips(items); }
  function pull() {
    if (phase !== 'wake') return;
    phase = 'pull';
    void speak(grudge ? SAY.pull.grudgeIntro : SAY.pull.intro).then(() => {
      if (phase !== 'pull') return;
      showChips(memory.runs ? [...CHIPS.pull, CHIPS.skip] : CHIPS.pull);
      if (memory.flags & FLAG.pulledNo) {
        const glyph = ui.log.querySelector('.p34-glyph:last-of-type');
        if (glyph) {
          const tape = document.createElement('button'); tape.className = 'p34-tape'; tape.textContent = '胶带'; glyph.after(tape);
          glyph.disabled = true;
          let start;
          const rip = () => { if (!tape.isConnected) return; tape.remove(); glyph.disabled = false; void speak(SAY.pull.tapeRipped); };
          life.listen(tape, 'pointerdown', event => { start = [event.clientX, event.clientY]; tape.setPointerCapture(event.pointerId); });
          life.listen(tape, 'pointerup', event => { if (start && Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 12) rip(); start = null; });
          life.listen(tape, 'click', rip);
          void speak(SAY.pull.taped);
        }
      }
      life.timeout(() => { if (phase === 'pull') void speak(SAY.pull.idleHint); }, 7000);
      life.timeout(() => { if (phase === 'pull') void speak(SAY.pull.idleHint2); }, 21000);
    });
  }
  function onGlyph(glyph, bubble) {
    if (phase !== 'pull' || glyph.disabled) return;
    if (!reduced) {
      const rect = glyph.getBoundingClientRect(), falling = document.createElement('span');
      falling.className = 'p34-detached-glyph'; falling.textContent = glyph.textContent;
      falling.style.left = `${rect.left}px`; falling.style.top = `${rect.top}px`; root.append(falling); life.timeout(() => falling.remove(), 700);
    }
    setFlag('pulledNo'); glyph.remove(); showChips([]);
    let count = 0;
    void speak(grudge ? SAY.pull.grudgePulled : SAY.pull.pulled, () => {
      if (++count === (grudge ? 1 : 2)) { bubble.textContent = '她撤回了一条消息'; bubble.classList.add('p34-retracted'); }
    }).then(openFolder);
  }
  function openFolder() {
    if (!alive || phase === 'ending') return;
    if (folder) return;
    phase = 'screws'; showChips(CHIPS.screws);
    folder = ui.windowBox('p34-folder', '.drafts/');
    folder.querySelector('header button').remove();
    const content = folder.querySelector('.p34-content');
    FILES.folder.forEach(name => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'p34-file'; button.textContent = name; content.append(button);
      life.listen(button, 'click', () => {
        if (lock) return;
        if (name === 'brick.exe') startRunner();
        if (name === 'tty.17') toggleTTY();
        if (name === 'update_17.log') { showChangelog(); void speak(SAY.folder.changelog); }
        if (name === 'views_1.log') void speak(SAY.folder.views);
        if (name === 'do_not_open/') { fx.shake(folder); void speak(SAY.folder.locked); }
      });
    });
    life.timeout(showLock, 400);
  }
  function showLock() {
    if (phase !== 'screws') return;
    lock = ui.windowBox('p34-maint', SYSTEM.maint.title);
    lock.querySelector('.p34-content').textContent = SYSTEM.maint.text;
    lock.querySelector('header button').remove(); fx.tone(80, 0.18, 'square'); fx.shake(lock);
    let removed = 0;
    for (let i = 0; i < 4; i++) {
      const screw = document.createElement('button'); screw.type = 'button'; screw.className = 'p34-screw'; screw.textContent = '+'; screw.setAttribute('aria-label', `螺丝 ${i + 1}`); lock.append(screw);
      let turns = 0;
      life.listen(screw, 'click', () => {
        turns++; screw.style.transform = `rotate(${turns * 120}deg)`; fx.tone(300 + turns * 70, .035, 'square');
        if (turns < 3) return;
        screw.remove(); removed++;
        if (removed === 1) void speak(SAY.screws.screw1);
        if (removed === 2) { lock.style.transform = reduced ? '' : 'rotate(8deg)'; void speak([...SAY.screws.screw2, ...SAY.screws.hang]); }
        if (removed === 4) { setFlag('unscrewed'); dismissLock(SAY.screws.fall); }
      });
    }
    void speak(grudge ? SAY.screws.grudgeSlam : SAY.screws.slam);
  }
  function dismissLock(lines) {
    if (!lock) return;
    const old = lock; lock = null; showChips([]);
    if (!reduced) { old.style.transition = 'transform .45s, opacity .45s'; old.style.transform = `translateY(${innerHeight}px) rotate(18deg)`; }
    life.timeout(() => old.remove(), reduced ? 0 : 450); fx.tone(80, .2, 'square'); void speak(lines);
  }
  function waitForStill() {
    let version = ++waitVersion, fidgeted = false;
    const finish = () => { const scheduled = version; life.timeout(() => { if (scheduled === waitVersion && lock) { setFlag('waited'); dismissLock(SAY.screws.waited); } }, 4000); };
    const move = () => { if (!lock || version !== waitVersion) return; version = ++waitVersion; if (!fidgeted) { fidgeted = true; void speak(SAY.screws.fidget); } finish(); };
    life.listen(window, 'pointermove', move); finish();
  }
  function startRunner() {
    if (phase === 'runner' || phase === 'game') return;
    phase = 'runner'; caught = false; void speak(SAY.runner.start);
    runner = document.createElement('button'); runner.className = 'p34-runner'; runner.textContent = 'brick.exe'; root.append(runner);
    let x = innerWidth * .35, y = innerHeight * .36, moving = false, relaxed = false, lastMove = performance.now(), lastHop = 0, start = performance.now(), chase = 0, hinted = false, lastTick = 0;
    let pointerX = innerWidth / 2, pointerY = innerHeight / 2, contactType = '';
    const place = () => { runner.style.left = `${x}px`; runner.style.top = `${y}px`; };
    place();
    life.listen(window, 'pointermove', event => {
      if (!runner?.isConnected || event.pointerType !== 'mouse') return;
      pointerX = event.clientX; pointerY = event.clientY;
      if (!relaxed) lastMove = performance.now();
    });
    life.listen(runner, 'pointerdown', event => { contactType = event.pointerType; if (contactType === 'touch' && !relaxed) lastMove = performance.now(); });
    life.listen(runner, 'click', event => {
      const type = event.pointerType || contactType;
      if (event.detail !== 0 && ((type === 'touch' && moving) || (type !== 'touch' && !relaxed))) return;
      catchRunner();
    });
    function tick(now) {
      if (!runner?.isConnected || phase !== 'runner') return;
      const dt = lastTick ? Math.min(.05, (now - lastTick) / 1000) : 0; lastTick = now;
      const coarse = matchMedia('(pointer: coarse)').matches, maxX = Math.max(0, innerWidth - runner.offsetWidth), maxY = Math.max(0, innerHeight - runner.offsetHeight);
      if (now - lastMove > 4000 && !relaxed) { relaxed = true; moving = false; void speak(SAY.runner.curious); }
      if (coarse && !relaxed && now - lastHop > 1200) {
        lastHop = now; moving = true; x = Math.random() * maxX; y = Math.random() * Math.min(maxY, innerHeight * .45); place(); life.timeout(() => { moving = false; }, 600);
      } else if (!coarse) {
        const dx = x + runner.offsetWidth / 2 - pointerX, dy = y + runner.offsetHeight / 2 - pointerY, distance = Math.max(1, Math.hypot(dx, dy));
        if (relaxed && distance > 12) { x -= dx / distance * 60 * dt; y -= dy / distance * 60 * dt; }
        else if (!relaxed && distance < 140) {
          const oldX = x, oldY = y;
          x = Math.max(0, Math.min(maxX, x + dx / distance * 380 * dt)); y = Math.max(0, Math.min(maxY, y + dy / distance * 380 * dt));
          if (distance < 24 && Math.hypot(x - oldX, y - oldY) < .5) { catchRunner(); return; }
        }
        x = Math.max(0, Math.min(maxX, x)); y = Math.max(0, Math.min(maxY, y)); place();
      }
      if (now - start > 6000 * (chase + 1) && chase < 3) { chase++; void speak(pool(SAY.runner.chase)); }
      if (now - start > 15000 && !hinted && !relaxed) { hinted = true; void speak(SAY.runner.chaseHint); }
      if (now - start > 40000) { moving = false; relaxed = true; void speak(SAY.runner.tired); return; }
      life.raf(tick);
    }
    life.raf(tick);
  }
  function catchRunner() {
    if (caught) return;
    caught = true; runner?.remove(); runner = null;
    void speak(grudge ? SAY.runner.grudgeCaught : SAY.runner.caught).then(startGame);
  }
  function startGame() {
    if (!alive || phase === 'game') return;
    phase = 'game'; root.classList.add('p34-playing'); showChips([]);
    const win = ui.windowBox('p34-game', 'brick.exe'); win.querySelector('.p34-content').innerHTML = '<div class="p34-game-field" aria-label="打砖块游戏"></div>';
    win.querySelector('header button').remove();
    game = createBreakout({ root, win, life, fx, reduced, emit: gameEvent });
    void speak(SAY.game.start);
  }
  function gameEvent(event, value) {
    if (event === 'flag') { gameFlags[value] = true; return; }
    if (event === 'progress') {
      progress = value;
      for (const [threshold, key] of [[.35, 'shrink'], [.55, 'eraser'], [.72, 'wall']]) if (value >= threshold && !gameEvents.has(key)) {
        gameEvents.add(key); game[key](); void speak(SAY.game[key]);
        const toast = document.createElement('div'); toast.className = 'p34-toast'; toast.textContent = SYSTEM.rules[key]; root.querySelector('#p34-game').append(toast);
        life.timeout(() => toast.remove(), 2200);
        if (key === 'wall') {
          if (!reduced) {
            const rect = root.querySelector('#p34-game').getBoundingClientRect();
            for (const [x, y, w, h] of [[rect.left, rect.top, rect.width, 3], [rect.left, rect.bottom, rect.width, 3], [rect.left, rect.top, 3, rect.height], [rect.right, rect.top, 3, rect.height]]) {
              const piece = document.createElement('div'); piece.className = 'p34-wall-piece';
              Object.assign(piece.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }); root.append(piece); life.timeout(() => piece.remove(), 900);
            }
          }
          life.timeout(() => { if (phase === 'game' && game.state().wave === 2 && !pendingAmber) amber(); }, 10000);
        }
      }
      if (value >= 1 - 4 / 60 && !pendingAmber) amber();
      return;
    }
    if (event === 'waveClear') {
      if (value === 1) { void speak([...SAY.game.w1Clear, ...SAY.game.w2Start]); life.timeout(() => { if (phase === 'game') game.startWave(2); }, 800); }
      else if (value === 2) { if (!pendingAmber) amber(); }
      else if (value === 3) {
        game.finish(); fx.tone(1046.5, .3, 'triangle'); const win = root.querySelector('#p34-game'); win.classList.add('p34-finished');
        if (!reduced) { const flash = document.createElement('div'); flash.className = 'p34-flash'; root.append(flash); life.timeout(() => flash.remove(), 150); }
        life.timeout(() => { game.stop(); root.classList.remove('p34-playing'); win.remove(); startTalk(); }, 1000);
      }
      return;
    }
    if (event === 'smash') {
      smashed++;
      if (!reduced) {
        const rect = value.getBoundingClientRect();
        [...value.textContent].slice(0, 30).forEach((char, i) => {
          const glyph = document.createElement('span'); glyph.className = 'p34-falling-glyph'; glyph.textContent = char;
          glyph.style.left = `${rect.left + i * Math.min(14, rect.width / 30)}px`; glyph.style.top = `${rect.top}px`;
          glyph.style.setProperty('--spin', `${(i % 2 ? 1 : -1) * (40 + i * 8)}deg`); root.append(glyph); life.timeout(() => glyph.remove(), 900);
        });
      }
      speakPool('smashed', SAY.game.smashed); if (smashed >= 3 && !pendingAmber) amber(); return;
    }
    if (event === 'pageHit') {
      hostChanges.push(() => value.classList.remove('p34-page-hit'));
      if (!gameEvents.has('pageHit')) { gameEvents.add('pageHit'); void speak(SAY.game.pageHit[site]); }
      return;
    }
    const lines = SAY.game[event];
    if (lines && Array.isArray(lines[0])) speakPool(event, lines);
    else if (lines && !gameEvents.has(event)) { gameEvents.add(event); void speak(lines); }
  }
  function amber() {
    if (pendingAmber || phase !== 'game' || gameEvents.has('amber')) return;
    gameEvents.add('amber');
    pendingAmber = true; game.freeze(); ui.input.disabled = true; const win = root.querySelector('#p34-game'); win.classList.add('p34-amber');
    const veil = document.createElement('div'); veil.className = 'p34-amber-veil'; root.append(veil); void speak(SAY.game.amber);
    const cracks = [];
    for (let i = 0; i < 3; i++) {
      const button = document.createElement('button'); button.className = 'p34-crack'; button.textContent = '✦'; button.setAttribute('aria-label', `裂缝 ${i + 1}`); win.append(button);
      const crack = { button, count: 0 }; cracks.push(crack);
      life.listen(button, 'click', () => advance(crack));
    }
    function advance(crack) {
      if (!pendingAmber || crack.count >= 3) return;
      crack.count++; crack.button.textContent = ['✦', '╳', '※', '✹'][crack.count]; fx.tone(320 + cracks.indexOf(crack) * 110 + crack.count * 30);
      if (cracks.reduce((sum, item) => sum + item.count, 0) === 1) void speak(SAY.game.amberTap);
      if (cracks.filter(item => item.count === 3).length === 2) void speak(SAY.game.amberSpread);
      if (cracks.every(item => item.count === 3)) thaw(false);
    }
    win._p34Shake = () => cracks.forEach(advance);
    let lastX, direction = 0, reversals = [];
    life.listen(win.querySelector('.p34-titlebar'), 'pointermove', event => {
      if (!pendingAmber || !event.buttons) return;
      if (lastX !== undefined) {
        const next = Math.sign(event.clientX - lastX);
        if (next && direction && next !== direction) reversals.push(performance.now());
        if (next) direction = next;
        reversals = reversals.filter(time => performance.now() - time < 1600);
        if (reversals.length >= 5) thaw(false);
      }
      lastX = event.clientX;
    });
    life.timeout(() => { if (pendingAmber) void speak(SAY.game.amberHint); }, 20000);
  }
  function thaw(viaTty) {
    if (!pendingAmber) return;
    pendingAmber = false; if (viaTty) setFlag('freedByTty'); else gameFlags.cracks = true;
    const win = root.querySelector('#p34-game'); win.classList.remove('p34-amber'); win.querySelectorAll('.p34-crack').forEach(el => el.remove()); root.querySelector('.p34-amber-veil')?.remove(); ui.input.disabled = false;
    void speak(viaTty ? SAY.game.melted : SAY.game.shattered); game.thaw();
  }
  function showViews() {
    views?.remove(); views = ui.windowBox('p34-views', 'views_1.log', 'p34-document');
    const table = document.createElement('table');
    for (const row of FILES.views) { const tr = document.createElement('tr'); row.forEach(value => { const td = document.createElement('td'); td.textContent = value; tr.append(td); }); table.append(tr); }
    views.querySelector('.p34-content').append(table); return views;
  }
  function showChangelog() {
    changeLog?.remove(); changeLog = ui.windowBox('p34-changelog', FILES.changelogTitle, 'p34-document');
    changeLog.style.left = innerWidth > 640 ? '42%' : '12px'; const content = changeLog.querySelector('.p34-content');
    const head = document.createElement('strong'); head.textContent = FILES.changelogHead; content.append(head);
    for (const detail of DETAILS) { const button = document.createElement('button'); button.className = 'p34-line'; button.textContent = `· ${detail.line}`; content.append(button); life.listen(button, 'click', () => { ui.input.value = `「${detail.line}」`; ui.input.focus(); if (phase === 'talk' && talkStage === 'detail') armTalkIdle(); }); }
  }
  function startTalk() {
    if (!alive) return;
    phase = 'talk'; talkStage = 'ask'; void speak(SAY.talk.ask).then(() => { if (phase === 'talk') showChips(CHIPS.ask); });
  }
  function reveal(answer) {
    talkStage = 'revealing'; showChips([]); void speak(SAY.talk[answer] || SAY.talk.meh);
    let line = 0;
    void speak(SAY.talk.reveal, () => { if (++line === 2) showViews(); }).then(() => {
      if (phase !== 'talk') return;
      showChangelog(); talkStage = 'detail'; showChips(CHIPS.talk);
      armTalkIdle();
    });
  }
  function armTalkIdle() {
    const serial = ++inputSerial;
    life.timeout(() => { if (phase === 'talk' && inputSerial === serial) void speak(SAY.talk.lookHint); }, 10000);
    life.timeout(() => { if (phase === 'talk' && inputSerial === serial) { void speak(SAY.talk.idle); life.timeout(() => { if (phase === 'talk' && inputSerial === serial) ending('stubborn'); }, 8000); } }, 12000);
  }
  function onChip(id) {
    inputSerial++;
    if (id === 'skip') { showChips([]); void speak(SAY.skip).then(() => { openFolder(); startGame(); }); }
    else if (id === 'beg') { void speak(SAY.pull.beg[Math.min(begCount++, 3)]); if (begCount >= 4) void queue.then(openFolder); }
    else if (id === 'ok') void speak(SAY.pull.ok);
    else if (id === 'ask' && phase === 'screws') void speak(SAY.screws.ask);
    else if (id === 'wait') { void speak(SAY.screws.wait); waitForStill(); }
    else if (phase === 'talk' && talkStage === 'ask') reveal(id === 'fun' ? 'fun' : id === 'mock' ? 'mock' : 'meh');
    else if (id === 'dismiss') ending('stubborn');
    else if (id === 'mock') { if (accepted) void speak(SAY.talk.betrayed); ending('retort'); }
    else if (id === 'care' || id === 'next') ending('seen');
  }
  async function onSend(text) {
    inputSerial++;
    if (phase === 'talk' && talkStage === 'detail') armTalkIdle();
    if (!stolen && ['wake', 'pull', 'screws'].includes(phase)) {
      stolen = true; ui.input.readOnly = true;
      while (ui.input.value.length && life.alive()) { ui.input.value = ui.input.value.slice(0, -1); await life.wait(55); }
      const target = grudge ? SAY.steal.grudgeTarget : SAY.steal.target;
      for (const char of target) { if (!alive) return; ui.input.value += char; await life.wait(85); }
      ui.message(target, 'player'); ui.input.value = ''; ui.input.readOnly = false; void speak(grudge ? SAY.steal.grudgeAfter : SAY.steal.after); return;
    }
    ui.message(text, 'player'); ui.input.value = '';
    const now = Date.now(); sendTimes = sendTimes.filter(time => now - time < 4000); sendTimes.push(now);
    if (sendTimes.length > 3 && now - spamAt > 10000) { spamAt = now; void speak(pool(SAY.reply.spam)); return; }
    const { intent, detail } = classifyIntent(text);
    if (intent === 'still') return unlockStill();
    if (intent === 'chimes') { void speak(SAY.chimesTyped); return showChimes(); }
    if (phase === 'talk') {
      if (talkStage === 'ask') return reveal(intent === 'praise' ? 'fun' : intent === 'mock' ? 'mock' : 'meh');
      if (talkStage !== 'detail') return;
      if (intent === 'mock') { if (accepted) void speak(SAY.talk.betrayed); return ending('retort'); }
      if (detail) {
        if (detail === 'bugfix') return void speak(SAY.talk.detail.bugfix);
        if (gameFlags[detail]) { accepted = true; void speak([...SAY.talk.detail[detail], ...SAY.talk.noticed]); showChips(CHIPS.warm); }
        else void speak(SAY.talk.falseDetail[detail] || SAY.talk.falseDetail.any);
        return;
      }
      if (intent === 'critique') { accepted = true; void speak(SAY.talk.critique); showChips(CHIPS.warm); return; }
      if (intent === 'praise') { if (accepted) return ending('seen'); return void speak(SAY.talk.praise); }
    }
    void speak(pool(SAY.reply[intent] || SAY.reply.fallback));
  }
  function onClose() {
    if (phase === 'ending') return;
    closeCount++; if (closeCount < 3) { fx.shake(ui.chat); void speak(SAY.tourist[`close${closeCount}`]); return; }
    phase = 'ending'; game?.stop(); root.classList.remove('p34-playing'); root.querySelector('#p34-game')?.remove(); root.querySelector('.p34-amber-veil')?.remove();
    memory = recordEnding(memory, 'tourist', bits()); writeMemory(memory); showChips([]);
    void speak(SAY.tourist.close3).then(() => {
      ui.chat.remove(); const win = ui.windowBox('p34-404', SYSTEM.notFound.title); win.querySelector('header button').remove();
      const content = win.querySelector('.p34-content'); content.textContent = SYSTEM.notFound.text;
      const button = document.createElement('button'); button.className = 'p34-action'; button.textContent = SYSTEM.notFound.button; content.append(document.createElement('br'), button); life.listen(button, 'click', () => fold('tourist'));
    });
  }
  function ending(key) {
    if (phase === 'ending') return;
    phase = 'ending'; showChips([]); memory = recordEnding(memory, key, bits()); writeMemory(memory);
    if (key === 'stubborn') return void speak(SAY.talk.dismiss).then(() => fold(key));
    if (key === 'seen') {
      void speak([...(grudge ? SAY.talk.grudgeHealed : []), ...SAY.talk.warm]).then(() => {
        if (views?.isConnected) { views.querySelector('header span').textContent = 'views_2.log'; const cell = views.querySelectorAll('tr')[1].lastChild; cell.textContent = '2'; cell.classList.add('p34-view-flip'); }
        void speak(SAY.talk.chimes).then(() => { showChimes(); void speak(SAY.talk.warmAfter).then(() => life.timeout(() => fold(key), 2500)); });
      }); return;
    }
    void queue.then(async () => {
      for (const win of root.querySelectorAll('.p34-window')) { win.remove(); fx.tone(70, .08, 'square'); await life.wait(100); }
      const layer = fx.voidLayer(), text = layer.querySelector('.p34-void-text');
      for (let i = 0; i < SAY.retort.length; i++) {
        text.replaceChildren();
        for (const part of SAY.retort[i].split(/(1|出去)/)) {
          if (part === '1' || part === '出去') { const accent = document.createElement('span'); accent.style.color = '#ff2e4d'; accent.textContent = part; text.append(accent); }
          else text.append(document.createTextNode(part));
        }
        if (i >= SAY.retort.length - 2) layer.querySelector('.p34-eyes').style.display = 'block';
        fx.tone(55, .25, 'sawtooth'); await life.wait(900);
      }
      fold(key, true);
    });
  }
  function fold(key, instant = false) {
    if (!alive) return;
    const target = site === 'home' ? document.querySelector('.desk-odd-object')?.getBoundingClientRect() : null;
    const x = target ? target.left + target.width / 2 : innerWidth - 24, y = target ? target.top + target.height / 2 : innerHeight - 24;
    const windows = [...root.querySelectorAll('.p34-window')];
    if (!instant && !reduced) windows.forEach((win, i) => life.timeout(() => {
      const rect = win.getBoundingClientRect(); win.style.transformOrigin = `${x - rect.left}px ${y - rect.top}px`; win.classList.add('p34-folding');
    }, i * 80));
    life.timeout(() => {
      cleanup();
      const url = new URL(location.href); url.searchParams.delete('paper'); url.searchParams.delete('desk-debug');
      history.replaceState(history.state, '', url); document.documentElement.classList.remove('p34-luminous'); delete document.documentElement.dataset.p34Active;
      document.querySelectorAll('link[data-p34-reading-style]').forEach(el => el.remove()); window.dispatchEvent(new Event('p34:normal-return'));
      const marker = document.createElement('div'); marker.className = 'p34-ending-marker'; marker.textContent = `— 《${ENDINGS[key]}》`;
      Object.assign(marker.style, { position: 'fixed', zIndex: '2147483001', pointerEvents: 'none', color: '#111', background: '#fff',
        left: `${Math.max(0, Math.min(innerWidth - 180, x))}px`, top: `${Math.max(0, Math.min(innerHeight - 24, y))}px` });
      document.body.append(marker); setTimeout(() => marker.remove(), 6000);
    }, instant || reduced ? 0 : 500 + Math.max(0, windows.length - 1) * 80);
  }
  function unlockStill() {
    if (memory.flags & FLAG.still) return void speak(SAY.still.again);
    setFlag('still'); memory = { ...memory, flags: memory.flags | FLAG.still }; writeMemory(memory);
    void speak(SAY.still.first).then(() => { const win = ui.windowBox('p34-certificate', SYSTEM.certificate.title, 'p34-document'); win.querySelector('.p34-content').textContent = SYSTEM.certificate.lines.join('\n'); });
  }
  function showChimes() {
    root.querySelector('#p34-chimes')?.remove();
    const win = ui.windowBox('p34-chimes', '小风铃', 'p34-document'), content = win.querySelector('.p34-content'); let sequence = '';
    [1, 2, 3, 4, 5].forEach((number, i) => {
      const button = document.createElement('button'); button.className = 'p34-action'; button.textContent = String(number); content.append(button);
      life.listen(button, 'click', () => { fx.tone([523.25, 587.33, 659.25, 783.99, 880][i], .5, 'sine'); sequence = (sequence + number).slice(-4); if (sequence === '3152') { setFlag('chimes'); memory = { ...memory, flags: memory.flags | FLAG.chimes }; writeMemory(memory); void speak(SAY.chimesPlayed); } });
    });
  }
  function toggleTTY() {
    setFlag('usedTty');
    if (tty?.isConnected) { tty.remove(); tty = null; return; }
    tty = ui.windowBox('p34-tty', 'tty.17');
    const content = tty.querySelector('.p34-content'); content.innerHTML = '<div class="p34-terminal-log"></div><form class="p34-terminal-form"><span>guest@sayori:~$&nbsp;</span><input aria-label="终端命令" autocomplete="off" spellcheck="false"></form>';
    const log = content.querySelector('.p34-terminal-log'), input = content.querySelector('input'), historyLines = []; let historyIndex = 0;
    const print = (text, kind = 'out') => { const row = document.createElement('div'); row.textContent = text; if (kind === 'err') row.className = 'p34-terminal-error'; log.append(row); log.scrollTop = log.scrollHeight; };
    SYSTEM.tty.motd.forEach(line => print(line)); if (!ttyOpened) { ttyOpened = true; void speak(SAY.folder.tty); }
    life.listen(input, 'keydown', event => { if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); historyIndex = Math.max(0, Math.min(historyLines.length, historyIndex + (event.key === 'ArrowUp' ? -1 : 1))); input.value = historyLines[historyIndex] || ''; } });
    life.listen(content.querySelector('form'), 'submit', async event => {
      event.preventDefault(); const line = input.value; historyLines.push(line); historyIndex = historyLines.length;
      const result = runCommand(line, { phase, cwd, site, lockPid: !!lock, amberPid: pendingAmber, gamePid: phase === 'game', folderOpen: !!folder, endings: Object.keys(ENDING_BITS).filter(key => memory.endings & ENDING_BITS[key]), stillUnlocked: !!(memory.flags & FLAG.still) });
      if (result.retype) {
        input.readOnly = true;
        while (input.value.length && alive) { input.value = input.value.slice(0, -1); await life.wait(35); }
        for (const char of result.retype) { if (!alive) return; input.value += char; await life.wait(60); }
      }
      print(`guest@sayori:${cwd}$ ${input.value}`); input.value = ''; input.readOnly = false; result.lines.forEach(row => print(row.text, row.kind));
      if (result.her) void speak(result.her);
      if (result.effect === 'clear') log.replaceChildren();
      if (result.effect === 'exit') { tty.remove(); tty = null; }
      if (result.effect === 'cd') cwd = result.arg;
      if (result.effect === 'openDrafts') { cwd = result.arg; if (phase === 'pull') { void speak(SAY.pull.backdoor).then(openFolder); } }
      if (result.effect === 'killLock') { setFlag('killedLock'); dismissLock(SAY.screws.killed); }
      if (result.effect === 'meltAmber') thaw(true);
      if (result.effect === 'respawnBrick') game?.respawn();
      if (result.effect === 'launch') { runner?.remove(); void speak(SAY.runner.launched).then(startGame); }
      if (result.effect === 'still') unlockStill();
      if (result.effect === 'chimes') showChimes();
      if (result.effect === 'shake') { if (!reduced) fx.shake(root); root.querySelector('#p34-game')?._p34Shake?.(); }
      if (result.effect === 'flip') {
        const el = document.querySelector('main');
        if (!reduced && el) { const old = el.style.transform; el.style.transform = 'rotate(180deg)'; hostChanges.push(() => { el.style.transform = old; }); life.timeout(() => { el.style.transform = old; }, 3000); }
        void speak(SAY.tty.flip);
      }
      if (result.effect === 'killPage') { const el = document.querySelector('main'); if (el) { const old = el.style.visibility; el.style.visibility = 'hidden'; hostChanges.push(() => { el.style.visibility = old; }); life.timeout(() => { el.style.visibility = old; }, 1000); } }
    });
    input.focus();
  }
  const debug = { phase: () => phase, flags: () => ({ ...gameFlags, ...Object.fromEntries(Object.entries(FLAG).map(([name, bit]) => [name, !!(runBits & bit)])), bits: runBits }), jump(target) {
    if (target === 'talk') { game?.stop(); root.classList.remove('p34-playing'); root.querySelector('#p34-game')?.remove(); startTalk(); }
    else if (target === 'game') { lock?.remove(); lock = null; startGame(); }
    else if (target === 'screws') openFolder();
    else if (target === 'pull') { phase = 'wake'; pull(); }
    else if (target === 'runner') { if (!folder) openFolder(); lock?.remove(); lock = null; startRunner(); }
    else if (target === 'amber') { if (phase === 'game') amber(); }
  }, game: { state: () => game?.state(), clearWave: () => game?.clearWave() } };
  if (new URLSearchParams(location.search).get('desk-debug') === '1') window.__p34Desk = debug;
  const date = document.querySelector(site === 'home' ? '.date-main' : 'time');
  if (date) {
    const original = [...date.childNodes];
    life.timeout(() => { date.textContent = '--/--'; life.timeout(() => { date.textContent = '06/17'; life.timeout(() => date.replaceChildren(...original), 500); }, 300); }, 1200);
    hostChanges.push(() => date.replaceChildren(...original));
  }
  const title = document.querySelector(site === 'home' ? '.page-title .title-text' : 'h1');
  life.timeout(() => {
    if (!title || reduced) return;
    const original = [...title.childNodes], text = title.textContent;
    title.replaceChildren(...[...text].map((char, i) => {
      const span = document.createElement('span'); span.textContent = char; span.className = 'p34-title-letter'; span.style.animationDelay = `${i * 45}ms`; return span;
    }));
    hostChanges.push(() => title.replaceChildren(...original));
  }, 2000);
  document.querySelectorAll(site === 'home' ? '.entries .entry' : 'article h2').forEach((el, i) => life.timeout(() => remember(el, 'p34-wake-hop'), 2600 + i * 90));
  life.timeout(() => { ui.chat.hidden = false; tab.hidden = false; void speak(memory.runs ? SAY.wake[memory.last] || SAY.wake.first : SAY.wake.first).then(pull); }, reduced ? 600 : 3400);
  return cleanup;
}
