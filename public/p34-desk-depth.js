import { SAY, SYSTEM } from './p34-desk-script.js?v=20261227-lift';
import { createDodge } from './p34-desk-dodge.js?v=20261227-lift';
import { hostPage } from './p34-desk-backstage.js?v=20261227-lift';

export function createGlass({ root, life, reduced, fx, shell, speak, pool, onFinish }) {
  let active = true, stage = 'slam', dodge, closed = 0, caught = 0, nextLine = 12;
  const alive = () => active && life.alive();
  function stop() {
    if (!active) return;
    active = false; dodge?.stop(); shell.hints.clear('glass'); root.classList.remove('p34-glass-active', 'p34-glass-clear');
  }
  async function finish() {
    if (!alive() || stage !== 'fight') return;
    stage = 'transparent'; root.classList.add('p34-glass-clear');
    await life.wait(reduced ? 0 : 600); if (!alive()) return;
    dodge.stop(); root.classList.remove('p34-glass-active', 'p34-glass-clear'); shell.hints.clear('glass');
    stage = 'ending'; await speak(SAY.glass.end); if (alive()) onFinish();
  }
  async function start() {
    fx.tone(70, .22, 'square'); await speak(SAY.glass.slam); await speak(SAY.glass.start);
    if (!alive()) return;
    stage = 'fight'; root.classList.add('p34-glass-active'); shell.setGoal('glass', '0/20');
    dodge = createDodge({ root, life, fx, reduced, mode: ['popups', 'shadow'], emit(event) {
      if (stage !== 'fight') return;
      if (event === 'closed') { closed++; shell.setGoal('glass', `${closed}/20`); if (closed >= 20) void finish(); }
      if (event === 'caught') { caught++; shell.hints.fail('glass'); void speak(pool(SAY.glass.caught)); dodge.spawn(3); }
    } });
    shell.hints.arm('glass', { glow: () => root.querySelectorAll('.p34-dodge-popup'), line: SAY.glass.hint, tip: SYSTEM.tips.glass });
    function tick() {
      if (!alive() || stage !== 'fight') return;
      const elapsed = dodge.state().elapsed;
      if (elapsed >= nextLine) { nextLine += 12; void speak(pool(SAY.glass.during)); }
      if (elapsed >= 75) void finish(); else life.raf(tick);
    }
    life.raf(tick);
  }
  function use(item, x, y) {
    if (stage !== 'fight') return '';
    if (item === 'amber') { dodge.still(6); return 'popupAmber'; }
    if (item === 'ring' && dodge.closeNear(x, y, 260, 3)) return 'popupRing';
    if (item === 'eraser' && dodge.closeNear(x, y, 100, 1)) return 'popupEraser';
    return '';
  }
  life.onCleanup(stop); void start();
  return { stop, use, dodge: () => dodge, state: () => ({ stage, closed, caught, dodge: dodge?.state() }) };
}

export function createUnderside({ root, life, site, reduced, fx, shell, speak, pool, onFinish }) {
  const host = hostPage(site), oldTransform = host?.style.transform || '', oldFilter = host?.style.filter || '';
  const veil = document.createElement('div'); veil.className = 'p34-water-veil'; root.append(veil); veil.hidden = true;
  let active = true, stage = 'fall', dodge, lastInk = -Infinity, finishing = false, restored = false, appliedFilter = '';
  const alive = () => active && life.alive();
  function restore() {
    if (restored) return;
    restored = true;
    if (host) {
      host.style.transform = oldTransform;
      if (life.alive() || (appliedFilter && host.style.filter === appliedFilter)) host.style.filter = oldFilter;
    }
    root.classList.remove('p34-underwater-active'); veil.remove(); dodge?.stop(); shell.hints.clear('underside');
  }
  function stop() { if (!active) return; active = false; restore(); }
  async function finish() {
    if (!alive() || finishing) return;
    finishing = true; stage = 'ending'; dodge?.stop(); shell.hints.clear('underside'); await speak(SAY.underside.end);
    if (!alive()) return;
    restore(); onFinish();
  }
  async function start() {
    await speak(SAY.underside.fall); if (!alive()) return;
    stage = 'flip';
    if (host) {
      if (!reduced) host.style.transform = 'rotate(180deg)';
      host.style.filter = 'invert(1) hue-rotate(180deg) grayscale(.3)'; appliedFilter = host.style.filter;
    }
    root.classList.add('p34-underwater-active'); veil.hidden = false; await speak(SAY.underside.intro);
    if (!alive()) return;
    stage = 'swim'; shell.setGoal('underside', '0/6');
    dodge = createDodge({ root, life, fx, reduced, mode: ['bubbles', 'ink'], emit(event, index) {
      if (event === 'bubble') {
        shell.setGoal('underside', `${index + 1}/6`); void speak(SAY.underside.bubbles[index]);
        if (index === 5) void finish();
      }
      if (event === 'ink' && performance.now() - lastInk >= 8000) { lastInk = performance.now(); void speak(pool(SAY.underside.ink)); }
    } });
    shell.hints.arm('underside', { glow: () => [dodge.hintElement()], line: SAY.underside.hint, tip: SYSTEM.tips.underside, f: [Infinity, Infinity, Infinity] });
  }
  function use(item) {
    if (stage !== 'swim' || finishing) return '';
    if (item === 'eraser') { dodge.wipe(); return 'inkEraser'; }
    if (item === 'lamp') { dodge.pull(14); return 'waterLamp'; }
    return '';
  }
  life.onCleanup(stop); void start();
  return { stop, use, dodge: () => dodge, state: () => ({ stage, dodge: dodge?.state() }) };
}
