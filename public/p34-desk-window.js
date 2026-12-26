import { AMIYA, FILES } from './p34-desk-script.js?v=20261227-letter';
import { readSketch } from './p34-desk-memory.js?v=20261227-letter';
import { drawObject } from './p34-desk-door.js?v=20261227-letter';

export function createHairclip({ root, life, chat, reduced }) {
  const sketch = readSketch(document.cookie);
  const pin = document.createElement('button');
  pin.type = 'button'; pin.className = 'p34-pin';
  pin.setAttribute('aria-haspopup', 'dialog');
  pin.setAttribute('aria-labelledby', 'p34-pin-label');
  pin.innerHTML = '<i aria-hidden="true"></i><b id="p34-pin-label"></b>';
  const label = pin.querySelector('b');
  label.textContent = sketch ? '上次的画' : '发卡里的海';
  chat.querySelector('header button').before(pin);
  let dialog, delivered = false;

  function open() {
    if (!dialog) dialog = makeWindow();
    dialog.showModal();
    const clip = pin.querySelector('i').getBoundingClientRect();
    if (clip.width) dialog.style.transformOrigin = `${clip.left + clip.width * .68 - dialog.offsetLeft}px ${clip.top + clip.height * .39 - dialog.offsetTop}px`;
  }
  function makeWindow() {
    const win = document.createElement('dialog');
    win.id = 'p34-sea'; win.setAttribute('aria-labelledby', 'p34-sea-title');
    win.innerHTML = `
      <header><strong id="p34-sea-title">发卡里的海</strong>
        <button type="button" class="p34-keepsake" autofocus>上次的画</button>
        <button type="button" class="p34-sea-close" aria-label="收起发卡">×</button>
      </header>
      <div class="p34-sea-field">
        <div class="p34-tide">
          <div class="p34-sunset"></div>
          <div class="p34-night" role="slider" tabindex="0" aria-label="上下移动右窗，对齐海面" aria-orientation="vertical" aria-valuemin="-3" aria-valuemax="3">
            <i aria-hidden="true"></i><span class="p34-beacon"></span>
          </div>
          <svg class="p34-boat" viewBox="0 0 88 52" role="img" aria-label="装着一颗星星的纸船">
            <path d="M2 48h84M21 51h32" stroke="#fffae1" stroke-linecap="round" stroke-width="2"/>
            <g stroke="#4a294a" stroke-linejoin="round" stroke-width="1.8">
              <path d="M5 27l43-9 35 9-39 12z" fill="#bf728b"/>
              <path d="M21 35L45 7l22 28z" fill="#fff8dd"/><path d="M45 7l-2 30 24-2z" fill="#ffc9bf"/>
              <path d="M5 27l39 9 39-9-15 18H20z" fill="#fffbeb"/>
              <path d="M5 27l39 9 13 9H20z" fill="#ffacc0"/>
            </g>
            <path class="p34-cargo" d="M64 2l2.5 8 8 2.5-8 2.5-2.5 8-2.5-8-8-2.5 8-2.5z" fill="#ffe777" stroke="#804065" stroke-width="1.4"/>
          </svg>
        </div>
      </div>
      <footer>
        <div class="p34-caption"><i aria-hidden="true"></i><div><b>Amiya</b><div role="status"></div></div></div>
        <div class="p34-helm">
          <button type="button" aria-label="升高右窗">↑</button>
          <button type="button" aria-label="降低右窗">↓</button>
          <button type="button" class="p34-sail">放船</button>
        </div>
      </footer>`;
    root.append(win);
    const night = win.querySelector('.p34-night'), status = win.querySelector('[role=status]');
    const [up, down, sail] = win.querySelectorAll('.p34-helm button');
    const keepsake = win.querySelector('.p34-keepsake');
    let height = 2, stage = 'ready', drag, lastHit;
    const describeHeight = () => height ? `右边的海面${height > 0 ? '高' : '低'}了${Math.abs(height)}格` : '两边海面一样高';

    function render() {
      win.dataset.stage = stage;
      night.style.setProperty('--lift', `${-height * 10}%`);
      night.setAttribute('aria-valuenow', height);
      night.setAttribute('aria-valuetext', describeHeight());
      night.setAttribute('aria-disabled', stage !== 'ready');
      up.disabled = height === 3 || stage !== 'ready';
      down.disabled = height === -3 || stage !== 'ready';
      sail.setAttribute('aria-disabled', !['ready', 'hit', 'arrived'].includes(stage));
      sail.textContent = stage === 'hit' ? '拨表回档' : stage === 'arrived' ? '收好纸条' : '放船';
      keepsake.disabled = stage === 'back' || stage === 'sailing';
      win.classList.toggle('p34-echo', lastHit !== undefined && stage === 'ready');
      if (stage !== 'ready') status.textContent = AMIYA[stage];
      else if (height === 0) status.textContent = AMIYA.joined;
      else status.textContent = lastHit === height ? AMIYA.again : AMIYA.start;
      pin.classList.toggle('p34-pin-lit', delivered);
      if (delivered) label.textContent = '船上的纸条';
    }
    function move(value) {
      if (stage !== 'ready') return;
      const next = Math.max(-3, Math.min(3, value));
      if (next === height) return;
      height = next; render();
    }
    life.listen(up, 'click', () => move(height + 1));
    life.listen(down, 'click', () => move(height - 1));
    life.listen(night, 'keydown', event => {
      const keys = { ArrowUp: height + 1, ArrowDown: height - 1, Home: -3, End: 3 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault(); move(keys[event.key]);
    });
    life.listen(night, 'pointerdown', event => {
      if (stage !== 'ready' || !event.isPrimary || event.button !== 0) return;
      drag = { id: event.pointerId, y: event.clientY, height, step: night.getBoundingClientRect().height / 10 };
      night.setPointerCapture(event.pointerId);
    });
    life.listen(night, 'pointermove', event => {
      if (drag?.id === event.pointerId) move(drag.height + Math.round((drag.y - event.clientY) / drag.step));
    });
    life.listen(night, 'lostpointercapture', () => { drag = null; });
    life.listen(sail, 'click', async () => {
      if (stage === 'arrived') return win.close();
      if (stage !== 'ready' && stage !== 'hit') return;
      const rewind = stage === 'hit';
      if (rewind) lastHit = height;
      stage = rewind ? 'back' : 'sailing'; render();
      if (!reduced) await life.wait(rewind ? 600 : height ? 850 : 1700);
      if (!win.isConnected) return;
      stage = rewind ? 'ready' : height ? 'hit' : 'arrived';
      if (stage === 'arrived') delivered = true;
      render();
    });
    if (sketch) {
      const card = document.createElement('figure');
      card.className = 'p34-postcard';
      card.innerHTML = '<svg viewBox="0 0 260 160" role="img"></svg><figcaption></figcaption>';
      const frame = card.querySelector('svg');
      const topic = FILES.lampWords.find(item => item.id === sketch.word).text;
      const names = sketch.objects.map(point => FILES.frameObjects.find(item => item.id === point.id).text);
      frame.setAttribute('aria-label', `关于${topic}的画：${names.join('、')}`);
      sketch.objects.forEach(point => drawObject(frame, point));
      card.querySelector('figcaption').textContent = `下次做一个关于「${topic}」的游戏`;
      win.querySelector('.p34-sea-field').append(card);
      const showCard = visible => {
        win.classList.toggle('p34-show-card', visible);
        keepsake.textContent = visible ? '去放船' : '上次的画';
        label.textContent = visible ? '上次的画' : delivered ? '船上的纸条' : '发卡里的海';
        if (visible) status.textContent = AMIYA.saved;
        else render();
      };
      life.listen(keepsake, 'click', () => showCard(!win.classList.contains('p34-show-card')));
      showCard(true);
    } else { keepsake.remove(); night.setAttribute('autofocus', ''); }
    life.listen(win.querySelector('.p34-sea-close'), 'click', () => win.close());
    life.listen(win, 'keydown', event => event.stopPropagation());
    if (!sketch) render();
    return win;
  }
  life.listen(pin, 'click', open);
  return {
    get delivered() { return delivered; },
    retire() { dialog?.remove(); pin.remove(); },
  };
}
