(() => {
  const bird = document.getElementById('cursor-bird');
  const sprite = bird?.querySelector('img');
  const designer = document.querySelector('.designer-photo');
  const arch = document.querySelector('.frame-113480');
  const cards = [...document.querySelectorAll('.flip-card')];
  const ledges = [designer, document.querySelector('.aipm-photo'), ...cards].filter(Boolean);
  if (!bird || !sprite || !designer || !arch) return;

  const images = {
    stand: '小鸟/站立.png',
    wingUp: '小鸟/飞行-抬翅.png',
    wingDown: '小鸟/飞行-落翅.png',
    sleep: '小鸟/睡眠.png'
  };
  Object.values(images).forEach(src => { const image = new Image(); image.src = src; });

  const position = { x: 0, y: 0, rotation: 0 };
  let state = 'resting';
  let perch = { kind: 'ledge', element: designer, fraction: .5 };
  let restStart = performance.now();
  let sleepStart = restStart;
  let direction = 1;
  let travel = null;
  let attraction = null;
  let slide = null;
  let press = null;
  let currentImage = '';

  const size = () => bird.offsetWidth;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const ease = t => t * t * (3 - 2 * t);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function useImage(key) {
    if (key === currentImage) return;
    currentImage = key;
    sprite.src = images[key];
  }

  function setState(next) {
    state = next;
    bird.dataset.state = next;
  }

  // Coordinates come from the visible, already scaled Figma canvas.
  function locationFor(target) {
    const rect = target.element.getBoundingClientRect();
    const width = size();
    if (target.kind === 'arch') {
      const radius = rect.width / 2;
      const x = rect.left + radius + radius * Math.sin(target.angle);
      const y = rect.top + radius - radius * Math.cos(target.angle);
      return { x, y: y - width * .41 };
    }
    return {
      x: rect.left + rect.width * target.fraction,
      y: rect.top - width * .42
    };
  }

  function possiblePerches(reference, allowArch = true, excluded = null) {
    const width = size();
    const options = [];
    for (const element of ledges) {
      if (element === excluded || element.classList.contains('bird-flipping')) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < width * 1.4 || rect.bottom < 0 || rect.top > innerHeight) continue;
      const margin = Math.min(rect.width * .22, width * .68);
      const x = clamp(reference.x, rect.left + margin, rect.right - margin);
      const target = { kind: 'ledge', element, fraction: (x - rect.left) / rect.width };
      options.push({ target, point: locationFor(target) });
    }
    if (allowArch && arch !== excluded) {
      const rect = arch.getBoundingClientRect();
      if (rect.width >= width * 1.4) {
        for (let index = -7; index <= 7; index++) {
          const target = { kind: 'arch', element: arch, angle: index * .1 };
          options.push({ target, point: locationFor(target) });
        }
      }
    }
    return options;
  }

  function flyTo(target) {
    perch = target;
    attraction = null;
    bird.style.opacity = '1';
    const destination = locationFor(target);
    direction = destination.x >= position.x ? 1 : -1;
    travel = {
      from: { x: position.x, y: position.y },
      start: performance.now(),
      duration: clamp(distance(position, destination) / 580 * 1000, 420, 1600)
    };
    useImage('wingUp');
    setState('arriving');
  }

  function seekPerch(allowArch = true, excluded = null, reference = position) {
    const options = possiblePerches(reference, allowArch, excluded);
    if (!options.length) return false;
    options.sort((a, b) => distance(a.point, reference) - distance(b.point, reference));
    flyTo(options[0].target);
    return true;
  }

  function flyRandom() {
    const options = ledges.filter(element => {
      const rect = element.getBoundingClientRect();
      return rect.width >= size() * 1.4 && !element.classList.contains('bird-flipping');
    }).map(element => ({ kind: 'ledge', element, fraction: .22 + Math.random() * .56 }));
    if (arch.getBoundingClientRect().width >= size() * 1.4) {
      options.push({ kind: 'arch', element: arch, angle: (Math.random() - .5) * 1.1 });
    }
    const otherOptions = options.filter(target => target.element !== perch.element);
    const choices = otherOptions.length ? otherOptions : options;
    if (choices.length) flyTo(choices[Math.floor(Math.random() * choices.length)]);
  }

  function land(now) {
    Object.assign(position, locationFor(perch));
    position.rotation = 0;
    restStart = now;
    useImage('stand');
    setState('resting');
  }

  function settle(now) {
    const destination = locationFor(perch);
    position.x = destination.x;
    position.y = destination.y;
    position.rotation = 0;
    sleepStart = now;
    useImage('sleep');
    setState('sleeping');
  }

  function beginSlide(now) {
    const side = perch.angle < 0 ? -1 : 1;
    slide = { start: now, fromAngle: perch.angle, toAngle: side * 1.1, side };
    setState('sliding');
  }

  function reappearRandomly() {
    const options = ledges.filter(element => {
      const rect = element.getBoundingClientRect();
      return rect.width >= size() * 1.4 && !element.classList.contains('bird-flipping');
    });
    const element = options.length ? options[Math.floor(Math.random() * options.length)] : designer;
    perch = { kind: 'ledge', element, fraction: .22 + Math.random() * .56 };
    land(performance.now());
    bird.style.opacity = '1';
    bird.style.pointerEvents = 'auto';
    bird.tabIndex = 0;
  }

  function beginBirdScene() {
    setState('scene');
    bird.style.opacity = '0';
    bird.style.pointerEvents = 'none';
    bird.tabIndex = -1;
    bird.blur();
    try {
      Promise.resolve(window.playPortraitBirdScene?.()).then(reappearRandomly, reappearRandomly);
    } catch (_) {
      reappearRandomly();
    }
  }

  function attractToCursor(x, y) {
    if (press || state === 'dragging' || state === 'sliding' || state === 'scene') return false;
    const point = {
      x: clamp(x + 34, size() / 2, innerWidth - size() / 2),
      y: clamp(y - 36, size() / 2, innerHeight - size() / 2)
    };
    attraction = { point, reachedAt: 0 };
    direction = point.x >= position.x ? 1 : -1;
    travel = {
      from: { x: position.x, y: position.y },
      start: performance.now(),
      duration: clamp(distance(position, point) / 620 * 1000, 450, 1400)
    };
    bird.style.opacity = '1';
    useImage('wingUp');
    setState('attracted');
    return true;
  }

  function releaseFromCursor() {
    if (state !== 'attracted' && state !== 'visiting') return false;
    return seekPerch(false, null, position);
  }

  function render(now) {
    const width = size();
    const flying = state === 'arriving' || state === 'attracted' || state === 'visiting';
    if (flying) useImage(Math.floor(now / 120) % 2 ? 'wingUp' : 'wingDown');
    sprite.style.transform = flying && direction < 0 ? 'scaleX(-1)' : '';
    const bob = flying ? Math.sin(now / 90) * 2.2 : 0;
    bird.style.transform = `translate3d(${position.x - width / 2}px, ${position.y - width / 2 + bob}px, 0) rotate(${position.rotation}deg)`;
  }

  function tick(now) {
    if (state === 'resting') {
      Object.assign(position, locationFor(perch));
      if (!press && now - restStart >= 5000) settle(now);
    } else if (state === 'arriving' || state === 'attracted') {
      const destination = state === 'attracted' ? attraction.point : locationFor(perch);
      const progress = clamp((now - travel.start) / travel.duration, 0, 1);
      const t = ease(progress);
      position.x = travel.from.x + (destination.x - travel.from.x) * t;
      position.y = travel.from.y + (destination.y - travel.from.y) * t - Math.sin(Math.PI * t) * 48;
      position.rotation = Math.sin(Math.PI * t) * (direction > 0 ? -7 : 7);
      if (progress >= 1) {
        if (state === 'attracted') {
          attraction.reachedAt = now;
          setState('visiting');
        } else {
          land(now);
        }
      }
    } else if (state === 'visiting') {
      if (now - attraction.reachedAt >= 900) seekPerch(false, null, position);
    } else if (state === 'sleeping') {
      Object.assign(position, locationFor(perch));
      if (!press && perch.kind === 'arch' && now - sleepStart >= 1500) beginSlide(now);
    } else if (state === 'sliding') {
      const progress = clamp((now - slide.start) / 900, 0, 1);
      const path = ease(Math.min(progress / .78, 1));
      const angle = slide.fromAngle + (slide.toAngle - slide.fromAngle) * path;
      const point = locationFor({ kind: 'arch', element: arch, angle });
      position.x = point.x + (progress > .78 ? slide.side * (progress - .78) * 85 : 0);
      position.y = point.y + (progress > .78 ? (progress - .78) * 130 : 0);
      position.rotation = slide.side * 42 * path;
      bird.style.opacity = String(1 - clamp((progress - .45) / .55, 0, 1));
      if (progress >= 1 && !press) beginBirdScene();
    }

    render(now);
    requestAnimationFrame(tick);
  }

  const hasPointerEvents = 'PointerEvent' in window;
  const inputId = event => event.pointerId ?? 'mouse';

  function placeDuringDrag() {
    if (!press) return;
    position.x = clamp(press.x + press.offsetX, size() / 2, innerWidth - size() / 2);
    position.y = clamp(press.y + press.offsetY, size() / 2, innerHeight - size() / 2);
  }

  function beginPress(event) {
    if (press || (event.button !== undefined && event.button !== 0)) return;
    event.preventDefault();
    press = {
      id: inputId(event),
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      offsetX: position.x - event.clientX,
      offsetY: position.y - event.clientY,
      moved: false,
      dragging: false,
      timer: null
    };
    if (hasPointerEvents && bird.setPointerCapture) bird.setPointerCapture(event.pointerId);
    const id = press.id;
    press.timer = window.setTimeout(() => {
      if (!press || press.id !== id) return;
      press.dragging = true;
      bird.classList.add('is-dragging');
      bird.style.opacity = '1';
      position.rotation = 0;
      useImage('stand');
      setState('dragging');
      placeDuringDrag();
    }, 420);
  }

  function movePress(event) {
    if (!press || inputId(event) !== press.id) return;
    press.x = event.clientX;
    press.y = event.clientY;
    if (Math.hypot(press.x - press.startX, press.y - press.startY) > 10) press.moved = true;
    if (press.dragging) placeDuringDrag();
  }

  function finishPress(event, cancelled = false) {
    if (!press || inputId(event) !== press.id) return;
    window.clearTimeout(press.timer);
    if (hasPointerEvents && bird.hasPointerCapture?.(event.pointerId)) bird.releasePointerCapture(event.pointerId);
    const wasDragging = press.dragging;
    const wasMoved = press.moved;
    press = null;
    bird.classList.remove('is-dragging');
    if (wasDragging) {
      if (!seekPerch(true, null, position)) land(performance.now());
    } else if (!cancelled && !wasMoved) {
      flyRandom();
    }
  }

  bird.addEventListener(hasPointerEvents ? 'pointerdown' : 'mousedown', beginPress);
  window.addEventListener(hasPointerEvents ? 'pointermove' : 'mousemove', movePress);
  window.addEventListener(hasPointerEvents ? 'pointerup' : 'mouseup', event => finishPress(event));
  if (hasPointerEvents) window.addEventListener('pointercancel', event => finishPress(event, true));
  bird.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    flyRandom();
  });

  cards.forEach(card => {
    const inner = card.querySelector('.flip-card-inner');
    inner?.addEventListener('transitionstart', event => {
      if (event.propertyName !== 'transform') return;
      card.classList.add('bird-flipping');
      if ((state === 'sleeping' || state === 'resting') && perch.element === card) seekPerch(false, card, position);
    });
    const finish = event => {
      if (event.propertyName === 'transform') card.classList.remove('bird-flipping');
    };
    inner?.addEventListener('transitionend', finish);
    inner?.addEventListener('transitioncancel', finish);
  });

  window.addEventListener('resize', () => {
    if (state === 'sleeping' || state === 'resting') Object.assign(position, locationFor(perch));
  });

  Object.assign(position, locationFor(perch));
  bird.style.visibility = 'visible';
  useImage('stand');
  setState('resting');
  window.attractBirdToCursor = attractToCursor;
  window.releaseBirdFromCursor = releaseFromCursor;
  requestAnimationFrame(tick);
})();
