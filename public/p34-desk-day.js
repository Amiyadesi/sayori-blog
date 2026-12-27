// The desk has one date. The page, the posts, the terminal and the letter all read it from here.
const JUNE = [6, 17];
const two = n => String(n).padStart(2, '0');
const week = '日一二三四五六';

export function parseDay(text, today = new Date()) {
  const value = text.trim().replace(/[年月]/g, '-').replace(/日$/, '');
  const m = /^(?:(\d{4})[-/. ]?)?(\d{1,2})[-/. ](\d{1,2})$/.exec(value) || /^(\d{4})?(\d{2})(\d{2})$/.exec(value);
  if (!m) return null;
  const year = Number(m[1] || today.getFullYear()), date = new Date(year, m[2] - 1, Number(m[3]), 12);
  return date.getMonth() === m[2] - 1 && date.getDate() === Number(m[3]) && year >= 1970 && year <= 2999 ? date : null;
}

export function createDay({ root, life, site, fx, onChange }) {
  const doc = document.documentElement, clock = () => root.querySelector('.p34-clock');
  let picked = null, el = null, own = [], shown = '';
  const holds = new Set(), watchers = new Set();
  const june = date => date.getMonth() + 1 === JUNE[0] && date.getDate() === JUNE[1];
  const then = () => holds.size > 0 || !!picked && june(picked);
  const now = () => holds.size ? new Date(new Date().getFullYear(), JUNE[0] - 1, JUNE[1], 12) : picked || new Date();
  const moving = () => holds.size > 0 || !!picked;
  const text = date => el?.matches('time') ? `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}` : el && el !== clock() ? `${two(date.getMonth() + 1)} / ${two(date.getDate())} · 星期${week[date.getDay()]}` : `${two(date.getMonth() + 1)}/${two(date.getDate())}`;

  const visible = node => {
    const r = node.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    return r.width && r.top >= 0 && r.bottom < innerHeight - 50 && ![...root.querySelectorAll('.p34-window')].some(win => { const w = win.getBoundingClientRect(); return !win.hidden && x > w.left && x < w.right && y > w.top && y < w.bottom; });
  };
  function give() { if (el && el !== clock()) el.replaceChildren(...own); if (el === clock()) el?.classList.remove('p34-clock-shown'); el = null; }
  // The date the visitor can actually see, or the clock in the taskbar.
  function pick() {
    const dates = [...document.querySelectorAll(site === 'home' ? '.date-main' : 'time')].filter(node => !root.contains(node));
    if (el && el !== clock() && visible(el)) return el;
    give(); el = dates.find(visible) || clock(); own = [...el.childNodes]; shown = '';
    if (el === clock()) el.classList.add('p34-clock-shown');
    render(); return el;
  }
  function render() {
    const date = now(), moved = moving(), past = then();
    doc.toggleAttribute('data-p34-then', past); doc.toggleAttribute('data-p34-day', moved);
    const stamp = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
    // What had not been written yet on that day is not there.
    for (const row of document.querySelectorAll('.post-row')) {
      const time = row.querySelector('time'); if (!time || row.contains(el)) continue;
      row.classList.toggle('p34-not-yet', moved && (time.dateTime || time.textContent).trim().slice(0, 10) > stamp);
    }
    if (!el) return;
    const next = moved || el === clock() ? text(date) : '';
    if (next === shown) return;
    shown = next; if (next) el.textContent = next; else el.replaceChildren(...own);
  }
  let last = false;
  function changed(why) {
    if (!el && (picked || holds.size)) pick(); else render();
    const past = then(); if (past !== last) { last = past; fx.tone(past ? 294 : 196, .12, 'sine'); }
    watchers.forEach(fn => fn(why)); if (why !== 'hold') onChange(why, now());
  }
  life.onCleanup(() => { give(); doc.removeAttribute('data-p34-then'); doc.removeAttribute('data-p34-day'); document.querySelectorAll('.p34-not-yet').forEach(row => row.classList.remove('p34-not-yet')); });
  return {
    // Her clock has stopped on 06/17. It moves only when somebody sets the date.
    clock: () => { const date = moving() || el === clock() ? now() : new Date(2026, JUNE[0] - 1, JUNE[1]); return `${two(date.getMonth() + 1)}/${two(date.getDate())}`; },
    iso: () => { const date = now(); return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`; },
    pick, render, then, now, watch(fn) { watchers.add(fn); return () => watchers.delete(fn); },
    text: () => { const date = now(); return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} 星期${week[date.getDay()]}`; },
    set(value) { const date = value instanceof Date ? value : parseDay(value); if (!date) return false; picked = date.toDateString() === new Date().toDateString() ? null : date; changed(picked ? 'set' : 'reset'); return true; },
    reset() { if (!picked) return; picked = null; changed('reset'); },
    step(days) { const date = new Date(now()); date.setDate(date.getDate() + days); this.set(date); },
    hold(key, on) { if (holds.has(key) === on) return; on ? holds.add(key) : holds.delete(key); changed('hold'); },
    state: () => ({ picked: picked && picked.toISOString().slice(0, 10), holds: [...holds], then: then() }),
  };
}
