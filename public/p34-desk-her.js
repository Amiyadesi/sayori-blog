import { SAY } from './p34-desk-script.js?v=20261227-lift';

const FACES = ['sulk', 'caught', 'soft', 'mad'];

// She hangs on the top edge of the chat window. Nobody sees her before .drafts/ is open.
export function createHer({ chat, life, reduced, speak, pool }) {
  const box = document.createElement('div'); box.className = 'p34-her-peek'; box.hidden = true;
  let shown = false, near = false, back = 0, poked = 0, mood = 'caught', image;

  function appear() {
    if (shown) return;
    shown = true;
    image = new Image(); image.alt = ''; image.draggable = false;
    for (const face of FACES) new Image().src = `/assets/p34/her-${face}.webp`;
    box.append(image); chat.append(box); draw();
    image.decode().catch(() => {}).then(() => { if (!life.alive()) return; box.hidden = false; void box.offsetWidth; box.classList.add('p34-her-up'); });
  }
  function draw() { if (image) image.src = `/assets/p34/her-${near ? 'caught' : mood}.webp`; }
  function setMood(value) { mood = value; draw(); }
  // The closer and quicker the pointer, the faster she is gone. Hold still and she comes back to look.
  function duck() {
    if (!shown) return;
    const turn = ++back; box.classList.add('p34-her-down');
    life.timeout(() => { if (turn === back) { box.classList.remove('p34-her-down'); draw(); if (near) life.timeout(() => { near = false; draw(); }, 1400); } }, reduced ? 700 : 1300);
  }
  life.listen(window, 'pointermove', event => {
    if (!shown || event.buttons) return;
    const r = box.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) return;
    near = true; duck();
  });
  life.listen(box, 'pointerdown', event => {
    event.stopPropagation(); near = true; duck();
    if (performance.now() - poked > 5000) { poked = performance.now(); void speak(pool(SAY.her.poke)); }
  });
  function touch(item) {
    if (item !== 'glass' || !image) return;
    image.classList.add('p34-her-lines'); life.timeout(() => image.classList.remove('p34-her-lines'), 2600);
  }
  return { appear, mood: setMood, touch, leave: () => box.classList.add('p34-her-gone'), state: () => ({ shown, mood, down: box.classList.contains('p34-her-down') }) };
}
