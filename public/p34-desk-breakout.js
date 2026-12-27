const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const DIGITS = {
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
};

export function createBreakout({ root, win, life, fx, reduced, emit, pencil = () => false, rules = { paddle: 84, loses: true } }) {
  const canvas = document.createElement('canvas'); canvas.id = 'p34-play'; root.append(canvas);
  const ctx = canvas.getContext('2d');
  const field = win.querySelector('.p34-game-field');
  let wave = 1, balls = [], bricks = [], particles = [], drops = [], energy = 0, combo = 0, paddleHits = 0;
  let paddle = { x: 0, vx: 0, target: 0, width: rules.paddle, nod: 0 }, last = 0, frozen = false, stopped = false;
  let eraser = false, eraserX = 23, eraserDir = 1, openWall = false, laser = 0, wide = 0, slow = 0, pierce = 0, polish = 0, hitstop = 0, trailClock = 0, finishing = false;
  let waveTotal = 0, destroyed = 0, launchAt = 0, launched = false, shake = 0, lostAt = 0, still = 0, net = 0, wide0 = 0;
  let lastTap = 0, touchDrag = null, quarter = false, comboSent = false, readySent = false;
  const keys = new Set();
  const rect = () => { const { left, top } = field.getBoundingClientRect(); return { left, top, width: field.clientWidth, height: field.clientHeight }; };
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  function resetBall(speed = 340) {
    const r = rect(); speed *= Math.min(1, r.height / 392); balls = [{ x: r.width / 2, y: r.height - 45, vx: speed * 0.38, vy: -speed * 0.925, speed, attached: true }];
    launchAt = performance.now() + 1200; launched = false;
  }
  function startWave(n) {
    wave = n; openWall = false; eraser = false; frozen = false; drops = []; particles = []; combo = 0; destroyed = 0;
    const r = rect(), gap = 4, side = 16, bw = (r.width - side * 2 - gap * 9) / 10;
    bricks = [];
    if (n === 3) {
      for (let digit = 0; digit < 2; digit++) for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) {
        if (DIGITS[digit ? 7 : 1][y][x] === '1') bricks.push({ x: side + (digit * 5 + x) * (bw + gap), y: 36 + y * 20, w: bw, hp: 2, max: 2 });
      }
      emit('flag', 'seventeen');
    } else {
      for (let y = 0; y < (n === 1 ? 4 : 6); y++) for (let x = 0; x < 10; x++) {
        const hp = n === 1 ? 1 : y < 2 ? 3 : y < 4 ? 2 : 1;
        bricks.push({ x: side + x * (bw + gap), y: 36 + y * 20, w: bw, hp, max: hp });
      }
    }
    waveTotal = bricks.length; paddle.x = paddle.target = r.width / 2; paddle.width = rules.paddle; wide0 = r.width;
    resetBall(n === 3 ? 380 : 340);
  }
  function use(item) {
    if (frozen || finishing || stopped) return false;
    if (item === 'amber') still = 3;
    if (item === 'ring') { resetBall(wave === 3 ? 380 : 340); launchAt = performance.now() + 3000; lostAt = 0; }
    if (item === 'tape') net = 3;
    if (item === 'pencil') pierce = 6;
    if (item === 'lamp') wide = 12;
    if (item === 'glass') { energy = 100; if (!readySent) { readySent = true; emit('laserReady'); } }
    if (item === 'bubble') slow = 10;
    if (item === 'eraser') {
      const low = Math.max(...bricks.filter(brick => brick.hp > 0).map(brick => brick.y));
      for (const brick of bricks.filter(brick => brick.hp > 0 && brick.y === low)) { if (frozen) break; brick.hp = 1; destroy(brick, brick.x + brick.w / 2, brick.y + 8); }
    }
    return true;
  }
  function launch() { for (const ball of balls) ball.attached = false; launched = true; }
  function useLaser() {
    if (energy < 100 || frozen) return;
    energy = 0; laser = 1.8; readySent = false; fx.tone(180, 0.18, 'sawtooth'); emit('laser');
  }
  function destroy(brick, x, y) {
    brick.hp--; combo++;
    if (combo >= 3) emit('flag', 'scale');
    if (combo >= 6 && !comboSent) { comboSent = true; emit('combo'); }
    if (combo >= 10) emit('flag', 'star');
    fx.tone(523.25 * 2 ** (SCALE[Math.min(combo - 1, SCALE.length - 1)] / 12), 0.07, 'triangle');
    if (brick.hp > 0) return;
    destroyed++; energy = Math.min(100, energy + 9);
    if (energy === 100 && !readySent) { readySent = true; emit('laserReady'); }
    hitstop = combo >= 5 ? 0.07 : 0.04; shake = Math.min(8, 2 + combo * 0.6);
    for (let i = 0; i < (reduced ? 3 : 8); i++) particles.push({ x, y, vx: (Math.random() - 0.5) * 240, vy: (Math.random() - 0.5) * 240, life: 0.45, color: ['#fff', '#2de2e6', '#ff2e4d'][brick.max - 1] });
    if (wave === 2 && Math.random() < 0.14) {
      const types = pencil() ? ['multi', 'wide', 'slow', 'pierce'] : ['multi', 'wide', 'slow'];
      drops.push({ x, y, type: types[Math.floor(Math.random() * types.length)] });
    }
    if (wave === 1 && !quarter && destroyed >= waveTotal * 0.25) { quarter = true; emit('quarter'); }
    if (wave === 2) emit('progress', destroyed / waveTotal);
    if (bricks.every(item => item.hp <= 0)) emit('waveClear', wave);
  }
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  life.listen(window, 'resize', resize); resize();
  // The bricks belong to the window, so they get narrower and wider with it.
  life.listen(win, 'p34:sized', () => {
    const r = rect(), k = r.width / wide0; if (!wide0 || !r.width || k === 1) return;
    wide0 = r.width; for (const item of [...bricks, ...drops]) { item.x *= k; if (item.w) item.w *= k; }
    for (const ball of balls) { ball.x *= k; ball.y = Math.min(ball.y, r.height - 45); } paddle.x *= k; paddle.target *= k; eraserX = Math.min(eraserX * k, r.width - 23);
  });
  life.listen(window, 'pointermove', event => {
    if (event.pointerType === 'mouse') paddle.target = event.clientX - rect().left;
  });
  life.listen(win, 'pointerdown', event => {
    const r = rect();
    if (!event.target.closest('.p34-game-field')) return;
    if (event.pointerType === 'mouse') paddle.target = event.clientX - r.left;
    else touchDrag = { id: event.pointerId, x: event.clientX, target: paddle.target };
    if (event.pointerType !== 'mouse' && performance.now() - lastTap < 400) useLaser();
    lastTap = performance.now(); launch();
    if (event.pointerType !== 'mouse') win.setPointerCapture(event.pointerId);
  });
  life.listen(win, 'pointermove', event => { if (touchDrag?.id === event.pointerId && event.buttons) paddle.target = touchDrag.target + event.clientX - touchDrag.x; });
  life.listen(win, 'pointerup', event => { if (touchDrag?.id === event.pointerId) touchDrag = null; });
  life.listen(win, 'pointercancel', event => { if (touchDrag?.id === event.pointerId) touchDrag = null; });
  life.listen(window, 'keydown', event => {
    if (event.target.matches('input, textarea')) return;
    if (['ArrowLeft', 'ArrowRight', 'a', 'd', 'A', 'D', ' '].includes(event.key)) event.preventDefault();
    keys.add(event.key.toLowerCase());
    if (event.key === ' ') { if (!launched) launch(); else useLaser(); }
  });
  life.listen(window, 'keyup', event => keys.delete(event.key.toLowerCase()));
  function frame(now) {
    if (stopped) return;
    const dt = last && !document.hidden ? Math.min((now - last) / 1000, 0.04) : 0; last = now;
    const r = rect(), dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (!frozen && dt) {
      const step = hitstop > 0 ? 0 : dt * (finishing ? 0.15 : 1); hitstop = Math.max(0, hitstop - dt);
      if (keys.has('arrowleft') || keys.has('a')) paddle.target -= 520 * dt;
      if (keys.has('arrowright') || keys.has('d')) paddle.target += 520 * dt;
      const pw = paddle.width * (wide > 0 ? 1.5 : 1) * (laser > 0 ? 1.12 : 1);
      paddle.target = clamp(paddle.target, pw / 2, r.width - pw / 2);
      const spring = 28, decay = Math.exp(-spring * dt), change = paddle.x - paddle.target, temp = (paddle.vx + spring * change) * dt;
      paddle.x = paddle.target + (change + temp) * decay; paddle.vx = (paddle.vx - spring * temp) * decay;
      paddle.nod = Math.max(0, paddle.nod - dt); laser = Math.max(0, laser - step); wide = Math.max(0, wide - step); slow = Math.max(0, slow - step); pierce = Math.max(0, pierce - step);
      if (eraser) {
        eraserX += eraserDir * 150 * step;
        if (eraserX >= r.width - 23) { eraserX = r.width - 23; eraserDir = -1; }
        if (eraserX <= 23) { eraserX = 23; eraserDir = 1; }
      }
      if (!launched && now >= launchAt) launch();
      still = Math.max(0, still - dt);
      for (const ball of still > 0 ? [] : balls) {
        if (ball.attached) { ball.x = paddle.x; ball.y = r.height - 45; continue; }
        const multiplier = slow > 0 ? 0.7 : 1;
        ball.x += ball.vx * step * multiplier; ball.y += ball.vy * step * multiplier;
        const left = openWall ? -r.left : 0, right = openWall ? innerWidth - r.left : r.width;
        if (ball.x < left + 6) { ball.x = left + 6; ball.vx = Math.abs(ball.vx); }
        if (ball.x > right - 6) { ball.x = right - 6; ball.vx = -Math.abs(ball.vx); }
        const top = openWall ? -r.top : 0;
        if (ball.y < top + 6) { ball.y = top + 6; ball.vy = Math.abs(ball.vy); }
        if (ball.vy > 0 && ball.y >= r.height - 36 && ball.y <= r.height - 20 && Math.abs(ball.x - paddle.x) <= pw / 2 + 6) {
          const angle = clamp((ball.x - paddle.x) / (pw / 2), -1, 1) * Math.PI / 3;
          const maxX = ball.speed * Math.sqrt(1 - 0.25 ** 2);
          ball.vx = clamp(Math.sin(angle) * ball.speed + paddle.vx * 0.15, -maxX, maxX); ball.vy = -Math.sqrt(ball.speed ** 2 - ball.vx ** 2);
          ball.y = r.height - 37; combo = 0; comboSent = false; paddle.nod = 0.14; paddleHits++; if (paddleHits >= 5) emit('flag', 'nod'); fx.tone(150, 0.06, 'triangle');
        }
        if ((net || !rules.loses) && ball.vy > 0 && ball.y >= r.height - 7) { ball.y = r.height - 8; ball.vy = -Math.abs(ball.vy); if (rules.loses) net--; fx.tone(210, .08, 'triangle'); }
        if (eraser && Math.abs(ball.y - r.height * 0.55) < 10 && Math.abs(ball.x - eraserX) < 29) ball.vy = -ball.vy;
        if (!pierce) ball.pierced = null;
        else if (ball.pierced) for (const brick of ball.pierced) {
          if (ball.x + 6 <= brick.x || ball.x - 6 >= brick.x + brick.w || ball.y + 6 <= brick.y || ball.y - 6 >= brick.y + 16) ball.pierced.delete(brick);
        }
        for (const brick of bricks) if (brick.hp > 0 && !ball.pierced?.has(brick) && ball.x + 6 > brick.x && ball.x - 6 < brick.x + brick.w && ball.y + 6 > brick.y && ball.y - 6 < brick.y + 16) {
          if (pierce) { ball.pierced ||= new Set(); ball.pierced.add(brick); }
          else { ball.vy = ball.vy > 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy); ball.vy *= -1; }
          const scale = Math.min(1, r.height / 392);
          ball.speed = Math.min(620 * scale, ball.speed + 6 * scale); const length = Math.hypot(ball.vx, ball.vy); ball.vx *= ball.speed / length; ball.vy *= ball.speed / length;
          destroy(brick, ball.x, ball.y); break;
        }
        if (openWall) {
          const x = r.left + ball.x, y = r.top + ball.y;
          for (const el of [...root.querySelectorAll('.p34-bubble:not(.p34-smashed)')].slice(-6)) {
            const b = el.getBoundingClientRect();
            if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) { el.classList.add('p34-smashed'); emit('smash', el); break; }
          }
          for (const el of document.querySelectorAll('.entries .entry, .page-title, article h1, article h2 a')) {
            if (el.classList.contains('p34-page-hit')) continue;
            const b = el.getBoundingClientRect();
            if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) { el.classList.add('p34-page-hit'); emit('pageHit', el); break; }
          }
        }
        if (combo >= 10 && (trailClock += step) > 0.05) { trailClock = 0; particles.push({ x: ball.x, y: ball.y, vx: 0, vy: 20, life: 0.3, color: '#ffb300', star: true }); }
      }
      balls = balls.filter(ball => ball.y < r.height + 12);
      if (!balls.length && !lostAt) { emit('lost'); lostAt = now + 800; }
      if (lostAt && now >= lostAt) { lostAt = 0; resetBall(); }
      for (const drop of drops) {
        drop.y += 140 * step;
        if (drop.y > r.height - 36 && Math.abs(drop.x - paddle.x) < pw / 2) {
          if (drop.type === 'wide') wide = 10;
          if (drop.type === 'slow') slow = 8;
          if (drop.type === 'pierce') { pierce = 5; emit('pierce'); }
          if (drop.type === 'multi' && balls.length) {
            const ball = balls[0];
            for (const angle of [-Math.PI / 7.2, Math.PI / 7.2]) balls.push({ ...ball, vx: ball.vx * Math.cos(angle) - ball.vy * Math.sin(angle), vy: ball.vx * Math.sin(angle) + ball.vy * Math.cos(angle) });
            emit('multi');
          }
          drop.y = r.height + 50;
        }
      }
      drops = drops.filter(drop => drop.y < r.height + 20);
      for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      particles = particles.filter(p => p.life > 0);
      if (laser > 0) for (const brick of bricks) {
        if (frozen) break;
        if (brick.hp > 0 && Math.abs(brick.x + brick.w / 2 - paddle.x) < brick.w / 2 + 5 && (!brick.lastLaser || now - brick.lastLaser >= 90)) { brick.lastLaser = now; destroy(brick, paddle.x, brick.y); }
      }
      shake = Math.max(0, shake - dt * 45);
    }
    ctx.save(); ctx.translate(r.left + (reduced ? 0 : (Math.random() - 0.5) * shake), r.top + (reduced ? 0 : (Math.random() - 0.5) * shake));
    for (const brick of bricks) if (brick.hp > 0) {
      if (polish >= 2 && !reduced) { ctx.shadowColor = '#ffb300'; ctx.shadowBlur = 8; }
      ctx.fillStyle = ['#fff', '#2de2e6', '#ff2e4d'][brick.hp - 1]; ctx.fillRect(brick.x, brick.y, brick.w, 16);
      ctx.shadowBlur = 0;
      if (polish >= 1) { ctx.strokeStyle = '#ffb300'; ctx.lineWidth = 1; ctx.strokeRect(brick.x + .5, brick.y + .5, brick.w - 1, 15); }
      if (brick.hp < brick.max) { ctx.strokeStyle = '#111'; ctx.beginPath(); ctx.moveTo(brick.x + brick.w / 2, brick.y); ctx.lineTo(brick.x + brick.w / 2 - 3, brick.y + 8); ctx.lineTo(brick.x + brick.w / 2 + 2, brick.y + 16); ctx.stroke(); }
    }
    if (net) { ctx.globalAlpha = .4 + net * .2; ctx.fillStyle = '#ffb300'; ctx.fillRect(0, r.height - 4, r.width, 4); ctx.globalAlpha = 1; }
    if (eraser) { ctx.fillStyle = '#ff7eaa'; ctx.fillRect(eraserX - 23, r.height * 0.55 - 7, 46, 14); }
    for (const drop of drops) { ctx.fillStyle = '#ffb300'; ctx.fillRect(drop.x - 10, drop.y - 6, 20, 12); ctx.fillStyle = '#111'; ctx.font = 'bold 9px monospace'; ctx.fillText(drop.type[0].toUpperCase(), drop.x - 3, drop.y + 3); }
    for (const p of particles) {
      ctx.fillStyle = p.color; ctx.globalAlpha = Math.min(1, p.life * 3);
      if (p.star) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, radius = i % 2 ? 2 : 5; const x = p.x + Math.cos(a) * radius, y = p.y + Math.sin(a) * radius; if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.closePath(); ctx.fill(); }
      else ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    } ctx.globalAlpha = 1;
    if (laser > 0) { ctx.fillStyle = '#ff2e4d'; ctx.shadowColor = '#ff2e4d'; ctx.shadowBlur = 12; ctx.fillRect(paddle.x - 5, 0, 10, r.height - 28); ctx.shadowBlur = 0; }
    const pw = paddle.width * (wide > 0 ? 1.5 : 1) * (laser > 0 ? 1.12 : 1);
    ctx.save(); ctx.translate(paddle.x, r.height - 28); ctx.rotate(clamp(paddle.vx / 1400, -1, 1) * Math.PI / 20); const nod = paddle.nod / .14; ctx.scale(1 + .15 * nod, 1 - .4 * nod); ctx.fillStyle = pencil() ? '#ffcb36' : '#fff'; ctx.fillRect(-pw / 2, -5, pw, 10);
    if (pencil()) { ctx.fillStyle = '#ff7eaa'; ctx.fillRect(-pw / 2, -5, 12, 10); ctx.fillStyle = '#333'; ctx.beginPath(); ctx.moveTo(pw / 2 - 10, -5); ctx.lineTo(pw / 2, 0); ctx.lineTo(pw / 2 - 10, 5); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#555'; ctx.fillRect(paddle.x - 42, r.height - 14, 84, 4); ctx.fillStyle = energy === 100 ? '#ffb300' : '#2de2e6';
    if (energy === 100) { ctx.shadowColor = '#ffb300'; ctx.shadowBlur = 10; }
    ctx.fillRect(paddle.x - 42, r.height - 14, 84 * energy / 100, 4); ctx.shadowBlur = 0;
    for (const ball of balls) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ball.x, ball.y, 6, 0, Math.PI * 2); ctx.fill(); if (combo >= 2) { ctx.font = 'bold 14px monospace'; ctx.fillStyle = '#ffb300'; ctx.fillText(`×${combo}`, ball.x + 10, ball.y - 10); } }
    ctx.restore();
    life.raf(frame);
  }
  startWave(1); life.raf(frame);
  return {
    // Shaken, a few loose ones come off.
    rattle() { if (frozen || finishing) return; for (const brick of bricks.filter(item => item.hp > 0).sort(() => Math.random() - .5).slice(0, 3)) { if (frozen) break; destroy(brick, brick.x + brick.w / 2, brick.y + 8); } },
    use, startWave, shrink() { paddle.width = rules.paddle * .6; }, eraser() { eraser = true; eraserX = 23; eraserDir = 1; }, wall() { openWall = true; win.classList.add('p34-wall-off'); },
    freeze() { frozen = true; }, polish(level) { polish = level; if (level) particles.forEach(p => { p.color = '#ffb300'; }); }, thaw() { polish = 0; win.classList.remove('p34-wall-off'); startWave(3); }, finish() { finishing = true; canvas.classList.add('p34-play-dim'); },
    respawn() { lostAt = 0; resetBall(wave === 3 ? 380 : 340); },
    stop() { stopped = true; canvas.remove(); },
    state() { const r = rect(); return { balls: balls.map(ball => ({ x: r.left + ball.x, y: r.top + ball.y })), paddle: { x: r.left + paddle.x - paddle.width / 2, y: r.top + r.height - 33, width: paddle.width, height: 10 }, bricks: bricks.filter(brick => brick.hp > 0).length, wave, frozen }; },
    clearWave() { if (wave === 2) { for (const brick of bricks.filter(item => item.hp > 0)) { brick.hp = 1; destroy(brick, brick.x, brick.y); if (frozen) break; } } else { bricks.forEach(brick => { brick.hp = 0; }); emit('waveClear', wave); } },
  };
}
