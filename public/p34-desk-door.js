import { SAY, CHIPS, FILES, SYSTEM } from './p34-desk-script.js?v=20261227-letter';
import { writeSketch } from './p34-desk-memory.js?v=20261227-letter';

export function createDoor({ root, life, shell, speak, pool, reduced, onLamp, onGlass, onUnderside }) {
  const door = document.createElement('button'); door.type = 'button'; door.className = 'p34-door'; door.setAttribute('aria-label', '门'); root.append(door);
  let active = true, x = innerWidth * .68, y = innerHeight * .25, pointer = { x: innerWidth / 2, y: innerHeight / 2 };
  let lastActivity = performance.now(), lastTick = 0, lastChase = -Infinity, chase = 0, warned = 0, scrollWarned = false, touchStart, slideY = 0, slideEdge = 0;
  let wheels = [], swipes = [], presses = [];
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
      if (Math.hypot(x + 12 - pointer.x, y + 56 - pointer.y) < 170) { flee(140); addChase(1, lastActivity); }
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
    } else if (event.key === 'Enter' && document.activeElement === door) {
      event.preventDefault(); flee(140); addChase(1, now);
    }
  });
  shell.hints.arm('door', { glow: () => [door], line: SAY.door.hint, tip: SYSTEM.tips.door, t: [60000, 60000, 60000], f: [Infinity, Infinity, Infinity] });
  place(); void speak(SAY.door.appear);
  function tick(now) {
    if (!alive()) return;
    const dt = lastTick ? Math.min(.05, (now - lastTick) / 1000) : 0; lastTick = now;
    const coarse = matchMedia('(pointer: coarse)').matches, target = coarse ? { x: innerWidth / 2, y: Math.min(innerHeight / 2, maxY()) } : pointer;
    // The door stops above the taskbar, even when the pointer rests on it.
    const resting = now - lastActivity >= 4000;
    const aimY = resting ? Math.max(56, Math.min(maxY() + 56, target.y)) : target.y;
    const dx = target.x - (x + 12), dy = aimY - (y + 56), distance = Math.hypot(dx, dy) || 1;
    if (resting) {
      slideY = 0; slideEdge = 0;
      if (distance <= 30) { finish(onLamp); return; }
      x += dx / distance * 50 * dt; y += dy / distance * 50 * dt; place();
    } else if (!coarse && distance < 150) {
      flee(220 * dt); addChase(dt, now);
    } else { slideY = 0; slideEdge = 0; }
    life.raf(tick);
  }
  life.onCleanup(stop); life.raf(tick);
  return { stop, state: () => ({ x, y, chase, pointer: { ...pointer } }) };
}

const icons = {
  lamp: '<path d="M8 27h16M16 27V11"/><path fill="#ffd170" d="M6 16l5-12h10l5 12z"/><path d="M22 17v5"/>',
  chair: '<path d="M8 5v14h16M10 19l-2 9M22 19l2 9"/><path fill="#ffb3bf" d="M7 4h5v9H7zM8 15h17v5H8z"/>',
  star: '<path fill="#ffe088" d="M16 3l3.5 8 8.5.5-6.5 5.5 2 8-7.5-4-7.5 4 2-8L4 11.5l8.5-.5z"/>',
  boat: '<path fill="#fffbf1" d="M7 17l10-12 9 12z"/><path fill="#ffafbe" d="M2 14l14 4 14-4-6 10H8z"/><path d="M16 18l4 6"/>',
  door: '<path fill="#9de1d2" d="M7 27V4h17v23z"/><path d="M7 4l11 4v22L7 27z" fill="#f9d7a7"/><path d="M14 18h.1"/>',
};

export function drawObject(frame, { id, x, y }) {
  const obj = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  obj.classList.add('p34-frame-object', `p34-frame-${id}`);
  obj.setAttribute('transform', `translate(${x - 16} ${y - 16})`);
  obj.innerHTML = `<g class="p34-frame-icon"><svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="#493724" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg></g>`;
  frame.append(obj);
  return obj;
}

export function createLamp({ root, life, reduced, ui, shell, speak, grudge, showChips, setFlag, delivered, onFinish, onEnough }) {
  const win = ui.windowBox('p34-lamp', SYSTEM.lamp.title, 'p34-lamp-window'), content = win.querySelector('.p34-content');
  // Like maint.lock, closing this window would remove the only way to finish.
  win.querySelector('header button').remove();
  content.innerHTML = `<div class="p34-lamp-scene"><svg viewBox="0 0 440 350" role="img" aria-label="${delivered ? '窗外灯塔亮着，你送来的纸船停在台灯下' : '窗外是夜海'}，灯旁有一把空椅子">
    <image href="/p34-lamp.svg" width="440" height="350"/>
    <svg x="39" y="47" width="170" height="127" viewBox="300 0 300 224"><image href="/p34-sea.svg" width="600" height="224"/></svg>
    <path d="M39 47h170v127H39zM122 47v127M39 85h170" stroke="#31243f" fill="none" stroke-width="6"/>
    <path d="M40 171h165M123 86v83" stroke="#bb8799" fill="none" stroke-width="1.5"/>
    <path class="p34-lamp-cone" d="M262 154l-90 85h127l4-74z" fill="#ffd577" opacity=".32"/>
    ${delivered ? `<g class="p34-delivered" stroke="#58334b" stroke-width="2" stroke-linejoin="round">
      <rect x="157" y="102.5" width="7.5" height="4.5" stroke="none" fill="#fff9cd"/>
      <path fill="#fffbed" d="M206 222l27-22 21 22z"/><path d="M233 200l-2 26"/>
      <path fill="#ffb4ba" d="M197 216l32 8 34-8-14 17h-40z"/><path fill="#fff8da" d="M229 224l34-8-14 17h-11z"/>
      <path d="M249 187l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" stroke="none" fill="#fff6b9"/>
    </g>` : ''}
    <ellipse class="p34-chair-dent" cx="338" cy="267" rx="27" ry="5" fill="#593052" opacity="0"/>
  </svg></div>
  <div class="p34-sketch" hidden>
    <div class="p34-sketch-title"></div>
    <svg class="p34-sketch-frame" viewBox="0 0 260 160" aria-label="画框"><rect class="p34-sketch-border" x="2" y="2" width="256" height="156" fill="none" stroke="#a88675" stroke-width="2"/></svg>
    <div class="p34-frame-tray"></div><div class="p34-sketch-note" role="status"></div>
  </div>`;
  const sketch = content.querySelector('.p34-sketch'), title = content.querySelector('.p34-sketch-title'), frame = content.querySelector('.p34-sketch-frame'), tray = content.querySelector('.p34-frame-tray');
  const note = content.querySelector('.p34-sketch-note'), drawing = { word: '', objects: [] };
  let active = true, stage = 'intro', narration = Promise.resolve();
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
    const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(frame.getScreenCTM().inverse());
    if (x < 0 || x > 260 || y < 0 || y > 160) { shell.hints.fail('lamp'); return; }
    const point = { id: item.id, x: Math.max(16, Math.min(244, Math.round(x))), y: Math.max(16, Math.min(144, Math.round(y))) };
    const obj = drawObject(frame, point), index = drawing.objects.push(point);
    const next = button.nextElementSibling || button.previousElementSibling;
    button.remove();
    if (index === 3) {
      stage = 'finishing'; setFlag('cocreated'); shell.hints.clear('lamp'); tray.hidden = true;
      note.textContent = writeSketch(drawing) ? '已收进发卡，下次从聊天窗打开' : '浏览器没有保存这张画，离开后会消失';
    } else next.focus({ preventScroll: true });
    narration = narration.then(async () => {
      if (!alive()) return;
      await speak(delivered && item.id === 'boat' ? SAY.lamp.deliveredBoat : SAY.lamp.place[item.id]);
      if (index === 2) {
        await speak(SAY.lamp.disagree[0]); if (!alive()) return;
        const icon = obj.querySelector('.p34-frame-icon');
        icon.style.transition = reduced ? 'none' : 'transform .35s'; icon.style.transform = `translateX(${point.x > 224 ? -20 : 20}px)`;
        await speak(SAY.lamp.disagree[1]);
        icon.style.transform = '';
      }
      if (index === 3 && alive()) { stage = 'done'; await complete(); }
    });
  }
  function showFrame(id) {
    drawing.word = id;
    title.textContent = `关于「${FILES.lampWords.find(item => item.id === id).text}」的游戏`; sketch.hidden = false;
    note.textContent = '点选或拖入三件东西，发卡只留最新一张';
    win.classList.add('p34-drawing');
    for (const item of FILES.frameObjects) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'p34-frame-token'; button.dataset.object = item.id;
      button.innerHTML = `${objectMarkup(item.id)}<span>${item.text}</span>`; tray.append(button);
      let start, ghost, dragged = false;
      life.listen(button, 'pointerdown', event => { if (!event.isPrimary || event.button !== 0) return; start = [event.clientX, event.clientY]; dragged = false; button.setPointerCapture(event.pointerId); });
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
        if (!dragged || event.detail === 0) {
          const r = frame.getBoundingClientRect(); place(item, button, r.left + r.width * (.25 + drawing.objects.length * .25), r.top + r.height * .5);
        }
        dragged = false;
      });
    }
    stage = 'frame';
    tray.firstElementChild.focus({ preventScroll: true });
    shell.hints.arm('lamp', { glow: () => [frame, ...tray.querySelectorAll('button')], line: SAY.lamp.hint, tip: SYSTEM.tips.lamp });
  }
  async function word(id) {
    if (!alive() || stage !== 'words') return;
    stage = 'drawing'; ui.setReply([]);
    await speak(SAY.lamp.words[id]); await speak(SAY.lamp.frameIntro);
    if (alive()) showFrame(id);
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
  life.onCleanup(stop);
  void speak(SAY.lamp.intro).then(() => { if (alive()) { stage = 'sit'; showChips(CHIPS.lampSit); } });
  return { choose, retire, stop, state: () => ({ stage, placed: drawing.objects.length }) };
}
