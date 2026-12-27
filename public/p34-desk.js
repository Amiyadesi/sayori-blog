import { SAY, CHIPS, CARDS, FILES, SYSTEM, ENDINGS, KEEPSAKES } from './p34-desk-script.js?v=20261228-body';
import { readMemory, recordEnding, writeMemory, FLAG, ENDING_BITS } from './p34-desk-memory.js?v=20261228-body';
import { createUI } from './p34-desk-ui.js?v=20261228-body';
import { createShell } from './p34-desk-shell.js?v=20261228-body';
import { createBreakout } from './p34-desk-breakout.js?v=20261228-body';
import { createPeel, createBackstage, hostPage, visibleCorner } from './p34-desk-backstage.js?v=20261228-body';
import { createEnough } from './p34-desk-enough.js?v=20261228-body';
import { createDoor, createLamp } from './p34-desk-door.js?v=20261228-body';
import { createLetter } from './p34-desk-letter.js?v=20261228-body';
import { createShelf, ownedKeepsakes, KEEP_IDS, V18_AT } from './p34-desk-keep.js?v=20261228-body';
import { createV18, readLevel } from './p34-desk-v18.js?v=20261228-body';
import { brickRules, deskFiles, nameClass, saysNo, tooMuch } from './p34-desk-files.js?v=20261228-body';
import { createIcons } from './p34-desk-icons.js?v=20261228-body';
import { createTouch } from './p34-desk-touch.js?v=20261228-body';
import { createDay } from './p34-desk-day.js?v=20261228-body';
import { createWorld } from './p34-desk-world.js?v=20261228-body';
import { createBody } from './p34-desk-body.js?v=20261228-body';
import { createHer } from './p34-desk-her.js?v=20261228-body';
import { createGlass, createUnderside } from './p34-desk-depth.js?v=20261228-body';
import { createShell as createCommands, mountTerminal } from './p34-desk-tty.js?v=20261228-body';
import { createFx } from './p34-desk-fx.js?v=20261228-body';

let styleLink, styleLoad, styleWaiters = 0;

// Three taps grow one crack from a chip to a break, so a half-open one never looks finished.
const CRACK = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 20l-4-6 3-5M20 20l6 3"/><path d="M19 9l-3-7M16 14l-9-3M26 23l5 8M26 23l9-2"/><path d="M7 11L1 5M20 20l-7 8-8 1M13 28l2 10M31 31l-1 8M35 21l4-9"/></svg>';

export function cardsFor(flags) {
  return [...CARDS.filter(card => card.flag && flags[card.flag]).slice(0, 7), CARDS.find(card => card.id === 'redPen')];
}

// Everything a part of the desk listens to or waits for ends with it.
function createLife(parentAlive) {
  const controller = new AbortController(), timers = new Set(), frames = new Set(), cleaners = [];
  let on = true;
  const life = {
    signal: controller.signal, alive: () => on && parentAlive(),
    listen(target, type, fn, options = {}) { target.addEventListener(type, fn, { ...options, signal: controller.signal }); },
    timeout(fn, ms) { const id = setTimeout(() => { timers.delete(id); if (life.alive()) fn(); }, ms); timers.add(id); return id; },
    wait(ms) { return new Promise(resolve => life.timeout(resolve, ms)); },
    raf(fn) { const id = requestAnimationFrame(time => { frames.delete(id); if (life.alive()) fn(time); }); frames.add(id); },
    onCleanup(fn) { cleaners.push(fn); },
    end() { if (!on) return; on = false; controller.abort(); timers.forEach(clearTimeout); frames.forEach(cancelAnimationFrame); cleaners.forEach(fn => fn()); },
  };
  return life;
}

export async function mountDesk({ site = 'home', isCurrent = () => true } = {}) {
  if (typeof location === 'undefined' || new URLSearchParams(location.search).get('paper') !== '0617') return () => {};
  if (!isCurrent()) return () => {};
  const previous = document.querySelector('#p34-desk');
  if (previous) return () => {};
  if (!styleLoad) {
    styleLink = document.querySelector('link[data-p34-desk-style]') || document.createElement('link');
    if (!styleLink.isConnected) {
      styleLink.rel = 'stylesheet'; styleLink.href = '/p34-desk.css?v=20261228-body'; styleLink.dataset.p34DeskStyle = '';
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
  let alive = true;
  const life = createLife(() => alive), routes = new Set();
  // One visit can play every route. Each gets its own life, so nothing of it is left on the desk.
  let act = life;
  function endRoute() { routes.forEach(route => route.end()); routes.clear(); act = life; }
  function begin(keep = false) { if (!keep) endRoute(); asking(false); shutdownChips = []; act = createLife(life.alive); routes.add(act); return act; }
  life.onCleanup(endRoute);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fx = createFx(life, root, reduced);
  let memory = readMemory(document.cookie).memory, runBits = 0, phase = 'wake', route = '', game, folder, lock, tty, runner, views, changeLog, curl, peel, backstage, enough, door, lamp, depth, letter, v18;
  let closeCount = 0, begCount = 0, caught = false, accepted = false, talkStage = '', pendingAmber = false, unfreezeAsked = 0, polish = 0, cardsSent = 0, shutdownPending = false, curlPeeked = false;
  let luck = '', runnerNode = null, gameFlags = {}, gameEvents = new Set(), progress = 0, smashed = 0, lost = 0, waitVersion = 0, queue = Promise.resolve(), currentChips = [], shutdownChips = [];
  const setRoute = value => { route = value; root.classList.toggle('p34-in-route', !['', 'door'].includes(value)); };
  const poolTimes = new Map();
  let grudge = !!memory.grudge, settled = 0, doorTimer = 0;
  const hostChanges = [];
  const owned = () => ownedKeepsakes(memory.endings), has = key => !!(memory.endings & ENDING_BITS[key]);
  // Whoever has been past the lock before finds the folder open. After a quarrel she locks it again.
  const returning = !grudge && (owned().length > 0 || has('release') || !!(memory.flags & (FLAG.unscrewed | FLAG.waited | FLAG.killedLock)));
  const remember = (el, className) => { if (el && !el.classList.contains(className)) { el.classList.add(className); hostChanges.push(() => el.classList.remove(className)); } };
  // Exactly how the page looked before any of this.
  const before = [...new Set([document.body, ...document.body.children, hostPage(site), document.querySelector('main')])].filter(el => el && el !== root).map(el => [el, el.getAttribute('style')]);
  function cleanup() {
    if (!alive) return;
    alive = false; life.end();
    hostChanges.reverse().forEach(fn => fn()); before.forEach(([el, look]) => look === null ? el.removeAttribute('style') : el.setAttribute('style', look)); root.remove(); style.remove(); if (styleLink === style) styleLink = styleLoad = null; delete document.documentElement.dataset.p34;
    if (window.__p34Desk === debug) delete window.__p34Desk;
  }
  let waiting = 0;
  function speak(lines, callback) {
    waiting++;
    queue = queue.then(() => life.alive() ? ui.say(lines, callback) : undefined).then(() => { if (!--waiting) ui.calm(); });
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
  const ui = createUI({ root, life, site, reduced, replyLabels: SYSTEM.reply, onGlyph, onClose, onChip,
    gripLabel: SYSTEM.grip, onDiscovery: id => shell.discover(id), onHintFailure: id => shell.hints.fail(id), onShake, onSized: (box, grew) => react(grew ? 'big' : 'small', box, box), onLost,
    onWindowClose,
  });
  ui.chat.hidden = true;
  const files = deskFiles({ endings: Object.keys(ENDING_BITS).filter(has), v18: owned().length >= V18_AT || has('release') }), drafts = files.get('.drafts');
  const day = createDay({ root, life, site, fx, onChange: onDay });
  const shell = createShell({ day, root, life, site, reduced, ui, fx, getMemory: () => memory, setMemory: value => { memory = value; }, speak, pool,
    onTTY: toggleTTY, hasDrafts: () => !!folder, onDrafts: () => { if (files.get('.drafts')) icons.folderWindow(drafts); },
    onRun: runAction, onLine: runLine, onShutdown: shutdown, getPhase: () => phase,
  });
  life.listen(window, 'keydown', event => { if (event.key === '`' && (!event.target.matches('input, textarea') || tty?.contains(event.target))) { event.preventDefault(); toggleTTY(); } });
  const her = createHer({ chat: root.querySelector('#p34-chat'), life, reduced, speak, pool, onDark: () => void speak(SAY.react.dark), onLight, onShy: () => body.cover(her.eyes) });
  const touch = createTouch({ root, life, reduced, fx, ui });
  const icons = createIcons({ root, life, ui, fx, reduced, files, touch, canTake, onOpen: openNode, onGive: (node, win) => react('give', node, win), isNew: node => node.id === 'unsent.txt' && !has('letter') || node.id === 'v18.exe' && !has('release') });
  files.watch(onFile);
  const body = createBody({ root, chat: root.querySelector('#p34-chat'), life, reduced, fx, touch, floor: () => root.querySelector('.p34-taskbar')?.getBoundingClientRect().top || innerHeight, onVerb, onTaken: n => void speak(n > 1 ? SAY.her.both : pool(SAY.her.taken)), onCut: was => void speak([...pool(SAY.her.cut), ...(was === 'press' && body.count() > 1 ? SAY.her.other : [])]), onLifted: () => void speak(SAY.her.lifted),
    pressed: () => { const node = files.get('views_1.log'); return node && her.sees() && !lock ? icons.el(node) : null; } });
  // She holds this one down for as long as she can see it.
  Object.defineProperty(files.get('views_1.log'), 'held', { get: () => her.sees() && body.presses(), enumerable: true });
  let cwdNode = files.root, v18Given = !!files.get('v18.exe');
  const world = createWorld({ root, life, site, host: hostPage(site), files, day, touch, her, shelf: null, hooks: {
    nodeOf, changed, act: doAct, locked, readAloud, owned, say: lines => void speak(lines), discover: (id, lines) => { if (!shell.discover(id) && lines) void speak(lines); }, still: unlockStill, chimes: () => void speak(SAY.chimesTyped).then(showChimes),
    getCwd: () => files.get(cwdNode.id) || files.root, setCwd: node => { cwdNode = node; if (node === drafts && phase === 'pull') void speak(SAY.pull.backdoor).then(openFolder); },
  } });
  // Whatever takes the word away, it is gone.
  const wording = new MutationObserver(() => {
    const line = phase === 'pull' && [...ui.log.querySelectorAll('[data-no]')].at(-1); if (!line || !line.textContent.includes('给你看') || line.textContent.includes('不')) return;
    pulled(line);
  });
  wording.observe(ui.log, { childList: true, subtree: true, characterData: true }); life.onCleanup(() => wording.disconnect());
  const shelf = createShelf({ root, life, reduced, ui, shell, fx, speak, pool, getOwned: owned, onUse: useItem });
  function asking(on) { shutdownPending = on; root.classList.toggle('p34-asking', on); }
  function showChips(items) { if (shutdownPending && items !== CHIPS.shutdown) asking(false); currentChips = items; ui.setChips(items); }
  function pull() {
    if (phase !== 'wake') return;
    phase = 'pull'; shell.setGoal('pull');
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
      // Deleting a word is also a way to get rid of it.
      life.listen(window, 'keydown', event => {
        if (phase !== 'pull' || !['Backspace', 'Delete'].includes(event.key) || event.target.matches?.('input, textarea')) return;
        const loose = [...ui.log.querySelectorAll('.p34-glyph')].at(-1);
        if (loose && !loose.disabled) onGlyph(loose, loose.closest('.p34-bubble'));
      });
      shell.hints.arm('pull', { glow: () => ui.log.querySelectorAll('.p34-glyph'), line: SAY.pull.hint, tip: SYSTEM.tips.pull });
    });
  }
  function onGlyph(glyph, bubble) {
    if (phase !== 'pull' || glyph.disabled) return;
    if (!reduced) {
      const rect = glyph.getBoundingClientRect(), falling = document.createElement('span');
      falling.className = 'p34-detached-glyph'; falling.textContent = glyph.textContent;
      falling.style.left = `${rect.left}px`; falling.style.top = `${rect.top}px`; root.append(falling); life.timeout(() => falling.remove(), 700);
    }
    glyph.remove(); pulled(bubble);
  }
  function pulled(bubble) {
    if (phase !== 'pull') return;
    phase = 'pulled'; setFlag('pulledNo'); showChips([]); shell.hints.clear('pull');
    let count = 0;
    void speak(grudge ? SAY.pull.grudgePulled : SAY.pull.pulled, () => {
      if (++count === (grudge ? 1 : 2)) ui.retract(bubble);
    }).then(openFolder);
  }
  function openFolder(unlocked = false) {
    if (!alive || phase === 'ending') return;
    if (folder) { folder = icons.folderWindow(drafts); return; }
    shell.hints.clear('pull'); phase = 'screws'; if (!unlocked) { shell.setGoal('screws', '0'); showChips(CHIPS.screws); }
    folder = icons.folderWindow(drafts); her.appear(); body.appear(); for (const text of takenBack.splice(0)) body.grow(text); life.timeout(() => her.mood('sulk'), 5000);
    if (unlocked) return crossroads(false);
    if (owned().length) shelf.show();
    life.timeout(showLock, 400);
  }
  function showLock() {
    if (phase !== 'screws') return;
    lock = ui.windowBox('p34-maint', `${SYSTEM.maint.title} — 0/4`);
    lock.querySelector('.p34-content').textContent = SYSTEM.maint.text;
    lock.querySelector('header button').remove(); fx.tone(80, 0.18, 'square'); fx.shake(lock); files.create(drafts, 'maint.lock', { id: 'maint.lock', lines: SYSTEM.file.lock, quiet: true });
    // It guards the folder by lying on top of it, and by nothing else.
    const under = folder.querySelector('.p34-content').getBoundingClientRect(); Object.assign(lock.style, { left: `${under.left - 6}px`, top: `${under.top - 4}px`, width: `${under.width + 12}px`, height: `${Math.max(120, under.height + 10)}px` });
    let removed = 0;
    for (let i = 0; i < 4; i++) {
      const screw = document.createElement('button'); screw.type = 'button'; screw.className = 'p34-screw'; screw.textContent = '+'; screw.setAttribute('aria-label', `螺丝 ${i + 1}`); lock.append(screw);
      let turns = 0;
      life.listen(screw, 'click', () => {
        turns++; screw.style.transform = `rotate(${turns * 120}deg)`; fx.tone(300 + turns * 70, .035, 'square');
        if (turns < 3) return;
        screw.remove(); removed++;
        ui.setTitle(lock, `${SYSTEM.maint.title} — ${removed}/4`); shell.setGoal('screws', String(removed));
        if (removed === 1) void speak(SAY.screws.screw1);
        if (removed === 2) { lock.style.transform = reduced ? '' : 'rotate(8deg)'; void speak([...SAY.screws.screw2, ...SAY.screws.hang]); }
        if (removed === 4) { setFlag('unscrewed'); gameFlags.unscrewed = true; dismissLock(grudge ? SAY.screws.grudgeFall : SAY.screws.fall); }
      });
    }
    life.listen(lock.querySelector('.p34-content'), 'click', () => shell.hints.fail('screws'));
    shell.hints.arm('screws', { glow: () => lock?.querySelectorAll('.p34-screw') || [], line: SAY.screws.hint, tip: SYSTEM.tips.screws });
    void speak(grudge ? SAY.screws.grudgeSlam : SAY.screws.slam);
  }
  function dismissLock(lines, now = false) {
    if (!lock) return;
    if (now) setFlag('waited'); const file = files.get('maint.lock'); if (file && file.name === 'maint.lock' && file.parent === '.drafts') files.discard('maint.lock');
    memory = { ...memory, flags: memory.flags | (runBits & (FLAG.unscrewed | FLAG.waited | FLAG.killedLock)) }; writeMemory(memory);
    const old = lock; lock = null; showChips([]); shell.hints.clear('screws'); waitVersion++;
    if (!reduced) { old.style.transition = 'transform .45s, opacity .45s'; old.style.transform = `translateY(${innerHeight}px) rotate(18deg)`; }
    life.timeout(() => old.remove(), reduced ? 0 : 450); fx.tone(80, .2, 'square'); const talk = speak(lines); if (now) crossroads(false); else void talk.then(() => crossroads());
  }
  function waitForStill() {
    let version = ++waitVersion, fidgeted = false;
    const finish = () => {
      const scheduled = version;
      for (let i = 0; i <= 4; i++) life.timeout(() => {
        if (scheduled !== waitVersion || !lock) return;
        if (i === 4) { setFlag('waited'); dismissLock(SAY.screws.waited); }
        else shell.setGoal('wait', String(4 - i));
      }, i * 1000);
    };
    const move = () => { if (!lock || version !== waitVersion) return; version = ++waitVersion; if (!fidgeted) { fidgeted = true; void speak(SAY.screws.fidget); } finish(); };
    life.listen(window, 'pointermove', move); finish();
  }
  function crossroads(first = true) {
    if (!alive || phase !== 'screws') return;
    phase = 'crossroads'; icons.show(); shell.setGoal(first && !owned().length ? 'crossroads' : 'hub', String(owned().length)); shelf.show(); scheduleDoor();
    const missing = KEEP_IDS.filter(id => !owned().includes(id)), next = missing[Math.floor(Math.random() * missing.length)];
    if (!first && next) shell.hints.arm('hub', { glow: () => root.querySelectorAll(`.p34-keep-empty[data-keep="${next}"]`), line: SAY.hub.empty[next], t: [30000, 45000, Infinity] });
    void speak(first ? SAY.crossroads.intro : []).then(() => {
      if (phase !== 'crossroads' || curl) return;
      curl = document.createElement('button'); curl.type = 'button'; curl.className = 'p34-curl'; curl.setAttribute('aria-label', '掀开纸角'); root.append(curl);
      const rect = hostPage(site)?.getBoundingClientRect();
      if (rect && rect.width && rect.height && rect.right > 0 && rect.left < innerWidth && rect.bottom > 0 && rect.top < innerHeight - 42) {
        const corner = visibleCorner(rect, root);
        curl.style.left = `${Math.max(0, Math.min(innerWidth - 56, corner.x - 56))}px`; curl.style.top = `${Math.max(0, corner.y - 56)}px`; curl.style.right = 'auto'; curl.style.bottom = 'auto';
      }
      peel = createPeel({ root, life, site });
      let start, steps = 0;
      const peek = () => { if (!curlPeeked) { curlPeeked = true; void speak(SAY.crossroads.curlPeek); } };
      life.listen(curl, 'pointerdown', event => { start = [event.clientX, event.clientY]; curl.setPointerCapture(event.pointerId); peek(); });
      life.listen(curl, 'pointermove', event => {
        if (!start || !event.buttons) return;
        peel?.move(event.clientX, event.clientY);
      });
      life.listen(curl, 'pointerup', event => {
        if (!start) return;
        const distance = Math.hypot(event.clientX - start[0], event.clientY - start[1]); start = null;
        if (distance >= Math.hypot(innerWidth, innerHeight) * .38) startBackstage();
        else { peel?.reset(); void speak(pool(SAY.crossroads.curlBack)); }
      });
      life.listen(curl, 'pointercancel', () => { start = null; peel?.reset(); });
      life.listen(curl, 'keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault(); peek(); if (++steps >= 5) { steps = 0; startBackstage(); }
      });
    });
  }
  function startBackstage(target = 'backstage') {
    if (!alive || !['crossroads', 'door'].includes(phase)) return;
    door?.stop(); door = null; leaveCrossroads(true); shell.hints.clearAll(); phase = 'backstage'; setRoute('backstage'); setFlag('tore'); shell.setGoal('backstage'); showChips([]);
    if (folder) folder.hidden = true;
    backstage = createBackstage({ root, life: begin(), site, reduced, ui, shell, fx, speak, pool, grudge, showChips,
      onRestore: () => { if (folder) folder.hidden = false; },
      onReveal: () => { peel?.stop(); peel = null; },
      onFinish: () => ending('forgiven'), onEnough: startEnough,
    });
    if (target === 'ring' || target === 'tap') backstage.jump(target);
  }
  function startEnough() {
    if (!alive || phase === 'ending' || phase === 'exile') return;
    phase = 'exile'; setRoute('enough'); backstage?.stop(); backstage = null; door?.stop(); lamp?.retire(); depth?.stop(); leaveCrossroads(); shell.hints.clearAll(); showChips([]);
    enough = createEnough({ root, life: begin(true), site, reduced, fx, shell, pool, onEnd() {
      if (!alive || phase !== 'exile') return;
      phase = 'ending'; memory = recordEnding(memory, 'enough', bits()); writeMemory(memory); fold('enough', true);
    } });
  }
  function startDoor() {
    if (!alive || phase !== 'crossroads') return;
    // The door comes along; the folder and the corner stay open.
    shell.hints.clearAll(); phase = 'door'; setRoute('door'); shell.setGoal('door'); showChips([]);
    door = createDoor({ root, life: begin(), shell, speak, pool, reduced,
      onLamp: held => { if (waiting) ui.hurry(); void speak(held ? [] : SAY.door.approach).then(() => speak(SAY.door.open)).then(() => { if (phase === 'door') startLamp(); }); },
      onGlass: () => { if (phase === 'door') startGlass(); }, onUnderside: () => { if (phase === 'door') startUnderside(); },
    });
  }
  function scheduleDoor() {
    const turn = ++doorTimer;
    life.timeout(() => { if (turn === doorTimer && phase === 'crossroads') startDoor(); }, has('lamp') && has('glass') && has('underside') ? 60000 : 25000);
  }
  function leaveCrossroads(keepPeel = false) {
    curl?.remove(); curl = null;
    if (!keepPeel) { peel?.stop(); peel = null; }
    root.querySelector('.p34-door')?.remove();
  }
  function startLamp() {
    if (!alive) return;
    door?.stop(); door = null; leaveCrossroads(); shell.hints.clearAll(); phase = 'lamp'; setRoute('lamp'); shell.setGoal('lamp'); showChips([]);
    lamp = createLamp({ root, life: begin(), reduced, ui, shell, speak, grudge, showChips, setFlag, onFinish: () => ending('lamp'), onEnough: startEnough });
  }
  function startGlass() {
    if (!alive) return;
    door?.stop(); door = null; leaveCrossroads(); shell.hints.clearAll(); phase = 'glass'; setRoute('glass'); shell.setGoal('glass'); showChips([]);
    depth = createGlass({ root, life: begin(), reduced, fx, shell, speak, pool, onFinish: () => ending('glass') });
  }
  function startUnderside() {
    if (!alive) return;
    door?.stop(); door = null; leaveCrossroads(); shell.hints.clearAll(); phase = 'underside'; setRoute('underside'); shell.setGoal('underside'); showChips([]);
    depth = createUnderside({ root, life: begin(), site, reduced, fx, shell, speak, pool, onFinish: () => ending('underside') });
  }
  function startLetter() {
    if (!alive || !['crossroads', 'door'].includes(phase)) return;
    door?.stop(); door = null; leaveCrossroads(); shell.hints.clearAll(); phase = 'letter'; setRoute('letter'); showChips([]);
    if (folder) folder.hidden = true;
    letter = createLetter({ root, life: begin(), reduced, ui, shell, fx, speak, pool, showChips, site, her, day, onFinish: () => ending('letter') });
  }
  function startV18() {
    if (!alive || !['crossroads', 'door'].includes(phase)) return;
    door?.stop(); door = null; leaveCrossroads(); shell.hints.clearAll(); phase = 'v18'; setRoute('v18'); showChips([]);
    if (folder) folder.hidden = true;
    let raw = null; try { raw = localStorage.getItem('p34-v18'); } catch { /* Private browsing: build it again. */ }
    v18 = createV18({ root, life: begin(), reduced, ui, shell, fx, speak, pool, showChips, site, her, owned: owned(), saved: has('release') ? readLevel(raw) : null, today: day.iso,
      onSave: level => {
        try { localStorage.setItem('p34-v18', JSON.stringify(level)); } catch { /* Same: it lasts as long as this page. */ }
        // It is out from this moment, whether or not they stay for the rest.
        memory = { ...memory, endings: memory.endings | ENDING_BITS.release }; writeMemory(memory);
      },
      onFinish: () => ending('release'),
    });
  }
  function startRunner(node = files.get('brick.exe')) {
    if (!['crossroads', 'door'].includes(phase)) return;
    door?.stop(); door = null; shell.hints.clearAll(); leaveCrossroads(); phase = 'runner'; setRoute('brick'); caught = false; shell.setGoal('runner'); showChips([]); void speak(SAY.runner.start);
    const life = begin();
    runner = document.createElement('button'); runner.className = 'p34-runner'; runner.textContent = node?.name || 'brick.exe'; root.append(runner); runnerNode = node;
    if (node && node.opens !== 'brick') react('legs', node, runner);
    let x = innerWidth * .35, y = innerHeight * .36, moving = false, relaxed = false, lastMove = performance.now(), lastHop = 0, start = performance.now(), chase = 0, lastTick = 0, lastFailure = 0;
    let pointerX = innerWidth / 2, pointerY = innerHeight / 2, contactType = '';
    const place = () => { runner.style.left = `${x}px`; runner.style.top = `${y}px`; };
    place();
    shell.hints.arm('runner', { glow: () => runner?.isConnected && (relaxed || !moving) ? [runner] : [], line: SAY.runner.hint, tip: matchMedia('(pointer: coarse)').matches ? SYSTEM.tips.runnerTouch : SYSTEM.tips.runner });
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
          if (now - lastFailure >= 1000) { lastFailure = now; shell.hints.fail('runner'); }
          const oldX = x, oldY = y;
          x = Math.max(0, Math.min(maxX, x + dx / distance * 380 * dt)); y = Math.max(0, Math.min(maxY, y + dy / distance * 380 * dt));
          if (distance < 24 && Math.hypot(x - oldX, y - oldY) < .5) { catchRunner(); return; }
        }
        x = Math.max(0, Math.min(maxX, x)); y = Math.max(0, Math.min(maxY, y)); place();
      }
      if (now - start > 6000 * (chase + 1) && chase < 3) { chase++; void speak(pool(SAY.runner.chase)); }
      if (now - start > 40000) { moving = false; relaxed = true; void speak(SAY.runner.tired); return; }
      life.raf(tick);
    }
    life.raf(tick);
  }
  function catchRunner() {
    if (caught || phase !== 'runner') return;
    caught = true;
    // Whatever it used to be is still inside.
    if (runnerNode && runnerNode.opens !== 'brick') { const node = runnerNode; backToHub(false, []); if (['letter', 'v18'].includes(node.opens)) run(node.opens); else openText(node); return; }
    gameFlags.caughtRunner = true;
    launch(grudge ? SAY.runner.grudgeCaught : SAY.runner.caught);
  }
  // From here on the desk belongs to brick.exe, even while she is still talking.
  function launch(lines, before = () => {}) {
    phase = 'launching'; door?.stop(); door = null; runner?.remove(); runner = null; endRoute(); leaveCrossroads(); shell.hints.clearAll(); showChips([]);
    void speak(lines).then(() => { if (phase !== 'launching') return; before(); startGame(); });
  }
  function startGame() {
    if (!alive || phase === 'game') return;
    lock?.remove(); lock = null; shell.hints.clear('screws');
    leaveCrossroads(); shell.hints.clear('runner'); phase = 'game'; setRoute('brick'); shell.setGoal('game', '1'); root.classList.add('p34-playing'); showChips([]);
    const win = ui.windowBox('p34-game', files.get('brick.exe')?.name || 'brick.exe'); win.querySelector('.p34-content').innerHTML = '<div class="p34-game-field" aria-label="打砖块游戏"></div>';
    const brick = brickRules(files.get('brick.exe')?.lines || SYSTEM.source.brick); luck = brick.say;
    game = createBreakout({ root, win, life: begin(), fx, reduced, emit: gameEvent, pencil: () => shell.count() >= 10, rules: brick });
    void speak(SAY.game.start);
  }
  function gameEvent(event, value) {
    if (event === 'flag') { gameFlags[value] = true; if (value === 'star') { shell.discover('combo10'); shell.react('(≧▽≦)'); } return; }
    if (event === 'progress') {
      progress = value;
      for (const [threshold, key] of [[.35, 'shrink'], [.55, 'eraser'], [.72, 'wall']]) if (value >= threshold && !gameEvents.has(key)) {
        gameEvents.add(key); game[key](); if (key === 'eraser') gameFlags.eraser = true; void speak(SAY.game[key]);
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
          act.timeout(() => { if (phase === 'game' && game.state().wave === 2 && !pendingAmber) amber(); }, 10000);
        }
      }
      if (value >= 1 - 4 / 60 && !pendingAmber) amber();
      return;
    }
    if (event === 'waveClear') {
      if (value === 1) { void speak([...SAY.game.w1Clear, ...SAY.game.w2Start]); act.timeout(() => { if (phase === 'game') { game.startWave(2); shell.setGoal('game', '2'); } }, 800); }
      else if (value === 2) { if (!pendingAmber) amber(); }
      else if (value === 3) {
        game.finish(); fx.tone(1046.5, .3, 'triangle'); const win = root.querySelector('#p34-game'); win.classList.add('p34-finished');
        if (!reduced) { const flash = document.createElement('div'); flash.className = 'p34-flash'; root.append(flash); life.timeout(() => flash.remove(), 150); }
        act.timeout(() => { if (phase !== 'game') return; game.stop(); root.classList.remove('p34-playing'); win.remove(); startTalk(); }, 1000);
      }
      return;
    }
    if (event === 'smash') {
      smashed++; gameFlags.smashed = true;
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
      gameFlags.pageHit = true;
      hostChanges.push(() => value.classList.remove('p34-page-hit'));
      if (!gameEvents.has('pageHit')) { gameEvents.add('pageHit'); void speak(SAY.game.pageHit[site]); }
      return;
    }
    if (event === 'lost') { if (++lost >= 3) { gameFlags.lost3 = true; shell.discover('lost3'); } shell.react('(；´д｀)'); }
    if (event === 'laser') { gameFlags.laser = true; shell.discover('laser'); }
    const lines = event === 'combo' && luck !== SAY.game.combo[0][0] ? (luck ? [luck] : []) : SAY.game[event];
    if (lines && Array.isArray(lines[0])) speakPool(event, lines);
    else if (lines && !gameEvents.has(event)) { gameEvents.add(event); void speak(lines); }
  }
  function amber() {
    if (pendingAmber || phase !== 'game' || gameEvents.has('amber')) return;
    gameEvents.add('amber');
    pendingAmber = true; phase = 'amber'; polish = 0; shell.setGoal('amber'); shell.freezeClock(true); game.freeze(); const win = root.querySelector('#p34-game'); win.classList.add('p34-amber');
    const veil = document.createElement('div'); veil.className = 'p34-amber-veil'; root.append(veil);
    unfreezeAsked = 0;
    void speak(SAY.game.amber).then(() => {
      if (!pendingAmber || polish >= 3) return;
      showChips(CHIPS.amber);
      shell.hints.arm('amber', { glow: () => root.querySelectorAll('.p34-crack:not([data-count="3"])'), line: SAY.game.amberHint, tip: SYSTEM.tips.amber });
    });
    const cracks = [];
    for (let i = 0; i < 3; i++) {
      const button = document.createElement('button'); button.className = 'p34-crack'; button.dataset.count = '0'; button.innerHTML = CRACK; button.setAttribute('aria-label', `裂缝 ${i + 1}`); win.append(button);
      const crack = { button, count: 0 }; cracks.push(crack);
      life.listen(button, 'click', () => advance(crack));
    }
    function advance(crack) {
      if (!pendingAmber || win.classList.contains('p34-sealed-stage') || crack.count >= 3) return;
      crack.count++; crack.button.dataset.count = String(crack.count); fx.shake(crack.button); fx.tone(320 + cracks.indexOf(crack) * 110 + crack.count * 30);
      if (cracks.reduce((sum, item) => sum + item.count, 0) === 1) void speak(SAY.game.amberTap);
      if (cracks.filter(item => item.count === 3).length === 2) void speak(SAY.game.amberSpread);
      if (cracks.every(item => item.count === 3)) thaw(false);
    }
    life.listen(win.querySelector('.p34-game-field'), 'click', () => shell.hints.fail('amber'));
    life.listen(win, 'pointermove', event => { if (event.buttons && win.classList.contains('p34-sealed-stage')) life.raf(() => { if (pendingAmber && win.classList.contains('p34-sealed-stage')) carveAmber(win); }); });
    act.listen(window, 'resize', () => { if (pendingAmber && win.classList.contains('p34-sealed-stage')) carveAmber(win); });
  }
  function polishAmber() {
    if (!pendingAmber || polish >= 3) return;
    polish++; game.polish(polish); const win = root.querySelector('#p34-game');
    win.dataset.polish = String(polish); root.classList.toggle('p34-polish-glow', polish >= 2);
    void speak(SAY.game[`polish${polish}`]);
    if (polish === 3) {
      win.classList.add('p34-sealed-stage'); root.querySelector('.p34-amber-veil')?.classList.add('p34-amber-thick');
      carveAmber(win);
      showChips(CHIPS.seal); shell.hints.clear('amber');
    }
  }
  function carveAmber(win) {
    const r = win.getBoundingClientRect();
    const points = [[.28,.32],[.38,.28],[.43,.32],[.53,.25],[.59,.32],[.72,.30],[.67,.43],[.72,.57],[.60,.67],[.48,.62],[.36,.69],[.27,.56]];
    const shape = (width, height, x, y) => {
      const outer = [`0px 0px`, `${width}px 0px`, `${width}px ${height}px`, `0px ${height}px`, `0px 0px`];
      const hole = points.map(([px, py]) => `${x + px * r.width}px ${y + py * r.height}px`);
      return `polygon(evenodd, ${[...outer, ...hole, hole[0]].join(', ')})`;
    };
    win.style.clipPath = shape(r.width, r.height, 0, 0);
    const viewport = shape(innerWidth, innerHeight, r.left, r.top);
    root.querySelector('#p34-play').style.clipPath = viewport;
    root.querySelector('.p34-amber-veil').style.clipPath = viewport;
  }
  function uncarveAmber() {
    for (const el of [root.querySelector('#p34-game'), root.querySelector('#p34-play'), root.querySelector('.p34-amber-veil')]) if (el) el.style.clipPath = '';
  }
  function thaw(viaTty) {
    if (!pendingAmber || phase !== 'amber') return;
    pendingAmber = false; phase = 'game'; shell.hints.clear('amber'); shell.freezeClock(false); shell.setGoal('game', '3'); showChips([]);
    if (viaTty) { setFlag('freedByTty'); gameFlags.freedByTty = true; } else gameFlags.cracks = true;
    uncarveAmber();
    const win = root.querySelector('#p34-game'); win.classList.remove('p34-amber', 'p34-sealed-stage'); delete win.dataset.polish; win.querySelectorAll('.p34-crack').forEach(el => el.remove()); root.querySelector('.p34-amber-veil')?.remove(); root.classList.remove('p34-polish-glow');
    void speak(viaTty ? SAY.game.melted : SAY.game.shattered); game.thaw();
  }
  function showViews() {
    views?.remove(); views = ui.windowBox('p34-views', files.get('views_1.log')?.name || 'views_1.log', 'p34-document');
    const table = document.createElement('table');
    for (const row of (files.get('views_1.log')?.lines || FILES.views.map(cells => cells.join('\t'))).map(line => line.split('\t'))) { const tr = document.createElement('tr'); row.forEach(value => { const td = document.createElement('td'); td.textContent = value; tr.append(td); }); table.append(tr); }
    views.querySelector('.p34-content').append(table); return views;
  }
  function showChangelog() {
    changeLog?.remove(); changeLog = ui.windowBox('p34-changelog', files.get('update_17.log')?.name || FILES.changelogTitle, 'p34-document');
    changeLog.style.left = innerWidth > 640 ? '42%' : '12px'; const content = changeLog.querySelector('.p34-content');
    const head = document.createElement('strong'); head.textContent = FILES.changelogHead; content.append(head);
    for (const line of FILES.changelog) { const row = document.createElement('div'); row.className = 'p34-line'; row.textContent = `· ${line}`; content.append(row); }
  }
  function startTalk() {
    if (!alive) return;
    phase = 'talk'; talkStage = 'ask'; shell.setGoal('talk'); void speak(SAY.talk.ask).then(() => { if (phase === 'talk') showChips(CHIPS.ask); });
  }
  function reveal(answer) {
    talkStage = 'revealing'; showChips([]); void speak(SAY.talk[answer] || SAY.talk.meh);
    let line = 0;
    void speak(SAY.talk.reveal, () => { if (++line === 2) showViews(); }).then(() => {
      if (phase !== 'talk') return;
      showChangelog(); talkStage = 'detail';
      void speak(SAY.talk.cardsAsk).then(() => {
        if (phase !== 'talk') return;
        showChips(CHIPS.talkEarly);
        ui.setReply(cardsFor(gameFlags), onCard, () => shell.hints.fail('cards'));
        shell.hints.arm('cards', { glow: () => ui.reply.querySelectorAll('.p34-token-tray'), line: SAY.talk.hint, tip: SYSTEM.tips.cards });
      });
    });
  }
  function onCard(id) {
    if (phase !== 'talk' || talkStage !== 'detail' || cardsSent >= 3) return;
    const first = !cardsSent++; accepted = true; shell.hints.clear('cards');
    if (id === 'redPen') setFlag('redPen');
    void speak([...(SAY.talk.cards[id] || []), ...(first && id !== 'redPen' ? SAY.talk.noticed : []), ...(first ? SAY.talk.more : [])]).then(() => {
      if (phase !== 'talk') return;
      showChips(CHIPS.warm);
      if (cardsSent >= 3) ui.setReply([]);
    });
  }
  async function onChip(id, button) {
    if (phase === 'ending' || phase === 'exile') return;
    if (phase === 'wake' && !shutdownPending) {
      ui.chips.querySelectorAll('button').forEach(item => { item.disabled = true; });
      while (button.textContent.length && alive) { button.textContent = button.textContent.slice(0, -1); await life.wait(55); }
      const target = grudge ? SAY.promise.grudgeTarget : SAY.promise.target;
      for (const char of target) { if (!alive || phase === 'ending') return; button.textContent += char; await life.wait(85); }
      if (phase === 'ending') return;
      shutdownPending = false; ui.message(target, 'player'); showChips([]); shell.setPromised();
      void speak(grudge ? SAY.promise.grudgeAfter : SAY.promise.after).then(pull); return;
    }
    ui.message(button.textContent, 'player');
    const leaving = shutdownPending; asking(false);
    if (leaving && ['leave', 'stay'].includes(id)) {
      showChips([]);
      if (id === 'leave') startTourist();
      else if (id === 'stay') void speak(SAY.tourist.stay).then(() => { if (phase !== 'ending') showChips(shutdownChips); });
      return;
    }
    if (phase === 'backstage' && backstage?.choose(id)) return;
    if (phase === 'lamp' && lamp?.choose(id)) return;
    if (phase === 'letter' && letter?.choose(id)) return;
    if (phase === 'hands' && chooseHands(id)) return;
    if (phase === 'v18' && v18?.choose(id)) return;
    if (id === 'skip' && phase === 'pull') launch(SAY.skip, openFolder);
    else if (id === 'beg' && phase === 'pull') {
      void speak(SAY.pull.beg[Math.min(begCount++, 3)]);
      if (begCount === 4) { shell.discover('beg'); void queue.then(openFolder); }
    }
    else if (id === 'ok' && phase === 'pull') {
      void speak(SAY.pull.ok);
      life.timeout(() => { if (phase === 'pull') { void speak(SAY.pull.okAfter); ui.log.querySelector('.p34-glyph')?.classList.add('p34-wiggle-more'); } }, 15000);
    }
    else if (id === 'ask' && phase === 'screws') void speak(SAY.screws.ask);
    else if (id === 'wait' && phase === 'screws') { void speak(SAY.screws.wait); waitForStill(); }
    else if (phase === 'amber' && id === 'polish') polishAmber();
    else if (phase === 'amber' && id === 'unfreeze') {
      // Asking again wears her down. It must never restart the hints.
      void speak(SAY.game.unfreeze[Math.min(unfreezeAsked++, SAY.game.unfreeze.length - 1)]);
      if (unfreezeAsked === SAY.game.unfreeze.length) showChips(CHIPS.amber.filter(item => item.id !== 'unfreeze'));
      shell.hints.fail('amber');
    }
    else if (phase === 'amber' && id === 'seal') ending('sealed');
    else if (phase === 'amber' && id === 'tear') {
      uncarveAmber(); root.querySelector('.p34-amber-veil')?.classList.remove('p34-amber-thick');
      const win = root.querySelector('#p34-game'); win.classList.remove('p34-sealed-stage'); win.classList.add('p34-torn-amber');
      showChips([]); void speak(SAY.game.tearOpen);
    }
    else if (phase === 'talk' && talkStage === 'ask') reveal(id === 'fun' ? 'fun' : id === 'mock' ? 'mock' : 'meh');
    else if (phase === 'talk' && id === 'dismiss') ending('stubborn');
    else if (phase === 'talk' && id === 'mock') { if (accepted) void speak(SAY.talk.betrayed); ending('retort'); }
    else if (phase === 'talk' && (id === 'care' || id === 'next')) ending('seen');
  }
  function shutdown() {
    if (phase === 'ending' || phase === 'exile' || shutdownPending) return;
    const kept = currentChips; showChips([]); shutdownChips = kept; asking(true);
    void speak(SAY.tourist.shutdown).then(() => { if (shutdownPending && phase !== 'ending') showChips(CHIPS.shutdown); });
  }
  function onClose() {
    if (phase === 'ending' || phase === 'exile') return;
    closeCount++; if (closeCount < 3) { fx.shake(ui.chat); void speak(SAY.tourist[`close${closeCount}`]); return; }
    startTourist();
  }
  function startTourist() {
    if (phase === 'ending') return;
    phase = 'ending'; if (!settled) { her.leave(); body.leave(); } runner?.remove(); runner = null; v18?.stop(); game?.stop(); backstage?.stop(); door?.stop(); lamp?.retire(); letter?.stop(); depth?.stop(); root.classList.remove('p34-playing'); root.querySelector('#p34-game')?.remove(); root.querySelector('.p34-amber-veil')?.remove();
    shell.hints.clearAll(); leaveCrossroads(); ui.setReply([]);
    showChips([]);
    // Going home after an ending is not walking out.
    if (settled) return void speak(SAY.hub.bye).then(() => { her.leave(); body.leave(); fold('bye'); });
    memory = recordEnding(memory, 'tourist', bits()); writeMemory(memory);
    void speak(SAY.tourist.close3).then(() => {
      ui.chat.remove(); const win = ui.windowBox('p34-404', SYSTEM.notFound.title); win.querySelector('header button').remove();
      const content = win.querySelector('.p34-content'); content.textContent = SYSTEM.notFound.text;
      const button = document.createElement('button'); button.className = 'p34-action'; button.textContent = SYSTEM.notFound.button; content.append(document.createElement('br'), button); life.listen(button, 'click', () => fold('tourist'));
    });
  }
  function ending(key) {
    if (phase === 'ending') return;
    const first = !has(key);
    phase = 'ending'; pendingAmber = false; asking(false); shutdownChips = []; showChips([]); ui.setReply([]); shell.hints.clearAll(); leaveCrossroads(); memory = recordEnding(memory, key, bits()); writeMemory(memory);
    if (key === 'forgiven') backstage?.stop();
    if (key === 'hands') { const words = body.words(); body.unhug(); life.timeout(() => { fold(key); leaveHand(words.at(-1)); }, reduced ? 0 : 700); return; }
    if (['forgiven', 'lamp', 'glass', 'underside', 'letter', 'release'].includes(key)) return void settle(key, first);
    if (key === 'sealed') return void speak(SAY.game.sealed).then(() => life.timeout(() => {
      root.querySelector('.p34-amber-veil')?.classList.add('p34-amber-fade'); life.timeout(() => settle(key, first), reduced ? 0 : 500);
    }, 2500));
    if (key === 'stubborn') return void speak(SAY.talk.dismiss).then(() => settle(key, first));
    if (key === 'seen') {
      void speak([...(grudge ? SAY.talk.grudgeHealed : []), ...SAY.talk.warm]).then(() => {
        const log = files.get('views_1.log'); if (log) { files.tell(log, { name: log.name === 'views_1.log' ? 'views_2.log' : log.name, lines: log.lines.map((line, i) => i === 1 ? line.replace(/\t1$/, '\t2') : line) }); icons.render(); }
        if (views?.isConnected) { ui.setTitle(views, log?.name || 'views_2.log'); const cell = views.querySelectorAll('tr')[1].lastChild; cell.textContent = '2'; cell.classList.add('p34-view-flip'); }
        void speak(SAY.talk.chimes).then(() => { showChimes(); void speak(SAY.talk.warmAfter).then(() => life.timeout(() => settle(key, first), 2500)); });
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
  // The route folds into something she leaves on the desk, and the desk stays open.
  async function settle(key, first) {
    if (!alive) return;
    settled++; leaveSlip(slipText(key)); her.mood('soft');
    const stay = new Set([ui.chat, tty]), windows = [...root.querySelectorAll('.p34-window:not(.p34-folder, .p34-text)')].filter(win => !stay.has(win) && !win.hidden);
    if (key === 'lamp') root.querySelector('#p34-lamp')?.classList.add('p34-lamp-dim');
    if (KEEPSAKES[key]) await shelf.take(KEEPSAKES[key], windows);
    if (!alive) return;
    if (first && KEEPSAKES[key]) await speak(SAY.hub.got[KEEPSAKES[key]]);
    if (alive) backToHub(first && !!KEEPSAKES[key] && owned().length === V18_AT);
  }
  function backToHub(unfinished = false, lines = unfinished ? SAY.hub.v18 : pool(SAY.hub.back)) {
    for (const part of [game, backstage, enough, door, lamp, depth, letter, v18]) part?.stop();
    game = backstage = enough = door = lamp = depth = letter = v18 = null; runner?.remove(); runner = null; endRoute(); shelf.release();
    for (const win of root.querySelectorAll('.p34-window')) if (win !== ui.chat && win !== tty && !win.matches('.p34-folder, .p34-text')) win.remove();
    if (phase === 'hands') { body.unhug(); body.trim(); const page = hostPage(site); if (page) page.style.scale = ''; }
    root.classList.remove('p34-playing', 'p34-polish-glow', 'p34-hugged'); root.querySelector('.p34-amber-veil')?.remove(); shell.freezeClock(false); shell.hints.clearAll(); ui.setReply([]); showChips([]); leaveCrossroads();
    document.querySelectorAll('.p34-page-hit').forEach(el => el.classList.remove('p34-page-hit'));
    grudge = !!memory.grudge; runBits = 0; setRoute(''); talkStage = ''; gameFlags = {}; gameEvents = new Set();
    progress = smashed = lost = polish = unfreezeAsked = cardsSent = closeCount = 0; pendingAmber = accepted = caught = curlPeeked = false;
    if (!v18Given && (owned().length >= V18_AT || has('release')) && files.get('.drafts')) v18Given = !!files.create(drafts, FILES.v18, { id: 'v18.exe', opens: 'v18', lines: SYSTEM.source.v18, quiet: true });
    folder.hidden = false; if (files.get('.drafts')) folder = icons.folderWindow(drafts); icons.render(); her.mood('sulk');
    phase = 'screws'; void speak(lines); crossroads(false);
  }
  const slipText = key => `— ${ENDINGS[key] ? `《${ENDINGS[key]}》` : SYSTEM.keep.bye} · 发现 ${shell.count()}/30${shell.count() === 30 ? ' · 找茬大王' : ''}`;

  // Something from the shelf was put down at a point. The route gets it first, then whatever is lying there.
  function useItem(item, x, y) {
    if (phase === 'ending' || phase === 'exile') return false;
    if (waiting) ui.hurry();
    const name = item[0].toUpperCase() + item.slice(1);
    const hit = (el, pad = 0) => { if (!el?.isConnected || el.hidden) return false; const r = el.getBoundingClientRect(); return r.width > 0 && x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad; };
    const say = key => { if (!SAY.use[key]) return false; void speak(SAY.use[key]); return true; };
    // Whatever lies on top is what gets it.
    const top = document.elementFromPoint(x, y), over = top && root.contains(top) ? top.closest('.p34-window') : null;
    if (phase === 'v18' && v18?.use(item, x, y)) return true;
    if (phase === 'runner' && hit(runner, 30) && say(`runner${name}`)) { catchRunner(); return true; }
    if (door?.use(item, x, y) && say(`door${name}`)) return true;
    if (phase === 'game' && over?.id === 'p34-game' && game?.use(item)) return say(`game${name}`);
    const used = depth?.use?.(item, x, y) || letter?.use(item, x, y) || backstage?.use(item, x, y) || lamp?.use(item, x, y);
    if (used) return say(used) || true;
    const el = document.elementFromPoint(x, y)?.closest?.('.p34-hand, .p34-bubble, .p34-file, .p34-window, .p34-taskbar, .p34-shelf');
    const arm = body.at(x, y); if (arm && !el?.matches('.p34-hand')) return useHand(item, arm.hand, arm.i);
    if (el && root.contains(el)) return !el.matches('.p34-taskbar, .p34-shelf') && useOn(item, el, x, y);
    // Something solid of a route is in the way of the page.
    if (top && root.contains(top) && !top.closest('.p34-wallpaper')) return false;
    const part = pagePart(x, y); return !!part && useOn(item, part, x, y);
  }
  // The smallest thing with words of its own at that point of the real page.
  function pagePart(x, y) {
    let best = null, size = Infinity;
    for (const el of document.querySelectorAll('body :is(a, button, h1, h2, h3, p, li, time, span, div, b, strong, em, td, figcaption, label)')) {
      if (root.contains(el) || ![...el.childNodes].some(child => child.nodeType === 3 && child.data.trim())) continue;
      const r = el.getBoundingClientRect(), area = r.width * r.height;
      if (area && area < size && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { best = el; size = area; }
    }
    return best;
  }
  // No route asked for it, so it does what it always does, to whatever is there.
  function useHand(item, hand, i) {
    if (item === 'eraser') { body.cut(hand, i); return true; }
    if (item === 'lamp') { ui.message(hand.words, 'note'); return true; }
    if (item === 'ring') { body.ring(hand); void speak(SAY.her.ring); return true; }
    if (item === 'pencil') { touch.edit(hand.el.getBoundingClientRect(), hand.char, text => body.rewrite(hand, text), { size: 22 }); return true; }
    if (item === 'tape') touch.strip(hand.el, hand.x, hand.y);
    if (item === 'amber') { if (hand.el.matches('.p34-iced')) return false; touch.freeze(hand.el); }
    if (item === 'bubble') touch.float(hand.el);
    if (item === 'glass') touch.wire(hand.el);
    body.wake(); void speak(pool(SAY.use.any[item])); return true;
  }
  // The character says what the hand does.
  function onVerb(does, { was, x, y }) {
    const node = files.get('views_1.log'), near = () => document.elementsFromPoint(x, y).map(el => el.closest('.p34-window')).find(win => win && root.contains(win));
    const drop = far => { if (!node) return; hush = true; icons.drop(node, Math.max(20, x - (far ? 420 : 150)), Math.max(20, y - (far ? 160 : 40))); hush = false; };
    if (does === 'release') void speak(was === 'press' ? SAY.her.letGo : pool(SAY.her.unknown));
    else if (does === 'give' || does === 'throw') { if (was !== 'press') return void speak(pool(SAY.her.unknown)); drop(does === 'throw'); void speak(does === 'give' ? SAY.her.giveUp : SAY.her.toss); }
    else if (does === 'hit') { const win = near(); if (win) onShake(win); void speak(SAY.her.hit); }
    else if (does === 'shut') { const win = near(); if (win && win !== ui.chat) ui.shut(win); void speak(SAY.her.shut); }
    else if (does === 'wave') void speak(SAY.her.wave);
    else if (does === 'take' || does === 'hug') void speak(pool(SAY.her.taken));
    else if (!does) void speak(pool(SAY.her.unknown));
  }
  // Whatever she said and is not there any more has to go somewhere.
  function onLost(bubble, text) {
    const words = text.replace(/[\s\u3000\u00a0]/g, ''); if (!bubble.matches('.p34-her') || gone.has(bubble) || words.length < 3) return;
    gone.add(bubble); if (!body.state().shown) { takenBack.push(words); return; }
    if (!body.grow(words)) return; const n = body.count(); void speak(n === 5 ? SAY.her.many : n === 7 ? SAY.her.tooMany : pool(SAY.her.grow));
    if (n >= 8) life.timeout(tooManyHands, 2600);
  }
  // ⑦ Eight hands reach all the way round.
  function tooManyHands() {
    if (!free() || body.count() < 8) { if (inRoute()) life.timeout(tooManyHands, 4000); return; }
    door?.stop(); door = null; leaveCrossroads(); begin(); phase = 'hands'; setRoute('hands'); shell.setGoal('hands'); shell.hints.clearAll(); showChips([]); if (folder) folder.hidden = true;
    body.hug(body.words().slice(2).join('　')); fx.tone(98, .5, 'sine'); her.mood('soft'); const page = hostPage(site); if (page) { touch.keepLook(page); page.style.transition = reduced ? '' : 'scale 3.6s ease-in-out, filter 3.6s'; page.style.scale = '.94'; }
    root.classList.add('p34-hugged'); void speak(SAY.hands.start).then(() => { if (phase === 'hands') showChips(CHIPS.hands); });
  }
  function chooseHands(id) {
    if (!['hug', 'read'].includes(id)) return false;
    showChips([]); const words = body.words().slice(2), told = id === 'hug' ? speak(SAY.hands.hug) : speak([...SAY.hands.read, ...words.map(text => SAY.her.hands.replace('{x}', text)), ...SAY.hands.after]);
    void told.then(() => speak(SAY.hands.end)).then(() => { if (phase === 'hands') ending('hands'); }); return true;
  }
  function useOn(item, el, x, y) {
    if (el.matches('.p34-hand')) return useHand(item, body.of(el));
    const win = el.matches('.p34-window'), file = el.matches('.p34-file') && files.get(el.dataset.file), said = el.matches('.p34-bubble'), page = !root.contains(el), node = file || (win && nodeOf(el));
    if (el === lock && item === 'bubble') { setFlag('unscrewed'); dismissLock(SAY.use.lockBubble); return true; }
    let line = el === lock && item === 'glass' ? SAY.use.lockGlass : pool(SAY.use.any[item]);
    if (el === ui.chat && her.eyes.getBoundingClientRect().left - 6 <= x && her.eyes.getBoundingClientRect().right + 6 >= x && her.eyes.getBoundingClientRect().bottom + 6 >= y) line = SAY.use[`her${item[0].toUpperCase()}${item.slice(1)}`];
    if (item === 'tape') touch.strip(el, x, y);
    if (item === 'amber') { if (el.classList.contains('p34-iced')) return false; touch.freeze(el, el === ui.chat ? { ms: 9000, onThaw: () => void speak(SAY.react.unmute) } : {}); }
    if (item === 'bubble') touch.float(el);
    if (item === 'glass') touch.wire(el);
    if (item === 'ring') touch.roll(el);
    if (item === 'lamp') {
      touch.light(el);
      if (el.id === 'p34-folder' || file?.folder) { icons.hidden(true); life.timeout(() => icons.hidden(false), 6000); line = SAY.use.lampHidden; if (file?.id === 'do_not_open') line = SAY.use.folderLamp; }
      else if (file) { ui.message(node.lines[0] || SYSTEM.file.empty, 'note'); line = []; }
      const hidden = said ? [el] : el === ui.chat ? [...ui.log.querySelectorAll('.p34-retracted')] : [], known = hidden.filter(bubble => ui.original(bubble)); known.forEach(bubble => { bubble.textContent = ui.original(bubble); bubble.classList.remove('p34-retracted'); bubble.classList.add('p34-recovered'); }); if (known.length) line = SAY.use.lampSaid;
    }
    if (item === 'eraser') {
      if (file) { icons.remove(file); return true; }
      if (win && y - el.getBoundingClientRect().top > 34 || win && el.id !== 'p34-chat') { touch.hole(el, x, y); line = SAY.use.eraserHole; }
      else { const words = told.get(el) || el.textContent; if (!touch.rub(el, x, y)) return false; told.set(el, words); line = page ? SAY.use.pageErase : SAY.use.bubbleEraser; if (said && el.textContent.replace(/[\s\u3000\u00a0]/g, '').length < words.length * .6) { onLost(el, words); line = []; } }
    }
    if (item === 'pencil') {
      if (file) { icons.rename(file); return true; }
      const bar = win && el.querySelector('.p34-titlebar'), title = bar && y <= bar.getBoundingClientRect().bottom;
      if (title && el !== ui.chat) { const r = bar.getBoundingClientRect(); touch.edit({ left: r.left + 6, top: r.top + 3, width: r.width - 50 }, node ? node.name : el.dataset.title, text => { if (!node) ui.setTitle(el, text); else if (!canTake(node) || !files.rename(node, text.trim())) fx.shake(el); }); }
      else { const words = el.textContent; if (!touch.write(el, x, y, () => { if (said && el.textContent !== words) onLost(el, words); })) return false; }
      line = page ? SAY.use.pageEdit : said ? SAY.use.bubblePencil : line;
    }
    her.look(el); if (her.sees()) void speak(line); else if (el !== ui.chat) unseen.push(nameOf(el));
    return true;
  }

  // ---------- one desk ----------
  const unseen = [], takenBack = [], gone = new WeakSet(), told = new WeakMap(); let reactedAt = -Infinity, hush = false;
  const nameOf = at => typeof at === 'string' ? at : at?.matches?.('.p34-bubble') ? SYSTEM.file.words : at?.name || (at?.matches?.('.p34-window') ? nodeOf(at)?.name || at.dataset.title : at?.textContent?.trim().slice(0, 10)) || '';
  const fits = (lines, x) => lines.map(line => typeof line === 'string' ? line.replaceAll('{x}', x) : line);
  // She only minds what she can see.
  function react(key, what = '', at = null) {
    if (at) { her.look(at); if (her.sees() && key !== 'held') body.point(at); }
    if (hush || !alive || phase === 'ending' || phase === 'exile') return;
    if (!her.sees()) { unseen.push(nameOf(what)); return; }
    if (performance.now() - reactedAt < 1600 || waiting > 2) return;
    reactedAt = performance.now(); const lines = SAY.react[key]; void speak(fits(Array.isArray(lines[0]) ? pool(lines) : lines, nameOf(what)));
  }
  function onLight(told) {
    const name = unseen.filter(Boolean).at(-1); unseen.length = 0;
    if (name) { her.mood('mad'); void speak(fits(pool(SAY.react.caught), name)); life.timeout(() => her.mood('sulk'), 4000); } else if (told) void speak(pool(SAY.react.back));
  }
  const texts = new Map();
  const WINDOW = { 'brick.exe': 'p34-game', 'update_17.log': 'p34-changelog', 'views_1.log': 'p34-views', 'tty.17': 'p34-tty', 'unsent.txt': 'p34-letter', 'v18.exe': 'p34-v18' };
  const winOf = node => { const win = texts.get(node.id) || (WINDOW[node.id] && root.querySelector(`#${WINDOW[node.id]}`)) || icons.window(node.id); return win?.isConnected && !win.hidden ? win : null; };
  function nodeOf(win) {
    const id = Object.keys(WINDOW).find(key => WINDOW[key] === win.id) || [...texts].find(([, box]) => box === win)?.[0] || win.querySelector('[data-folder]')?.dataset.folder || (win.id === 'p34-maint' ? 'maint.lock' : '');
    return id ? files.get(id) || null : null;
  }
  const locks = () => files.get('maint.lock');
  // Why a file cannot be read or entered by name. Clicking is different: what is not covered can be clicked.
  function locked(node) {
    if (!files.within(node, drafts) && node !== drafts) return '';
    if (lock && node.id !== 'maint.lock' && node !== drafts) return `maint.lock: ${SYSTEM.maint.text}`;
    const shut = files.get('do_not_open'); if (shut && files.within(node, shut) && saysNo(shut.name) && shell.count() < 20) return SYSTEM.tty.denied;
    return '';
  }
  function canTake(node, thrown = false) { if (!node.held || !her.sees()) return true; if (!thrown) react('held', node, icons.el(node)); return false; }
  const mine = node => !node.id.startsWith('new-');
  const free = () => ['crossroads', 'door'].includes(phase);
  const inRoute = () => ['runner', 'game', 'amber', 'talk', 'backstage', 'lamp', 'glass', 'underside', 'letter', 'v18', 'hands'].includes(phase);
  function leave(quiet = false) { if (inRoute()) backToHub(false, quiet ? [] : pool(SAY.react.leave)); }

  function openNode(node, el) {
    const kind = files.opens(node);
    if (el && lock && files.within(node, drafts)) { dismissLock(SAY.react.covered, true); }
    if (kind === 'folder') {
      if (node === drafts && phase === 'pull') { void speak(SAY.pull.backdoor).then(openFolder); return ''; }
      const why = locked(node); if (why) { if (el) fx.shake(el); void speak(pool(SAY.folder.locked)); return why; }
      icons.folderWindow(node); if (node.id === 'do_not_open') void speak(SAY.folder.oldVersions); return '';
    }
    const why = el ? '' : locked(node); if (why) return why;
    if (kind === 'tty') { if (!tty?.isConnected) toggleTTY(); else ui.focus(tty); return ''; }
    if (kind === 'changelog') { showChangelog(); ui.setTitle(changeLog, node.name); void speak(SAY.folder.changelog); return ''; }
    if (kind === 'views') { if (node.held) { void speak(SAY.folder.views); return SAY.folder.views[0]; } showViews(); return ''; }
    if (kind === 'text' || kind === 'lock') { openText(node); return ''; }
    if (!folder || ['wake', 'pull', 'screws', 'launching', 'ending', 'exile'].includes(phase)) { react('busy'); return SAY.react.busy[0]; }
    leave(true);
    // Called by name, a program has no time to run away.
    if (kind === 'brick' && !el) launch(SAY.runner.launched); else if (kind === 'legs') startRunner(node); else run(node.opens);
    return '';
  }
  function run(kind) { if (kind === 'brick') startRunner(files.get('brick.exe')); if (kind === 'letter') startLetter(); if (kind === 'v18') startV18(); }
  // Plain text can be read, and written in.
  function openText(node) {
    const open = texts.get(node.id); if (open?.isConnected) { ui.focus(open); return open; }
    const win = ui.windowBox(`p34-text-${node.id.replace(/\W/g, '-')}`, node.name, 'p34-document p34-text'); texts.set(node.id, win);
    const area = document.createElement('textarea'); area.className = 'p34-paper'; area.spellcheck = false; area.value = node.lines.join('\n'); area.setAttribute('aria-label', node.name); area.title = SYSTEM.file.save; area.maxLength = 4000;
    win.querySelector('.p34-content').append(area); let later = 0;
    const full = document.createElement('p'); full.className = 'p34-paper-full'; full.hidden = true; full.setAttribute('role', 'status'); area.after(full);
    const save = () => { if (!files.get(node.id)) return; const lines = area.value.split('\n'), over = tooMuch(lines); full.hidden = !over; full.textContent = over ? SYSTEM.file.full.replace('{n}', over) : ''; if (!over && area.value !== node.lines.join('\n')) files.write(node, lines); };
    life.listen(area, 'input', () => { const turn = ++later; life.timeout(() => { if (turn === later) save(); }, 700); }); life.listen(area, 'blur', save);
    return win;
  }
  function onFile(verb, node, before) {
    icons.render(); const win = winOf(node), el = icons.el(node) || win;
    if (verb === 'remove') {
      for (const gone of before) { const box = winOf(gone); if (box) { if (Object.values(WINDOW).includes(box.id) && inRoute() && mainWindow() === box) leave(true); if (box.isConnected && box !== ui.chat) box.remove(); texts.delete(gone.id); } }
      if (before.includes(runnerNode) && phase === 'runner') leave(true);
      if (before.some(item => item.id === 'maint.lock') && lock) { setFlag('killedLock'); dismissLock(SAY.screws.killed); if (node.id === 'maint.lock') return; }
      react(!mine(node) ? 'removeYours' : node.folder ? 'removeFolder' : 'remove', node); if (mine(node) || before.some(mine)) bringBack(before);
    }
    if (verb === 'rename') {
      if (win) ui.setTitle(win, node.folder ? `${node.name}/` : node.name);
      const was = nameClass(before), now = nameClass(node.name);
      if (node.id === 'maint.lock' && now !== 'lock' && lock) { setFlag('killedLock'); return dismissLock(SAY.screws.killed); }
      // A program that is only text now has nothing left to run.
      if (was === 'program' && now !== 'program' && win && mainWindow() === win) leave(true);
      if (phase === 'runner' && node === runnerNode) { if (['brick', 'legs'].includes(files.opens(node))) { if (runner) runner.textContent = node.name; } else leave(true); }
      react(now === 'program' && was !== 'program' ? 'renameExe' : was === 'program' && now === 'text' ? 'renameText' : now === 'lock' && was !== 'lock' ? 'renameLock' : saysNo(before) && !saysNo(node.name) ? 'renameYes' : 'rename', node, el);
    }
    if (verb === 'move') { if (node.id === 'maint.lock' && lock) { setFlag('killedLock'); return dismissLock(SAY.screws.killed); } react('move', node, el); }
    if (verb === 'create') react('create', node, el);
    if (verb === 'mode' && node.run) react('renameExe', node, el);
    if (verb === 'restore') react('restore', node, el);
    if (verb === 'write') { const area = win?.querySelector('.p34-paper'); if (area && document.activeElement !== area) area.value = node.lines.join('\n'); react(mine(node) ? 'writeMine' : 'write', node, el); }
  }
  function bringBack(gone, wait = 8000) { life.timeout(() => { if (phase === 'ending') return; if (!her.sees() || waiting) return bringBack(gone, 1500); const [node] = gone, win = icons.window(node.parent); void body.carry(node.name, () => { const r = win?.isConnected && win.getBoundingClientRect(); return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: 120, y: 160 }; }).then(() => { files.restore(gone); icons.render(); }); }, wait); }
  const mainWindow = () => root.querySelector({ game: '#p34-game', amber: '#p34-game', letter: '#p34-letter, #p34-monitor', lamp: '#p34-lamp', v18: '#p34-v18', talk: '#p34-views' }[phase] || '#none');
  function onWindowClose(id, box) {
    const node = [...texts].find(([, win]) => win === box); if (node) texts.delete(node[0]);
    if (id === 'p34-404') return fold('tourist');
    if (phase === 'v18') v18?.closed(id);
    if (id === 'p34-tty') { tty = null; return; }
    if (id === 'p34-folder') { shell.discover('closeFolder'); void speak(SAY.folder.closed); return; }
    if ({ game: 'p34-game', amber: 'p34-game', letter: 'p34-letter', lamp: 'p34-lamp', v18: 'p34-v18' }[phase] === id) return leave();
    if (!['p34-run', 'p34-complaints', 'p34-stamp', 'p34-certificate', 'p34-chimes', 'p34-monitor'].includes(id)) react('close', box);
  }
  function onShake(box) {
    fx.tone(140, .07, 'square'); ui.rattle(box); her.look(box);
    if (box === ui.chat) { const loose = phase === 'pull' && [...ui.log.querySelectorAll('.p34-glyph')].at(-1); if (loose && !loose.disabled) return onGlyph(loose, loose.closest('.p34-bubble')); return react('shakeChat'); }
    if (box === lock) { const screw = lock.querySelector('.p34-screw'); if (screw) { for (let i = 0; i < 3 && screw.isConnected; i++) screw.click(); react('shakeLock'); } return; }
    if (box.id === 'p34-game') { if (pendingAmber) return thaw(false); game?.rattle(); return react('shake'); }
    const inside = box.querySelector('[data-folder]'); if (inside && !lock) { hush = true; const n = icons.spill(files.get(inside.dataset.folder), box); hush = false; reactedAt = -Infinity; react(n ? 'spill' : 'shake'); return; }
    react('shake');
  }
  function changed(what, item) { if (what === 'style') { icons.render(); react(item.el === ui.chat ? 'styleMe' : 'style', item, item.el); } }
  function readAloud() {
    if (phase === 'letter' && letter) return letter.read();
    if (!free() || !files.get('unsent.txt')) return;
    startLetter(); life.timeout(() => letter?.read(), 700);
  }
  function onDay(why, date) {
    if (phase === 'letter') return;
    const today = new Date(), name = `${date.getMonth() + 1} 月 ${date.getDate()} 号`; react(why === 'reset' ? 'today' : day.then() ? 'june' : date < today ? 'past' : 'future', name);
  }
  // What the terminal may do to a thing. '' when it is done, otherwise the reason it is not.
  function doAct(verb, target, extra) {
    const node = target?.id && files.get(target.id) === target ? target : null, el = node ? winOf(node) || icons.el(node) : target?.el, name = nameOf(target);
    if (verb === 'open') {
      if (node) return openNode(node);
      if (target.kind === 'window') { ui.focus(el); return ''; }
      if (el.matches('.p34-hand')) { body.take(body.of(el)); return ''; }
      if (el.matches('.p34-door')) { return door?.open() ? '' : `${name}: it is not there any more`; }
      if (el.matches('.p34-runner')) { catchRunner(); return ''; }
      if (target.kind === 'keepsake' || target.kind === 'message') { fx.shake(el); return ''; }
      shell.poke(el); return '';
    }
    if (verb === 'close') {
      if (node) { const win = winOf(node); return win ? doAct('close', { el: win, kind: 'window', name: node.name }) : `${node.name} is a file, and it is not open`; }
      if (el === ui.chat) { onClose(); return ''; }
      if (el === lock) { setFlag('killedLock'); dismissLock(SAY.screws.killed); return ''; }
      if (el.matches('.p34-amber-veil')) { thaw(true); return ''; }
      if (el.matches('.p34-hand')) { body.cut(body.of(el)); return ''; }
      if (el.matches('.p34-dodge-popup')) return (depth?.dodge?.() || enough?.dodge?.())?.killPopup(target.pid) ? '' : `${target.pid}: Operation not permitted`;
      if (el.matches('.p34-runner')) { leave(); return ''; }
      if (el.matches('.p34-door')) { door?.stop(); door = null; phase = 'crossroads'; setRoute(''); scheduleDoor(); return ''; }
      if (target.kind === 'window') { if (ui.shut(el)) return ''; return `${name}: it does not move`; }
      if (target.pid === 17) { blinkPage(); return ''; }
      if (target.kind === 'message') { if (el.matches('.p34-retracted')) return `${name}: already taken back`; ui.retract(el); return ''; }
      return `${name} is part of ${target.kind === 'keepsake' ? 'the desk' : 'the page'}, not a process`;
    }
    if (!el) return `${name}: nothing to ${verb}`;
    if (verb === 'shake' && el.matches('.p34-hand')) { body.take(body.of(el)); return ''; }
    if (verb === 'shake') { if (el.matches('.p34-window')) onShake(el); else { touch.keepLook(el); fx.shake(el); react('shake'); } return ''; }
    if (verb === 'flip') { touch.mark(el, 'p34-upside', !el.classList.contains('p34-upside')); react('shake', name, el); return ''; }
    if (verb === 'use') {
      const r = el.getBoundingClientRect(), named = (el.matches('.p34-window') && !(phase === 'game' && el.id === 'p34-game') && !['p34-letter', 'p34-v18', 'p34-lamp'].includes(el.id)) || el.matches('.p34-file, .p34-bubble');
      if (named && owned().includes(extra)) return useOn(extra, el, r.left + r.width / 2, r.top + (el.matches('.p34-window') ? Math.min(r.height - 20, 80) : r.height / 2)) ? '' : `${extra}: nothing happens`;
      return owned().includes(extra) ? useItem(extra, r.left + r.width / 2, r.top + Math.min(r.height / 2, el.matches('.p34-window') ? 60 : r.height / 2)) ? '' : `${extra}: nothing happens` : `${extra}: you do not have that`; }
    return `${verb}: cannot do that`;
  }
  let darkTurn = 0, lit = '';
  function blinkPage() { const el = document.querySelector('main'), turn = ++darkTurn; if (!el) return; if (el.style.visibility !== 'hidden') lit = el.style.visibility; const old = lit; el.style.visibility = 'hidden'; hostChanges.push(() => { el.style.visibility = old; }); life.timeout(() => { if (turn === darkTurn) el.style.visibility = old; }, 1000); }
  function fold(key, instant = false) {
    if (!alive) return;
    const target = site === 'home' ? document.querySelector('.desk-odd-object')?.getBoundingClientRect() : null;
    const x = target ? target.left + target.width / 2 : innerWidth - 24, y = target ? target.top + target.height / 2 : innerHeight - 24;
    const windows = [...root.querySelectorAll('.p34-window')];
    if (key === 'lamp') {
      const lampWindow = root.querySelector('#p34-lamp'), index = windows.indexOf(lampWindow);
      if (index >= 0) windows.push(...windows.splice(index, 1));
      lampWindow?.classList.add('p34-lamp-dim');
    }
    const lastDelay = key === 'lamp' ? Math.max(1000, Math.max(0, windows.length - 1) * 80) : Math.max(0, windows.length - 1) * 80;
    if (!instant && !reduced) windows.forEach((win, i) => life.timeout(() => {
      const rect = win.getBoundingClientRect(); win.style.transformOrigin = `${x - rect.left}px ${y - rect.top}px`; win.classList.add('p34-folding');
    }, key === 'lamp' && win.id === 'p34-lamp' ? lastDelay : i * 80));
    if (!instant && !reduced) life.timeout(() => shell.release(), lastDelay);
    life.timeout(async () => {
      cleanup();
      const url = new URL(location.href); url.searchParams.delete('paper'); url.searchParams.delete('desk-debug');
      history.replaceState(history.state, '', url); document.documentElement.classList.remove('p34-luminous'); delete document.documentElement.dataset.p34Active;
      document.querySelectorAll('link[data-p34-reading-style]').forEach(el => el.remove()); window.dispatchEvent(new Event('p34:normal-return'));
      const host = key === 'underside' ? hostPage(site) : null;
      if (host) {
        host.getBoundingClientRect();
        await Promise.allSettled(host.getAnimations().filter(animation => animation.transitionProperty === 'transform').map(animation => animation.finished));
      }
      leaveSlip(slipText(key));
    }, instant || reduced ? 0 : 500 + lastDelay);
  }
  // One hand does not let go when the desk has already closed.
  function leaveHand(words) {
    const arm = document.createElement('div'); arm.className = 'p34-ending-marker'; arm.setAttribute('aria-hidden', 'true'); arm.textContent = `${words}手`.slice(-14);
    Object.assign(arm.style, { position: 'fixed', zIndex: '2147483001', right: '-6px', top: '38%', writingMode: 'horizontal-tb', direction: 'rtl', unicodeBidi: 'bidi-override', pointerEvents: 'none', color: '#111', font: '900 17px/1 Georgia, "Songti SC", SimSun, serif', textShadow: '0 0 3px #fff, 0 0 3px #fff, 0 0 3px #fff' });
    setTimeout(() => {
      document.body.append(arm); const away = { transform: 'translateX(110%)' }; if (!reduced) arm.animate([away, {}], { duration: 900, easing: 'cubic-bezier(.2,1,.3,1)' });
      setTimeout(() => { if (reduced) return arm.remove(); arm.animate([{}, { transform: 'translateX(12px)' }, {}, away], { duration: 1500, easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => arm.remove()); }, 5200);
    }, reduced ? 0 : 1300);
  }
  // The desk stylesheet is gone by now, so the slip carries its own look.
  function leaveSlip(text) {
    const slip = document.createElement('div'); slip.className = 'p34-ending-marker'; slip.textContent = text;
    Object.assign(slip.style, { position: 'fixed', zIndex: '2147483001', left: '50%', bottom: '56px', transform: 'translateX(-50%) rotate(-1deg)',
      width: 'max-content', maxWidth: 'calc(100vw - 32px)', padding: '8px 18px', pointerEvents: 'none', color: '#37293d', background: '#fffdf5',
      borderTop: '3px solid #9be8d4', borderRadius: '2px', boxShadow: '1px 5px 14px #1b123140', font: '15px/1.5 Georgia, "Songti SC", "Noto Serif CJK SC", SimSun, serif' });
    document.body.append(slip);
    const away = { transform: 'translate(-50%, 180%) rotate(-5deg)' };
    if (!reduced) slip.animate([away, {}], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
    setTimeout(() => {
      if (reduced) return slip.remove();
      slip.animate([{}, away], { duration: 320, easing: 'ease-in', fill: 'forwards' }).finished.then(() => slip.remove());
    }, 4200);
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
  function runAction(action) {
    if (action === 'still') { unlockStill(); return true; }
    if (action === 'chimes') { void speak(SAY.chimesTyped).then(showChimes); return true; }
    if (action === 'tty') { toggleTTY(); return true; }
    if (action === 'complaints') { shell.complaintLog(); return true; }
    if (action === 'drafts' && phase === 'pull') { void speak(SAY.pull.backdoor).then(openFolder); return true; }
    if (action === 'letter' && folder && ['crossroads', 'door'].includes(phase)) { startLetter(); return true; }
    if (action === 'v18' && folder && owned().length >= V18_AT && ['crossroads', 'door'].includes(phase)) { startV18(); return true; }
    if (action === 'locked' && folder && shell.count() < 20) { fx.shake(folder); void speak(pool(SAY.folder.locked)); return true; }
    if (action === 'drafts' && folder) { if (!folder.isConnected) root.append(folder); ui.focus(folder); return true; }
    if (action === 'brick' && folder && !lock && ['crossroads', 'door', 'runner'].includes(phase)) {
      launch(SAY.runner.launched); return true;
    }
    return false;
  }
  // The Run box takes a name, or anything the terminal takes. Returns what went wrong.
  function runLine(text) {
    const commands = createCommands({ world }), known = name => files.find(name) || files.find(name, drafts) || world.things.find(name), bare = text.trim().replace(/^(?:cd|open|run|start)\s+/i, '');
    const target = known(bare); if (target) { const why = doAct('open', target); return why || ''; }
    const { lines } = commands.run(text); return lines.find(line => line.kind === 'err')?.text || (lines.length ? lines.slice(0, 3).map(line => line.text).join('\n') : '');
  }
  function toggleTTY() {
    setFlag('usedTty');
    if (tty?.isConnected) { tty.remove(); tty = null; return; }
    shell.discover('tty');
    tty = ui.windowBox('p34-tty', files.get('tty.17')?.name || 'tty.17');
    mountTerminal({ content: tty.querySelector('.p34-content'), life, world, onExit: () => { tty?.remove(); tty = null; } });
  }
  const debug = { phase: () => phase, flags: () => ({ ...gameFlags, ...Object.fromEntries(Object.entries(FLAG).map(([name, bit]) => [name, !!(runBits & bit)])), bits: runBits }), state: () => ({ phase, route, goal: shell.goal, tip: shell.tip, found: shell.count(), memory: { ...memory } }), found: id => shell.discover(id), jump(target) {
    if (target === 'amber') { if (phase === 'game') amber(); return; }
    if (['talk', 'game', 'screws', 'pull', 'runner', 'crossroads', 'backstage', 'ring', 'tap', 'door', 'lamp', 'glass', 'underside', 'enough', 'letter', 'v18', 'hands'].includes(target)) {
      game?.stop(); game = null; pendingAmber = false; shell.freezeClock(false); shell.hints.clearAll(); runner?.remove(); runner = null;
      backstage?.stop(); backstage = null; enough?.stop(); enough = null; door?.stop(); door = null; lamp?.stop(); lamp = null; letter?.stop(); letter = null; v18?.stop(); v18 = null; depth?.stop(); depth = null; endRoute(); leaveCrossroads(); if (folder) folder.hidden = false;
      root.classList.remove('p34-playing', 'p34-polish-glow'); root.querySelector('#p34-game')?.remove(); root.querySelector('.p34-amber-veil')?.remove(); ui.setReply([]); showChips([]);
    }
    if (target === 'talk') startTalk();
    else if (target === 'game') { lock?.remove(); lock = null; phase = 'wake'; startGame(); }
    else if (target === 'screws') openFolder();
    else if (target === 'pull') { phase = 'wake'; pull(); }
    else if (target === 'runner') { if (!folder) openFolder(); lock?.remove(); lock = null; phase = 'crossroads'; startRunner(); }
    else if (target === 'crossroads') { if (!folder) openFolder(); lock?.remove(); lock = null; phase = 'screws'; crossroads(); }
    else if (target === 'free') crossroads(false);
    else if (['backstage', 'ring', 'tap'].includes(target)) { phase = 'crossroads'; startBackstage(target); }
    else if (target === 'door') { phase = 'crossroads'; startDoor(); }
    else if (target === 'lamp') startLamp();
    else if (target === 'letter') { phase = 'crossroads'; startLetter(); }
    else if (target === 'v18') { phase = 'crossroads'; startV18(); }
    else if (target === 'glass') startGlass();
    else if (target === 'underside') startUnderside();
    else if (target === 'enough') { phase = 'crossroads'; startEnough(); }
  }, end: key => ending(key), v18: { state: () => v18?.state() }, shelf: { state: () => shelf.state() }, files, day, world, icons: { state: () => icons.state() }, react, unseen: () => [...unseen], body, grow: text => body.grow(text), hands: () => tooManyHands(), game: { state: () => game?.state(), clearWave: () => game?.clearWave() },
    backstage: { state: () => backstage?.state() }, door: { state: () => door?.state() }, lamp: { state: () => lamp?.state() }, letter: { state: () => letter?.state() }, her: { state: () => her.state() }, depth: { state: () => depth?.state() }, dodge: { state: () => (depth?.dodge() || enough?.dodge())?.state() }, enough: { state: () => enough?.state() } };
  if (new URLSearchParams(location.search).get('desk-debug') === '1') window.__p34Desk = debug;
  const date = document.querySelector(site === 'home' ? '.date-main' : 'time');
  if (date && !returning) {
    const original = [...date.childNodes];
    life.timeout(() => { date.textContent = '--/--'; life.timeout(() => { date.textContent = '06/17'; life.timeout(() => date.replaceChildren(...original), 500); }, 300); }, 1200);
    hostChanges.push(() => date.replaceChildren(...original));
  }
  const title = document.querySelector(site === 'home' ? '.page-title .title-text' : 'h1');
  life.timeout(() => {
    if (!title || reduced || returning) return;
    const original = [...title.childNodes], text = title.textContent;
    title.replaceChildren(...[...text].map((char, i) => {
      const span = document.createElement('span'); span.textContent = char; span.className = 'p34-title-letter'; span.style.animationDelay = `${i * 45}ms`; return span;
    }));
    hostChanges.push(() => title.replaceChildren(...original));
  }, 2000);
  document.querySelectorAll(site === 'home' ? '.entries .entry' : 'article h2').forEach((el, i) => life.timeout(() => remember(el, 'p34-wake-hop'), 2600 + i * 90));
  life.timeout(() => {
    if (reduced) shell.takeover();
    else { root.classList.add('p34-scan'); life.timeout(() => { root.classList.remove('p34-scan'); shell.takeover(); }, 350); }
  }, reduced ? 600 : returning ? 900 : 3000);
  life.timeout(() => {
    ui.chat.hidden = false;
    if (returning) { openFolder(true); void speak(SAY.hub.open[memory.last] || pool(SAY.hub.back)); return; }
    const opening = grudge ? SAY.wake[memory.last === 'enough' ? 'enough' : 'retort'] : memory.runs ? SAY.wake[memory.last] || SAY.wake.first : SAY.wake.first;
    void speak(opening).then(() => { if (phase === 'wake') showChips(CHIPS.wake); });
  }, reduced ? 650 : returning ? 1300 : 3400);
  return cleanup;
}
