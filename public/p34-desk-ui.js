export function createUI({ root, life, site, reduced, onGlyph, onSend, onClose, onChip }) {
  let z = 10;
  function windowBox(id, title, extra = '') {
    const box = document.createElement('section');
    box.id = id; box.className = `p34-window ${extra}`;
    box.style.zIndex = String(++z);
    box.innerHTML = '<header class="p34-titlebar"><span></span><button type="button" aria-label="关闭">×</button></header><div class="p34-content"></div>';
    box.querySelector('.p34-titlebar span').textContent = title;
    root.append(box);
    const bar = box.querySelector('header');
    life.listen(box, 'pointerdown', () => { box.style.zIndex = String(++z); });
    life.listen(bar, 'pointerdown', event => {
      if (event.target.closest('button') || (innerWidth <= 640 && id === 'p34-chat')) return;
      const r = box.getBoundingClientRect(), dx = event.clientX - r.left, dy = event.clientY - r.top;
      bar.setPointerCapture(event.pointerId);
      const move = e => {
        box.style.left = `${Math.max(0, Math.min(innerWidth - box.offsetWidth, e.clientX - dx))}px`;
        box.style.top = `${Math.max(0, Math.min(innerHeight - box.offsetHeight, e.clientY - dy))}px`;
        box.style.right = 'auto'; box.style.bottom = 'auto';
      };
      bar.addEventListener('pointermove', move, { signal: life.signal });
      bar.addEventListener('pointerup', () => bar.removeEventListener('pointermove', move), { once: true, signal: life.signal });
    });
    const close = box.querySelector('header button');
    life.listen(close, 'click', () => id === 'p34-chat' ? onClose() : box.remove());
    return box;
  }
  const chat = windowBox('p34-chat', '聊天');
  const body = chat.querySelector('.p34-content');
  body.innerHTML = '<div class="p34-log" role="log" aria-live="polite"></div><div class="p34-chips"></div><form class="p34-input"><input aria-label="输入消息" autocomplete="off"><button type="submit">发送</button></form>';
  const log = body.querySelector('.p34-log'), input = body.querySelector('input'), chips = body.querySelector('.p34-chips'), title = chat.querySelector('header span');
  life.listen(body.querySelector('form'), 'submit', event => { event.preventDefault(); const text = input.value.trim(); if (text) onSend(text); });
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
      life.listen(button, 'click', () => onChip(item.id)); chips.append(button);
    }
  }
  async function say(lines, afterLine = () => {}) {
    for (const entry of Array.isArray(lines) ? lines : [lines]) {
      if (!life.alive()) return;
      if (entry?.pause) { await life.wait(entry.pause); continue; }
      const text = typeof entry === 'string' ? entry : entry?.say || entry?.[site];
      if (!text) continue;
      title.textContent = '对方正在输入…';
      await life.wait(Math.max(420, Math.min(1600, 260 + 42 * text.length)));
      if (!life.alive()) return;
      title.textContent = '聊天';
      const bubble = message(text); afterLine(entry, bubble);
      if (entry?.retract) life.timeout(() => { bubble.textContent = '她撤回了一条消息'; bubble.classList.add('p34-retracted'); }, entry.retract);
      if (entry?.edit) life.timeout(() => { bubble.textContent = `${entry.edit}（已编辑）`; }, entry.after || 900);
      await life.wait(280);
    }
  }
  return { windowBox, chat, log, input, message, setChips, say };
}
