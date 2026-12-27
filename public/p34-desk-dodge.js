import { SYSTEM } from './p34-desk-script.js?v=20261227-lift';

export function distanceToRect(x, y, rect) {
  return Math.hypot(Math.max(rect.left - x, 0, x - rect.right), Math.max(rect.top - y, 0, y - rect.bottom));
}

export function beamHit(x, y, beam, front) {
  return Math.abs(y - (beam.y0 + beam.slope * (x - beam.x0))) / Math.sqrt(1 + beam.slope ** 2) < 35
    && (beam.dir === 1 ? x <= front : x >= front);
}

export function bubblePosition(width, height, windows, random = Math.random) {
  const rects = windows.map(rect => ({ left: rect.left - 30, right: rect.right + 30, top: rect.top - 30, bottom: rect.bottom + 30 }));
  let best, bestDistance = -Infinity;
  for (let i = 0; i < 20; i++) {
    const point = { x: 45 + random() * Math.max(1, width - 90), y: 80 + random() * Math.max(1, height - 180) };
    const distance = Math.min(...rects.map(rect => {
      const outside = distanceToRect(point.x, point.y, rect);
      return outside || -Math.min(point.x - rect.left, rect.right - point.x, point.y - rect.top, rect.bottom - point.y);
    }));
    if (distance > bestDistance) { best = point; bestDistance = distance; }
    if (distance > 0) return point;
  }
  return best;
}

export function createDodge({ root, life, fx, reduced, mode, emit, exile = false }) {
  const modes = new Set(Array.isArray(mode) ? mode : String(mode).split('+'));
  const layer = document.createElement('div'); layer.className = 'p34-dodge';
  const canvas = document.createElement('canvas'); canvas.className = 'p34-dodge-canvas'; layer.append(canvas);
  const popupLayer = document.createElement('div'); popupLayer.className = 'p34-dodge-popups'; layer.append(popupLayer);
  let eyes;
  if (modes.has('eyes')) {
    eyes = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); eyes.classList.add('p34-dodge-eyes'); eyes.setAttribute('viewBox', '0 0 400 120');
    eyes.innerHTML = '<ellipse cx="100" cy="60" rx="82" ry="44" fill="white"/><ellipse cx="300" cy="60" rx="82" ry="44" fill="white"/><circle cx="100" cy="60" r="20"/><circle cx="300" cy="60" r="20"/>';
    layer.append(eyes);
  }
  root.append(layer);
  const ctx = canvas.getContext('2d'), avatar = { x: innerWidth / 2, y: innerHeight / 2 }, shadow = { ...avatar };
  const water = modes.has('bubbles'), target = { ...avatar }, velocity = { x: 0, y: 0 };
  const bubbleHint = water ? document.createElement('div') : null;
  if (bubbleHint) { bubbleHint.className = 'p34-bubble-hint'; layer.append(bubbleHint); }
  const path = [], popups = [], keys = new Set();
  const ink = [];
  let bubble = null, collected = 0, nextInk = 1, slowUntil = 0;
  let active = true, elapsed = 0, last = 0, lastHit = -Infinity, spawnAt = .5, pid = 2100, nextSweep = 4 + Math.random() * 2, sweep = null, overlap = 0, rewindUntil = 0, touch, touchPointer, stillUntil = 0, pullUntil = 0;
  const speed = reduced ? .6 : 1;
  function resize() {
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    canvas.style.width = `${innerWidth}px`; canvas.style.height = `${innerHeight}px`; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    avatar.x = Math.max(8, Math.min(innerWidth - 8, avatar.x)); avatar.y = Math.max(8, Math.min(innerHeight - 50, avatar.y));
  }
  function closePopup(popup) {
    const index = popups.indexOf(popup);
    if (index < 0) return;
    popups.splice(index, 1); popup.el.remove(); emit('closed', popup.pid);
  }
  function spawn() {
    const edge = Math.floor(Math.random() * 4), w = innerWidth, h = innerHeight - 42;
    const x = edge === 0 ? -160 : edge === 1 ? w : Math.random() * Math.max(1, w - 160);
    const y = edge === 2 ? -90 : edge === 3 ? h : Math.random() * Math.max(1, h - 90);
    const index = (pid - 2100) % SYSTEM.popups.titles.length, id = ++pid;
    const el = document.createElement('section'); el.className = `p34-dodge-popup${exile ? ' p34-exile-popup' : ''}`;
    const title = document.createElement('header'), label = document.createElement('span'), close = document.createElement('button'), text = document.createElement('div');
    label.textContent = `${SYSTEM.popups.titles[index]} (pid ${id})`; close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', `关闭 ${id}`); close.disabled = exile;
    title.append(label, close); text.textContent = SYSTEM.popups.texts[index]; el.append(title, text); popupLayer.append(el);
    const targetX = edge === 0 ? w + 160 : edge === 1 ? -160 : Math.random() * w;
    const targetY = edge === 2 ? h + 90 : edge === 3 ? -90 : Math.random() * h;
    const popup = { el, pid: id, x, y, speed: (40 + Math.random() * 30) * speed, targetX, targetY, hops: Math.random() < .3, hopped: false, drag: null };
    popups.push(popup);
    life.listen(close, 'click', () => { if (active && !exile) closePopup(popup); });
    life.listen(title, 'pointerdown', event => {
      if (!active || exile || event.target.closest('button')) return;
      popup.drag = { dx: event.clientX - popup.x, dy: event.clientY - popup.y }; title.setPointerCapture(event.pointerId);
    });
    life.listen(title, 'pointermove', event => {
      if (!popup.drag) return;
      popup.x = event.clientX - popup.drag.dx; popup.y = event.clientY - popup.drag.dy;
    });
    life.listen(title, 'pointerup', () => {
      if (!popup.drag) return;
      popup.drag = null;
      if (popup.x < -80 || popup.x > innerWidth - 80 || popup.y < -45 || popup.y > innerHeight - 45) closePopup(popup);
    });
    life.listen(title, 'pointercancel', () => { popup.drag = null; });
  }
  function feedback() {
    if (!reduced) fx.shake(layer);
    else { layer.classList.add('p34-dodge-hit'); life.timeout(() => layer.classList.remove('p34-dodge-hit'), 200); }
    fx.tone(110, .08, 'square');
  }
  function hit(force = false) {
    if (!active || (!force && elapsed - lastHit < .4)) return;
    lastHit = elapsed; feedback(); emit('hit');
  }
  life.listen(window, 'resize', resize);
  life.listen(window, 'pointerdown', event => {
    if (!active || event.pointerType !== 'touch' || !layer.contains(event.target)) return;
    touchPointer = event.pointerId; touch = { x: event.clientX, y: event.clientY, ax: avatar.x, ay: avatar.y };
    if (event.target === layer || event.target === canvas) {
      const cursor = water ? target : avatar; cursor.x = event.clientX; cursor.y = event.clientY - 48; touch.ax = cursor.x; touch.ay = cursor.y;
    } else if (water) { touch.ax = target.x; touch.ay = target.y; }
  });
  life.listen(window, 'pointermove', event => {
    if (!active) return;
    const cursor = water ? target : avatar;
    if (event.pointerType === 'mouse') { cursor.x = event.clientX; cursor.y = event.clientY; }
    else if (event.pointerType === 'touch' && touch && event.pointerId === touchPointer) {
      cursor.x = touch.ax + event.clientX - touch.x; cursor.y = touch.ay + event.clientY - touch.y;
    }
  });
  for (const type of ['pointerup', 'pointercancel']) life.listen(window, type, event => { if (event.pointerId === touchPointer) { touch = null; touchPointer = null; } });
  life.listen(window, 'keydown', event => {
    if (!active || event.target.matches('input, textarea') || !event.key.startsWith('Arrow')) return;
    event.preventDefault(); keys.add(event.key);
  });
  life.listen(window, 'keyup', event => keys.delete(event.key));
  function arrow(x, y, color) {
    ctx.fillStyle = color; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 2, y + 20); ctx.lineTo(x + 7, y + 14); ctx.lineTo(x + 11, y + 21); ctx.lineTo(x + 14, y + 19); ctx.lineTo(x + 10, y + 12); ctx.lineTo(x + 17, y + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  function tick(now) {
    if (!active || !life.alive()) return;
    if (!last) last = now;
    const delta = (now - last) / 1000; last = now;
    if (document.hidden) { life.raf(tick); return; }
    const dt = Math.min(delta, .05); elapsed += delta;
    const cursor = water ? target : avatar;
    cursor.x += ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * 360 * dt;
    cursor.y += ((keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0)) * 360 * dt;
    cursor.x = Math.max(2, Math.min(innerWidth - 18, cursor.x)); cursor.y = Math.max(2, Math.min(innerHeight - 62, cursor.y));
    if (water) {
      const step = dt * (elapsed < slowUntil ? .5 : 1), omega = 6, decay = Math.exp(-omega * step);
      for (const axis of ['x', 'y']) {
        const offset = avatar[axis] - target[axis], c = velocity[axis] + omega * offset;
        avatar[axis] = target[axis] + (offset + c * step) * decay;
        velocity[axis] = (velocity[axis] - omega * c * step) * decay;
      }
    }
    avatar.x = Math.max(2, Math.min(innerWidth - 18, avatar.x)); avatar.y = Math.max(2, Math.min(innerHeight - 62, avatar.y));
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (eyes) {
      const dx = (avatar.x / innerWidth - .5) * 24, dy = (avatar.y / innerHeight - .5) * 18;
      eyes.querySelectorAll('circle').forEach(eye => eye.setAttribute('transform', `translate(${dx} ${dy})`));
      if (!sweep && elapsed >= nextSweep) sweep = { start: elapsed, x0: avatar.x, y0: avatar.y, slope: Math.random() < .5 ? 0 : (Math.random() < .5 ? -.3 : .3), dir: Math.random() < .5 ? -1 : 1, hit: false };
      if (sweep) {
        const t = elapsed - sweep.start, beamTime = .6 / speed, progress = Math.min(1, Math.max(0, (t - .8) / beamTime));
        const front = sweep.dir === 1 ? innerWidth * progress : innerWidth * (1 - progress);
        const from = t < .8 || sweep.dir === 1 ? 0 : innerWidth, to = t < .8 ? innerWidth : front;
        const y = x => sweep.y0 + sweep.slope * (x - sweep.x0);
        ctx.lineWidth = t < .8 ? 3 : 70; ctx.strokeStyle = t < .8 ? '#fff9' : '#ff2e4d'; ctx.beginPath();
        ctx.moveTo(from, y(from)); ctx.lineTo(to, y(to)); ctx.stroke();
        if (t >= .8 && t < .8 + beamTime && !sweep.hit && beamHit(avatar.x, avatar.y, sweep, front)) { sweep.hit = true; hit(true); }
        if (t >= .8 + beamTime) { sweep = null; nextSweep = elapsed + (4 + Math.random() * 2) / speed; }
      }
    }
    if (modes.has('shadow')) {
      path.push({ x: avatar.x, y: avatar.y, t: elapsed });
      while (path.length > 1 && path[1].t < elapsed - 2) path.shift();
      const ghost = [...path].reverse().find(point => point.t <= elapsed - (elapsed < rewindUntil ? 1.6 : .6)) || path[0];
      if (ghost) { shadow.x = ghost.x; shadow.y = ghost.y; }
      if (Math.hypot(avatar.x - shadow.x, avatar.y - shadow.y) < 14) overlap += delta; else overlap = 0;
      if (overlap >= 1.5) {
        const past = [...path].reverse().find(point => point.t <= elapsed - 1.6) || path[0];
        if (past) { shadow.x = past.x; shadow.y = past.y; }
        overlap = 0; rewindUntil = elapsed + 1; feedback(); emit('caught');
      }
      arrow(shadow.x, shadow.y, '#8888');
    }
    if (modes.has('popups') && elapsed >= spawnAt && elapsed >= stillUntil) {
      if (popups.length < 14) spawn();
      spawnAt = elapsed + Math.max(.8, 1.3 - elapsed / 150);
    }
    for (const popup of [...popups]) {
      if (!popup.drag && elapsed >= stillUntil) {
        const tx = exile ? popup.targetX : avatar.x - 80, ty = exile ? popup.targetY : avatar.y - 45;
        const dx = tx - popup.x, dy = ty - popup.y, length = Math.max(1, Math.hypot(dx, dy));
        popup.x += dx / length * popup.speed * dt; popup.y += dy / length * popup.speed * dt;
        if (!exile && popup.hops && !popup.hopped && Math.hypot(avatar.x - (popup.x + 146), avatar.y - (popup.y + 12)) < 50) {
          popup.hopped = true; popup.x += (dx > 0 ? -1 : 1) * 60;
        }
        if (exile && length < 10) { popup.el.remove(); popups.splice(popups.indexOf(popup), 1); continue; }
      }
      if (exile) {
        const touching = avatar.x + 14 >= popup.x && avatar.x <= popup.x + 160 && avatar.y + 20 >= popup.y && avatar.y <= popup.y + 90;
        if (touching && !popup.touching) hit();
        popup.touching = touching;
      }
      popup.el.style.transform = `translate(${popup.x}px,${popup.y}px)`;
    }
    if (water) {
      if (!bubble && collected < 6) {
        const windows = [...root.querySelectorAll('.p34-window')].filter(el => {
          const style = getComputedStyle(el), rect = el.getBoundingClientRect();
          return style.display !== 'none' && style.visibility === 'visible' && Number(style.opacity) > 0 && rect.width > 0 && rect.height > 0;
        }).map(el => el.getBoundingClientRect());
        bubble = bubblePosition(innerWidth, innerHeight, windows);
      }
      if (bubble) {
        bubble.x = Math.max(28, Math.min(innerWidth - 28, bubble.x + Math.cos(elapsed * .8) * 5 * dt));
        bubble.y = Math.max(28, Math.min(innerHeight - 65, bubble.y + Math.sin(elapsed * .7) * 5 * dt));
        if (elapsed < pullUntil) { bubble.x += (avatar.x - bubble.x) * dt * 1.6; bubble.y += (avatar.y - bubble.y) * dt * 1.6; }
        ctx.beginPath(); ctx.arc(bubble.x, bubble.y, 22, 0, Math.PI * 2); ctx.fillStyle = '#d7ffff44'; ctx.fill(); ctx.strokeStyle = '#d8ffff'; ctx.lineWidth = 3; ctx.stroke();
        bubbleHint.hidden = false; bubbleHint.style.transform = `translate(${bubble.x - 25}px,${bubble.y - 25}px)`;
        if (Math.hypot(avatar.x - bubble.x, avatar.y - bubble.y) < 28) { bubble = null; emit('bubble', collected++); }
      } else bubbleHint.hidden = true;
      if (modes.has('ink') && elapsed >= nextInk) {
        if (ink.length < 8) ink.push({ x: 25 + Math.random() * Math.max(1, innerWidth - 50), y: -20, radius: 15 + Math.random() * 10, touched: false });
        nextInk = elapsed + 2.5;
      }
      for (const blot of [...ink]) {
        blot.y += 40 * speed * dt;
        ctx.beginPath(); ctx.arc(blot.x, blot.y, blot.radius, 0, Math.PI * 2); ctx.fillStyle = '#071b24cc'; ctx.fill();
        if (!blot.touched && Math.hypot(avatar.x - blot.x, avatar.y - blot.y) < blot.radius + 12) { blot.touched = true; slowUntil = elapsed + 2; emit('ink'); }
        if (blot.y > innerHeight + blot.radius) ink.splice(ink.indexOf(blot), 1);
      }
      ctx.beginPath(); ctx.arc(avatar.x, avatar.y, 12, 0, Math.PI * 2); ctx.fillStyle = '#c9ffff88'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    } else arrow(avatar.x, avatar.y, '#fff');
    life.raf(tick);
  }
  function stop() { if (!active) return; active = false; keys.clear(); layer.remove(); }
  life.onCleanup(stop); resize(); life.raf(tick);
  return {
    stop,
    spawn(count = 1) { while (active && count-- > 0 && popups.length < 14) spawn(); },
    killPopup(id) { const popup = popups.find(item => item.pid === Number(id)); if (popup && !exile) { closePopup(popup); return true; } return false; },
    still(seconds) { stillUntil = elapsed + seconds; },
    pull(seconds) { pullUntil = elapsed + seconds; },
    wipe() { ink.length = 0; slowUntil = 0; nextInk = elapsed + 9; },
    closeNear(x, y, radius, max) {
      if (exile) return 0;
      const near = popups.map(popup => [popup, Math.hypot(popup.x + 80 - x, popup.y + 45 - y)]).filter(([, d]) => d < radius).sort((a, b) => a[1] - b[1]).slice(0, max);
      near.forEach(([popup]) => closePopup(popup)); return near.length;
    },
    hintElement: () => bubbleHint,
    state: () => ({ avatar: { ...avatar }, shadow: { ...shadow }, elapsed, hazards: sweep ? [{ ...sweep }] : [], popups: popups.map(popup => ({ pid: popup.pid, x: popup.x, y: popup.y })), bubbles: bubble ? [{ ...bubble }] : [], collected, ink: ink.map(blot => ({ ...blot })), slowed: elapsed < slowUntil }),
  };
}
