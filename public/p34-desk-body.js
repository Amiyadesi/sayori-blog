import { SAY, SYSTEM } from './p34-desk-script.js?v=20261228-body';

// Her body is text. An arm is a sentence she took back, and the character at its end is what that hand is doing.
// Change the character and the hand does something else.
export const DOES = {
  手: 'rest', 按: 'press', 指: 'point', 拿: 'carry', 捂: 'cover',
  放: 'release', 松: 'release', 开: 'release', 送: 'give', 给: 'give', 递: 'give', 扔: 'throw', 丢: 'throw',
  挥: 'wave', 招: 'wave', 牵: 'take', 握: 'take', 拉: 'take', 打: 'hit', 拍: 'hit', 敲: 'hit', 摇: 'hit', 关: 'shut', 抱: 'hug',
};
export const doing = text => DOES[[...text.trim()][0]] || '';
const STEP = 13, MOST = 8;

// Points every `step` px along the arm from a to b, bent towards e, with the direction of the line there.
export function along(a, e, b, step = STEP) {
  const at = t => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * e.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * e.y + t * t * b.y });
  const list = []; let last = a, walked = 0;
  for (let i = 1; i <= 48; i++) {
    const p = at(i / 48); let d = Math.hypot(p.x - last.x, p.y - last.y);
    while (walked + d >= step) { const k = (step - walked) / d; last = { x: last.x + (p.x - last.x) * k, y: last.y + (p.y - last.y) * k }; list.push({ ...last, turn: Math.atan2(p.y - last.y, p.x - last.x) }); d = Math.hypot(p.x - last.x, p.y - last.y); walked = 0; }
    walked += d; last = p;
  }
  return list;
}

// Which way an arm is read: left to right, or downwards on one that stands upright, wherever her shoulder is.
export function reading(points) {
  if (points.length < 2) return { back: false, down: false };
  const dx = points.at(-1).x - points[0].x, dy = points.at(-1).y - points[0].y, down = Math.abs(dy) > Math.abs(dx);
  return { back: (down ? dy : dx) < 0, down };
}
// The character at each point of an arm, from the shoulder outwards.
export const spell = (words, count, back) => { const list = [...words]; return Array.from({ length: count }, (_, i) => list[(back ? count - 1 - i : i) % list.length]); };

export function createBody({ root, chat, life, reduced, fx, touch, floor, pressed, onVerb, onTaken, onCut, onLifted }) {
  const canvas = document.createElement('canvas'); canvas.className = 'p34-body'; canvas.setAttribute('aria-hidden', 'true'); root.append(canvas);
  const ctx = canvas.getContext('2d'), hands = [], feet = [], falling = [];
  let shown = false, awake = 0, running = false, last = 0, pointer = null, lifted = false, liftedTold = false, wrap = null, load = null, signature = '';
  const phone = () => innerWidth <= 640;
  const wake = (ms = 900) => { awake = Math.max(awake, performance.now() + ms); if (!running && shown) { running = true; last = 0; life.raf(tick); } };
  const out = () => !shown || !chat.isConnected || chat.hidden || root.matches('.p34-glass-active, .p34-underwater-active, .p34-playing') || !!root.querySelector('.p34-dodge, .p34-backstage:not([hidden])');

  function add(words) {
    if (hands.length >= MOST) return null;
    const el = document.createElement('button'); el.type = 'button'; el.className = 'p34-hand'; el.tabIndex = -1; el.setAttribute('aria-label', SYSTEM.hand); root.append(el);
    const hand = { el, words: words || SAY.her.unsaid[hands.length % SAY.her.unsaid.length], x: null, y: 0, vx: 0, vy: 0, ex: 0, ey: 0, does: 'rest', char: '手', until: 0, target: null, length: 1, cutAt: 0, letGo: 0, ring: false };
    hands.push(hand); life.listen(el, 'click', () => take(hand));
    wake(1600); return hand;
  }
  const stuck = hand => hand.el.matches('.p34-taped, .p34-iced');
  const whole = hand => hand.length >= 1;
  const free = hand => whole(hand) && !stuck(hand) && performance.now() > hand.letGo;
  function act(hand, char, ms, target = null) { hand.char = char; hand.does = DOES[char] || ''; hand.until = performance.now() + ms; hand.target = target; wake(ms + 700); }
  // Whoever holds both of her hands leaves her none to hold anything down with.
  function take(hand) { if (stuck(hand) || !free(hand)) return void fx.shake(hand.el); act(hand, '牵', 4200, () => pointer || seat(hands.indexOf(hand), chat.getBoundingClientRect()).rest); onTaken(hands.filter(item => item.does === 'take').length); }
  const idle = () => hands.filter(hand => free(hand) && hand.does === 'rest');

  // Where an arm leaves her window, and where its hand likes to sit.
  function seat(i, r) {
    if (phone()) { const x = r.left + r.width * [.72, .9, .56, .42, .3, .96, .64, .2][i]; return { from: { x, y: r.top + 4 }, rest: { x: x + (i % 2 ? 14 : -14), y: r.top - 13 }, bend: { x: i % 2 ? 22 : -22, y: -26 } }; }
    const left = [[.62, 44], [0, 0], [.3, 150], [0, 0], [.82, 250], [0, 0], [.5, 330], [0, 0]][i];
    if (i % 2) { const x = r.left + r.width * [0, .84, 0, .58, 0, .4, 0, .7][i]; return { from: { x: x + 22, y: r.top + 6 }, rest: { x, y: r.top - 15 }, bend: { x: 10, y: -44 } }; }
    return { from: { x: r.left + 3, y: r.top + r.height * left[0] }, rest: { x: r.left - 17, y: r.top + Math.min(left[1], r.height - 20) }, bend: { x: -58, y: 0 } };
  }
  const inFront = (el, r) => { const x = r.left + r.width / 2, y = r.top + r.height / 2; return document.elementsFromPoint(x, y).find(node => root.contains(node) && !node.closest('.p34-hand, .p34-desktop:not(.p34-file)') || !root.contains(node))?.closest?.('.p34-file') === el; };
  function goal(hand, i, r) {
    if (stuck(hand)) return hand;
    if (hand.el.matches('.p34-floating')) return { x: hand.x, y: 34 };
    if (hand.until > performance.now()) { const at = hand.target?.(); if (at) return at; if (hand.does === 'wave') return { x: seat(i, r).rest.x + Math.sin(performance.now() / 90) * 20, y: seat(i, r).rest.y - 46 }; }
    else if (hand.does !== 'rest' && hand.does !== 'press') { hand.does = 'rest'; hand.char = '手'; hand.target = null; }
    return seat(i, r).rest;
  }
  // One hand lies on what she does not want you to take. If that one cannot, another one comes.
  function press() {
    const el = pressed(), r = el?.getBoundingClientRect(), there = el && r.width && inFront(el, r); let hand = hands.find(item => item.does === 'press');
    if (hand && (!there || !free(hand) && !stuck(hand))) { hand.does = 'rest'; hand.char = performance.now() < hand.letGo ? hand.char : '手'; hand.until = 0; hand.target = null; hand = null; }
    if (there && !hand) { hand = idle()[0]; if (hand) { hand.does = 'press'; hand.char = '按'; hand.pressedAt = performance.now(); } }
    if (there && hand && !stuck(hand)) { hand.until = Infinity; hand.target = () => { const q = el.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + 21 }; }; }
  }

  function spring(item, key, speed, to, omega, dt) { const change = item[key] - to, temp = (item[speed] + omega * change) * dt, decay = Math.exp(-omega * dt); item[speed] = (item[speed] - omega * temp) * decay; item[key] = to + (change + temp) * decay; }
  function size() { const dpr = devicePixelRatio || 1; canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = '700 13px Georgia, "Songti SC", SimSun, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; }
  function letter(char, x, y, turn, big = 0, down = false) {
    const flip = down ? Math.sin(turn) < 0 : Math.abs(turn) > Math.PI / 2;
    ctx.save(); ctx.translate(x, y); if (turn) ctx.rotate(flip ? turn + Math.PI : turn); if (big) ctx.font = `900 ${big}px Georgia, "Songti SC", SimSun, serif`;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.strokeText(char, 0, 0); ctx.fillStyle = '#111'; ctx.fillText(char, 0, 0); ctx.restore();
  }
  const limb = (words, points, length = 1) => {
    const { back, down } = reading(points);
    spell(words, Math.ceil(points.length * length), back).forEach((char, i) => letter(char, points[i].x, points[i].y, points[i].turn, 0, down));
  };

  function legs(r, dt, now) {
    const ground = floor(), gap = ground - r.bottom, held = lifted; if (gap < 30) { feet.length = 0; return false; }
    const places = hands.length >= 5 ? [.14, .38, .62, .86] : [.24, .76]; let moving = false;
    places.forEach((k, i) => {
      const hip = { x: r.left + r.width * k, y: r.bottom - 3 }, side = k < .5 ? -1 : 1, foot = feet[i] ||= { x: hip.x + side * 10, y: r.bottom + 20, vx: 0, vy: 0, plant: hip.x + side * 14, landed: 0 };
      if (Math.abs(hip.x + side * 14 - foot.plant) > 46) foot.plant = hip.x + side * 14 + Math.sign(hip.x + side * 14 - foot.plant) * 26;
      const swing = held ? { x: hip.x + side * 8 - (r.left - (foot.lastLeft ?? r.left)) * 5, y: Math.min(ground - 12, r.bottom + 74) } : { x: foot.plant, y: ground - 11 }; foot.lastLeft = r.left;
      const away = Math.abs(foot.x - swing.x) + Math.abs(foot.y - swing.y); spring(foot, 'x', 'vx', swing.x, held ? 9 : 20, dt); spring(foot, 'y', 'vy', swing.y - (held ? 0 : Math.min(26, away * .35)), held ? 9 : 24, dt);
      if (!held && away < 3 && foot.up) { foot.up = false; foot.landed = now; fx.tone(150, .03, 'square'); } if (held || away > 12) foot.up = true; if (away > 1.5) moving = true;
      limb(SAY.her.unsaid[(i + 3) % SAY.her.unsaid.length], along(hip, { x: (hip.x + foot.x) / 2 + side * Math.min(44, gap * .3), y: (hip.y + foot.y) / 2 - 6 }, { x: foot.x, y: foot.y - 9 }));
      letter(held ? '悬' : away > 12 ? '走' : now - foot.landed < 260 ? '踩' : '站', foot.x, foot.y, 0, 19); if (now - foot.landed < 300) moving = true;
    });
    return moving;
  }
  function tick(now) {
    running = false; if (!shown) return;
    const dt = last ? Math.min(.033, (now - last) / 1000) : .016; last = now; ctx.clearRect(0, 0, innerWidth, innerHeight);
    const gone = out(); canvas.hidden = gone; for (const hand of hands) hand.el.hidden = gone || !whole(hand); if (gone) return;
    press(); const r = chat.getBoundingClientRect(); let moving = legs(r, dt, now);
    hands.forEach((hand, i) => {
      const place = seat(i, r), to = wrap ? wrap.hands[i] : goal(hand, i, r); if (hand.x === null) { hand.x = place.from.x; hand.y = place.from.y; hand.ex = hand.x; hand.ey = hand.y; hand.evx = hand.evy = 0; }
      if (!whole(hand) && now > hand.cutAt) { hand.length = Math.min(1, hand.length + dt * .55); moving = true; }
      const quick = reduced ? 60 : hand.does === 'carry' ? 9 : hand.does === 'take' ? 20 : 13; if (to !== hand) { spring(hand, 'x', 'vx', to.x, quick, dt); spring(hand, 'y', 'vy', to.y, quick, dt); }
      const reach = Math.hypot(hand.x - place.from.x, hand.y - place.from.y), soft = Math.max(.12, 1 - reach / 420), elbow = { x: (place.from.x + hand.x) / 2 + place.bend.x * soft, y: (place.from.y + hand.y) / 2 + place.bend.y * soft + reach * .06 };
      spring(hand, 'ex', 'evx', elbow.x, reduced ? 60 : 9, dt); spring(hand, 'ey', 'evy', elbow.y, reduced ? 60 : 9, dt);
      hand.points = along(place.from, { x: hand.ex, y: hand.ey }, hand); limb(hand.words, hand.points.slice(0, -1), hand.length);
      if (hand.ring && hand.points.length > 3 && whole(hand)) { const p = hand.points.at(-3); ctx.strokeStyle = '#111'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(p.x, p.y, 5, 11, p.turn, 0, 7); ctx.stroke(); ctx.strokeStyle = '#d98a4e'; ctx.lineWidth = 3.4; ctx.stroke(); }
      if (hand.el.textContent !== hand.char) hand.el.textContent = hand.char; hand.el.dataset.does = hand.does; hand.el.style.transform = `translate(${(hand.x - 15).toFixed(1)}px,${(hand.y - 15).toFixed(1)}px)`;
      if (Math.abs(hand.vx) + Math.abs(hand.vy) + Math.abs(hand.evx || 0) + Math.abs(hand.evy || 0) > 3) moving = true;
    });
    if (load) { const hand = load.hand; load.el.style.transform = `translate(${(hand.x - 38).toFixed(1)}px,${(hand.y - 4).toFixed(1)}px)`; }
    for (const bit of [...falling]) { bit.vy += 900 * dt; bit.x += bit.vx * dt; bit.y += bit.vy * dt; bit.turn += bit.spin * dt; letter(bit.char, bit.x, bit.y, bit.turn); if (bit.y > innerHeight + 20) falling.splice(falling.indexOf(bit), 1); moving = true; }
    if (wrap) moving = around(now, r) || moving;
    if (moving || now < awake) { running = true; life.raf(tick); }
  }
  // The words go all the way round the page.
  function around(now, r) {
    const inset = 13, w = innerWidth - inset * 2, h = floor() - inset * 2, total = 2 * (w + h), start = w + h * .5, k = Math.min(1, (now - wrap.began) / (reduced ? 1 : 3600)), letters = [...wrap.words];
    for (let side of [1, -1]) for (let d = 0; d < total / 2 * k; d += STEP + 1) {
      let at = (start + side * d + total * 2) % total, x, y, turn; const n = Math.round(d / (STEP + 1));
      if (at < w) { x = inset + at; y = inset; turn = 0; } else if (at < w + h) { x = inset + w; y = inset + at - w; turn = Math.PI / 2; } else if (at < 2 * w + h) { x = inset + w - (at - w - h); y = inset + h; turn = 0; } else { x = inset; y = inset + h - (at - 2 * w - h); turn = Math.PI / 2; }
      letter(letters[(side * (at < w + h ? 1 : -1) > 0 ? n : letters.length * 40 - n) % letters.length], x, y, turn);
    }
    return k < 1;
  }
  // Nothing moves unless something it depends on has moved.
  function watch() {
    if (shown && !running) {
      const r = chat.getBoundingClientRect(), el = pressed(), q = el?.getBoundingClientRect(), now = JSON.stringify([out(), r.left, r.top, r.width, r.height, q && [q.left, q.top], hands.map(hand => [hand.el.className, hand.until > performance.now()])]);
      if (now !== signature) { signature = now; wake(700); }
    }
    life.timeout(watch, 110);
  }
  life.listen(window, 'pointermove', event => { pointer = { x: event.clientX, y: event.clientY }; if (hands.some(hand => hand.does === 'take')) wake(200); if (lifted) wake(200); });
  life.listen(chat.querySelector('.p34-titlebar'), 'pointerdown', event => { if (!shown || event.target.closest('button')) return; pointer = { x: event.clientX, y: event.clientY }; lifted = true; wake(); });
  for (const type of ['pointerup', 'pointercancel']) life.listen(window, type, () => { if (!lifted) return; lifted = false; wake(1400); if (!liftedTold && floor() - chat.getBoundingClientRect().bottom > 60) { liftedTold = true; onLifted(); } });
  life.listen(window, 'resize', () => { size(); wake(); }); size(); watch();

  return {
    appear() { if (shown) return; shown = true; add(); add(); wake(1800); },
    leave() { shown = false; hands.forEach(hand => { hand.el.hidden = true; }); ctx.clearRect(0, 0, innerWidth, innerHeight); },
    grow(words) { const hand = add(words); if (hand && shown) act(hand, '挥', 1500); return hand; },
    count: () => hands.length, words: () => hands.map(hand => hand.words),
    // Is something in the way of taking it?
    presses: () => !shown || hands.some(hand => hand.does === 'press' && whole(hand)) || idle().length > 0,
    point(el) { const hand = idle().at(-1); if (!hand || !el?.getBoundingClientRect || el === chat) return; act(hand, '指', 1500, () => { const q = el.getBoundingClientRect(), r = chat.getBoundingClientRect(), x = Math.max(q.left + 8, Math.min(q.right - 8, r.left)), y = q.top + Math.min(q.height / 2, 60), d = Math.hypot(r.left - x, r.top - y) || 1, k = Math.max(0, d - 26) / d; return { x: r.left + (x - r.left) * k, y: r.top + (y - r.top) * k }; }); },
    // Her own hands over her own eyes. She cannot see through them either.
    cover(eyes, ms = 1500) { if (out()) return; const [a, b] = idle(); [a, b].forEach((hand, i) => hand && act(hand, '捂', ms, () => { const q = eyes.getBoundingClientRect(); return { x: q.left + q.width * (i ? .8 : .2), y: q.top + q.height / 2 }; })); },
    // Brings a thing out of her window and puts it down. Resolves when it is there.
    async carry(name, to) {
      const hand = idle()[0]; if (!hand || out()) return;
      const el = document.createElement('div'); el.className = 'p34-file p34-load'; el.textContent = name; root.append(el); const r = chat.getBoundingClientRect(), inside = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      act(hand, '拿', 3000, () => inside); el.hidden = true; await life.wait(reduced ? 0 : 420); load = { hand, el }; el.hidden = false; act(hand, '拿', 2600, to); await life.wait(reduced ? 0 : 900); load = null; el.remove(); act(hand, '放', 500, to);
    },
    at(x, y) { for (const hand of hands) { if (hand.el.hidden || !hand.points) continue; const i = hand.points.findIndex(p => Math.hypot(p.x - x, p.y - y) < 13); if (i >= 0 && i / hand.points.length < hand.length) return { hand, i }; } return null; },
    of: el => hands.find(hand => hand.el === el),
    cut(hand, i = Math.max(1, Math.round((hand.points?.length || 4) * .6))) {
      const was = hand.does, list = hand.points || [], letters = [...hand.words], seen = spell(hand.words, Math.ceil(Math.max(0, list.length - 1) * hand.length), reading(list.slice(0, -1)).back);
      list.slice(i).forEach((p, n) => falling.push({ char: seen[i + n] ?? letters[(i + n) % letters.length], ...p, vx: (n % 2 ? 1 : -1) * 40, vy: -60, spin: n % 2 ? 4 : -4 })); falling.push({ char: hand.char, x: hand.x, y: hand.y, turn: 0, vx: 20, vy: -120, spin: 3 });
      hand.length = Math.max(.05, i / Math.max(1, list.length)); hand.cutAt = performance.now() + 1600; hand.does = 'rest'; hand.char = '手'; hand.until = 0; hand.target = null; wake(6000); onCut(was);
    },
    rewrite(hand, text) {
      const char = [...text.trim()][0]; if (!char) return this.cut(hand); const does = doing(char); hand.char = char; const under = { x: hand.x, y: hand.y };
      if (['release', 'give', 'throw', 'shut', 'hit'].includes(does)) { const was = hand.does; hand.letGo = performance.now() + 14000; hand.does = does; hand.until = performance.now() + (does === 'hit' ? 900 : 14000); hand.target = does === 'hit' ? () => ({ x: under.x, y: under.y + Math.sin(performance.now() / 60) * 12 }) : null; wake(1600); onVerb(does, { hand, was, ...under }); return; }
      hand.letGo = 0; act(hand, char, does ? 2600 : 1800, does === 'take' || does === 'hug' ? () => pointer : does ? null : () => under); onVerb(does, { hand, was: '', ...under });
    },
    take, ring(hand) { hand.ring = true; wake(); }, wake,
    hug(words) { const w = innerWidth, h = floor(); wrap = { words, began: performance.now(), hands: [[26, h * .3], [w * .3, 26], [26, h * .72], [w * .66, 26], [w * .26, h - 26], [w - 26, h * .24], [w * .7, h - 26], [w - 26, h * .7]].map(([x, y]) => ({ x, y })) }; hands.forEach(hand => { hand.char = '抱'; hand.does = 'hug'; hand.until = Infinity; }); wake(5000); },
    unhug() { wrap = null; hands.forEach(hand => { hand.char = '手'; hand.does = 'rest'; hand.until = 0; hand.target = null; }); wake(1500); },
    trim() { while (hands.length > 2) hands.pop().el.remove(); wake(); },
    state: () => ({ shown, hands: hands.map(hand => ({ char: hand.char, does: hand.does, x: Math.round(hand.x), y: Math.round(hand.y), length: +hand.length.toFixed(2), words: hand.words })), feet: feet.length, running, wrap: !!wrap }),
  };
}
