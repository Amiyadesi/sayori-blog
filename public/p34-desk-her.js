import { SAY } from './p34-desk-script.js?v=20261228-body';

// She is the chat window. Two boxes in its title bar look at whatever happens, so whatever covers them blinds her.
export function createHer({ chat, life, reduced, speak, pool, onDark, onLight, onShy }) {
  const eyes = document.createElement('span'); eyes.className = 'p34-her-eyes'; eyes.setAttribute('aria-hidden', 'true'); eyes.innerHTML = '<i><b></b></i><i><b></b></i>';
  chat.querySelector('.p34-titlebar').prepend(eyes); chat.dataset.mood = 'asleep';
  let shown = false, mood = 'caught', poked = -Infinity, pointer = null, target = null, targetUntil = 0, seeing = true, darkSince = 0, told = false, shy = 0;

  function appear() { if (shown) return; shown = true; draw(); blink(); }
  function draw() { chat.dataset.mood = !shown ? 'asleep' : shy > performance.now() ? 'shy' : mood; }
  function setMood(value) { mood = value; draw(); }
  // Something the player touched is more interesting than the pointer.
  function look(at, ms = 1600) { target = at; targetUntil = performance.now() + ms; }
  function gaze() {
    if (target && performance.now() < targetUntil) {
      if (typeof target.x === 'number') return target;
      const r = target.isConnected && target.getBoundingClientRect(); if (r && r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return pointer;
  }
  function sees() {
    if (!chat.isConnected || chat.hidden || chat.matches('.p34-iced')) return false;
    if (!shown) return true;
    if (getComputedStyle(eyes).visibility === 'hidden') return false;
    const r = eyes.getBoundingClientRect();
    if (!r.width || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return false;
    // One open eye is enough.
    return [.22, .78].some(k => { const el = document.elementFromPoint(r.left + r.width * k, r.top + r.height / 2); return !el || chat.contains(el) && !el.closest('.p34-strip'); });
  }
  function blink() {
    life.timeout(() => { eyes.classList.add('p34-blink'); life.timeout(() => eyes.classList.remove('p34-blink'), 130); blink(); }, 2600 + Math.random() * 3600);
  }
  life.listen(window, 'pointermove', event => {
    pointer = { x: event.clientX, y: event.clientY };
    if (!shown || event.buttons) return;
    const r = eyes.getBoundingClientRect();
    if (Math.hypot(pointer.x - r.left - r.width / 2, pointer.y - r.top - r.height / 2) < 30 && performance.now() > shy) { shy = performance.now() + 900; draw(); life.timeout(draw, 950); onShy(); }
  });
  life.listen(eyes, 'click', event => {
    if (!shown) return;
    event.stopPropagation(); shy = performance.now() + 1200; draw(); life.timeout(draw, 1250);
    if (performance.now() - poked > 5000) { const first = poked === -Infinity; poked = performance.now(); void speak(first ? SAY.her.show : pool(SAY.her.poke)); }
  });
  function tick() {
    if (shown && !document.hidden) {
      const at = gaze(), r = eyes.getBoundingClientRect();
      if (at && r.width) {
        const dx = at.x - r.left - r.width / 2, dy = at.y - r.top - r.height / 2, d = Math.max(60, Math.hypot(dx, dy));
        eyes.style.setProperty('--look-x', `${(dx / d * 3.2).toFixed(1)}px`); eyes.style.setProperty('--look-y', `${(dy / d * 2.6).toFixed(1)}px`);
      }
      const now = performance.now(), open = sees();
      if (open !== seeing) { seeing = open; if (open) { if (told || now - darkSince > 1200) onLight(told); told = false; } else darkSince = now; }
      if (!open && !told && now - darkSince > 3500 && chat.isConnected && !chat.matches('.p34-iced')) { told = true; onDark(); }
    }
    life.timeout(tick, reduced ? 220 : 90);
  }
  tick();
  return {
    appear, mood: setMood, look, sees, eyes,
    leave: () => { shown = false; draw(); },
    describe: () => [`  mood: ${mood};`, `  sees: ${sees()};`, `  looking-at: ${target && target !== chat && performance.now() < targetUntil && target.textContent ? JSON.stringify([...target.textContent.trim()].slice(0, 14).join('')) : 'you'};`],
    state: () => ({ shown, mood, sees: sees(), told }),
  };
}
