import { SAY, CHIPS, SYSTEM } from './p34-desk-script.js?v=20261228-body';

export function strutAngle(x, y, pivotX, pivotY) {
  return Math.atan2(x - pivotX, pivotY - y) * 180 / Math.PI;
}

export function hostPage(site) { return document.querySelector(site === 'home' ? '.desk-surface' : 'main'); }

export function visibleCorner(rect, root) {
  return { x: Math.min(rect.right, innerWidth), y: Math.min(rect.bottom, root.querySelector('.p34-taskbar')?.getBoundingClientRect().top ?? innerHeight) };
}

export function createPeel({ root, life, site }) {
  const page = hostPage(site);
  const previous = page?.style.clipPath || '';
  const flap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  flap.classList.add('p34-peel'); flap.innerHTML = '<polygon fill="#fff" stroke="#aaa" stroke-width="2"/>';
  root.append(flap);
  function reset() { flap.hidden = true; if (page) page.style.clipPath = previous; }
  function move(x, y) {
    if (!page) return;
    const rect = page.getBoundingClientRect(), corner = visibleCorner(rect, root), cx = corner.x, cy = corner.y;
    const lx = cx - rect.left, ly = cy - rect.top, size = Math.min(Math.hypot(cx - x, cy - y), lx, ly);
    page.style.clipPath = `polygon(0 0,100% 0,100% ${ly - size}px,${lx}px ${ly - size}px,${lx - size}px ${ly}px,${lx - size}px 100%,0 100%)`;
    flap.hidden = false;
    flap.querySelector('polygon').setAttribute('points', `${cx - size},${cy} ${cx},${cy - size} ${x},${y}`);
  }
  function stop() { reset(); flap.remove(); }
  life.onCleanup(stop);
  reset();
  return { move, reset, stop };
}

export function createBackstage({ root, life, site, reduced, ui, shell, fx, speak, pool, grudge, showChips, onRestore, onReveal, onFinish, onEnough }) {
  const layer = document.createElement('div'); layer.className = 'p34-backstage';
  const corner = hostPage(site)?.getBoundingClientRect();
  const { x: tearX, y: tearY } = corner ? visibleCorner(corner, root) : { x: innerWidth, y: innerHeight };
  const closedHole = `polygon(${Array(30).fill(`${tearX}px ${tearY}px`).join(',')})`;
  layer.style.clipPath = closedHole;
  layer.innerHTML = `<svg class="p34-torn-edge" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
    <polygon points="42,80 132,48 206,61 310,35 405,55 510,32 590,54 700,35 800,58 930,41 966,145 950,244 970,350 949,444 968,555 947,670 966,767 937,932 820,955 710,941 610,964 501,944 390,964 280,940 170,955 54,929 34,820 52,720 29,604 51,505"/>
  </svg><div class="p34-backstage-stage"><svg class="p34-board" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-label="纸页背后的支架">
    <path class="p34-hook" d="M500 30 v45 q0 20 20 20 q18 0 18 -18" fill="none" stroke="#ddd" stroke-width="9"/>
    <g class="p34-marks" stroke="#888" stroke-width="3"><path d="M180 80 v45 M500 80 l-30 48 M820 80 l25 48"/></g>
    <g class="p34-strut" tabindex="0" role="slider" aria-label="左支架" data-index="0"><rect x="163" y="100" width="34" height="400" rx="3"/><path d="M156 155 l48 5 M157 345 l48 5" class="p34-tape-strip"/><circle cx="180" cy="110" r="21" class="p34-strut-handle"/></g>
    <g class="p34-strut" tabindex="0" role="slider" aria-label="中支架" data-index="1"><rect x="483" y="100" width="34" height="400" rx="3"/><path d="M476 155 l48 5 M477 345 l48 5" class="p34-tape-strip"/><circle cx="500" cy="110" r="21" class="p34-strut-handle"/></g>
    <g class="p34-strut" tabindex="0" role="slider" aria-label="右支架" data-index="2"><rect x="803" y="100" width="34" height="400" rx="3"/><path d="M796 155 l48 5 M797 345 l48 5" class="p34-tape-strip"/><circle cx="820" cy="110" r="21" class="p34-strut-handle"/></g>
  </svg><div class="p34-back-notes"></div><button class="p34-ring" type="button" aria-label="铜圈"><svg viewBox="0 0 80 80" aria-hidden="true"><path d="M25.6 9.2 A34 34 0 1 0 54.4 9.2" fill="none" stroke="#c47a3a" stroke-width="9" stroke-linecap="round"/><path d="M21 16 A29 29 0 0 0 12 38" fill="none" stroke="#ffcd95" stroke-width="2"/></svg></button></div>`;
  root.append(layer);
  const stage = layer.querySelector('.p34-backstage-stage'), struts = [...layer.querySelectorAll('.p34-strut')], ring = layer.querySelector('.p34-ring');
  const page = hostPage(site);
  const oldTransform = page?.style.transform || '', oldTransition = page?.style.transition || '';
  const angles = [14, -11, 9], targets = [0, -6, 5], pivots = [180, 500, 820], fixed = [false, false, false];
  let state = 'offer', stopped = false, noteOpened = false, ringWarned = false, ringPicked = false;
  let ringX = 550, ringY = 475, ringRotation = 0, ringDrag, ignoreClick = false, keyboardHolding = false, tapTimes = [], tapVersion = 0, settling = false, stillPoint;
  const active = () => !stopped && life.alive();
  function restorePage() { if (page) { page.style.transform = oldTransform; page.style.transition = oldTransition; } }
  function stop() { if (stopped) return; stopped = true; tapVersion++; shell.hints.clearAll(); restorePage(); layer.remove(); }
  life.onCleanup(stop);
  function visualStruts() {
    struts.forEach((strut, index) => {
      strut.setAttribute('transform', `rotate(${angles[index]} ${pivots[index]} 500)`);
      strut.setAttribute('aria-valuenow', String(Math.round(angles[index])));
      strut.setAttribute('aria-valuemin', '-45'); strut.setAttribute('aria-valuemax', '45');
      strut.classList.toggle('p34-fixed', fixed[index]);
    });
    const tilt = Math.max(-6, Math.min(6, .35 * angles.reduce((sum, angle, i) => sum + angle - targets[i], 0)));
    if (page) { page.style.transition = reduced ? 'none' : oldTransition; page.style.transform = `rotate(${tilt}deg)`; }
    return tilt;
  }
  function scenePoint(event) {
    const rect = stage.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / rect.width * 1000, y: (event.clientY - rect.top) / rect.height * 600 };
  }
  function placeRing() {
    ring.style.left = `${ringX / 10}%`; ring.style.top = `${ringY / 6}%`;
    ring.querySelector('svg').style.transform = `rotate(${ringRotation}deg)`;
  }
  function armRing() {
    state = 'ring'; shell.hints.clear('struts');
    shell.hints.arm('ring', { glow: () => [ring, layer.querySelector('.p34-hook')], line: SAY.backstage.hintRing, tip: SYSTEM.tips.ring });
  }
  function snapStrut(index) {
    if (fixed[index]) return;
    const error = Math.abs(angles[index] - targets[index]);
    if (error <= 2.5) {
      angles[index] = targets[index]; fixed[index] = true; fx.tone(640, .06, 'square'); visualStruts();
      const n = fixed.filter(Boolean).length;
      void speak(n === 1 ? (index ? SAY.backstage.strutAny : SAY.backstage.strutFirst) : n === 2 ? SAY.backstage.strutSecond : SAY.backstage.strutsDone);
      if (n === 3) armRing();
    } else if (error > 8) shell.hints.fail('struts');
  }
  let lastTilt = -Infinity;
  function changeStrut(index, angle) {
    if (!active() || state !== 'struts' || fixed[index]) return;
    angles[index] = Math.max(-45, Math.min(45, angle));
    const tilt = visualStruts(), now = performance.now();
    if (Math.abs(tilt) > 4 && now - lastTilt >= 6000) { lastTilt = now; void speak(pool(SAY.backstage.tilt)); }
  }
  struts.forEach((strut, index) => {
    let dragging = false;
    life.listen(strut, 'pointerdown', event => {
      if (state !== 'struts' || fixed[index]) return;
      if (!noteOpened) shell.hints.fail('notes');
      dragging = true; strut.setPointerCapture(event.pointerId);
    });
    life.listen(strut, 'pointermove', event => {
      if (!dragging) return;
      const point = scenePoint(event); changeStrut(index, strutAngle(point.x, point.y, pivots[index], 500));
    });
    life.listen(strut, 'pointerup', event => {
      if (dragging) {
        const point = scenePoint(event); changeStrut(index, strutAngle(point.x, point.y, pivots[index], 500));
        dragging = false; snapStrut(index);
      }
    });
    life.listen(strut, 'pointercancel', () => { dragging = false; });
    life.listen(strut, 'keydown', event => {
      if (state !== 'struts' || fixed[index] || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault(); event.stopPropagation();
      changeStrut(index, angles[index] + (event.key === 'ArrowRight' ? 1 : -1)); snapStrut(index);
    });
  });
  const notes = layer.querySelector('.p34-back-notes');
  SAY.backstage.notes.forEach((text, index) => {
    const button = document.createElement('button'); button.type = 'button'; button.className = `p34-back-note p34-back-note-${index}`;
    button.textContent = `纸条 ${index + 1}`; notes.append(button);
    life.listen(button, 'click', () => {
      noteOpened = true; shell.hints.clear('notes');
      root.querySelector(`#p34-note-${index}`)?.remove();
      const win = ui.windowBox(`p34-note-${index}`, SYSTEM.notes.title, 'p34-document p34-note-document');
      win.querySelector('.p34-content').textContent = text;
    });
  });
  function placeAtHook() { ringX = 500; ringY = 88; placeRing(); }
  function hang() {
    if (state !== 'ring') return;
    const rect = stage.getBoundingClientRect(), dx = (ringX - 500) / 1000 * rect.width, dy = (ringY - 88) / 600 * rect.height;
    if (Math.hypot(dx, dy) <= 40 && ((ringRotation % 360) + 360) % 360 === 0) {
      placeAtHook(); state = 'tap'; shell.hints.clear('ring'); void speak(SAY.backstage.ringHung);
      shell.hints.arm('tap', { glow: () => [ring], line: SAY.backstage.hintTap, tip: SYSTEM.tips.tap });
    } else {
      ring.style.transition = reduced ? '' : 'top .45s ease-in';
      ringY = 475; placeRing(); life.timeout(() => { ring.style.transition = ''; }, 450);
      shell.hints.fail('ring'); void speak(SAY.backstage.ringWrong);
    }
  }
  function picked() { if (!ringPicked) { ringPicked = true; void speak(SAY.backstage.ringPick); } }
  function resetTap(hard) {
    tapVersion++; settling = false; tapTimes = []; ring.classList.remove('p34-ring-swing');
    if (hard && !reduced) { ring.classList.add('p34-ring-wild'); life.timeout(() => ring.classList.remove('p34-ring-wild'), 700); }
    shell.hints.fail('tap'); void speak(hard ? SAY.backstage.tapHard : SAY.backstage.tapMoved);
  }
  async function settled(version) {
    await life.wait(4000);
    if (!active() || state !== 'tap' || version !== tapVersion) return;
    state = 'settled'; settling = false; shell.hints.clear('tap');
    if (grudge) await speak(SAY.backstage.grudgeHealed);
    if (!active()) return;
    ui.log.replaceChildren();
    await speak(SAY.backstage.forgiven);
    await life.wait(1600);
    if (!active()) return;
    layer.classList.add('p34-backstage-close'); layer.style.clipPath = closedHole; restorePage();
    await life.wait(reduced ? 0 : 800);
    if (!active()) return;
    layer.hidden = true; onRestore();
    await speak(SAY.backstage.story); await speak(SAY.backstage.trust);
    if (active()) { state = 'trust'; showChips(CHIPS.trust); }
  }
  function tap(event) {
    const now = performance.now(); tapTimes = tapTimes.filter(time => now - time <= 1200); tapTimes.push(now);
    if (tapTimes.length >= 3) return resetTap(true);
    if (settling) return resetTap(false);
    if (tapTimes.length === 2) {
      const interval = tapTimes[1] - tapTimes[0];
      if (interval < 250) return resetTap(true);
      settling = true; stillPoint = [event.clientX, event.clientY]; const version = ++tapVersion;
      if (!reduced) ring.classList.add('p34-ring-swing');
      void speak(SAY.backstage.tapGood); void settled(version);
    }
  }
  life.listen(window, 'pointermove', event => {
    if (state === 'tap' && settling && Math.hypot(event.clientX - stillPoint[0], event.clientY - stillPoint[1]) > 6) resetTap(false);
  });
  life.listen(window, 'pointerdown', event => {
    if (state === 'tap' && settling && !ring.contains(event.target)) resetTap(false);
  });
  life.listen(ring, 'pointerdown', event => {
    if (['offer', 'fixing', 'struts'].includes(state)) {
      if (!noteOpened) shell.hints.fail('notes');
      if (!ringWarned) { ringWarned = true; void speak(SAY.backstage.hintStruts); }
      return;
    }
    if (state !== 'ring') return;
    ring.style.transition = '';
    picked(); ringDrag = { x: event.clientX, y: event.clientY, moved: false }; ring.setPointerCapture(event.pointerId);
  });
  life.listen(ring, 'pointermove', event => {
    if (!ringDrag || state !== 'ring') return;
    if (Math.hypot(event.clientX - ringDrag.x, event.clientY - ringDrag.y) > 6) ringDrag.moved = true;
    if (ringDrag.moved) { const point = scenePoint(event); ringX = point.x; ringY = point.y; placeRing(); }
  });
  life.listen(ring, 'pointerup', event => {
    if (!ringDrag || state !== 'ring') return;
    if (Math.hypot(event.clientX - ringDrag.x, event.clientY - ringDrag.y) > 6) {
      ringDrag.moved = true; const point = scenePoint(event); ringX = point.x; ringY = point.y; placeRing();
    }
    ignoreClick = ringDrag.moved;
    if (ignoreClick) life.timeout(() => { ignoreClick = false; }, 0);
    if (ringDrag.moved) hang(); else { ringRotation = (ringRotation + 90) % 360; placeRing(); }
    ringDrag = null;
  });
  life.listen(ring, 'pointercancel', () => { ringDrag = null; });
  life.listen(ring, 'click', event => { if (ignoreClick) { ignoreClick = false; return; } if (state === 'tap') tap(event); });
  life.listen(ring, 'keydown', event => {
    if (state !== 'ring') return;
    if (event.key.toLowerCase() === 'r') { event.preventDefault(); ringRotation = (ringRotation + 90) % 360; placeRing(); }
    if (event.key === 'Enter') {
      event.preventDefault(); picked();
      if (!keyboardHolding) { keyboardHolding = true; placeAtHook(); }
      else { keyboardHolding = false; hang(); }
    }
  });
  function choose(id) {
    if (state === 'offer' && id === 'sorry') { void speak(pool(SAY.backstage.sorry)); return true; }
    if (state === 'offer' && id === 'fix') {
      state = 'fixing'; showChips([]);
      void speak(SAY.backstage.fix).then(() => {
        if (!active()) return;
        state = 'struts';
        if (!noteOpened) shell.hints.arm('notes', { glow: () => notes.querySelectorAll('button'), line: SAY.backstage.hintNotes, tip: SYSTEM.tips.notes });
        shell.hints.arm('struts', { glow: () => struts.filter((_, i) => !fixed[i]), line: SAY.backstage.hintStruts, tip: SYSTEM.tips.struts });
      });
      return true;
    }
    if (state === 'trust' && ['thanks', 'messy', 'mockPlay'].includes(id)) {
      state = 'done'; showChips([]);
      if (id === 'mockPlay') onEnough();
      else void speak(SAY.backstage[id]).then(() => { if (active()) onFinish(); });
      return true;
    }
    return false;
  }
  async function start() {
    await speak(SAY.backstage.tear);
    if (!active()) return;
    onReveal();
    layer.classList.add('p34-backstage-open'); layer.style.clipPath = '';
    ring.classList.add('p34-ring-falling'); life.timeout(() => ring.classList.remove('p34-ring-falling'), 1800);
    fx.tone(80, .18, 'square'); fx.shake(root);
    await life.wait(reduced ? 0 : 600);
    if (!active()) return;
    await speak([...SAY.backstage.reveal, ...SAY.backstage.ringFell, ...SAY.backstage.angry]);
    if (active() && state === 'offer') showChips(CHIPS.backstage);
  }
  function jump(target) {
    if (target === 'ring' || target === 'tap') {
      angles.splice(0, 3, ...targets); fixed.fill(true); visualStruts(); noteOpened = true; armRing();
      if (target === 'tap') { placeAtHook(); ringRotation = 0; hang(); }
    }
  }
  function use(item, x, y) {
    if (!active() || item !== 'tape' || state !== 'struts') return '';
    const index = struts.findIndex((strut, i) => { const r = strut.getBoundingClientRect(); return !fixed[i] && x > r.left - 24 && x < r.right + 24 && y > r.top - 24 && y < r.bottom + 24; });
    if (index < 0) return '';
    angles[index] = targets[index]; snapStrut(index); return 'strutTape';
  }
  visualStruts(); placeRing(); void start();
  return { choose, jump, stop, use, state: () => ({ state, angles: [...angles], fixed: [...fixed], ring: { x: ringX, y: ringY, rotation: ringRotation }, settling }) };
}
