(() => {
  const rail = document.querySelector('.about-music-rail');
  const track = document.querySelector('.about-music-track');
  const status = document.getElementById('about-audio-status');
  const mobileNotes = [...document.querySelectorAll('.about-solfege button')];
  const soundHotspots = [...document.querySelectorAll('.about-sound-hotspot')];
  const playButtons = [...document.querySelectorAll('.about-play')];
  const clearButtons = [...document.querySelectorAll('.about-clear')];
  if (!rail || !track || !status || !playButtons.length || !clearButtons.length) return;

  const syllables = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];
  const middleFrequencies = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77];
  const octaves = [
    { shift: -1, label: '低八度' },
    { shift: 0, label: '中八度' },
    { shift: 1, label: '高八度' }
  ];
  const addedNote = `<svg class="about-added-note" viewBox="0 0 48 70" aria-hidden="true"><path d="M18 54 L28 12 L39 17" fill="none" stroke="#dce8ff" stroke-width="3" stroke-linecap="round"/><path d="M28 12 L42 11 L39 23 L28 19 Z" fill="#dce8ff"/><ellipse cx="17" cy="54" rx="12" ry="8" transform="rotate(-20 17 54)" fill="#b7d1ff" opacity=".65"/><ellipse cx="17" cy="54" rx="10" ry="6" transform="rotate(-20 17 54)" fill="#f4f8ff"/></svg>`;
  const flashTimers = new WeakMap();
  const recorded = [];
  const activeVoices = new Set();
  const hotspotFlashTimers = new WeakMap();
  let context;
  let isPlaying = false;
  let playbackToken = 0;
  let previousRandomNote = null;

  octaves.forEach((octave, octaveIndex) => {
    const panel = document.createElement('div');
    panel.className = 'about-music-octave';
    panel.dataset.octave = String(octave.shift);
    panel.innerHTML = addedNote;
    syllables.forEach((syllable, noteIndex) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'about-note';
      button.dataset.noteIndex = String(noteIndex);
      button.dataset.octaveIndex = String(octaveIndex);
      button.dataset.syllable = syllable;
      button.dataset.frequency = String(middleFrequencies[noteIndex] * 2 ** octave.shift);
      button.setAttribute('aria-label', `播放${octave.label} ${syllable}`);
      button.title = syllable;
      button.addEventListener('click', () => playNote(button));
      panel.append(button);
    });
    track.append(panel);
  });

  let panelWidth = rail.clientWidth;
  rail.scrollLeft = panelWidth;

  function activeOctaveIndex() {
    return Math.max(0, Math.min(2, Math.round(rail.scrollLeft / rail.clientWidth)));
  }

  function updateRailLabel() {
    rail.setAttribute('aria-label', `${octaves[activeOctaveIndex()].label}音符轨道`);
  }
  updateRailLabel();
  rail.addEventListener('scroll', updateRailLabel, { passive: true });
  window.addEventListener('resize', () => {
    const position = panelWidth ? rail.scrollLeft / panelWidth : 1;
    panelWidth = rail.clientWidth;
    rail.scrollLeft = position * panelWidth;
    updateRailLabel();
  });

  function updateControls() {
    playButtons.forEach(button => {
      button.classList.toggle('has-recording', recorded.length > 0);
      button.classList.toggle('is-playing', isPlaying);
      button.setAttribute('aria-label', isPlaying ? '停止播放' : '播放刚才弹奏的音符');
    });
    clearButtons.forEach(button => button.classList.toggle('has-recording', recorded.length > 0));
  }

  function stopPlayback() {
    playbackToken++;
    isPlaying = false;
    activeVoices.forEach(voice => voice.disconnect());
    activeVoices.clear();
    updateControls();
  }

  async function playNote(button, shouldRecord = true) {
    if (shouldRecord && isPlaying) stopPlayback();
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      status.textContent = '当前浏览器暂不支持播放音符。';
      return;
    }
    try {
      context ||= new AudioContextClass();
      await context.resume();
      const now = context.currentTime;
      const frequency = Number(button.dataset.frequency);
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.exponentialRampToValueAtTime(frequency > 1000 ? 0.055 : 0.075, now + 0.018);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
      envelope.connect(context.destination);
      activeVoices.add(envelope);
      window.setTimeout(() => {
        activeVoices.delete(envelope);
        envelope.disconnect();
      }, 1500);

      const fundamental = context.createOscillator();
      fundamental.type = 'sine';
      fundamental.frequency.setValueAtTime(frequency, now);
      fundamental.connect(envelope);
      fundamental.start(now);
      fundamental.stop(now + 1.4);

      const shimmer = context.createOscillator();
      const shimmerLevel = context.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(frequency * 2.01, now);
      shimmerLevel.gain.setValueAtTime(0.16, now);
      shimmer.connect(shimmerLevel);
      shimmerLevel.connect(envelope);
      shimmer.start(now);
      shimmer.stop(now + 1.2);

      const noteIndex = Number(button.dataset.noteIndex);
      const mobileButton = mobileNotes[noteIndex];
      window.clearTimeout(flashTimers.get(button));
      button.classList.remove('is-playing');
      mobileButton?.classList.remove('is-playing');
      void button.offsetWidth;
      button.classList.add('is-playing');
      mobileButton?.classList.add('is-playing');
      flashTimers.set(button, window.setTimeout(() => {
        button.classList.remove('is-playing');
        mobileButton?.classList.remove('is-playing');
      }, 750));
      status.textContent = `${octaves[Number(button.dataset.octaveIndex)].label} ${button.dataset.syllable} 已播放。`;
      if (shouldRecord) {
        recorded.push({ octaveIndex: Number(button.dataset.octaveIndex), noteIndex });
        if (recorded.length > 64) recorded.shift();
        updateControls();
      }
    } catch (_) {
      status.textContent = '音符暂时无法播放，请再试一次。';
    }
  }

  mobileNotes.forEach((button, index) => button.addEventListener('click', () => {
    const panel = track.children[activeOctaveIndex()];
    playNote(panel.querySelector(`.about-note[data-note-index="${index}"]`));
  }));

  soundHotspots.forEach(button => button.addEventListener('click', event => {
    const rect = button.getBoundingClientRect();
    const x = event.detail ? event.clientX - rect.left : rect.width / 2;
    const y = event.detail ? event.clientY - rect.top : rect.height / 2;
    button.style.setProperty('--sound-x', `${x}px`);
    button.style.setProperty('--sound-y', `${y}px`);
    const bounds = rail.getBoundingClientRect();
    const visible = [...track.querySelectorAll('.about-note')].filter(note => {
      const rect = note.getBoundingClientRect();
      return rect.right > bounds.left && rect.left < bounds.right;
    });
    const all = visible.length ? visible : [...track.children[activeOctaveIndex()].querySelectorAll('.about-note')];
    const choices = all.length > 1 ? all.filter(note => note !== previousRandomNote) : all;
    const randomNote = choices[Math.floor(Math.random() * choices.length)];
    previousRandomNote = randomNote;
    playNote(randomNote);
    window.clearTimeout(hotspotFlashTimers.get(button));
    button.classList.remove('is-sounding');
    void button.offsetWidth;
    button.classList.add('is-sounding');
    hotspotFlashTimers.set(button, window.setTimeout(() => button.classList.remove('is-sounding'), 450));
  }));

  async function playRecording() {
    if (isPlaying) { stopPlayback(); return; }
    if (!recorded.length) { status.textContent = '请先点击音符。'; return; }
    const sequence = recorded.slice();
    const token = ++playbackToken;
    isPlaying = true;
    updateControls();
    for (const item of sequence) {
      if (token !== playbackToken) return;
      if (activeOctaveIndex() !== item.octaveIndex) {
        rail.scrollTo({ left: item.octaveIndex * rail.clientWidth, behavior: 'smooth' });
        await new Promise(resolve => window.setTimeout(resolve, 330));
      }
      if (token !== playbackToken) return;
      const note = track.children[item.octaveIndex].querySelector(`.about-note[data-note-index="${item.noteIndex}"]`);
      await playNote(note, false);
      await new Promise(resolve => window.setTimeout(resolve, 430));
    }
    if (token === playbackToken) {
      isPlaying = false;
      updateControls();
      status.textContent = '播放完成。';
    }
  }

  playButtons.forEach(button => button.addEventListener('click', playRecording));
  clearButtons.forEach(button => button.addEventListener('click', () => {
    stopPlayback();
    recorded.length = 0;
    track.querySelectorAll('.about-note.is-playing').forEach(note => note.classList.remove('is-playing'));
    mobileNotes.forEach(note => note.classList.remove('is-playing'));
    updateControls();
    status.textContent = '已清空。';
  }));
  updateControls();

  let direction = 0;
  let strength = 0;
  let animation = 0;
  let previousTime = 0;
  function moveRail(time) {
    if (!direction) { animation = 0; previousTime = 0; return; }
    const elapsed = previousTime ? Math.min(40, time - previousTime) : 16;
    previousTime = time;
    const before = rail.scrollLeft;
    rail.scrollLeft += direction * (0.7 + 4 * strength) * elapsed / 16;
    if (Math.abs(rail.scrollLeft - before) < .1) { direction = 0; animation = 0; previousTime = 0; return; }
    animation = requestAnimationFrame(moveRail);
  }
  document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || event.buttons) return;
    if (isPlaying || event.target.closest?.('.about-music-controls')) { direction = 0; return; }
    const rect = rail.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) { direction = 0; return; }
    const overRail = event.clientY >= rect.top && event.clientY <= rect.bottom && event.clientX >= rect.left && event.clientX <= rect.right;
    const edge = overRail ? Math.min(110, rect.width * .18) : Math.min(140, innerWidth * .1);
    const x = overRail ? event.clientX - rect.left : event.clientX;
    const width = overRail ? rect.width : innerWidth;
    direction = x < edge ? -1 : x > width - edge ? 1 : 0;
    strength = direction < 0 ? (edge - x) / edge : direction > 0 ? (x - width + edge) / edge : 0;
    strength = Math.max(0, Math.min(1, strength));
    if (direction && !animation) animation = requestAnimationFrame(moveRail);
  });
  document.addEventListener('pointerout', event => { if (!event.relatedTarget) direction = 0; });
  document.addEventListener('pointerdown', () => { direction = 0; });
  window.addEventListener('blur', () => { direction = 0; });
  rail.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      rail.scrollBy({ left: (event.key === 'ArrowLeft' ? -1 : 1) * rail.clientWidth, behavior: 'smooth' });
    }
  });
})();
