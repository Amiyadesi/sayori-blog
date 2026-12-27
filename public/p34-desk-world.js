import { FILES, SYSTEM } from './p34-desk-script.js?v=20261228-body';

// Everything on the desk by name, for the terminal and the keepsakes. A thing is whatever can be seen right now.
const PIDS = { 'p34-chat': 1, 'p34-maint': 1702, 'p34-game': 1704 };
const SHOWN = ['width', 'height', 'left', 'top', 'z-index', 'rotate', 'opacity', 'background-color', 'color'];

export function createWorld({ root, life, site, host, files, day, touch, her, shelf, hooks }) {
  const pids = new Map(); let next = 1800;
  const pid = el => { if (PIDS[el.id]) return PIDS[el.id]; if (!pids.has(el)) pids.set(el, next++); return pids.get(el); };
  const clean = text => text.trim().replace(/\s+/g, ' ');
  const thing = (el, kind, name, names, more = {}) => ({ id: el.id || name, el, kind, name, names: [name, ...names].filter(Boolean).map(text => clean(text).toLowerCase()), ...more });

  function all() {
    const list = [];
    for (const el of root.querySelectorAll('.p34-window')) {
      if (el.hidden) continue; const node = hooks.nodeOf(el);
      list.push(thing(el, 'window', el.id === 'p34-chat' ? 'her.chat' : el.dataset.title.replace(/ — .*/, ''), [el.dataset.title, el.id.replace('p34-', ''), ...(el.id === 'p34-chat' ? ['her', 'chat', '聊天', '她'] : []), ...(node ? [node.name] : [])], { pid: pid(el), node }));
    }
    const veil = root.querySelector('.p34-amber-veil'); if (veil) list.push(thing(veil, 'window', 'amber.lock', ['amber'], { pid: 1703 }));
    for (const el of root.querySelectorAll('.p34-dodge-popup')) { const id = Number(/pid (\d+)/.exec(el.textContent)?.[1]); list.push(thing(el, 'window', 'popup', [String(id)], { pid: id })); }
    const runner = root.querySelector('.p34-runner'); if (runner) list.push(thing(runner, 'mover', runner.textContent, ['runner'], { pid: 1704 }));
    [...root.querySelectorAll('.p34-hand')].filter(el => !el.hidden).forEach((el, i) => list.push(thing(el, 'keepsake', i ? `hand-${i + 1}` : 'hand', [el.textContent, i ? '' : '手'])));
    const door = root.querySelector('.p34-door'); if (door) list.push(thing(door, 'mover', 'door', ['门']));
    const mail = root.querySelector('.p34-mail'); if (mail) list.push(thing(mail, 'page', 'letter', ['mail', '信']));
    if (host) list.push(thing(host, 'page', 'page.render', ['page', '页面', '主页'], { pid: 17 }));
    for (const [name, selector, ...names] of site === 'home'
      ? [['date', '.date-main', '日期'], ['title', '.page-title .title-text', '标题', '名字'], ['music', '.music-btn', '音乐'], ['note', '.sticky-note', '便签'], ['tape', '.tape-1', '胶带'], ['hairclip', '.hairclip', '发夹']]
      : [['date', 'time', '日期'], ['title', 'h1', '标题'], ['avatar', '.desk-avatar', '头像'], ['hairclip', '.hairclip', '发夹']]) {
      const el = [...document.querySelectorAll(selector)].find(item => !root.contains(item)); if (el) list.push(thing(el, 'page', name, [...names, el.textContent.slice(0, 30)]));
    }
    for (const el of document.querySelectorAll(site === 'home' ? '.entries .entry, .side-note' : '.desk-nav a, .desk-quick-links a, article h2 a')) if (!root.contains(el) && el.getClientRects().length) list.push(thing(el, 'page', clean((el.querySelector('.entry-title, .side-note-content') || el).textContent).slice(0, 24), []));
    const said = [...root.querySelectorAll('.p34-bubble.p34-her')].slice(-6).reverse(); said.forEach((el, i) => list.push(thing(el, 'message', i ? `msg-${i + 1}` : 'last', [el.textContent.slice(0, 40)])));
    for (const el of root.querySelectorAll('.p34-keep:not(.p34-keep-empty)')) list.push(thing(el, 'keepsake', el.dataset.keep, [SYSTEM.keep[el.dataset.keep]]));
    return list;
  }
  function find(query) {
    const value = clean(String(query)).toLowerCase().replace(/^%|\/$/g, ''); if (!value) return null; const list = all();
    const byPid = /^\d+$/.test(value) && list.find(item => item.pid === Number(value)); if (byPid) return byPid;
    return list.find(item => item.names.includes(value) || item.names.includes(`${value}/`)) || list.find(item => item.kind !== 'message' && item.names.some(name => name.length > 2 && value.length > 2 && name.startsWith(value))) || null;
  }
  function describe(item) {
    const { el } = item, s = getComputedStyle(el), tag = `${el.localName}${el.id ? `#${el.id}` : ''}${[...el.classList].slice(0, 2).map(name => `.${name}`).join('')}`;
    const states = ['iced', 'taped', 'floating', 'rolled', 'lit'].filter(name => el.classList.contains(`p34-${name}`));
    return [`${tag} {`, ...SHOWN.filter(name => !['none', 'auto', '1', 'rgba(0, 0, 0, 0)'].includes(s.getPropertyValue(name))).map(name => `  ${name}: ${s.getPropertyValue(name)};`), ...(states.length ? [`  /* ${states.join(', ')} */`] : []), ...(el.id === 'p34-chat' ? her.describe() : []), '}'];
  }
  function style(item, prop, value) {
    if (!/^(--)?[a-z-]+$/.test(prop) || !value) return `style: ${prop || '?'}: not a property`;
    if (/url\(|image-set|@|[;{}<>]/i.test(value) || !CSS.supports(prop, value)) return `style: ${value}: not a value for ${prop}`;
    touch.keepLook(item.el); item.el.style.setProperty(prop, value); item.el.dispatchEvent(new CustomEvent('p34:sized', { bubbles: true }));
    hooks.changed('style', item); return '';
  }
  return {
    files, day, cwd: { get: hooks.getCwd, set: hooks.setCwd },
    things: { all, find, describe, style }, act: hooks.act, locked: hooks.locked, say: hooks.say, discover: hooks.discover, still: hooks.still, chimes: hooks.chimes, owned: hooks.owned,
    // Whoever breaks the letter into rows of nine reads it, wherever the rows are.
    print(lines) { if (lines.map(line => [...String(line)][0] || '').join('').includes(FILES.letterFor)) hooks.readAloud(); },
  };
}
