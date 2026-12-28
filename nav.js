(() => {
  const links = document.querySelectorAll('[data-anything]');
  if (!links.length) return;
  const pages = ['anything-1.html', 'anything-2.html', 'anything-3.html'];

  links.forEach(link => link.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    let previous = -1;
    try { previous = Number.parseInt(sessionStorage.getItem('anything-last'), 10); } catch (_) {}
    const current = pages.findIndex(page => location.pathname.endsWith('/' + page));
    const choices = pages.map((_, index) => index).filter(index => index !== previous && index !== current);
    const selected = choices[Math.floor(Math.random() * choices.length)];
    try { sessionStorage.setItem('anything-last', String(selected)); } catch (_) {}
    location.assign(pages[selected]);
  }));
})();
