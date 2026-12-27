import { SAY, CHIPS, FILES, SYSTEM, KEEPSAKES } from './p34-desk-script.js?v=20261228-body';
import { keepIcon } from './p34-desk-keep.js?v=20261228-body';

// One board on every screen. Only the save file uses fractions.
const W = 560, H = 360, B = 24, R = 6, LIMIT = 14, TOP = H * .72 - B;
const words = SYSTEM.v18, lines = SAY.v18, tools = Object.values(KEEPSAKES);
const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
const overlaps = (a, b, gap) => Math.abs(a.y - b.y) < B + gap && a.x < b.x + b.w + gap && b.x < a.x + a.w + gap;

export function readLevel(raw) {
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { return null; }
  }
  if (raw?.v !== 1 || !FILES.v18Names.some(token => token.text === raw.name)) return null;
  const { name, day, bricks } = raw;
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day) return null;
  if (!Array.isArray(bricks) || bricks.length < 5 || bricks.length > LIMIT) return null;
  const clean = [], placed = [];
  for (const brick of bricks) {
    if (!brick || typeof brick.t !== 'string') return null;
    const { t, k, x, y, w } = brick;
    if (!t.trim() || [...t].length > 12 || (k !== 'page' && !tools.includes(k))) return null;
    if (![x, y, w].every(Number.isFinite) || w < 56 / W || w > 170 / W || x < 0 || x + w > 1 + 1e-9 || y < 0 || y > TOP / H) return null;
    const rect = { x: x * W, y: y * H, w: w * W };
    if (placed.some(other => overlaps(rect, other, -1e-6))) return null;
    placed.push(rect); clean.push({ t, k, x, y, w });
  }
  return { v: 1, name, day, bricks: clean };
}

export function viewsSince(day, today) {
  return 3 + Math.max(0, Math.floor((Date.parse(today) - Date.parse(day)) / 86400000 * 1.5));
}

// The dropped piece gets its spot. The others slide to the nearest free edge.
export function spread(bricks, moved) {
  const placed = [];
  for (const b of [moved, ...bricks.filter(other => other !== moved)]) {
    b.x = clamp(b.x, 0, W - b.w); b.y = clamp(b.y, 0, TOP);
    const blocked = p => placed.some(other => overlaps(p, other, 3.99));
    if (blocked(b)) {
      let best, distance = Infinity;
      const xs = [b.x, ...placed.flatMap(p => [p.x - b.w - 4, p.x + p.w + 4])];
      const ys = [b.y, ...placed.flatMap(p => [p.y - B - 4, p.y + B + 4])];
      for (const x of xs) for (const y of ys) {
        const d = (x - b.x) ** 2 + (y - b.y) ** 2;
        if (d < distance && x >= 0 && x + b.w <= W && y >= 0 && y <= TOP && !blocked({ x, y, w: b.w })) {
          distance = d; best = { x, y };
        }
      }
      if (!best) {
        // Scattered pieces can fence off every gap. Three columns always fit all fourteen.
        bricks.forEach((piece, i) => { piece.x = 12 + i % 3 * 184; piece.y = 12 + Math.floor(i / 3) * 42; });
        return bricks;
      }
      Object.assign(b, best);
    }
    placed.push(b);
  }
  return bricks;
}

// Paddles are centred on x,y. The cursor can also hit a rising ball from above.
export function bounce(ball, bar) {
  const dy = ball.y - bar.y, dx = ball.x - bar.x;
  if (dy * ball.vy > 0 || Math.abs(dy) > R + 4 || Math.abs(dx) > bar.w / 2 + R) return false;
  const angle = clamp(dx * 2 / bar.w, -1, 1) * Math.PI / 3, speed = Math.hypot(ball.vx, ball.vy);
  const away = ball.vy > 0 ? -1 : 1;
  ball.y = bar.y + away * (R + 4);
  ball.vx = Math.sin(angle) * speed; ball.vy = away * Math.cos(angle) * speed;
  return true;
}

function aim(game) {
  const ball = game.ball, target = game.bricks.filter(b => b.hp).sort((a, b) => b.y - a.y)[0];
  const speed = Math.hypot(ball.vx, ball.vy), dy = target.y + B + R - ball.y;
  let dx = target.x + target.w / 2 - ball.x;
  if (target.k === 'eraser') dx += target.slide * Math.hypot(dx, dy) / speed;
  const scale = speed / Math.hypot(dx, dy);
  ball.vx = dx * scale; ball.vy = dy * scale;
}

export function newGame(bricks, replay, reduced) {
  const game = {
    bricks: bricks.map(b => ({ ...b, hp: b.k === 'pencil' || b.k === 'page' && b.w > 120 ? 2 : 1, slide: 38 })),
    replay, speed: reduced ? 272 : 340, losses: 0, time: 0, wide: 0, small: 46, turned: -1, score: { you: 0, her: 0 },
    her: { x: W / 2, y: replay ? H - 66 : H - 26, w: replay ? 46 : 84 },
    you: { x: W / 2, y: replay ? H - 26 : H - 64, w: replay ? 84 : 46, visible: replay },
  };
  serve(game);
  return game;
}

function serve(game) {
  game.owner = game.replay ? 'you' : 'her'; game.idle = 0; game.wait = .55;
  game.ball = { x: game[game.owner].x, y: H - 42, vx: 0, vy: -game.speed };
  aim(game);
}

function follow(game, dt) {
  const { her, ball, replay, losses, time } = game;
  const skill = replay ? 0 : Math.min(losses, 4);
  const error = (4 - skill) * 7 * Math.sin(time * 4 + losses);
  const dx = (ball.x + error - her.x) * (6 + skill * 4);
  const speed = 265 + skill * 72;
  her.x = clamp(skill === 4 ? ball.x : her.x + clamp(dx, -speed, speed) * dt, her.w / 2, W - her.w / 2);
}

// Below the last brick we can play out the short flight without the visitor.
function wouldMiss(game, ball) {
  if (game.replay || ball.vy <= 0 || ball.y <= H * .72) return false;
  const her = { ...game.her }, trial = { ...game, her, ball };
  while (ball.y < her.y - R - 4) {
    trial.time += 1 / 120;
    follow(trial, 1 / 120);
    travel(trial, 1 / 120);
  }
  return ball.y > her.y || Math.abs(her.x - ball.x) > her.w / 2 + R;
}

function travel({ ball, speed }, dt) {
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  if (ball.x < R || ball.x > W - R) {
    ball.x = clamp(ball.x, R, W - R); ball.vx *= -1;
    if (Math.abs(ball.vy) < speed * .1) ball.vy = speed * .35;
  }
  if (ball.y < R) { ball.y = R; ball.vy = Math.abs(ball.vy); }
}

function strike(game, b, oldX) {
  const ball = game.ball, speed = Math.hypot(ball.vx, ball.vy);
  game.idle = 0;
  if (!--b.hp) game.score[game.owner]++;
  if (b.k === 'ring') {
    if (game.time - game.turned >= 1) {
      [ball.vx, ball.vy] = [-ball.vy, ball.vx]; game.turned = game.time;
    }
    return;
  }
  if (oldX + R <= b.x || oldX - R >= b.x + b.w) {
    ball.x = ball.vx > 0 ? b.x - R : b.x + b.w + R; ball.vx *= -1;
  } else {
    ball.y = ball.vy > 0 ? b.y - R : b.y + B + R; ball.vy *= -1;
  }
  if (b.k === 'amber') game.wait = .7;
  if (b.k === 'lamp') game.wide = 8;
  if (b.k === 'bubble') { ball.vx = 0; ball.vy = -speed; }
  if (b.k === 'tape') { game.wait = .8; ball.vx = 0; ball.vy = speed; }
}

// One substep (at most 1/120 s); rendering and dialogue stay outside the simulation.
export function step(game, dt) {
  const { ball, her, you, bricks, replay } = game;
  game.time += dt; game.wide = Math.max(0, game.wide - dt);
  her.w = (replay ? game.small : 84) * (game.wide ? 1.5 : 1);
  you.w = (replay ? 84 : game.small) * (game.wide ? 1.5 : 1);
  for (const b of bricks) if (b.hp && b.k === 'eraser') {
    const next = { ...b, x: b.x + b.slide * dt };
    if (next.x < 0 || next.x + b.w > W || bricks.some(o => o !== b && o.hp && overlaps(next, o, 0))) b.slide *= -1;
    else b.x = next.x;
  }
  follow(game, dt);
  if (game.wait > 0) { game.wait -= dt; return; }
  game.idle += dt;
  if (game.idle >= 6 && game.idle - dt < 6 && Math.hypot(ball.vx, ball.vy) < game.speed * 1.25) { ball.vx *= 1.08; ball.vy *= 1.08; }
  const oldX = ball.x;
  travel(game, dt);
  if (ball.y > H + R) { game.losses++; return 'lost'; }
  for (const b of bricks) {
    if (!b.hp || ball.x + R <= b.x || ball.x - R >= b.x + b.w || ball.y + R <= b.y || ball.y - R >= b.y + B) continue;
    strike(game, b, oldX);
    return bricks.some(other => other.hp) ? 'hit' : 'clear';
  }
  if (you.visible && (!replay || ball.vy > 0)) {
    const incoming = { ...ball };
    if (bounce(ball, you)) {
      game.owner = 'you'; return wouldMiss(game, incoming) ? 'saved' : 'you';
    }
  }
  if (ball.vy > 0 && bounce(ball, her)) {
    game.owner = 'her';
    if (!replay && (game.losses >= 4 || game.idle > 3 - game.losses * .6)) aim(game);
    return 'her';
  }
}

const systemDay = () => {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
};
const title = name => words.titled.replace('{x}', name);
const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const pct = (n, size) => (n / size * 100) + '%';
function position(el, b) {
  el.style.left = pct(b.x, W); el.style.top = pct(b.y, H);
  if (b.w) el.style.width = pct(b.w, W);
}
function pageText(el) {
  const text = (el.querySelector('.entry-title, .sticky-text, .side-note-content, .music-label') || el).textContent.trim() ||
    el.getAttribute('aria-label') || el.getAttribute('alt') || el.getAttribute('title') || el.querySelector('img')?.alt;
  if (!text) {
    if (el.matches('.tape-1')) return SYSTEM.keep.tape;
    if (el.matches('.music-btn')) return '♪';
    if (el.matches('.hairclip')) return '发夹';
    if (el.matches('.desk-avatar')) return '头像';
    return '';
  }
  const chars = [...text.replace(/\s+/g, el.matches('.date-main') ? '' : ' ')];
  return chars.length > 12 ? chars.slice(0, 11).join('') + '…' : chars.join('');
}

export function createV18({ root, life, reduced, ui, shell, fx, speak, pool, showChips, site, her, owned, saved, today = systemDay, onSave, onFinish }) {
  if (saved !== null) {
    saved = readLevel(saved);
    if (!saved) throw new TypeError('Invalid v18 level');
  }
  let stage = 'open', win, field, status, ball, me, she, dialog, log, game, drag, observer;
  let ready = false, nudged = false, placed = 0, losses = 0, lastSave = -Infinity, name;
  const alive = () => stage !== 'stopped' && life.alive();
  const bricks = [], sources = [], flying = new Set(), keys = new Set();
  const node = (parent, tag, className, text) => {
    const el = document.createElement(tag); el.className = className;
    if (tag === 'button') el.type = 'button';
    if (text) el.textContent = text;
    parent.append(el); return el;
  };
  function point(x, y) {
    const r = field.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return { x: (x - r.left) * W / r.width, y: (y - r.top) * H / r.height };
  }

  // ---------- Lift from the inert page ----------
  function findSources() {
    const selector = site === 'home'
      ? '.entries .entry, .date-main, .page-title .title-text, .sticky-note, .music-btn, .side-note, .hairclip, .tape-1'
      : '.desk-nav a, .desk-quick-links a, article h2 a, h1, time, .desk-avatar';
    // First the things with a shape of their own, then whatever else can be read on this screen.
    const readable = [...document.querySelectorAll('body :is(a, button, summary, h1, h2, h3, h4, p, li, time, label, figcaption, td, div, span, img)')].filter(el => {
      const r = el.getBoundingClientRect();
      return r.width > 8 && r.height > 8 && r.height < innerHeight * .6 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
        && (el.matches('button, img') || [...el.childNodes].some(child => child.nodeType === 3 && child.data.trim())) && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    });
    for (const el of [...document.querySelectorAll(selector), ...readable]) {
      if (root.contains(el) || sources.some(s => s.el.contains(el) || el.contains(s.el))) continue;
      const t = pageText(el);
      if (!t) continue;
      const grip = node(root, 'button', 'p34-v18-lift');
      grip.setAttribute('aria-label', words.page.replace('{x}', t));
      sources.push({ el, grip, hadClass: el.hasAttribute('class') });
    }
  }
  function followPage() {
    if (stage !== 'build') return;
    const covers = [...root.querySelectorAll('.p34-window, .p34-taskbar')].map(w => w.getBoundingClientRect());
    for (const { el, grip } of sources) {
      const r = el.getBoundingClientRect();
      const left = Math.max(0, r.left), right = Math.min(innerWidth, r.right), top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom);
      grip.hidden = left >= right || top >= bottom || covers.some(w => left >= w.left && right <= w.right && top >= w.top && bottom <= w.bottom);
      if (!grip.hidden) Object.assign(grip.style, { left: left + 'px', top: top + 'px', width: (right - left) + 'px', height: (bottom - top) + 'px' });
    }
    life.raf(followPage);
  }
  function taken(source, away) {
    if (!source || source.grip.disabled === away) return;
    source.el.classList.toggle('p34-v18-away', away);
    if (!source.hadClass && !source.el.classList.length) source.el.removeAttribute('class');
    source.grip.disabled = away;
  }
  function restore() {
    observer?.disconnect();
    if (drag && root.hasPointerCapture(drag.id)) root.releasePointerCapture(drag.id);
    for (const s of sources) { taken(s, false); s.grip.remove(); }
    sources.length = 0;
    for (const el of flying) el.remove();
    flying.clear(); drag = null;
  }
  function copy(el, x, y) {
    const hand = node(root, 'div', 'p34-v18-hand'), clone = el.cloneNode(true);
    hand.inert = true; flying.add(hand);
    for (const part of [clone, ...clone.querySelectorAll('[id]')]) part.removeAttribute('id');
    const style = getComputedStyle(el);
    Object.assign(clone.style, { position: 'relative', inset: 'auto', margin: '0', display: style.display, font: style.font, color: style.color,
      width: el.offsetWidth + 'px', height: el.offsetHeight + 'px', animation: 'none', transition: 'none', visibility: 'visible' });
    hand.append(clone);
    Object.assign(hand.style, { left: x + 'px', top: y + 'px', scale: String(Math.min(1, innerWidth * .8 / el.offsetWidth)) });
    return hand;
  }
  function home(source, hand) {
    const finish = () => { if (hand) { hand.remove(); flying.delete(hand); } taken(source, false); };
    if (!hand || !source || reduced) return finish();
    const r = source.el.getBoundingClientRect();
    Object.assign(hand.style, { transition: 'left .22s, top .22s', left: (r.left + r.width / 2) + 'px', top: (r.top + r.height / 2) + 'px' });
    life.timeout(() => { if (flying.has(hand)) finish(); }, 230);
  }
  function count() {
    shell.setGoal('v18Build', bricks.length);
    status.textContent = bricks.length + ' / ' + LIMIT;
    const enough = bricks.length >= 5;
    if (enough) shell.hints.clear('v18Build');
    showChips(enough ? CHIPS.v18Ready : []);
    if (enough && !ready) { ready = true; void speak(lines.ready); }
  }
  function brick(t, k, source) {
    const el = node(field, 'button', 'p34-v18-brick');
    el.setAttribute('aria-label', words.brick.replace('{x}', t)); el.dataset.kind = k;
    if (k !== 'page') el.innerHTML = keepIcon(k);
    node(el, 'span', '', t);
    const b = { el, t, k, source, w: Math.min(Math.ceil(Math.max(56, el.scrollWidth + 4) * W / field.clientWidth), 170) };
    bricks.push(b); return b;
  }
  function move(b, x, y) {
    b.x = x; b.y = y;
    spread(bricks, b);
    for (const piece of bricks) position(piece.el, piece);
  }
  function add(t, k, p, source) {
    if (bricks.length === LIMIT) { void speak(lines.full); return false; }
    taken(source, true);
    const b = brick(t, k, source);
    move(b, p.x - b.w / 2, p.y - B / 2);
    fx.tone(320 + bricks.length * 28, .08, 'triangle');
    if (k !== 'page') void speak(lines.tool[k]);
    if ([0, 2].includes(++placed % 5)) void speak(pool(lines.place));
    if (bricks.length === 4 && !nudged) {
      nudged = true; void speak(lines.nudge);
      life.timeout(() => {
        if (stage === 'build' && bricks.includes(b) && drag?.b !== b) move(b, b.x + (b.x + b.w + 18 < W ? 18 : -18), b.y);
      }, 380);
    }
    count();
    return true;
  }
  function remove(b, hand) {
    bricks.splice(bricks.indexOf(b), 1); b.el.remove(); home(b.source, hand);
    fx.tone(180, .08, 'triangle'); count();
  }
  function use(item, x, y) {
    if (stage !== 'build' || drag || !owned.includes(item) || !tools.includes(item)) return false;
    const p = point(x, y);
    return !!p && add(SYSTEM.keep[item], item, p);
  }
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const { b, source, hand } = drag; drag = null;
    field.classList.remove('p34-v18-over');
    const drop = event.type === 'pointerup', p = drop && point(event.clientX, event.clientY);
    if (b) {
      b.el.hidden = false;
      if (drop && !p) return remove(b, hand);
      if (p) move(b, p.x - b.w / 2, p.y - B / 2);
    } else if (!p || !add(pageText(source.el), 'page', p, source)) {
      if (drop && !p) shell.hints.fail('v18Build');
      return home(source, hand);
    }
    hand.remove(); flying.delete(hand);
  }
  life.listen(root, 'pointerdown', event => {
    if (stage !== 'build' || drag || !event.isPrimary || event.button !== 0) return;
    const source = sources.find(s => s.grip === event.target && !s.grip.disabled);
    const b = bricks.find(piece => piece.el.contains(event.target));
    if (!source && !b) return;
    event.preventDefault(); root.setPointerCapture(event.pointerId);
    drag = { source, b, id: event.pointerId, hand: copy(source ? source.el : b.el, event.clientX, event.clientY) };
    if (source) taken(source, true); else b.el.hidden = true;
  });
  life.listen(root, 'pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    drag.hand.style.left = event.clientX + 'px'; drag.hand.style.top = event.clientY + 'px';
    field.classList.toggle('p34-v18-over', !!point(event.clientX, event.clientY));
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) life.listen(root, type, release);
  life.listen(root, 'click', event => {
    if (stage !== 'build' || drag || event.detail) return;
    const source = sources.find(s => s.grip === event.target);
    if (!source) return;
    const next = sources.find(s => s !== source && !s.grip.hidden && !s.grip.disabled);
    if (!add(pageText(source.el), 'page', { x: W / 2, y: 96 }, source)) return;
    const focus = bricks.length === 5 ? ui.chips.querySelector('button') : next?.grip || field;
    focus.focus({ preventScroll: true });
  });
  function build() {
    stage = 'build'; game = null; win.dataset.mode = 'build'; field.setAttribute('aria-label', words.field);
    for (const b of bricks) {
      b.el.hidden = false; b.el.disabled = false; b.el.classList.remove('p34-v18-cracked'); position(b.el, b);
    }
    ball.hidden = she.hidden = me.hidden = true;
    findSources(); followPage(); count();
    if (bricks.length < 5) shell.hints.arm('v18Build', {
      glow: () => sources.filter(s => !s.grip.hidden && !s.grip.disabled).map(s => s.grip),
      line: lines.hint, tip: SYSTEM.tips.v18Build, t: [12000, 26000, 48000],
    });
  }

  // ---------- Her game, your cursor ----------
  function fit() {
    if (stage !== 'play') return;
    if (innerWidth <= 640 || innerHeight <= 540) win.style.top = win.style.left = '';
    game.small = 46 * W / field.clientWidth;
  }
  function controls() {
    life.listen(window, 'resize', () => { fit(); if (stage === 'build') findSources(); });
    const pointer = event => {
      if (stage !== 'play' || !event.isPrimary) return;
      if (event.type === 'pointerdown') {
        field.focus({ preventScroll: true });
        if (event.pointerType === 'touch') field.setPointerCapture(event.pointerId);
      }
      const r = field.getBoundingClientRect(), you = game.you;
      you.visible = true;
      you.x = clamp((event.clientX - r.left) * W / r.width, 0, W);
      if (!saved) you.y = clamp((event.clientY - r.top - (event.pointerType === 'touch' ? 40 : 0)) * H / r.height, 0, H);
    };
    for (const type of ['pointerdown', 'pointermove']) life.listen(field, type, pointer);
    for (const type of ['pointerleave', 'pointercancel', 'lostpointercapture']) life.listen(field, type, () => {
      if (!saved && stage === 'play') game.you.visible = false;
    });
    life.listen(field, 'keydown', event => {
      const dir = arrows[event.key], b = bricks.find(piece => piece.el === event.target);
      if (stage === 'build' && b && !drag) {
        if (dir) { event.preventDefault(); move(b, b.x + dir[0] * 12, b.y + dir[1] * 12); }
        if (event.key === 'Delete' || event.key === 'Backspace') {
          event.preventDefault(); remove(b); (b.source?.grip || field).focus({ preventScroll: true });
        }
      }
      if (stage === 'play' && dir) {
        event.preventDefault(); keys.add(event.key); game.you.visible = true;
        if (!event.repeat) {
          game.you.x = clamp(game.you.x + dir[0] * 10, 0, W);
          if (!saved) game.you.y = clamp(game.you.y + dir[1] * 10, 0, H);
        }
      }
    });
    life.listen(field, 'keyup', event => keys.delete(event.key));
    life.listen(field, 'blur', () => keys.clear());
  }
  function score() {
    status.textContent = words.score.replace('{a}', game.score.you).replace('{b}', game.score.her);
    for (const b of game.bricks) {
      b.el.hidden = !b.hp;
      b.el.classList.toggle('p34-v18-cracked', b.hp === 1 && (b.k === 'pencil' || b.w > 120 && b.k === 'page'));
    }
  }
  function draw() {
    position(ball, game.ball); position(she, game.her); position(me, game.you);
    if (me.hidden === game.you.visible) me.hidden = !game.you.visible;
    ball.classList.toggle('p34-v18-paused', game.wait > 0);
    for (const b of game.bricks) if (b.hp && b.k === 'eraser') position(b.el, b);
  }
  function frame(now) {
    if (stage !== 'play') return;
    let dt = document.hidden ? 0 : Math.min(.05, (now - game.last) / 1000); game.last = now;
    const you = game.you;
    for (const key of keys) {
      const [dx, dy] = arrows[key];
      you.x = clamp(you.x + dx * dt * 420, 0, W);
      if (!saved) you.y = clamp(you.y + dy * dt * 420, 0, H);
    }
    if (saved) you.x = clamp(you.x, you.w / 2, W - you.w / 2);
    while (dt > 0) {
      const part = Math.min(dt, 1 / 120), event = step(game, part); dt -= part;
      if (!event) continue;
      if (event === 'lost') { draw(); void lost(); return; }
      if (event === 'clear') { score(); draw(); void clear(); return; }
      if (event === 'hit') { score(); fx.tone(520 + (game.score.you + game.score.her) * 25, .08, 'triangle'); }
      else fx.tone(event === 'her' ? 180 : 330, .06, 'triangle');
      if (event === 'saved' && now - lastSave >= 8000) {
        void speak(lastSave === -Infinity ? lines.saved : pool(lines.savedAgain)); lastSave = now;
      }
    }
    draw(); life.raf(frame);
  }
  function play(again) {
    if (again) serve(game);
    else {
      game = newGame(bricks, !!saved, reduced); game.losses = losses;
      for (const b of bricks) b.el.disabled = true;
    }
    stage = 'play'; win.dataset.mode = 'play'; keys.clear(); fit();
    field.setAttribute('aria-label', win.dataset.title); field.focus({ preventScroll: true });
    ball.hidden = she.hidden = false;
    game.last = performance.now(); score(); draw(); life.raf(frame);
  }
  async function lost() {
    stage = 'lost'; ball.hidden = true; losses = game.losses;
    if (saved) {
      await life.wait(600); if (alive()) play(true);
      return;
    }
    her.mood('sulk'); await speak(pool(lines.lost));
    if (stage === 'lost') {
      showChips(CHIPS.v18Lost); ui.chips.querySelector('button').focus({ preventScroll: true });
    }
  }
  async function clear() {
    stage = 'clear';
    for (const hz of [523.25, 659.25, 783.99]) fx.tone(hz, .3, 'triangle');
    if (saved) {
      await life.wait(1000); if (alive()) play(false);
      return;
    }
    restore(); her.mood('soft');
    await speak(lines.clear); if (!alive()) return;
    await speak(lines.name); if (!alive()) return;
    stage = 'name';
    ui.setReply(FILES.v18Names, id => void named(id), () => fx.tone(125, .08), words.template);
    ui.reply.querySelector('.p34-token').focus({ preventScroll: true });
  }
  async function named(id) {
    if (stage !== 'name') return;
    stage = 'named'; ui.setReply([]);
    name = FILES.v18Names.find(token => token.id === id).text;
    win.dataset.title = title(name); win.querySelector('header span').textContent = title(name);
    win.querySelector('header').setAttribute('aria-label', title(name));
    await speak(lines.named[id]); if (!alive()) return;
    publish();
  }

  // ---------- Two hands on one button ----------
  function publish() {
    stage = 'publish'; shell.setGoal('v18Publish'); showChips([]);
    dialog = ui.windowBox('p34-v18-publish', words.publishTitle);
    const body = dialog.querySelector('.p34-content');
    node(body, 'p', '', words.publishText);
    const draft = node(body, 'button', 'p34-action p34-v18-draft', words.draft);
    const send = node(body, 'button', 'p34-action p34-v18-send', words.publish);
    const fill = node(send, 'i', 'p34-v18-fill'), cursor = node(send, 'span', 'p34-v18-cursor', words.her);
    cursor.setAttribute('aria-hidden', 'true');
    let dodges = 0, holding = null, serial = 0;
    void speak(lines.ask); her.mood('caught');
    life.listen(draft, 'click', () => {
      if (!reduced) fx.shake(draft);
      void speak(pool(lines.dodge));
    });
    function dodge() {
      if (dodges === 2) return false;
      send.dataset.dodge = ++dodges;
      void speak(pool(lines.dodge));
      if (dodges === 2) { her.mood('soft'); void speak(lines.waver); }
      return true;
    }
    function press(id) {
      if (stage !== 'publish' || holding !== null || dodge()) return;
      holding = id; send.classList.add('p34-v18-held');
      const turn = ++serial, start = performance.now() + (reduced ? 0 : 180);
      function hold(now) {
        if (stage !== 'publish' || turn !== serial) return;
        const fraction = clamp((now - start) / 2500, 0, 1);
        fill.style.transform = 'scaleX(' + fraction + ')';
        if (fraction === 1) void released(); else life.raf(hold);
      }
      life.raf(hold);
    }
    function letGo() {
      if (stage !== 'publish' || holding === null) return;
      serial++; holding = null; send.classList.remove('p34-v18-held'); fill.style.transform = '';
      void speak(lines.letgo);
    }
    life.listen(send, 'pointerenter', event => { if (event.pointerType === 'mouse' && !event.buttons) dodge(); });
    life.listen(send, 'pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      // The shell treats an unclaimed long press as a right click.
      if (event.pointerType === 'touch') event.stopPropagation();
      event.preventDefault(); send.setPointerCapture(event.pointerId); press(event.pointerId);
    });
    life.listen(send, 'contextmenu', event => { event.preventDefault(); event.stopPropagation(); });
    life.listen(send, 'pointermove', event => {
      if (holding !== event.pointerId) return;
      const r = send.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) letGo();
    });
    for (const type of ['pointerup', 'lostpointercapture', 'pointercancel']) life.listen(send, type, event => { if (holding === event.pointerId) letGo(); });
    life.listen(send, 'keydown', event => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault(); if (!event.repeat) press(event.key);
    });
    life.listen(send, 'keyup', event => { if (holding === event.key) letGo(); });
    life.listen(send, 'blur', letGo); life.listen(window, 'blur', letGo);
    life.listen(document, 'visibilitychange', () => { if (document.hidden) letGo(); });
    send.focus({ preventScroll: true });
  }
  function views(n) {
    log = ui.windowBox('p34-v18-views', words.viewsTitle, 'p34-document');
    log.querySelector('header button').remove();
    log.classList.toggle('p34-v18-beside', !!saved);
    const table = node(log.querySelector('.p34-content'), 'table', '');
    const head = table.insertRow(), row = table.insertRow();
    for (const label of words.viewsHead) node(head, 'th', '', label);
    for (const value of [18, saved ? saved.day : today(), n]) row.insertCell().textContent = value;
    const cell = row.lastChild;
    cell.setAttribute('aria-live', 'polite');
    return value => {
      cell.textContent = value; cell.classList.remove('p34-view-flip'); void cell.offsetWidth; cell.classList.add('p34-view-flip');
      fx.tone(330 + value * 110, .13, 'triangle');
    };
  }
  async function released() {
    stage = 'out'; dialog.remove(); shell.setGoal('v18Out');
    onSave({ v: 1, name, day: today(), bricks: bricks.map(({ t, k, x, y, w }) => ({ t, k, x: x / W, y: y / H, w: w / W })) });
    if (!alive()) return;
    await speak(lines.released); if (!alive()) return;
    const flip = views(0);
    for (const n of [1, 2]) { await life.wait(850); if (!alive()) return; flip(n); }
    await speak(lines.views); if (!alive()) return;
    const [pause, ...third] = lines.third;
    await speak([pause]); if (!alive()) return;
    flip(3); her.mood('caught');
    await speak(third); if (!alive()) return;
    await speak(lines.end); if (!alive()) return;
    stage = 'end'; showChips(CHIPS.v18End); ui.chips.querySelector('button').focus({ preventScroll: true });
  }

  // Closed is not published. The level is still there, and so is the button.
  function closed(id) { if (id === 'p34-v18-publish' && stage === 'publish') { stage = 'named'; showChips([{ id: 'v18Publish', text: words.publishTitle }]); } }
  function choose(id) {
    if (id === 'v18Publish' && stage === 'named') publish();
    else if (stage === 'build' && !drag && bricks.length >= 5 && id === 'v18Play') {
      stage = 'start'; showChips([]); shell.hints.clear('v18Build'); shell.setGoal('v18Play');
      for (const s of sources) s.grip.hidden = !s.grip.disabled;
      her.mood('mad'); void speak(lines.play).then(() => { if (alive()) play(false); });
    } else if (stage === 'lost' && !saved && id === 'v18Again') {
      showChips([]); her.mood('mad'); play(true);
    } else if (stage === 'lost' && !saved && id === 'v18Edit') {
      stage = 'edit'; showChips([]);
      void speak(lines.edit).then(() => { if (alive()) build(); });
    } else if (stage === 'end' && (id === 'v18Stay' || id === 'v18Look')) {
      stage = 'over'; showChips([]);
      void speak(id === 'v18Stay' ? lines.stay : lines.look).then(() => { if (alive()) { stop(); onFinish(); } });
    } else return false;
    return true;
  }
  async function open() {
    if (!saved) await speak(lines.open);
    if (!alive()) return;
    win = ui.windowBox('p34-v18', saved ? title(saved.name) : words.title);
    const close = win.querySelector('header button');
    status = node(win.querySelector('header'), 'output', 'p34-v18-score');
    close.before(status);
    field = win.querySelector('.p34-content'); field.classList.add('p34-v18-field'); field.tabIndex = 0;
    field.setAttribute('aria-label', words.field);
    ball = node(field, 'i', 'p34-v18-ball');
    me = node(field, 'div', 'p34-v18-bar p34-v18-you', words.you);
    she = node(field, 'div', 'p34-v18-bar', words.her);
    controls();
    if (!saved) {
      build(); void speak(lines.invite);
      const notes = document.querySelector('#side-notes-layer');
      if (notes) {
        observer = new MutationObserver(() => { if (stage === 'build') findSources(); });
        observer.observe(notes, { childList: true });
      }
      return;
    }
    for (const b of saved.bricks) {
      const piece = brick(b.t, b.k);
      Object.assign(piece, { x: b.x * W, y: b.y * H, w: b.w * W }); position(piece.el, piece);
    }
    shell.setGoal('v18Out'); views(viewsSince(saved.day, today())); play(false);
    await speak(lines.again); if (alive()) void speak(lines.visits);
  }
  function stop() {
    if (stage === 'stopped') return;
    if (stage === 'name') {
      ui.setReply([]); root.querySelectorAll('.p34-token-ghost').forEach(el => el.remove());
    }
    if (!saved) showChips([]);
    stage = 'stopped'; shell.hints.clear('v18Build');
    restore(); win?.remove(); dialog?.remove(); log?.remove();
  }
  life.onCleanup(stop); void open();
  return { choose, use, stop, closed, state: () => ({ stage, bricks: bricks.length, left: game?.bricks.filter(b => b.hp).length, losses, score: game && { ...game.score }, ball: game && { ...game.ball } }) };
}
