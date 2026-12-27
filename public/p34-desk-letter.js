import { SAY, CHIPS, FILES, SYSTEM } from './p34-desk-script.js?v=20261227-lift';

// 06/17 still counts for GRACE ms after the date is let go.
const TAKE = 7000, GRACE = 250, WORDS = SYSTEM.letter;
const ARROW = '<svg viewBox="0 0 16 24" aria-hidden="true"><path d="M1.5 1.5v18l4.6-4 3.2 7 3-1.4-3.2-6.8 6-.6z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';

// First letter of every row when the text is broken into rows of `cols`.
export function firstColumn(text, cols) {
  return [...text].filter((_, i) => i % cols === 0).join('');
}

// What today finds of a letter left on 06/17. `spot.on` lists the things under it, `moved` the fasteners stuck to it.
export function halfYearLater({ spot, moved }) {
  if (!spot) return 'hand';
  if (!moved.length) return 'fell';
  return moved.some(id => spot.on.includes(id)) ? 'along' : 'kept';
}

// Where the recorded cursor is at `time`, and whether it is holding the date.
export function replay(samples, time) {
  let i = samples.length - 1;
  while (i > 0 && samples[i].t > time) i--;
  const a = samples[i], b = samples[i + 1];
  if (!b || b.t === a.t) return a;
  const k = Math.max(0, Math.min(1, (time - a.t) / (b.t - a.t)));
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, hold: a.hold };
}

// Parts of the loop, in percent, during which the date is held.
export function heldSpans(samples) {
  const spans = [];
  for (const { t, hold } of samples) {
    const last = spans.at(-1), at = Math.round(Math.min(1, t / TAKE) * 1000) / 10;
    if (hold && last?.open) last[1] = at;
    else if (hold) spans.push(Object.assign([at, at], { open: true }));
    else if (last) last.open = false;
  }
  return spans.map(([a, b]) => [a, b]);
}

// How far the recorded cursor walked, in screen widths.
export function distance(samples) {
  return samples.reduce((sum, p, i) => i ? sum + Math.hypot(p.x - samples[i - 1].x, (p.y - samples[i - 1].y) * .58) : 0, 0);
}

export function createLetter({ root, life, reduced, ui, shell, fx, speak, pool, showChips, site, her, onFinish }) {
  let active = true, stage = 'read', samples = [], page = null;
  const alive = () => active && life.alive();
  const goal = (key, hint) => {
    for (const id of ['letterRead', 'letterPost', 'letterGuard']) shell.hints.clear(id);
    shell.setGoal(key);
    if (hint) shell.hints.arm(key, { ...hint, tip: SYSTEM.tips[key], t: [25000, 50000, 85000] });
  };

  // ---------- 1. The sheet: the window's width decides where every line breaks ----------
  const sheet = ui.windowBox('p34-letter', WORDS.title), paper = sheet.querySelector('.p34-content');
  paper.innerHTML = '<div class="p34-sheet"><div class="p34-sheet-text"></div><button type="button" class="p34-sheet-handle" role="slider"><i aria-hidden="true">⇔</i></button></div>';
  // An unfinished letter does not close.
  life.listen(sheet, 'click', event => {
    if (!event.target.closest('header button')) return;
    event.stopImmediatePropagation(); fx.shake(sheet); void speak(SAY.letter.close);
  }, { capture: true });
  const body = paper.querySelector('.p34-sheet-text'), handle = paper.querySelector('.p34-sheet-handle');
  const letters = [...FILES.letter].map(char => { const span = document.createElement('span'); span.textContent = char; body.append(span); return span; });
  let cell, most, least, cols = 0, moves = 0, settle = 0;
  handle.setAttribute('aria-label', WORDS.handle);
  function fit() {
    cell = innerHeight < 500 ? 18 : innerWidth <= 640 ? 21 : 25; least = innerHeight < 500 ? 7 : 5;
    most = Math.max(FILES.letterCols + 2, Math.min(16, Math.floor((innerWidth - 96) / cell)));
    handle.setAttribute('aria-valuemin', least); handle.setAttribute('aria-valuemax', most); sheet.style.setProperty('--cell', `${cell}px`);
    if (cols) setCols(cols);
  }
  function setCols(value) {
    const next = Math.max(least, Math.min(most, value));
    if (stage !== 'read' || next === cols) return;
    const first = cols === 0; cols = next;
    sheet.style.setProperty('--cols', cols);
    letters.forEach((span, i) => span.classList.toggle('p34-sheet-first', i % cols === 0));
    handle.setAttribute('aria-valuenow', cols); handle.setAttribute('aria-valuetext', WORDS.cols.replace('{n}', cols));
    const turn = ++settle;
    if (first) return;
    fx.tone(220 + cols * 26, .04, 'triangle');
    if (++moves % 9 === 5) void speak(pool(SAY.letter.reflow));
    if (cols === FILES.letterCols) life.timeout(() => { if (alive() && turn === settle && stage === 'read') void solved(); }, 850);
  }
  let grip;
  life.listen(handle, 'pointerdown', event => { if (!event.isPrimary || event.button !== 0) return; grip = [event.clientX, cols]; handle.setPointerCapture(event.pointerId); });
  life.listen(handle, 'pointermove', event => { if (grip) setCols(grip[1] + Math.round((event.clientX - grip[0]) / cell)); });
  life.listen(handle, 'lostpointercapture', () => { grip = null; });
  life.listen(handle, 'keydown', event => {
    const next = { ArrowLeft: cols - 1, ArrowDown: cols - 1, ArrowRight: cols + 1, ArrowUp: cols + 1, Home: least, End: most }[event.key];
    if (next === undefined) return;
    event.preventDefault(); setCols(next);
  });
  fit(); setCols(Math.min(13, most)); life.listen(window, 'resize', fit);
  async function solved() {
    stage = 'found'; goal('letterRead'); grip = null; handle.disabled = true;
    sheet.classList.add('p34-sheet-read'); her.mood('caught');
    [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66].forEach((hz, i) => life.timeout(() => fx.tone(hz, .22, 'triangle'), i * 90));
    await speak(SAY.letter.found); if (!alive()) return;
    sheet.classList.add('p34-sheet-fold');
    await speak(SAY.letter.who); if (!alive()) return;
    const r = sheet.getBoundingClientRect(); sheet.remove();
    page = createPage({ x: r.left + Math.min(r.width, 260) / 2, y: r.top + 120 });
  }

  // ---------- 2 and 3. The real page, on two days ----------
  // Holding the page's own date turns it back to 06/17. What the letter is stuck with there decides what today finds.
  function createPage(start) {
    stage = 'post';
    const doc = document.documentElement, restores = [];
    const px = (x, y) => ({ x: x / innerWidth, y: y / innerHeight });
    const button = (className, label) => { const el = document.createElement('button'); el.type = 'button'; el.className = className; el.setAttribute('aria-label', label); root.append(el); restores.push(() => el.remove()); return el; };

    // The date: whichever one the visitor can actually see, or the clock in the taskbar.
    const visible = el => {
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      return r.width && r.top >= 0 && r.bottom < innerHeight - 50 && ![...root.querySelectorAll('.p34-window, .p34-her-peek')].some(win => { const w = win.getBoundingClientRect(); return x > w.left && x < w.right && y > w.top && y < w.bottom; });
    };
    const clock = root.querySelector('.p34-clock'), dateEl = [...document.querySelectorAll('.date-main, time')].filter(el => !root.contains(el)).find(visible) || clock;
    const now = new Date(), two = n => String(n).padStart(2, '0'), today = [...dateEl.childNodes];
    const thenText = dateEl === clock ? '06/17 23:47' : dateEl.matches('time') ? '2026-06-17' : dateEl.textContent.replace(/\d+\s*\/\s*\d+/, '06 / 17').replace(/星期./, '星期三');
    if (dateEl === clock) { shell.freezeClock(true); clock.classList.add('p34-clock-shown'); restores.push(() => { shell.freezeClock(false); clock.classList.remove('p34-clock-shown'); }); today.splice(0, today.length, document.createTextNode(`${two(now.getMonth() + 1)}/${two(now.getDate())}`)); }
    dateEl.replaceChildren(...today); restores.push(() => dateEl.replaceChildren(...today));
    // Posts written after 06/17 are not there yet.
    for (const row of document.querySelectorAll('.post-row')) {
      const time = row.querySelector('time');
      if (time && !row.contains(dateEl) && (time.dateTime || time.textContent).trim().slice(0, 10) > '2026-06-17') { row.classList.add('p34-not-yet'); restores.push(() => row.classList.remove('p34-not-yet')); }
    }
    const day = button('p34-day', WORDS.day), mail = button('p34-mail', WORDS.envelope);
    if (dateEl === clock) day.style.zIndex = 20001;
    mail.innerHTML = `<b></b>`; mail.firstChild.textContent = FILES.letterFor;

    // Everything that already holds something up here can hold the letter instead.
    const fasteners = [
      ['page', '.tape-1', '', '.notebook-page'], ['note', '.sticky-pin', '', '.sticky-note'],
      ['card', '.desk-intro', '::before', '.desk-intro'], ['note', '.desk-note', '::before', '.desk-note'],
      ['card', '.profile-card', '::before', '.profile-card'], ['card', '.reading-rail', '::before', '.reading-rail'],
    ].flatMap(([id, selector, pseudo, holds]) => {
      const el = document.querySelector(selector), held = el?.closest(holds);
      return el && el.getClientRects().length && visible({ getBoundingClientRect: () => fastenerRect(el, pseudo) }) ? [{ id, el, pseudo, holds: held }] : [];
    });
    const chat = root.querySelector('#p34-chat'), strip = document.createElement('span');
    strip.className = 'p34-chat-tape'; chat.append(strip); restores.push(() => strip.remove());
    fasteners.push({ id: 'chat', el: strip, pseudo: '', holds: chat });
    for (const item of fasteners) {
      item.pin = item.el.matches('.sticky-pin'); item.at = 'home';
      item.grip = button(`p34-fix p34-fix-${item.pin ? 'pin' : item.id === 'chat' ? 'amber' : 'mint'}`, WORDS.fix[item.pin ? 'pin' : item.id === 'chat' ? 'chat' : 'tape']);
      item.holds.classList.add('p34-hinge'); restores.push(() => item.holds.classList.remove('p34-hinge', 'p34-loose', 'p34-fallen'));
      restores.push(() => item.el.classList.remove('p34-taken', 'p34-taken-before'));
    }
    function fastenerRect(el, pseudo) {
      const r = el.getBoundingClientRect();
      if (!pseudo) return r;
      const s = getComputedStyle(el, pseudo), width = parseFloat(s.width), height = parseFloat(s.height), left = r.left + r.width / 2 - width / 2, top = r.top + parseFloat(s.top);
      return { left, top, width, height, right: left + width, bottom: top + height };
    }

    // Two pictures of the same page: `spot` is where the letter was left on 06/17, `free` where it lies while nobody has posted it.
    let free = px(start.x, start.y), spot = null, held = false, ghostHeld = false, letGo = -GRACE, before = false, taking = null, playing = null, at = px(start.x, start.y), trail = [], seen = '', flips = 0, talked = {}, iced = false, own = '';
    const then = () => held || ghostHeld || iced, inTime = () => then() || performance.now() - letGo <= GRACE;
    // Your own tape or bubble holds the letter without taking anything down.
    const moved = () => [...(own ? [own] : []), ...fasteners.filter(item => item.at === 'mail').map(item => item.id)];
    const outcome = () => halfYearLater({ spot, moved: moved() });
    const once = (key, lines) => { if (talked[key]) return; talked[key] = true; void speak(lines); };

    function mailPlace() {
      if (!spot) return free;
      const result = then() ? 'there' : outcome();
      if (result === 'there' || result === 'kept') return spot;
      const c = chat.getBoundingClientRect(), x = spot.x * innerWidth;
      return { x: spot.x, y: ((x > c.left - 20 && x < c.right + 20 ? c.top : innerHeight - 38) - 16) / innerHeight };
    }
    function render() {
      const past = then(), result = past ? 'there' : outcome(), place = mailPlace();
      doc.toggleAttribute('data-p34-then', past);
      if (past !== before) { before = past; dateEl.replaceChildren(...(past ? [document.createTextNode(thenText)] : today)); fx.tone(past ? 294 : 196, .12, 'sine'); }
      mail.style.left = `${place.x * 100}%`; mail.style.top = `${place.y * 100}%`;
      mail.classList.toggle('p34-mail-ruined', result === 'fell' || result === 'along'); mail.classList.toggle('p34-mail-stuck', result === 'there' && !!spot || result === 'kept');
      for (const item of fasteners) {
        const away = item.at === 'mail';
        item.el.classList.toggle(item.pseudo ? 'p34-taken-before' : 'p34-taken', away || item.grip.classList.contains('p34-carried'));
        item.grip.classList.toggle('p34-fix-used', away);
        item.holds.classList.toggle('p34-loose', away && past); item.holds.classList.toggle('p34-fallen', away && !past);
        item.grip.hidden = stage === 'kept' && !away;
      }
      day.setAttribute('aria-pressed', past); day.disabled = !solving(); day.classList.toggle('p34-day-iced', iced); mail.dataset.own = own;
      follow();
    }
    // The page moves when something is taken off it, and the handles move with it.
    function follow() {
      const gone = moved(), place = mailPlace();
      for (const item of fasteners) {
        const away = item.at === 'mail', r = fastenerRect(item.el, item.pseudo), turn = gone.indexOf(item.id);
        const x = away ? place.x * innerWidth + (turn - (gone.length - 1) / 2) * 34 : r.left + r.width / 2, y = away ? place.y * innerHeight - 22 : r.top + r.height / 2;
        Object.assign(item.grip.style, { left: `${x}px`, top: `${y}px`, width: `${Math.max(item.pin ? 38 : 44, item.el.offsetWidth && !item.pseudo ? item.el.offsetWidth : r.width)}px`, height: `${Math.max(38, item.pin ? 38 : 0)}px` });
      }
      const d = dateEl.getBoundingClientRect();
      Object.assign(day.style, { left: `${d.left - 6}px`, top: `${d.top - 6}px`, width: `${d.width + 12}px`, height: `${d.height + 12}px` });
      return d;
    }

    // ---------- holding the date ----------
    const solving = () => stage === 'post' || stage === 'guard';
    function thawDate() { iced = false; changed(); }
    function hold(on) {
      if (held === on || !alive() || (on && !solving())) return;
      held = on; if (on && ghostHeld) once('both', SAY.letter.both);
      changed();
      if (!on && !taking) offerRecorder();
    }
    function changed() {
      const past = then();
      if (past === before) return render();
      if (past) { if (!flips++) once('flip', SAY.letter.flip); } else letGo = performance.now();
      render();
      if (!past) life.timeout(() => { if (alive() && !then()) judge(); }, GRACE + 30);
    }
    life.listen(day, 'pointerdown', event => { if (event.pointerType === 'mouse' && event.button !== 0) return; day.setPointerCapture(event.pointerId); hold(true); });
    life.listen(day, 'lostpointercapture', () => hold(false));
    life.listen(day, 'click', () => { if (iced) thawDate(); });
    life.listen(day, 'keydown', event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!event.repeat) { if (iced) return thawDate(); const r = day.getBoundingClientRect(); at = px(r.left + r.width / 2, r.top + r.height / 2); hold(true); } } });
    life.listen(day, 'keyup', event => { if (event.key === ' ' || event.key === 'Enter') hold(false); });
    life.listen(day, 'blur', () => hold(false));
    life.listen(day, 'contextmenu', event => event.preventDefault());
    for (const type of ['pointermove', 'pointerdown']) life.listen(window, type, event => { at = px(event.clientX, event.clientY); }, { capture: true });

    // Coming back to today shows what half a year did.
    function judge() {
      if (!spot || !solving()) return;
      const result = outcome(), key = `${result}:${moved().join()}`;
      render();
      if (result === 'kept') return kept();
      if (key === seen) return;
      seen = key; shell.hints.fail('letterGuard'); fx.tone(95, .2, 'sawtooth');
      void speak(SAY.letter[result]).then(() => { if (alive() && stage === 'post') { stage = 'guard'; goal('letterGuard', { glow: () => fasteners.filter(item => item.at === 'home').map(item => item.grip), line: SAY.letter.hintGuard }); } });
    }
    function kept() {
      stage = 'kept'; playing = null; ghostHeld = iced = false; ghost.hidden = true; monitor?.remove(); goal('letterOpen'); render();
      if (!samples.length) samples = trail.map(p => ({ ...p, t: p.t - trail[0].t }));
      [392, 523.25, 659.25].forEach((hz, i) => life.timeout(() => fx.tone(hz, .18, 'triangle'), i * 80));
      void speak(SAY.letter.kept).then(() => alive() && speak(SAY.letter.keptBy[moved()[0]])).then(() => { if (alive()) mail.classList.add('p34-hint-glow'); });
    }

    // ---------- monitor.exe ----------
    const ghost = document.createElement('div'); ghost.className = 'p34-ghost'; ghost.hidden = true; ghost.innerHTML = `${ARROW}<span></span>`; ghost.querySelector('span').textContent = WORDS.ghost; root.append(ghost); restores.push(() => ghost.remove());
    let monitor = null, record, loop;
    function offerRecorder() {
      if (monitor?.isConnected || !solving() || !alive()) return;
      monitor = ui.windowBox('p34-monitor', WORDS.monitor); monitor.querySelector('.p34-content').innerHTML = '<button type="button" class="p34-action p34-record"></button><div class="p34-loop" aria-hidden="true"><i></i></div>';
      record = monitor.querySelector('.p34-record'); loop = monitor.querySelector('.p34-loop'); record.textContent = playing ? WORDS.again : WORDS.record; showLoop(); place();
      life.listen(record, 'click', event => {
        if (taking || !alive()) return;
        // From the keyboard the take starts at the button and walks to the date.
        if (event.detail === 0) { const r = record.getBoundingClientRect(); at = px(r.left + r.width / 2, r.top + r.height / 2); day.focus({ preventScroll: true }); }
        record.classList.remove('p34-hint-glow'); record.disabled = true; playing = null; ghost.hidden = true; ghostHeld = false; changed();
        taking = { start: performance.now(), list: [], total: 0, last: performance.now() }; monitor.classList.add('p34-taking'); loop.style.setProperty('--held', 'none');
      });
      void speak(SAY.letter.record).then(() => { if (alive() && record.isConnected && !playing && !taking) record.classList.add('p34-hint-glow'); });
    }
    // Anywhere but on the date, the letter or her.
    function place() {
      const w = monitor.offsetWidth, h = monitor.offsetHeight, taken = [dateEl, mail, chat, root.querySelector('.p34-shelf')].map(el => el.getBoundingClientRect()), low = innerHeight - h - 60, right = innerWidth - w - 24;
      const spot = [[24, low], [innerWidth / 2 - w, low], [right, 24], [24, innerHeight / 2 - h], [12, chat.getBoundingClientRect().top - h - 14], [right, innerHeight / 2 - h]]
        .find(([x, y]) => x >= 0 && y >= 0 && taken.every(r => x > r.right + 12 || x + w < r.left - 12 || y > r.bottom + 12 || y + h < r.top - 12));
      if (spot) Object.assign(monitor.style, { left: `${spot[0]}px`, top: `${spot[1]}px`, bottom: 'auto' });
    }
    function showLoop() {
      loop.style.setProperty('--held', playing ? `linear-gradient(90deg, ${heldSpans(samples).map(([a, b]) => `transparent ${a}%, #ffb300 0 ${b}%, transparent 0`).join(', ')})` : 'none');
    }
    function take(time) {
      const t = time - taking.start;
      if (held) taking.total += time - taking.last;
      taking.last = time; taking.list.push({ t: Math.max(0, t), ...at, hold: held });
      record.textContent = WORDS.recording.replace('{n}', Math.max(1, Math.ceil((TAKE - t) / 1000)));
      if (t < TAKE) return;
      const done = taking, d = dateEl.getBoundingClientRect(); done.date = [d.left, d.top]; taking = null; monitor.classList.remove('p34-taking'); record.disabled = false; record.textContent = WORDS.again;
      if (done.total < 1200) { shell.hints.fail('letterPost'); void speak(pool(SAY.letter.empty)); return; }
      const first = !samples.length; samples = done.list; playing = { start: time, date: done.date }; ghost.hidden = false; showLoop(); fx.tone(660, .12, 'triangle');
      if (first) void speak(SAY.letter.recorded);
    }
    function tick(time) {
      if (!alive() || stage === 'done') return;
      if (stage !== 'kept') { trail.push({ t: time, ...at, hold: held }); while (time - trail[0].t > TAKE) trail.shift(); }
      const d = follow();
      if (taking) take(time);
      else if (playing) {
        const t = (time - playing.start) % TAKE, frame = replay(samples, t);
        ghost.style.left = `${frame.x * innerWidth + d.left - playing.date[0]}px`; ghost.style.top = `${frame.y * innerHeight + d.top - playing.date[1]}px`; ghost.classList.toggle('p34-ghost-down', !!frame.hold); loop?.style.setProperty('--at', `${t / TAKE * 100}%`);
        if (!!frame.hold !== ghostHeld) { ghostHeld = !!frame.hold; changed(); }
      }
      life.raf(tick);
    }

    // ---------- carrying things ----------
    // Any finger can carry, so two hands on a touch screen need no recording.
    function carry(el, ready, drop) {
      let from = null, was = false;
      life.listen(el, 'pointerdown', event => { if (from) return; was = false; if (event.pointerType === 'mouse' && event.button !== 0 || !ready()) return; from = { id: event.pointerId, x: event.clientX, y: event.clientY }; el.setPointerCapture(event.pointerId); });
      life.listen(el, 'pointermove', event => {
        if (from?.id !== event.pointerId) return;
        const x = event.clientX - from.x, y = event.clientY - from.y;
        if (!was && Math.hypot(x, y) < (event.pointerType === 'touch' ? 12 : 6)) return;
        if (!was) { was = true; el.classList.add('p34-carried'); el.dispatchEvent(new Event('p34:lift')); }
        el.style.translate = `${x}px ${y}px`;
      });
      const release = () => { from = null; el.classList.remove('p34-carried'); el.style.translate = ''; };
      life.listen(el, 'pointerup', event => { if (from?.id !== event.pointerId) return; release(); if (was) drop(event.clientX, event.clientY); });
      life.listen(el, 'lostpointercapture', event => { if (from?.id === event.pointerId) release(); });
      life.listen(el, 'click', event => { if (was && event.detail) event.stopImmediatePropagation(); was = false; }, { capture: true });
    }
    const windowAt = (x, y) => [...root.querySelectorAll('.p34-window')].find(win => { const r = win.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; });
    const inside = (r, x, y) => x > r.left && x < r.right && y > r.top && y < r.bottom;

    function putMail(x, y) {
      if (!solving()) return;
      const win = windowAt(x, y);
      if (win || y > innerHeight - 40) { fx.shake(mail); void speak(win === chat ? SAY.letter.onFace : SAY.letter.onWindow); return render(); }
      if (!inTime()) { if (!spot) { free = px(x, y); render(); void speak(pool(SAY.letter.today)); shell.hints.fail('letterPost'); } return; }
      const first = !spot;
      spot = { ...px(x, y), on: fasteners.filter(item => item.id !== 'chat' && inside(item.holds.getBoundingClientRect(), x, y)).map(item => item.id) };
      fx.tone(520, .09, 'triangle'); render();
      if (first) void speak(SAY.letter.posted);
      if (!then()) judge();
    }
    carry(mail, () => solving() && (!spot || inTime()), putMail);
    life.listen(mail, 'click', () => {
      if (stage === 'kept') { stage = 'done'; mail.classList.remove('p34-hint-glow'); return void finish(); }
      if (!solving()) return;
      if (spot && !then()) return void speak(SAY.letter.ruined);
      if (inTime()) { const r = mail.getBoundingClientRect(); putMail(r.left + r.width / 2, r.top + r.height / 2); }
    });
    life.listen(mail, 'keydown', event => {
      const step = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] }[event.key];
      if (!step || !solving() || spot && !then()) return;
      event.preventDefault(); const p = spot || free, x = Math.max(40, Math.min(innerWidth - 40, p.x * innerWidth + step[0])), y = Math.max(30, Math.min(innerHeight - 70, p.y * innerHeight + step[1]));
      if (spot) putMail(x, y); else { free = px(x, y); render(); }
    });

    for (const item of fasteners) {
      const stick = on => {
        if (!inTime()) { fx.shake(item.grip); if (on) void speak(SAY.letter.late); return render(); }
        item.at = on && spot ? 'mail' : 'home'; fx.tone(on ? 700 : 240, .07, 'square'); render();
        if (item.at === 'mail') once(`take-${item.id}`, SAY.letter.take[item.id]);
        if (!then()) judge();
      };
      carry(item.grip, solving, (x, y) => { const r = mail.getBoundingClientRect(); stick(inside({ left: r.left - 28, right: r.right + 28, top: r.top - 28, bottom: r.bottom + 28 }, x, y)); });
      life.listen(item.grip, 'p34:lift', () => { item.el.classList.add(item.pseudo ? 'p34-taken-before' : 'p34-taken'); fx.tone(330, .05, 'square'); });
      life.listen(item.grip, 'lostpointercapture', () => render());
      life.listen(item.grip, 'click', event => { if (event.detail === 0) stick(item.at === 'home'); });
    }

    function use(item, x, y) {
      if (!solving()) return '';
      const over = (el, pad) => { const r = el.getBoundingClientRect(); return x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad; };
      if (item === 'amber' && over(day, 14)) { iced = true; changed(); return 'dateAmber'; }
      if (!['tape', 'bubble'].includes(item) || !spot || !over(mail, 24)) return '';
      if (!inTime()) { void speak(SAY.letter.late); return 'none'; }
      own = item; render(); if (!then()) judge();
      return item === 'tape' ? 'mailTape' : 'mailBubble';
    }
    let restored = false;
    life.listen(window, 'resize', () => { if (!restored) render(); });
    const restore = () => { if (restored) return; restored = true; doc.removeAttribute('data-p34-then'); restores.reverse().forEach(run => run()); };
    life.onCleanup(restore);
    goal('letterPost', { glow: () => record?.isConnected && !playing ? [record] : playing ? [mail] : [day], line: SAY.letter.hintPost });
    render(); life.raf(tick);
    return { restore, use, dateRect: () => dateEl.getBoundingClientRect(), state: () => ({ then: then(), held, ghostHeld, taking: !!taking, playing: !!playing, outcome: outcome(), moved: moved(), spot, fasteners: fasteners.map(item => item.id) }) };
  }

  // ---------- 4. The visitor in the log is the cursor from step 2 ----------
  async function finish() {
    [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => life.timeout(() => fx.tone(hz, .2, 'triangle'), i * 110));
    await speak(SAY.letter.open); if (!alive()) return;
    const log = ui.windowBox('p34-cursor-log', WORDS.log, 'p34-document'), content = log.querySelector('.p34-content');
    log.querySelector('header button').remove();
    const W = 520, H = Math.round(Math.max(240, Math.min(560, 520 * innerHeight / innerWidth))), spot = p => [10 + Math.max(0, Math.min(1, p.x)) * (W - 20), 8 + Math.max(0, Math.min(1, p.y)) * (H - 30)].map(Math.round);
    const rows = samples.filter((_, i) => i % 3 === 0 || i === samples.length - 1), line = list => list.length ? `M${list.map(p => spot(p).join(' ')).join('L')}` : '';
    const d = page.dateRect(), [dx, dy] = spot({ x: d.left / innerWidth, y: d.top / innerHeight }), [ex, ey] = spot({ x: d.right / innerWidth, y: d.bottom / innerHeight });
    content.innerHTML = `<table>${WORDS.rows.map(row => `<tr>${row.map(text => `<td>${text}</td>`).join('')}</tr>`).join('')}</table><svg class="p34-trail" viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect x="${dx - 5}" y="${dy - 5}" width="${ex - dx + 10}" height="${ey - dy + 10}"/><path d="${line(rows)}"/><path class="p34-trail-held" d="${line(rows.filter(p => p.hold))}"/><g>${ARROW.replace('<svg ', '<svg width="27" height="41" ')}</g></svg>`;
    const mark = content.querySelector('.p34-trail g'), began = performance.now(), length = samples.at(-1)?.t || TAKE;
    (function walk(time) {
      if (!log.isConnected) return;
      const t = reduced ? length : Math.min(length, (time - began) * 2.4), frame = replay(samples, t);
      mark.setAttribute('transform', `translate(${spot(frame).join(' ')})`); content.querySelector('.p34-trail').classList.toggle('p34-trail-down', !!frame.hold);
      if (t < length) life.raf(walk);
    })(began);
    await speak(SAY.letter.log); if (!alive()) return;
    await speak(SAY.letter.walk[distance(samples) > 1.8 ? 'far' : 'near']); if (!alive()) return;
    her.mood('caught');
    await speak(SAY.letter.ask); if (!alive()) return;
    stage = 'ask'; showChips(CHIPS.letterAsk);
  }
  async function give(id) {
    stage = 'give'; showChips([]);
    await speak(SAY.letter[id]); if (!alive()) return;
    her.mood('soft');
    await speak(SAY.letter.give); if (!alive()) return;
    const last = ui.windowBox('p34-letter-final', WORDS.final), content = last.querySelector('.p34-content');
    last.querySelector('header button').remove();
    for (const text of FILES.letter.split('，')) { const row = document.createElement('p'); row.textContent = text; content.append(row); }
    const sign = document.createElement('p'); sign.className = 'p34-letter-sign'; sign.textContent = WORDS.sign; content.append(sign);
    await life.wait(reduced ? 600 : 2600); if (!alive()) return;
    stage = 'end'; showChips(CHIPS.letterEnd);
  }
  function use(item, x, y) {
    const r = sheet.isConnected && sheet.getBoundingClientRect(), over = r && x > r.left && x < r.right && y > r.top && y < r.bottom;
    if (stage === 'read' && over && item === 'lamp') { sheet.style.setProperty('--crease', FILES.letterCols); sheet.classList.add('p34-sheet-lit'); life.timeout(() => sheet.classList.remove('p34-sheet-lit'), 7000); return 'sheetLamp'; }
    if (stage === 'read' && over && item === 'pencil') return 'sheetPencil';
    return page?.use(item, x, y) || '';
  }
  function choose(id) {
    if (stage === 'ask' && ['me', 'maybe', 'wrong'].includes(id)) { void give(id); return true; }
    if (stage === 'end' && ['keep', 'again'].includes(id)) {
      stage = 'over'; showChips([]); void speak(SAY.letter[id]).then(() => { if (alive()) onFinish(); }); return true;
    }
    return false;
  }
  function stop() {
    active = false; page?.restore();
    for (const id of ['letterRead', 'letterPost', 'letterGuard']) shell.hints.clear(id);
    for (const id of ['p34-letter', 'p34-monitor', 'p34-cursor-log', 'p34-letter-final']) root.querySelector(`#${id}`)?.remove();
  }

  goal('letterRead', { glow: () => [handle], line: SAY.letter.hintRead });
  her.mood('mad'); void speak(SAY.letter.start);
  return { choose, stop, use, state: () => ({ stage, cols, ...page?.state() }) };
}
