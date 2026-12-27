import { SAY, CHIPS, FILES, SYSTEM } from './p34-desk-script.js?v=20261228-body';
import { keepIcon } from './p34-desk-keep.js?v=20261228-body';

export function createDoor({ root, life, shell, speak, pool, reduced, onLamp, onGlass, onUnderside }) {
  const door = document.createElement('button'); door.type = 'button'; door.className = 'p34-door'; door.setAttribute('aria-label', '门'); root.append(door);
  let active = true, x = innerWidth * .68, y = innerHeight * .25, pointer = { x: innerWidth / 2, y: innerHeight / 2 };
  let lastActivity = performance.now(), lastTick = 0, lastChase = -Infinity, chase = 0, warned = 0, scrollWarned = false, touchStart, slideY = 0, slideEdge = 0;
  let wheels = [], swipes = [], presses = [], pinned = false;
  const alive = () => active && life.alive();
  const maxX = () => Math.max(0, innerWidth - door.offsetWidth), maxY = () => Math.max(0, (root.querySelector('.p34-taskbar')?.getBoundingClientRect().top ?? innerHeight) - door.offsetHeight);
  function place() { x = Math.max(0, Math.min(maxX(), x)); y = Math.max(0, Math.min(maxY(), y)); door.style.left = `${x}px`; door.style.top = `${y}px`; }
  function stop() { if (!active) return; active = false; shell.hints.clear('door'); door.remove(); }
  function finish(fn) {
    if (!alive()) return;
    if (fn === onGlass && !reduced) {
      active = false; shell.hints.clear('door'); door.classList.add('p34-door-slam');
      life.timeout(() => { door.remove(); fn(); }, 250);
    } else { stop(); fn(); }
  }
  function warnScroll() { if (!scrollWarned) { scrollWarned = true; void speak(SAY.door.scrollWarn); } }
  function track(queue, value, now, period) { queue.push({ value, now }); while (queue.length && now - queue[0].now > period) queue.shift(); return queue.reduce((sum, item) => sum + item.value, 0); }
  function flee(amount) {
    const dx = x + 12 - pointer.x, dy = y + 56 - pointer.y, length = Math.hypot(dx, dy) || 1;
    const oldX = x, oldY = y; x += dx / length * amount; y += dy / length * amount; place();
    const edge = x <= 0 ? -1 : x >= maxX() ? 1 : 0;
    if (edge && ((slideY && edge === slideEdge) || y <= 0 || y >= maxY())) {
      if (!slideY || slideEdge !== edge) { slideY = y <= 0 ? 1 : -1; slideEdge = edge; }
      if (oldY + slideY * amount < 0 || oldY + slideY * amount > maxY()) slideY *= -1;
      y = oldY + slideY * amount; place(); return;
    }
    slideY = 0; slideEdge = 0;
    if (Math.hypot(x - oldX, y - oldY) < amount * .2) {
      if (x <= 0 || x >= maxX()) {
        let direction = dy >= 0 ? 1 : -1;
        if ((y <= 0 && direction < 0) || (y >= maxY() && direction > 0)) direction *= -1;
        y += direction * amount;
      } else {
        let direction = dx >= 0 ? 1 : -1;
        if ((x <= 0 && direction < 0) || (x >= maxX() && direction > 0)) direction *= -1;
        x += direction * amount;
      }
      place();
    }
  }
  // Frozen, taped or given a handle it stays, and can simply be opened. The other things send it where the chase would.
  function use(item, px, py) {
    const at = door.getBoundingClientRect(); if (!alive() || Math.hypot(Math.max(at.left - px, 0, px - at.right), Math.max(at.top - py, 0, py - at.bottom)) > 46) return false;
    if (['amber', 'ring', 'tape'].includes(item)) { pinned = true; door.dataset.pinned = item; return true; }
    if (item === 'lamp') { pinned = true; life.timeout(() => finish(() => onLamp(true)), 1400); return true; }
    if (item === 'glass') { life.timeout(() => finish(onGlass), 1200); return true; }
    if (item === 'bubble') { pinned = true; life.timeout(() => finish(onUnderside), 1200); return true; }
    return false;
  }
  life.listen(door, 'click', () => { if (pinned && alive()) finish(() => onLamp(true)); });
  function addChase(value, now) {
    chase += value;
    if (now - lastChase >= 6000) { lastChase = now; void speak(pool(SAY.door.chase)); }
    if (chase >= 5 && warned < 1) { warned = 1; void speak(SAY.door.warn1); }
    if (chase >= 10 && warned < 2) { warned = 2; void speak(SAY.door.warn2); }
    if (chase >= 15) finish(onGlass);
  }
  life.listen(window, 'pointermove', event => {
    if (!alive()) return;
    pointer = { x: event.clientX, y: event.clientY }; lastActivity = performance.now();
    if (event.pointerType === 'touch') warnScroll();
  });
  life.listen(window, 'pointerdown', event => {
    if (!alive()) return;
    lastActivity = performance.now(); pointer = { x: event.clientX, y: event.clientY };
    if (event.pointerType === 'touch') {
      touchStart = { x: event.clientX, y: event.clientY };
      if (!pinned && Math.hypot(x + 12 - pointer.x, y + 56 - pointer.y) < 170) { flee(140); addChase(1, lastActivity); }
    }
  });
  life.listen(window, 'pointerup', event => {
    if (!alive() || event.pointerType !== 'touch' || !touchStart) return;
    if (touchStart.y - event.clientY >= 120 && track(swipes, 1, performance.now(), 3000) >= 3) finish(onUnderside);
    touchStart = null;
  });
  life.listen(window, 'wheel', event => {
    if (!alive()) return;
    event.preventDefault(); warnScroll(); lastActivity = performance.now();
    if (track(wheels, Math.max(0, event.deltaY), lastActivity, 3000) >= 2400) finish(onUnderside);
  }, { passive: false });
  life.listen(window, 'keydown', event => {
    if (!alive() || event.target.matches('input, textarea')) return;
    const now = performance.now(); lastActivity = now;
    if (['PageDown', ' '].includes(event.key)) {
      event.preventDefault();
      if (track(presses, 1, now, 2000) >= 4) finish(onUnderside);
    } else if (event.key === 'Enter' && document.activeElement === door && !pinned) {
      event.preventDefault(); flee(140); addChase(1, now);
    }
  });
  shell.hints.arm('door', { glow: () => [door], line: SAY.door.hint, tip: SYSTEM.tips.door, t: [60000, 60000, 60000], f: [Infinity, Infinity, Infinity] });
  place(); void speak(SAY.door.appear);
  function tick(now) {
    if (!alive()) return;
    const dt = lastTick ? Math.min(.05, (now - lastTick) / 1000) : 0; lastTick = now;
    const coarse = matchMedia('(pointer: coarse)').matches, target = coarse ? { x: innerWidth / 2, y: Math.min(innerHeight / 2, maxY()) } : pointer;
    const dx = target.x - (x + 12), dy = target.y - (y + 56), distance = Math.hypot(dx, dy) || 1;
    if (pinned) { life.raf(tick); return; }
    if (now - lastActivity >= 4000) {
      slideY = 0; slideEdge = 0;
      if (distance <= 30) { finish(onLamp); return; }
      x += dx / distance * 50 * dt; y += dy / distance * 50 * dt; place();
    } else if (!coarse && distance < 150) {
      flee(220 * dt); addChase(dt, now);
    } else { slideY = 0; slideEdge = 0; }
    life.raf(tick);
  }
  life.onCleanup(stop); life.raf(tick);
  return { stop, use, open() { if (!alive()) return false; finish(() => onLamp(true)); return true; }, state: () => ({ x, y, chase, pinned, pointer: { ...pointer } }) };
}

const icons = {
  lamp: '<path d="M7 19h18M16 19V9M9 9l7-6 7 6z"/>',
  chair: '<path d="M8 4v13h16M8 12h12v5M10 17v7M22 17v7"/>',
  star: '<path d="M16 3l3.5 8 8.5.5-6.5 5.5 2 8-7.5-4-7.5 4 2-8L4 11.5l8.5-.5z"/>',
  boat: '<path d="M3 17h26l-5 7H8zM16 4v13M16 4l8 10h-8"/>',
  door: '<path d="M7 26V4h17v22M7 26h17M20 15h.1"/>',
};

export function createLamp({ root, life, reduced, ui, shell, speak, grudge, showChips, setFlag, onFinish, onEnough }) {
  const win = ui.windowBox('p34-lamp', SYSTEM.lamp.title, 'p34-lamp-window'), content = win.querySelector('.p34-content');
  content.innerHTML = `<div class="p34-lamp-scene"><svg viewBox="0 0 400 150" role="img" aria-label="${SYSTEM.lamp.title}">
    <path d="M18 135h364" stroke="#7c6540" stroke-width="3"/><path d="M285 130V65h62v65M297 80h39M333 101h2" fill="none" stroke="#745c35" stroke-width="3"/>
    <rect x="36" y="22" width="62" height="52" fill="#d3e8ed" stroke="#8c7753" stroke-width="3"/><path d="M67 22v52M36 48h62" stroke="#8c7753"/>
    <path class="p34-lamp-cone" d="M192 46L125 131h144z" fill="#ffb300" opacity=".25"/>
    <path d="M120 104h110M129 104v29M220 104v29M154 102h26M167 102V77l20-25M243 78v35h28M243 107h27M247 113v17M267 113v17" fill="none" stroke="#604827" stroke-width="4"/>
    <path d="M139 96l26-1 4 6-26 1z" fill="#fffdf5" stroke="#8c7753" stroke-width="1.5"/>
    <path d="M184 50l12-19 25 9-7 19z" fill="#ffb300" stroke="#604827" stroke-width="3"/><ellipse class="p34-chair-dent" cx="257" cy="109" rx="12" ry="3" fill="#af9068" opacity="0"/>
  </svg></div><div class="p34-sketch" hidden><div class="p34-sketch-title"></div><svg class="p34-sketch-frame" viewBox="0 0 260 160" aria-label="画框"><rect class="p34-sketch-border" x="2" y="2" width="256" height="156" fill="#fff9df" stroke="#695742" stroke-width="3"/></svg><div class="p34-frame-tray"></div></div>`;
  const sketch = content.querySelector('.p34-sketch'), title = content.querySelector('.p34-sketch-title'), frame = content.querySelector('.p34-sketch-frame'), tray = content.querySelector('.p34-frame-tray');
  let active = true, stage = 'intro', placed = 0, narration = Promise.resolve();
  const alive = () => active && life.alive();
  function retire() { active = false; shell.hints.clear('lamp'); ui.setReply([]); }
  function stop() { retire(); win.remove(); }
  function objectMarkup(id) { return `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`; }
  async function complete() {
    await speak(SAY.lamp.done); if (!alive()) return;
    shell.hints.clear('lamp');
    if (grudge) await speak(SAY.lamp.grudgeHealed);
    await speak(SAY.lamp.ask); if (alive()) { stage = 'end'; showChips(CHIPS.lampEnd); }
  }
  function place(item, button, clientX, clientY) {
    if (!alive() || stage !== 'frame') return;
    const r = frame.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) { shell.hints.fail('lamp'); return; }
    const px = Math.max(15, Math.min(245, (clientX - r.left) / r.width * 260)), py = Math.max(15, Math.min(145, (clientY - r.top) / r.height * 160));
    const obj = document.createElementNS('http://www.w3.org/2000/svg', 'g'); obj.classList.add('p34-frame-object', `p34-frame-${item.id}`);
    obj.setAttribute('transform', `translate(${px - 16} ${py - 16})`);
    obj.innerHTML = `<g class="p34-frame-icon"><svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="#493724" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[item.id]}</svg></g>`;
    frame.append(obj); button.remove(); drawn(obj, SAY.lamp.place[item.id]);
  }
  // Three things make the picture, wherever they came from.
  function drawn(obj, lines) {
    const index = ++placed;
    if (index === 3) { stage = 'finishing'; setFlag('cocreated'); }
    narration = narration.then(async () => {
      if (!alive()) return;
      await speak(lines);
      if (index === 2) {
        await speak(SAY.lamp.disagree[0]); if (!alive()) return;
        const icon = obj.querySelector('.p34-frame-icon') || obj.firstElementChild;
        icon.style.transition = reduced ? 'none' : 'transform .35s'; icon.style.transform = 'translateX(20px)';
        await speak(SAY.lamp.disagree[1]);
      }
      if (index === 3 && alive()) { stage = 'done'; await complete(); }
    });
  }
  function showFrame(word) {
    title.textContent = word; sketch.hidden = false;
    for (const item of FILES.frameObjects) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'p34-frame-token'; button.dataset.object = item.id;
      button.innerHTML = `${objectMarkup(item.id)}<span>${item.text}</span>`; tray.append(button);
      let start, ghost, dragged = false;
      life.listen(button, 'pointerdown', event => { start = [event.clientX, event.clientY]; dragged = false; button.setPointerCapture(event.pointerId); });
      life.listen(button, 'pointermove', event => {
        if (!start || !event.buttons || Math.hypot(event.clientX - start[0], event.clientY - start[1]) < 8) return;
        dragged = true;
        if (!ghost) { ghost = button.cloneNode(true); ghost.classList.add('p34-token-ghost'); root.append(ghost); }
        ghost.style.left = `${event.clientX + 8}px`; ghost.style.top = `${event.clientY + 8}px`;
      });
      life.listen(button, 'pointerup', event => {
        if (dragged) place(item, button, event.clientX, event.clientY);
        ghost?.remove(); ghost = null; start = null;
      });
      life.listen(button, 'pointercancel', () => { ghost?.remove(); ghost = null; start = null; dragged = false; });
      life.listen(button, 'click', event => {
        if (!dragged && event.detail === 0) {
          const r = frame.getBoundingClientRect(); place(item, button, r.left + r.width * (.3 + placed * .2), r.top + r.height * .5);
        }
        dragged = false;
      });
    }
    stage = 'frame';
    shell.hints.arm('lamp', { glow: () => [frame, ...tray.querySelectorAll('button')], line: SAY.lamp.hint, tip: SYSTEM.tips.lamp });
  }
  async function word(id) {
    if (!alive() || stage !== 'words') return;
    stage = 'drawing'; ui.setReply([]);
    await speak(SAY.lamp.words[id]); await speak(SAY.lamp.frameIntro);
    if (alive()) showFrame(FILES.lampWords.find(item => item.id === id).text);
  }
  function choose(id) {
    if (stage === 'sit' && ['sit', 'stand'].includes(id)) {
      stage = 'confess'; showChips([]);
      if (id === 'sit') { setFlag('sat'); content.querySelector('.p34-chair-dent').setAttribute('opacity', '1'); }
      void speak(SAY.lamp[id]).then(() => speak(SAY.lamp.confess)).then(() => {
        if (!alive()) return;
        stage = 'words'; ui.setReply(FILES.lampWords, word, () => {}, SYSTEM.lamp.template);
      });
      return true;
    }
    if (stage === 'end' && ['again', 'unsure', 'mockPlay'].includes(id)) {
      stage = 'done'; showChips([]);
      if (id === 'mockPlay') onEnough();
      else void speak(SAY.lamp[id]).then(() => { if (alive()) onFinish(); });
      return true;
    }
    return false;
  }
  function use(item, x, y) {
    if (!alive() || !['frame', 'finishing', 'done', 'end'].includes(stage)) return '';
    const r = frame.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top || y > r.bottom) return '';
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.classList.add('p34-frame-object');
    g.setAttribute('transform', `translate(${Math.max(16, Math.min(244, (x - r.left) / r.width * 260)) - 16} ${Math.max(16, Math.min(144, (y - r.top) / r.height * 160)) - 16})`);
    g.innerHTML = keepIcon(item).replace('<svg ', '<svg width="32" height="32" '); frame.append(g);
    if (stage !== 'frame') return 'frameThing';
    drawn(g, SAY.use.frameThing); return 'none';
  }
  life.onCleanup(stop);
  void speak(SAY.lamp.intro).then(() => { if (alive()) { stage = 'sit'; showChips(CHIPS.lampSit); } });
  return { choose, retire, stop, use, state: () => ({ stage, placed }) };
}
