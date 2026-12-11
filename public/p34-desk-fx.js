export function createFx(life, root, reduced) {
  let audio, music = false, musicVersion = 0;
  function tone(frequency = 440, duration = 0.09, type = 'sine') {
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') void audio.resume();
      const osc = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
      osc.type = type; osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.045, now); gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain).connect(audio.destination); osc.start(now); osc.stop(now + duration);
    } catch {}
  }
  function shake(element = root) {
    if (reduced) return;
    element.classList.remove('p34-shake'); void element.offsetWidth; element.classList.add('p34-shake');
    life.timeout(() => element.classList.remove('p34-shake'), 200);
  }
  function toggleMusic() {
    music = !music; const version = ++musicVersion;
    if (music) {
      const notes = [261.63, 329.63, 392, 523.25, 392, 329.63, 293.66, 392];
      let index = 0;
      const play = () => {
        if (!music || version !== musicVersion) return;
        tone(notes[index++ % notes.length], .16, 'triangle'); life.timeout(play, 220);
      };
      play();
    }
    return music;
  }
  function voidLayer() {
    const el = document.createElement('div'); el.className = 'p34-void';
    el.innerHTML = '<div class="p34-void-text"></div><svg class="p34-eyes" viewBox="0 0 400 120" aria-hidden="true"><ellipse cx="100" cy="60" rx="82" ry="44" fill="white"/><ellipse cx="300" cy="60" rx="82" ry="44" fill="white"/><circle cx="100" cy="60" r="20"/><circle cx="300" cy="60" r="20"/></svg>';
    root.append(el);
    life.listen(window, 'pointermove', event => {
      const dx = (event.clientX / innerWidth - .5) * 24, dy = (event.clientY / innerHeight - .5) * 18;
      el.querySelectorAll('circle').forEach(eye => eye.setAttribute('transform', `translate(${dx} ${dy})`));
    });
    return el;
  }
  life.onCleanup(() => { if (audio) void audio.close(); });
  return { tone, shake, toggleMusic, bass: () => tone(55, .3, 'sawtooth'), voidLayer };
}
