import { SAY, SYSTEM } from './p34-desk-script.js?v=20261227-letter';
import { createDodge, distanceToRect } from './p34-desk-dodge.js?v=20261227-letter';

export function createEnough({ root, life, site, reduced, fx, shell, pool, onEnd }) {
  const layer = document.createElement('div'); layer.className = 'p34-enough'; layer.dataset.stage = 'lines';
  const text = document.createElement('div'); text.className = 'p34-enough-text'; layer.append(text); root.append(layer);
  let active = true, dodge, required = 60, hits = 0, nextLine = 10, finished = false;
  const changed = [];
  const alive = () => active && life.alive();
  function stop() {
    if (!active) return;
    active = false; dodge?.stop(); shell.hints.clear('exile'); layer.remove();
    changed.reverse().forEach(({ el, transform, visibility }) => { el.style.transform = transform; el.style.visibility = visibility; });
  }
  life.onCleanup(stop);
  function collapse() {
    layer.dataset.stage = 'collapse'; layer.style.display = 'none';
    const selector = site === 'home' ? '.entries .entry, .page-header, .side-note, .music-btn, .desk-piano, .page-holes, .desk-odd-object' : 'header, nav, h1, article, .desk-avatar, p';
    const elements = [...root.querySelectorAll('.p34-window'), ...[...document.querySelectorAll(selector)].filter(el => !root.contains(el) && el.getBoundingClientRect().width && el.getBoundingClientRect().height).slice(0, 40)];
    const falls = elements.map((el, index) => {
      changed.push({ el, transform: el.style.transform, visibility: el.style.visibility });
      return { el, base: el.style.transform, kick: (Math.random() - .5) * 240, spin: (Math.random() - .5) * 170, delay: index * .012 };
    });
    return new Promise(resolve => {
      const start = performance.now();
      function frame(now) {
        if (!alive()) return;
        const elapsed = (now - start) / 1000;
        falls.forEach(({ el, base, kick, spin, delay }) => {
          const t = Math.max(0, elapsed - delay);
          if (reduced) { if (t > 0) el.style.visibility = 'hidden'; }
          else el.style.transform = `${base} translate(${kick * t}px, ${1200 * t * t}px) rotate(${spin * t}deg)`;
        });
        if (elapsed < (reduced ? .6 : 1.6)) life.raf(frame);
        else { elements.forEach(el => { el.style.visibility = 'hidden'; }); resolve(); }
      }
      life.raf(frame);
    });
  }
  function burst() {
    if (!alive() || finished) return;
    finished = true; layer.dataset.stage = 'burst'; layer.classList.add('p34-enough-burst'); layer.replaceChildren();
    const final = document.createElement('div'); final.className = 'p34-enough-final'; final.textContent = SAY.enough.final; layer.append(final);
    for (let i = 0; i < 12; i++) {
      const fake = document.createElement('button'); fake.type = 'button'; fake.disabled = true; fake.className = 'p34-fake-back'; fake.textContent = SYSTEM.enough.fake;
      fake.style.left = `${7 + (i % 4) * 27}%`; fake.style.top = `${12 + Math.floor(i / 4) * 31}%`; fake.style.transform = `rotate(${(i % 3 - 1) * 9}deg)`; layer.append(fake);
    }
    fx.bass();
    life.timeout(() => {
      if (!alive()) return;
      layer.dataset.stage = 'black'; layer.classList.remove('p34-enough-burst'); layer.replaceChildren();
      life.timeout(() => { if (alive()) { document.title = SYSTEM.enough.title; onEnd(); } }, 400);
    }, 1200);
  }
  function backButton() {
    if (!alive() || finished) return;
    dodge?.stop(); shell.hints.clear('exile'); layer.dataset.stage = 'button'; layer.replaceChildren();
    const button = document.createElement('button'); button.type = 'button'; button.className = 'p34-enough-back'; button.textContent = SYSTEM.enough.back; layer.append(button);
    life.listen(window, 'pointermove', event => {
      if (layer.dataset.stage === 'button' && event.pointerType === 'mouse' && distanceToRect(event.clientX, event.clientY, button.getBoundingClientRect()) <= 24) burst();
    });
    life.listen(button, 'click', burst);
    button.focus();
  }
  function exile() {
    if (!alive()) return;
    layer.style.display = ''; layer.dataset.stage = 'exile'; text.textContent = ''; shell.setGoal('exile');
    shell.hints.arm('exile', { glow: () => [], f: [1, 2, 3], t: [Infinity, Infinity, Infinity], tip: SYSTEM.tips.exile });
    dodge = createDodge({ root, life, fx, reduced, mode: ['eyes', 'popups', 'shadow'], exile: true, emit(event) {
      if (event === 'hit' || event === 'caught') { hits++; required = Math.min(80, required + 2); shell.hints.fail('exile'); }
    } });
    function tick() {
      if (!alive() || layer.dataset.stage !== 'exile') return;
      const seconds = dodge.state().elapsed;
      if (seconds >= nextLine) {
        nextLine += 10; text.textContent = pool(SAY.enough.exile).join('');
        life.timeout(() => { if (alive() && layer.dataset.stage === 'exile') text.textContent = ''; }, 2500);
      }
      if (seconds >= required) backButton(); else life.raf(tick);
    }
    life.raf(tick);
  }
  async function start() {
    for (const line of SAY.enough.lines) {
      if (!alive()) return;
      text.textContent = line; fx.bass(); await life.wait(1600);
    }
    if (!alive()) return;
    await collapse(); exile();
  }
  void start();
  return { stop, dodge: () => dodge, state: () => ({ stage: layer.dataset.stage, hits, required, dodge: dodge?.state() }) };
}
