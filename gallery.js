(() => {
  const gallery = document.querySelector('#camera-gallery');
  const stage = document.querySelector('#camera-gallery-stage');
  const cards = [...document.querySelectorAll('.camera-gallery-card')];
  const previous = document.querySelector('#camera-gallery-prev');
  const next = document.querySelector('#camera-gallery-next');
  const count = document.querySelector('#camera-gallery-count');
  if (!gallery || !stage || cards.length === 0 || !previous || !next || !count) return;

  const sources = cards.map(card => card.querySelector('img').getAttribute('src'));
  const pixelVersions = sources.map(() => ({}));
  let active = 0;

  function pixelate(image, width) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.max(1, Math.round(width * image.naturalHeight / image.naturalWidth));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .85);
  }

  function render() {
    const step = Math.min(350, Math.max(150, stage.clientWidth * (stage.clientWidth < 620 ? .4 : .285)));
    cards.forEach((card, index) => {
      let offset = (index - active + cards.length) % cards.length;
      if (offset > Math.floor(cards.length / 2)) offset -= cards.length;
      const distance = Math.abs(offset);
      const image = card.querySelector('img');
      const version = distance === 0 ? sources[index] : pixelVersions[index][distance] || sources[index];
      if (image.getAttribute('src') !== version) image.setAttribute('src', version);
      card.style.setProperty('--gallery-x', `${offset * step}px`);
      card.style.setProperty('--gallery-scale', distance === 0 ? '1' : distance === 1 ? '.67' : '.43');
      card.style.setProperty('--gallery-veil', distance === 0 ? '0' : distance === 1 ? '.27' : '.48');
      card.style.setProperty('--gallery-layer', String(3 - distance));
      card.dataset.distance = String(distance);
      card.setAttribute('aria-pressed', String(distance === 0));
    });
    count.textContent = `${String(active + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
  }

  sources.forEach((source, index) => {
    const original = new Image();
    original.onload = () => {
      try {
        pixelVersions[index][1] = pixelate(original, 100);
        pixelVersions[index][2] = pixelate(original, 28);
        render();
      } catch (_) {
        // The full resolution image remains available if canvas access is restricted.
      }
    };
    original.src = source;
  });

  cards.forEach((card, index) => card.addEventListener('click', () => {
    active = index;
    render();
  }));
  previous.addEventListener('click', () => { active = (active - 1 + cards.length) % cards.length; render(); });
  next.addEventListener('click', () => { active = (active + 1) % cards.length; render(); });
  gallery.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      active = (active + (event.key === 'ArrowRight' ? 1 : -1) + cards.length) % cards.length;
      render();
    }
  });
  window.addEventListener('resize', render);
  render();
})();
