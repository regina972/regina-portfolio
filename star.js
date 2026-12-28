(() => {
  const star = document.getElementById('cursor-star');
  if (!star) return;

  let lastPosition = null;
  let hoverTimer = null;
  let attracted = false;

  function hideStar() {
    clearTimeout(hoverTimer);
    hoverTimer = null;
    lastPosition = null;
    star.style.opacity = '0';
    document.body.classList.remove('star-cursor-active');
    if (attracted) window.releaseBirdFromCursor?.();
    attracted = false;
  }

  function moveStar(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    const x = event.clientX;
    const y = event.clientY;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    document.body.classList.add('star-cursor-active');
    star.style.opacity = '1';
    star.style.transform = `translate3d(${x - 14}px, ${y - 14}px, 0)`;

    if (lastPosition && Math.hypot(x - lastPosition.x, y - lastPosition.y) < 3) return;
    if (attracted) window.releaseBirdFromCursor?.();
    attracted = false;
    lastPosition = { x, y };
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => {
      attracted = Boolean(window.attractBirdToCursor?.(x, y));
      hoverTimer = null;
    }, 5000);
  }

  window.addEventListener('pointermove', moveStar, { passive: true });
  window.addEventListener('mousemove', moveStar, { passive: true });
  document.addEventListener('mouseleave', hideStar);
  window.addEventListener('blur', hideStar);
})();
