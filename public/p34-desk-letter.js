import { SAY, CHIPS, FILES, SYSTEM } from './p34-desk-script.js?v=20261227-letter';

// The lid still counts as open for GRACE ms after the recorded hand lets go.
const TAKE = 7000, GRACE = 250, WORDS = SYSTEM.letter;
const ARROW = '<svg viewBox="0 0 16 24" aria-hidden="true"><path d="M1.5 1.5v18l4.6-4 3.2 7 3-1.4-3.2-6.8 6-.6z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';

// First letter of every row when the text is broken into rows of `cols`.
export function firstColumn(text, cols) {
  return [...text].filter((_, i) => i % cols === 0).join('');
}

// What is left of the doorstep half a year later. Only the taped thing survives.
export function halfYearLater({ tape, umbrella }) {
  if (tape === 'umbrella') return umbrella === 'box' ? 'dry' : 'wall';
  if (tape) return tape;
  return umbrella === 'box' ? 'gone' : 'none';
}

// Where the recorded cursor is at `time`, and whether it is holding the lid.
export function replay(samples, time) {
  let i = samples.length - 1;
  while (i > 0 && samples[i].t > time) i--;
  const a = samples[i], b = samples[i + 1];
  if (!b || b.t === a.t) return a;
  const k = Math.max(0, Math.min(1, (time - a.t) / (b.t - a.t)));
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, hold: a.hold };
}

// Parts of the loop, in percent, during which the lid is held.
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

// How far the recorded cursor walked, in doorstep widths.
export function distance(samples) {
  return samples.reduce((sum, p, i) => i ? sum + Math.hypot(p.x - samples[i - 1].x, (p.y - samples[i - 1].y) * .58) : 0, 0);
}

const PORCH = `<svg class="p34-porch-art" viewBox="0 0 520 300" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <linearGradient id="p34-sky" x2="0" y2="1"><stop stop-color="#3b3a72"/><stop offset=".55" stop-color="#8a6397"/><stop offset="1" stop-color="#eba58c"/></linearGradient>
    <radialGradient id="p34-glow"><stop stop-color="#fff3b8"/><stop offset=".3" stop-color="#ffd587" stop-opacity=".62"/><stop offset="1" stop-color="#ffb669" stop-opacity="0"/></radialGradient>
    <linearGradient id="p34-plank" x2="0" y2="1"><stop stop-color="#7a4c62"/><stop offset="1" stop-color="#3a2846"/></linearGradient>
  </defs>
  <g class="p34-porch-back">
    <path fill="url(#p34-sky)" d="M0 0h520v240H0z"/>
    <path fill="#6c5488" d="M0 196q52-34 104-14t96-10 110 18v52H0z"/>
    <path fill="#4b3c6b" d="M0 214q40-16 92-6t120-4 98 8v30H0z"/>
    <g fill="#ffe1a0"><path d="M38 204h4v5h-4zM52 200h4v5h-4zM118 206h4v5h-4zM131 203h4v5h-4z"/></g>
    <path d="M0 226h286M18 208v30M58 208v30M98 208v30M138 208v30M178 208v30M218 208v30M258 208v30" stroke="#2e2348" stroke-width="5"/>
    <path fill="#77506f" d="M286 34h234v206H286z"/>
    <path d="M286 66h234M286 98h234M286 130h234M286 162h234M286 194h234M286 226h234" stroke="#5d3c5a" stroke-width="2"/>
    <path fill="#3a2443" d="M436 96h70v144h-70z"/><path fill="#8d5a62" d="M442 102h58v138h-58z"/>
    <path fill="#ffd592" class="p34-porch-window" d="M452 114h38v44h-38z"/><path d="M471 114v44M452 136h38" stroke="#6d4350" stroke-width="3"/>
    <circle cx="451" cy="184" r="4" fill="#ffce83"/>
    <path fill="url(#p34-plank)" d="M0 238h520v62H0z"/>
    <path d="M0 238h520" stroke="#b2787c" stroke-width="3"/><path d="M0 256h520M0 278h520M86 238v18M250 238v18M404 238v18M168 256v22M336 256v22M60 278v22M288 278v22M452 278v22" stroke="#2b1e39" stroke-width="2"/>
  </g>
  <g class="p34-porch-weeds" fill="none" stroke="#5f8268" stroke-width="3" stroke-linecap="round"><path d="M22 240q-4-16-12-20M22 240q0-18 6-26M22 240q6-12 14-14M262 240q-4-14-10-18M262 240q2-16 8-22M508 240q-6-12-12-14M508 240q0-16-2-24"/></g>
  <circle class="p34-porch-glow" cx="404" cy="98" r="120" fill="url(#p34-glow)"/>
  <g class="p34-porch-lamp" stroke="#2c1d36" stroke-width="3" stroke-linejoin="round"><path d="M404 60v14" /><path fill="#ffce6b" d="M392 92l5-18h14l5 18z"/><path fill="#fff4bf" class="p34-porch-bulb" d="M397 92h14v7a7 7 0 0 1-14 0z"/></g>
  <g class="p34-porch-stool" stroke="#2c1d36" stroke-width="3" stroke-linejoin="round"><path fill="none" d="M190 204l-7 36M224 204l7 36M187 222h40"/><path fill="#e88f86" d="M180 194h54v11h-54z"/></g>
  <g class="p34-porch-post" stroke="#2c1d36" stroke-width="3" stroke-linejoin="round"><path fill="#6a4656" d="M314 176h16v66h-16z"/></g>
  <ellipse class="p34-porch-puddle" cx="322" cy="246" rx="46" ry="7" fill="#9fc9e8" opacity=".55"/>
  <g class="p34-porch-slot"><path fill="#1c1329" d="M284 124h76v14h-76z"/></g>
  <g class="p34-porch-box" stroke="#2c1d36" stroke-width="3" stroke-linejoin="round"><path class="p34-porch-body" fill="#d9626c" d="M278 130h88v50h-88z"/><path fill="none" stroke="#fff1d8" stroke-width="2" d="M300 150h44M300 160h28"/><path class="p34-porch-rust" fill="#7b5a4c" stroke="none" opacity="0" d="M280 132h20l-6 12-14 8zM364 178h-24l8-14 16-8zM310 178l6-10 12 10z"/></g>
  <g class="p34-porch-lid" stroke="#2c1d36" stroke-width="3" stroke-linejoin="round"><path class="p34-porch-body" fill="#f0828a" d="M274 130q0-20 48-20t48 20z"/></g>
  <path fill="#33203c" d="M262 50L300 22h220v30H262z"/><path d="M262 50h258" stroke="#8b5a68" stroke-width="4"/>
  <g class="p34-porch-rain" stroke="#cfe3ff" stroke-width="1.5" stroke-linecap="round" opacity=".5"><path d="M30-20l-8 26M84-34l-8 26M142-16l-8 26M196-30l-8 26M244-12l-8 26M58 40l-8 26M112 54l-8 26M168 38l-8 26M222 58l-8 26M20 106l-8 26M76 118l-8 26M136 100l-8 26M190 122l-8 26M240 108l-8 26M44 172l-8 26M100 186l-8 26M156 168l-8 26M210 190l-8 26"/></g>
  <g class="p34-porch-leak" fill="#cfe9ff"><path d="M322 52q5 8 0 12-5-4 0-12z"/><path d="M322 52q5 8 0 12-5-4 0-12z"/></g>
</svg>`;

const UMBRELLA = `<svg viewBox="0 0 140 150" aria-hidden="true"><g class="p34-umbrella-shut" stroke="#2c1d36" stroke-width="3" stroke-linejoin="round"><path fill="#68c9b8" d="M62 30l8-14 8 14 5 66q-13 9-26 0z"/><path fill="none" d="M70 26v72M70 100v32q0 10 10 9"/></g><g class="p34-umbrella-open" stroke="#2c1d36" stroke-width="3" stroke-linejoin="round"><path fill="none" d="M70 40v96"/><path fill="#8ce4d2" d="M4 58q6-46 66-46t66 46q-11-9-22 0-11-9-22 0-11-9-22 0-11-9-22 0-11-9-22 0-11-9-22 0z"/><path fill="none" d="M70 12q-22 14-22 46M70 12q22 14 22 46M70 6v6"/></g></svg>`;
const ENVELOPE = '<svg viewBox="0 0 64 44" aria-hidden="true"><path fill="#fff8e6" stroke="#2c1d36" stroke-width="3" stroke-linejoin="round" d="M2.5 2.5h59v39h-59z"/><path fill="none" stroke="#2c1d36" stroke-width="2.5" stroke-linejoin="round" d="M3 4l29 21L61 4"/><circle cx="32" cy="25" r="6" fill="#e8677a" stroke="#2c1d36" stroke-width="2"/></svg>';

export function createLetter({ root, life, reduced, ui, shell, fx, speak, pool, showChips, onFinish }) {
  let active = true, stage = 'read', samples = [], porch = null;
  const alive = () => active && life.alive();
  const goal = (key, hint) => {
    for (const id of ['letterRead', 'letterPost', 'letterGuard']) shell.hints.clear(id);
    shell.setGoal(key);
    if (hint) shell.hints.arm(key, { ...hint, tip: SYSTEM.tips[key], t: [16000, 34000, 60000] });
  };

  // ---------- 1. The sheet: the window's width decides where every line breaks ----------
  const sheet = ui.windowBox('p34-letter', WORDS.title), paper = sheet.querySelector('.p34-content');
  sheet.querySelector('header button').remove();
  paper.innerHTML = '<div class="p34-sheet"><div class="p34-sheet-text"></div><button type="button" class="p34-sheet-handle" role="slider"><i aria-hidden="true">⇔</i></button></div>';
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
    sheet.classList.add('p34-sheet-read');
    [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66].forEach((hz, i) => life.timeout(() => fx.tone(hz, .22, 'triangle'), i * 90));
    await speak(SAY.letter.found); if (!alive()) return;
    sheet.classList.add('p34-sheet-fold');
    await speak(SAY.letter.who); if (!alive()) return;
    sheet.remove(); openPorch();
  }

  // ---------- 2 and 3. One doorstep on two days ----------
  function openPorch() {
    stage = 'post';
    const win = ui.windowBox('p34-porch', WORDS.porch); win.querySelector('header button').remove();
    win.querySelector('.p34-content').innerHTML = `<div class="p34-porch-scene" data-era="then" data-umbrella="wall">${PORCH}
      <button type="button" class="p34-spot p34-spot-lamp" data-thing="lamp"></button><button type="button" class="p34-spot p34-spot-stool" data-thing="stool"></button>
      <button type="button" class="p34-spot p34-spot-door"></button><button type="button" class="p34-spot p34-spot-box" data-thing="box"></button><button type="button" class="p34-spot p34-spot-lid"></button>
      <button type="button" class="p34-umbrella" data-thing="umbrella">${UMBRELLA}</button><button type="button" class="p34-envelope">${ENVELOPE}</button>
      <div class="p34-ghost" hidden>${ARROW}<span></span></div><i class="p34-tape-bit" hidden></i></div>
      <div class="p34-porch-bar"><button type="button" class="p34-action p34-record" hidden></button><div class="p34-loop" aria-hidden="true" hidden><i></i></div><div class="p34-era" role="group" hidden><button type="button" data-era="then"></button><button type="button" data-era="now"></button></div></div>`;
    const scene = win.querySelector('.p34-porch-scene'), lid = win.querySelector('.p34-spot-lid'), envelope = win.querySelector('.p34-envelope'), umbrella = win.querySelector('.p34-umbrella');
    const ghost = win.querySelector('.p34-ghost'), record = win.querySelector('.p34-record'), eras = win.querySelector('.p34-era'), loop = win.querySelector('.p34-loop'), door = win.querySelector('.p34-spot-door'), tapeBit = win.querySelector('.p34-tape-bit');
    const things = Object.fromEntries([...win.querySelectorAll('[data-thing]')].map(el => [el.dataset.thing, el]));
    ghost.querySelector('span').textContent = WORDS.ghost; record.textContent = WORDS.record;
    lid.setAttribute('aria-label', WORDS.flap); door.setAttribute('aria-label', WORDS.door); envelope.setAttribute('aria-label', WORDS.envelope);
    eras.children[0].textContent = WORDS.then; eras.children[1].textContent = WORDS.now;
    const day = { era: 'then', umbrella: 'wall', tape: '' };
    let held = false, ghostHeld = false, taking = null, playing = null, at = { x: .62, y: .43 }, busy = false, told = false, letGo = -GRACE;

    const left = id => day.tape === id;
    function render() {
      scene.dataset.era = day.era; scene.dataset.umbrella = day.umbrella; scene.dataset.left = day.era === 'now' ? halfYearLater(day) : '';
      scene.classList.toggle('p34-lid-up', held || ghostHeld);
      const guarding = stage === 'guard' && day.era === 'then';
      for (const [id, el] of Object.entries(things)) {
        el.disabled = id === 'box' ? !guarding && day.era === 'then' : day.era === 'now' && !left(id);
        el.setAttribute('aria-label', id === 'box' && day.era === 'now' ? WORDS.openBox : WORDS[id]);
        if (guarding) el.setAttribute('aria-pressed', day.tape === id); else el.removeAttribute('aria-pressed');
      }
      lid.hidden = stage !== 'post'; envelope.hidden = stage !== 'post';
      tapeBit.hidden = !day.tape; tapeBit.dataset.on = day.tape;
      for (const button of eras.children) button.setAttribute('aria-pressed', button.dataset.era === day.era);
    }
    const point = event => { const r = scene.getBoundingClientRect(); return { x: (event.clientX - r.left) / r.width, y: (event.clientY - r.top) / r.height }; };

    function hold(on) {
      if (stage !== 'post' || held === on) return;
      held = on; fx.tone(on ? 260 : 150, .06, 'square'); render();
      if (on && ghostHeld && !told) { told = true; void speak(SAY.letter.both); }
      if (!on && !taking) void offerRecorder();
    }
    life.listen(lid, 'pointerdown', event => { if (!event.isPrimary || event.button !== 0) return; lid.setPointerCapture(event.pointerId); hold(true); });
    life.listen(lid, 'lostpointercapture', () => hold(false));
    life.listen(lid, 'keydown', event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!event.repeat) { at = { x: .62, y: .43 }; hold(true); } } });
    life.listen(lid, 'keyup', event => { if (event.key === ' ' || event.key === 'Enter') hold(false); });
    life.listen(lid, 'blur', () => hold(false));
    life.listen(lid, 'contextmenu', event => event.preventDefault());
    for (const type of ['pointermove', 'pointerdown']) life.listen(window, type, event => { if (event.isPrimary) at = point(event); }, { capture: true });

    async function offerRecorder() {
      if (!record.hidden) return;
      record.hidden = false; render();
      await speak(SAY.letter.record); if (alive() && stage === 'post') record.classList.add('p34-hint-glow');
    }
    life.listen(record, 'click', event => {
      if (taking || stage !== 'post') return;
      // From the keyboard the take starts at the button and walks to the lid.
      if (event.detail === 0) { const r = record.getBoundingClientRect(); at = point({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); lid.focus({ preventScroll: true }); }
      record.classList.remove('p34-hint-glow'); loop.hidden = true; record.disabled = true; envelope.disabled = true; playing = null; ghost.hidden = true; ghostHeld = false;
      taking = { start: performance.now(), list: [], total: 0, last: performance.now() }; scene.classList.add('p34-taking'); render(); life.raf(take);
    });
    function take(now) {
      if (!taking || !win.isConnected) return;
      const t = now - taking.start;
      if (held) taking.total += now - taking.last;
      taking.last = now;
      taking.list.push({ t: Math.max(0, t), x: at.x, y: at.y, hold: held });
      record.textContent = WORDS.recording.replace('{n}', Math.max(1, Math.ceil((TAKE - t) / 1000)));
      if (t < TAKE) return life.raf(take);
      const done = taking; taking = null; scene.classList.remove('p34-taking'); record.disabled = false; envelope.disabled = false; record.textContent = WORDS.again;
      if (done.total < 1200) { shell.hints.fail('letterPost'); void speak(pool(SAY.letter.empty)); return; }
      const first = !samples.length; samples = done.list; playing = { start: now }; ghost.hidden = false; fx.tone(660, .12, 'triangle');
      loop.hidden = false; loop.style.setProperty('--held', `linear-gradient(90deg, ${heldSpans(samples).map(([a, b]) => `transparent ${a}%, #ff94c2 0 ${b}%, transparent 0`).join(', ')})`);
      if (first) void speak(SAY.letter.recorded);
      life.raf(play);
    }
    function play(now) {
      if (!playing || !win.isConnected) return;
      const time = (now - playing.start) % TAKE, frame = replay(samples, time);
      ghost.style.left = `${frame.x * 100}%`; ghost.style.top = `${frame.y * 100}%`; loop.style.setProperty('--at', `${time / TAKE * 100}%`);
      ghost.classList.toggle('p34-ghost-down', !!frame.hold);
      if (!!frame.hold !== ghostHeld) { ghostHeld = !!frame.hold; if (!ghostHeld) letGo = now; render(); }
      life.raf(play);
    }

    // Anything draggable goes back where it was unless `drop` keeps it.
    function draggable(el, ready, drop) {
      let from = null, moved = false;
      life.listen(el, 'pointerdown', event => { if (!event.isPrimary || event.button !== 0 || !ready()) return; from = [event.clientX, event.clientY]; moved = false; el.setPointerCapture(event.pointerId); });
      life.listen(el, 'pointermove', event => {
        if (!from) return;
        const x = event.clientX - from[0], y = event.clientY - from[1];
        if (!moved && Math.hypot(x, y) < (event.pointerType === 'touch' ? 14 : 7)) return;
        moved = true; el.classList.add('p34-carried'); el.style.translate = `${x}px ${y}px`;
      });
      const release = () => { from = null; el.classList.remove('p34-carried'); el.style.translate = ''; };
      life.listen(el, 'pointerup', event => { if (!from) return; release(); if (moved) drop(point(event)); });
      life.listen(el, 'lostpointercapture', release);
      life.listen(el, 'click', event => { if (moved && event.detail) event.stopImmediatePropagation(); moved = false; }, { capture: true });
    }
    const overBox = p => p.x > .47 && p.x < .77 && p.y > .1 && p.y < .66;
    draggable(envelope, () => stage === 'post' && !taking, p => {
      if (overBox(p)) return post();
      const wrong = p.x > .83 && p.y > .3 ? 'door' : p.x > .3 && p.x < .47 && p.y > .55 ? 'stool' : '';
      if (wrong) void speak(SAY.letter.astray[wrong]);
    });
    life.listen(envelope, 'click', post);
    function post() {
      if (stage !== 'post' || taking) return;
      if (!ghostHeld && performance.now() - letGo > GRACE) {
        fx.shake(envelope); fx.tone(110, .1, 'square'); shell.hints.fail('letterPost'); void speak(pool(SAY.letter.shut));
        void offerRecorder(); return;
      }
      stage = 'posted'; goal('letterPost'); playing = null; ghostHeld = false; ghost.classList.add('p34-ghost-gone'); record.hidden = true; loop.hidden = true;
      [392, 523.25, 659.25].forEach((hz, i) => life.timeout(() => fx.tone(hz, .18, 'triangle'), i * 80)); render();
      void speak(SAY.letter.posted).then(() => { if (!alive()) return; ghost.hidden = true; eras.hidden = false; eras.children[1].classList.add('p34-hint-glow'); goal('letterGuard'); });
    }

    life.listen(eras, 'click', event => {
      const era = event.target.closest('button')?.dataset.era;
      if (!era || era === day.era || busy) return;
      event.target.classList.remove('p34-hint-glow'); day.era = era; fx.tone(era === 'now' ? 196 : 294, .2, 'sine'); render();
      if (era === 'now') things.box.classList.add('p34-hint-glow');
    });

    // ---------- 3. One strip of tape ----------
    draggable(umbrella, () => stage === 'guard' && day.era === 'then', p => setUmbrella(overBox(p) ? 'box' : 'wall'));
    function setUmbrella(place) { if (day.umbrella === place) return; day.umbrella = place; fx.tone(place === 'box' ? 440 : 330, .1, 'triangle'); render(); }
    life.listen(umbrella, 'keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault(); if (stage === 'guard' && day.era === 'then') setUmbrella(event.key === 'ArrowLeft' ? 'box' : 'wall');
    });
    let poked = 0;
    const poke = lines => { if (!busy && lines && performance.now() - poked > 1800) { poked = performance.now(); void speak(lines); } };
    life.listen(door, 'click', () => { fx.tone(120, .07, 'square'); poke(SAY.letter.poke.door); });
    for (const [id, el] of Object.entries(things)) life.listen(el, 'click', () => {
      if (day.era === 'now') { if (id === 'box') void openBox(); else { fx.shake(el); poke(SAY.letter.pokeNow[id]); } return; }
      if (stage !== 'guard') { fx.shake(el); return poke(SAY.letter.poke[id]); }
      day.tape = day.tape === id ? '' : id; fx.tone(day.tape ? 700 : 240, .07, 'square'); render();
    });
    async function openBox() {
      if (busy || !['posted', 'guard'].includes(stage)) return;
      busy = true; things.box.classList.remove('p34-hint-glow'); scene.classList.add('p34-lid-up'); fx.tone(170, .16, 'sawtooth');
      const result = stage === 'posted' ? 'first' : halfYearLater(day);
      scene.dataset.mail = result === 'dry' ? 'dry' : 'wet';
      if (result === 'dry') { stage = 'dry'; return void finish(win); }
      if (result === 'first') {
        await speak(SAY.letter.wet); if (!alive()) return;
        stage = 'guard'; goal('letterGuard', { glow: () => day.era === 'then' ? [umbrella] : [eras.children[0]], line: SAY.letter.hintGuard });
        eras.children[0].classList.add('p34-hint-glow');
      } else { shell.hints.fail('letterGuard'); await speak(SAY.letter.still[result]); if (!alive()) return; }
      busy = false; delete scene.dataset.mail; render();
    }

    render(); porch = { win, state: () => ({ ...day, held, ghostHeld, taking: !!taking, playing: !!playing }) };
    goal('letterPost', { glow: () => record.hidden ? [lid] : playing ? [envelope] : [record], line: SAY.letter.hintPost });
    void speak(SAY.letter.porch);
    life.timeout(() => { if (alive() && stage === 'post') void offerRecorder(); }, 15000);
  }

  // ---------- 4. The visitor in the log is the cursor from step 2 ----------
  async function finish(win) {
    goal('letterOpen'); win.classList.add('p34-porch-done');
    [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => life.timeout(() => fx.tone(hz, .2, 'triangle'), i * 110));
    await speak(SAY.letter.dry); if (!alive()) return;
    const log = ui.windowBox('p34-cursor-log', WORDS.log, 'p34-document'), content = log.querySelector('.p34-content');
    log.querySelector('header button').remove();
    const inside = p => [12 + Math.max(0, Math.min(1, p.x)) * 496, 10 + Math.max(0, Math.min(1, p.y)) * 270].map(Math.round), rows = samples.filter((_, i) => i % 3 === 0 || i === samples.length - 1), line = list => list.length ? `M${list.map(p => inside(p).join(' ')).join('L')}` : '';
    content.innerHTML = `<table>${WORDS.rows.map(row => `<tr>${row.map(text => `<td>${text}</td>`).join('')}</tr>`).join('')}</table><svg class="p34-trail" viewBox="0 0 520 300" aria-hidden="true"><path d="${line(rows)}"/><path class="p34-trail-held" d="${line(rows.filter(p => p.hold))}"/><g>${ARROW.replace('<svg ', '<svg width="27" height="41" ')}</g></svg>`;
    const mark = content.querySelector('.p34-trail g'), began = performance.now();
    (function walk(now) {
      if (!log.isConnected) return;
      const time = reduced ? TAKE : Math.min(TAKE, (now - began) * 2.4), frame = replay(samples, time);
      mark.setAttribute('transform', `translate(${inside(frame).join(' ')})`); content.querySelector('.p34-trail').classList.toggle('p34-trail-down', !!frame.hold);
      if (time < TAKE) life.raf(walk);
    })(began);
    await speak(SAY.letter.log); if (!alive()) return;
    await speak(SAY.letter.walk[distance(samples) > 2.6 ? 'far' : 'near']); if (!alive()) return;
    await speak(SAY.letter.ask); if (!alive()) return;
    stage = 'ask'; showChips(CHIPS.letterAsk);
  }
  async function give(id) {
    stage = 'give'; showChips([]);
    await speak(SAY.letter[id]); if (!alive()) return;
    await speak(SAY.letter.give); if (!alive()) return;
    const last = ui.windowBox('p34-letter-final', WORDS.final), content = last.querySelector('.p34-content');
    last.querySelector('header button').remove();
    for (const line of FILES.letter.split('，')) { const row = document.createElement('p'); row.textContent = line; content.append(row); }
    const sign = document.createElement('p'); sign.className = 'p34-letter-sign'; sign.textContent = WORDS.sign; content.append(sign);
    await life.wait(reduced ? 600 : 2600); if (!alive()) return;
    stage = 'end'; showChips(CHIPS.letterEnd);
  }
  function choose(id) {
    if (stage === 'ask' && ['me', 'maybe', 'wrong'].includes(id)) { void give(id); return true; }
    if (stage === 'end' && ['keep', 'again'].includes(id)) {
      stage = 'done'; showChips([]); void speak(SAY.letter[id]).then(() => { if (alive()) onFinish(); }); return true;
    }
    return false;
  }
  function retire() { active = false; ui.setReply([]); for (const id of ['letterRead', 'letterPost', 'letterGuard']) shell.hints.clear(id); }
  function stop() { retire(); for (const id of ['p34-letter', 'p34-porch', 'p34-cursor-log', 'p34-letter-final']) root.querySelector(`#${id}`)?.remove(); }

  goal('letterRead', { glow: () => [handle], line: SAY.letter.hintRead });
  void speak(SAY.letter.start);
  return { choose, retire, stop, state: () => ({ stage, cols, ...porch?.state() }) };
}
