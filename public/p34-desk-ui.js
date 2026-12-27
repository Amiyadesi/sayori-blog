export function createUI({ root, life, site, reduced, replyLabels, onGlyph, onClose, onChip, onDiscovery, onHintFailure, onWindowClose }) {
  let z = 10;
  function focus(box) { if (box?.isConnected) box.style.zIndex = String(++z); }
  function windowBox(id, title, extra = '') {
    const box = document.createElement('section');
    box.id = id; box.className = `p34-window ${extra}`; box.dataset.title = title;
    box.style.zIndex = String(++z);
    box.innerHTML = '<header class="p34-titlebar"><span></span><button type="button" aria-label="关闭">×</button></header><div class="p34-content"></div>';
    box.querySelector('.p34-titlebar span').textContent = title;
    root.append(box);
    const bar = box.querySelector('header');
    bar.tabIndex = 0; bar.setAttribute('aria-label', `${title}，方向键移动窗口`);
    function outside(rect) {
      return rect.right < rect.width / 2 || rect.left > innerWidth - rect.width / 2 || rect.bottom < rect.height / 2 || rect.top > innerHeight - rect.height / 2;
    }
    function snap() {
      const rect = box.getBoundingClientRect();
      box.style.left = `${Math.max(0, Math.min(innerWidth - box.offsetWidth, rect.left))}px`;
      box.style.top = `${Math.max(0, Math.min(innerHeight - box.offsetHeight - 42, rect.top))}px`;
      box.style.right = 'auto'; box.style.bottom = 'auto';
    }
    life.listen(box, 'pointerdown', () => focus(box));
    life.listen(bar, 'pointerdown', event => {
      if (event.target.closest('button') || (innerWidth <= 640 && id === 'p34-chat')) return;
      const r = box.getBoundingClientRect(), dx = event.clientX - r.left, dy = event.clientY - r.top;
      bar.setPointerCapture(event.pointerId);
      const move = e => {
        box.style.left = `${e.clientX - dx}px`;
        box.style.top = `${e.clientY - dy}px`;
        box.style.right = 'auto'; box.style.bottom = 'auto';
      };
      bar.addEventListener('pointermove', move, { signal: life.signal });
      bar.addEventListener('pointerup', () => {
        bar.removeEventListener('pointermove', move);
        const current = box.getBoundingClientRect();
        if (outside(current)) onDiscovery('dragOff');
        snap();
      }, { once: true, signal: life.signal });
    });
    life.listen(bar, 'keydown', event => {
      if (event.target !== bar) return;
      const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (directions[event.key]) {
        event.preventDefault(); event.stopPropagation();
        const rect = box.getBoundingClientRect(), [x, y] = directions[event.key], step = event.shiftKey ? 60 : 20;
        box.style.left = `${rect.left + x * step}px`; box.style.top = `${rect.top + y * step}px`; box.style.right = 'auto'; box.style.bottom = 'auto';
        if (outside(box.getBoundingClientRect())) onDiscovery('dragOff');
      } else if (event.key === 'Enter') { event.preventDefault(); snap(); bar.click(); }
    });
    life.listen(bar, 'blur', () => { if (outside(box.getBoundingClientRect())) snap(); });
    const close = box.querySelector('header button');
    life.listen(close, 'click', () => { if (id === 'p34-chat') onClose(); else { box.remove(); onWindowClose(id); } });
    return box;
  }
  const chat = windowBox('p34-chat', '聊天');
  const body = chat.querySelector('.p34-content');
  body.innerHTML = '<div class="p34-log" role="log" aria-live="polite"></div><div class="p34-reply"></div><div class="p34-chips"></div>';
  const log = body.querySelector('.p34-log'), reply = body.querySelector('.p34-reply'), chips = body.querySelector('.p34-chips'), title = chat.querySelector('header span');
  log.tabIndex = 0;
  life.listen(log, 'selectstart', event => { event.preventDefault(); onDiscovery('select'); });
  let selectionStart;
  life.listen(log, 'pointerdown', event => {
    const bubble = event.target.closest('.p34-bubble');
    if (bubble?.querySelector('.p34-glyph') && !event.target.closest('button')) onHintFailure('pull');
    if (event.pointerType === 'mouse' && bubble && !event.target.closest('button')) selectionStart = [event.clientX, event.clientY];
  });
  life.listen(log, 'pointermove', event => {
    if (selectionStart && event.buttons && Math.hypot(event.clientX - selectionStart[0], event.clientY - selectionStart[1]) > 6) { onDiscovery('select'); selectionStart = null; }
  });
  life.listen(window, 'pointerup', () => { selectionStart = null; });
  life.listen(log, 'keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') { event.preventDefault(); onDiscovery('select'); }
  });
  let titleClicks = [];
  life.listen(chat.querySelector('header'), 'click', event => {
    if (event.target.closest('button')) return;
    const now = performance.now(); titleClicks = titleClicks.filter(time => now - time < 3000); titleClicks.push(now);
    if (titleClicks.length >= 5) onDiscovery('chatTitle');
  });
  function scroll() { log.scrollTop = log.scrollHeight; }
  function message(text, who = 'her') {
    const bubble = document.createElement('div'); bubble.className = `p34-bubble p34-${who}`;
    const parts = String(text).split('{不:no}');
    bubble.append(document.createTextNode(parts[0]));
    if (parts.length > 1) {
      const glyph = document.createElement('button'); glyph.type = 'button'; glyph.className = 'p34-glyph'; glyph.textContent = '不'; glyph.setAttribute('aria-label', '拖走不');
      bubble.append(glyph, document.createTextNode(parts[1]));
      let start;
      life.listen(glyph, 'pointerdown', event => { start = [event.clientX, event.clientY]; glyph.setPointerCapture(event.pointerId); });
      life.listen(glyph, 'pointerup', event => {
        const rect = bubble.getBoundingClientRect();
        if (start && Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 12 &&
            (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) onGlyph(glyph, bubble);
        else onHintFailure('pull');
        start = null;
      });
      life.listen(glyph, 'click', event => { if (event.detail === 0) onGlyph(glyph, bubble); });
    }
    log.append(bubble); scroll(); return bubble;
  }
  function setChips(items = []) {
    chips.replaceChildren();
    for (const item of items) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = item.text;
      life.listen(button, 'click', () => onChip(item.id, button)); chips.append(button);
    }
    if (items.length) scroll();
  }
  function setReply(tokens, onSubmit, onFailure, template = '') {
    reply.replaceChildren();
    if (!tokens?.length) return;
    const slot = document.createElement('div'); slot.className = 'p34-reply-slot'; slot.textContent = replyLabels.slot; slot.tabIndex = 0; slot.setAttribute('role', 'button');
    const send = document.createElement('button'); send.type = 'button'; send.className = 'p34-action'; send.textContent = replyLabels.send; send.disabled = true;
    const tray = document.createElement('div'); tray.className = 'p34-token-tray';
    const row = document.createElement('div'); row.className = 'p34-reply-row'; row.append(slot, send);
    if (template) { const label = document.createElement('div'); label.className = 'p34-reply-template'; label.textContent = template; reply.append(label); }
    reply.append(row, tray);
    let selected, slotStart, slotGhost, slotDragged = false;
    function place(token) { selected = token; slot.textContent = token.text; send.disabled = false; }
    function clear() { selected = null; slot.textContent = replyLabels.slot; send.disabled = true; }
    life.listen(slot, 'pointerdown', event => { if (selected) { slotStart = [event.clientX, event.clientY]; slotDragged = false; slot.setPointerCapture(event.pointerId); } });
    life.listen(slot, 'pointermove', event => {
      if (!slotStart || !event.buttons || Math.hypot(event.clientX - slotStart[0], event.clientY - slotStart[1]) <= 8) return;
      slotDragged = true;
      if (!slotGhost) { slotGhost = document.createElement('span'); slotGhost.className = 'p34-token p34-token-ghost'; slotGhost.textContent = selected.text; root.append(slotGhost); }
      slotGhost.style.left = `${event.clientX + 8}px`; slotGhost.style.top = `${event.clientY + 8}px`;
    });
    life.listen(slot, 'pointerup', event => {
      if (slotDragged) {
        const rect = slot.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) clear();
      }
      slotGhost?.remove(); slotGhost = null; slotStart = null;
    });
    life.listen(slot, 'pointercancel', () => { slotGhost?.remove(); slotGhost = null; slotStart = null; slotDragged = false; });
    life.listen(slot, 'click', () => { if (!slotDragged) clear(); slotDragged = false; });
    life.listen(slot, 'keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); clear(); } });
    life.listen(send, 'click', () => {
      if (!selected) return onFailure();
      const token = selected; clear();
      message(token.text, 'player'); onSubmit(token.id);
    });
    life.listen(row, 'pointerdown', event => {
      const rect = send.getBoundingClientRect();
      if (send.disabled && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom) onFailure();
    }, { capture: true });
    for (const token of tokens) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'p34-token'; button.textContent = token.text; button.dataset.token = token.id; tray.append(button);
      let start, ghost, dragged = false;
      life.listen(button, 'pointerdown', event => {
        start = [event.clientX, event.clientY]; dragged = false; button.setPointerCapture(event.pointerId);
      });
      life.listen(button, 'pointermove', event => {
        if (!start || !event.buttons) return;
        if (Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 8) {
          dragged = true;
          if (!ghost) { ghost = button.cloneNode(true); ghost.classList.add('p34-token-ghost'); root.append(ghost); }
          ghost.style.left = `${event.clientX + 8}px`; ghost.style.top = `${event.clientY + 8}px`;
        }
      });
      life.listen(button, 'pointerup', event => {
        if (dragged) {
          const rect = slot.getBoundingClientRect();
          if (event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom) place(token);
          else onFailure();
        }
        ghost?.remove(); ghost = null; start = null;
      });
      life.listen(button, 'pointercancel', () => { ghost?.remove(); ghost = null; start = null; });
      life.listen(button, 'click', () => { if (!dragged) place(token); dragged = false; });
    }
    scroll();
  }
  // A click on the chat, or something the player does, lets her get to the point.
  let rush = false, wake = () => {};
  function hurry() { rush = true; wake(); }
  function calm() { rush = false; }
  function pause(ms) { return rush ? life.wait(Math.min(ms, 90)) : Promise.race([life.wait(ms), new Promise(resolve => { wake = resolve; })]); }
  life.listen(body, 'click', event => { if (!event.target.closest('button, .p34-reply')) hurry(); });
  async function say(lines, afterLine = () => {}) {
    for (const entry of Array.isArray(lines) ? lines : [lines]) {
      if (!life.alive()) return;
      if (entry?.pause) { await pause(entry.pause); continue; }
      const text = typeof entry === 'string' ? entry : entry?.say || entry?.[site];
      if (!text) continue;
      title.textContent = '对方正在输入…';
      await pause(Math.max(420, Math.min(1600, 260 + 42 * text.length)));
      if (!life.alive()) return;
      title.textContent = '聊天';
      const bubble = message(text); afterLine(entry, bubble);
      if (entry?.retract) life.timeout(() => { bubble.textContent = '她撤回了一条消息'; bubble.classList.add('p34-retracted'); }, entry.retract);
      if (entry?.edit) life.timeout(() => { bubble.textContent = `${entry.edit}（已编辑）`; }, entry.after || 900);
      await pause(280);
    }
  }
  return { windowBox, focus, chat, log, chips, reply, message, setChips, setReply, say, hurry, calm };
}
