(() => {
  const scene = document.querySelector('.work-hanging-camera');
  const viewport = scene?.closest('.work-hanging-viewport');
  const svg = scene?.querySelector('.work-cord');
  const line = scene?.querySelector('.work-cord-line');
  const hit = scene?.querySelector('.work-cord-hit');
  const camera = scene?.querySelector('.work-camera-icon');
  const catCoin = scene?.querySelector('.work-cat-coin');
  const charmElements = [...(scene?.querySelectorAll('.work-charm') || [])];
  const puzzleHanger = scene?.querySelector('#work-puzzle-hanger');
  const colorizePainting = document.querySelector('.work-painting-colorize');
  colorizePainting?.addEventListener('click', () => {
    const colored = colorizePainting.classList.toggle('is-colored');
    colorizePainting.setAttribute('aria-pressed', String(colored));
  });
  const photoSection = document.querySelector('.work-puzzle');
  const catSection = document.querySelector('#work-cat-panel');
  const panels = {
    photo: photoSection,
    cat: catSection,
    ...Object.fromEntries([...document.querySelectorAll('.work-charm-panel')].map(panel => [panel.dataset.panel, panel]))
  };
  if (!scene || !svg || !line || !hit || !camera) return;

  const segments = 24;
  const middle = segments / 2;
  const ropeHeight = 250;
  const viewHeight = 420;
  const anchorY = 30;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  let points = [];
  let lengths = [];
  let width = 0;
  let sceneHeight = 520;
  let cameraWidth = 140;
  let cameraAt = middle;
  let cameraVelocity = 0;
  let drag = null;
  let lastTime = 0;
  let tilt = 0;
  let coin = null;
  let coinVelocity = 0;
  let coinDrag = null;
  let contentView = 'photo';
  let switchingContent = false;
  let queuedView = null;
  let selectionArmed = null;
  let initialized = false;
  let cameraCollisionArmedUntil = 0;
  let coinAt = segments * .90;
  let displayTarget = 'photo';
  const charmSpecs = {
    pen: { source: [724, 2172], crop: [243, 68, 482, 2058], home: .08 },
    violin: { source: [1024, 1536], crop: [261, 49, 749, 1456], home: .21 },
    brush: { source: [1024, 1536], crop: [291, 139, 731, 1343], home: .34 },
    notebook: { source: [1199, 1312], crop: [207, 67, 989, 1139], home: .66 },
    paintbrush: { source: [724, 2172], crop: [286, 81, 440, 2073], home: .79 }
  };
  const charms = charmElements.map(element => ({
    element,
    image: element.querySelector('img'),
    spec: charmSpecs[element.dataset.charm],
    at: 0,
    velocity: 0,
    drag: null,
    tilt: 0,
    width: 0,
    height: 0
  }));

  const writingTabs = [...document.querySelectorAll('.work-notebook-tab')];
  function selectWritingTab(selected) {
    for (const tab of writingTabs) {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
  }
  writingTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectWritingTab(tab));
    tab.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const next = writingTabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + writingTabs.length) % writingTabs.length];
      selectWritingTab(next);
      next.focus();
    });
  });

  function showContent(next) {
    if (!panels[next]) return;
    if (switchingContent) { queuedView = next; return; }
    if (next === contentView) return;
    switchingContent = true;
    displayTarget = next;
    cameraCollisionArmedUntil = 0;
    scene.classList.toggle('is-photo-content', next === 'photo');
    const current = panels[contentView];
    const incoming = panels[next];
    current.classList.add('is-content-exiting');
    window.setTimeout(() => {
      current.hidden = true;
      current.classList.remove('is-content-exiting');
      incoming.hidden = false;
      incoming.classList.add('is-content-entering');
      contentView = next;
      window.setTimeout(() => {
        incoming.classList.remove('is-content-entering');
        switchingContent = false;
        const queued = queuedView;
        queuedView = null;
        if (queued && queued !== contentView) showContent(queued);
      }, 500);
    }, 430);
  }

  function focusScale(position) {
    const distance = Math.abs(sampleRope(position).x - width / 2) / (width / 2);
    return .92 + .25 * (1 - clamp(distance, 0, 1));
  }

  function positionOf(key) {
    if (key === 'photo') return cameraAt;
    if (key === 'cat') return coinAt;
    return charms.find(charm => charm.element.dataset.charm === key)?.at;
  }

  function activateIfCentered() {
    if (!selectionArmed || !points.length) return;
    if (performance.now() > selectionArmed.until) { selectionArmed = null; return; }
    const position = positionOf(selectionArmed.key);
    if (position === undefined) { selectionArmed = null; return; }
    if (Math.abs(sampleRope(position).x - width / 2) < Math.max(50, width * .08)) {
      showContent(selectionArmed.key);
      selectionArmed = null;
    }
  }

  function armCenterSelection(key) {
    selectionArmed = { key, until: performance.now() + 1800 };
    activateIfCentered();
  }

  function sampleRope(position) {
    const index = Math.min(segments - 1, Math.floor(position));
    const t = clamp(position - index, 0, 1);
    const previous = points[Math.max(0, index - 1)];
    const current = points[index];
    const next = points[index + 1];
    const after = points[Math.min(segments, index + 2)];
    const controls = (axis) => [
      current[axis],
      current[axis] + (next[axis] - previous[axis]) / 6,
      next[axis] - (after[axis] - current[axis]) / 6,
      next[axis]
    ];
    const evaluate = ([a, b, c, d]) =>
      (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
    const derivative = ([a, b, c, d]) =>
      3 * (1 - t) ** 2 * (b - a) + 6 * (1 - t) * t * (c - b) + 3 * t * t * (d - c);
    const xs = controls('x');
    const ys = controls('y');
    return { x: evaluate(xs), y: evaluate(ys), dx: derivative(xs), dy: derivative(ys) };
  }

  function nearestRopePosition(x, y) {
    let nearest = cameraAt;
    let best = Infinity;
    for (let sample = 4; sample <= segments * 8 - 4; sample++) {
      const position = sample / 8;
      const point = sampleRope(position);
      const distance = (point.x - x) ** 2 + (point.y - y) ** 2;
      if (distance < best) {
        best = distance;
        nearest = position;
      }
    }
    return nearest;
  }

  const cameraLoad = index => Math.max(0, 1 - Math.abs(index - cameraAt));
  const coinLoad = index => Math.max(0, 1 - Math.abs(index - coinAt) / 1.6);
  const charmLoad = index => charms.reduce((load, charm) =>
    load + Math.max(0, 1 - Math.abs(index - charm.at) / 1.3) * .42, 0);

  function draw() {
    if (!points.length) return;
    const neededHeight = Math.ceil(Math.max(520, 72 + Math.max(...points.map(point => point.y)) + 250));
    if (neededHeight > sceneHeight) {
      sceneHeight = neededHeight;
      scene.style.height = `${sceneHeight}px`;
    }
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < segments; i++) {
      const previous = points[Math.max(0, i - 1)];
      const current = points[i];
      const next = points[i + 1];
      const after = points[Math.min(segments, i + 2)];
      const c1x = current.x + (next.x - previous.x) / 6;
      const c1y = current.y + (next.y - previous.y) / 6;
      const c2x = next.x - (after.x - current.x) / 6;
      const c2y = next.y - (after.y - current.y) / 6;
      d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
    }
    line.setAttribute('d', d);
    hit.setAttribute('d', d);
    const ring = sampleRope(cameraAt);
    const nearestNode = points[Math.round(cameraAt)];
    const targetTilt = clamp((nearestNode.x - nearestNode.px) * 1.2 + cameraVelocity * 12, -12, 12);
    tilt += (targetTilt - tilt) * .12;
    const ringX = ring.x;
    const ringY = ring.y;
    const cameraDisplayWidth = cameraWidth * focusScale(cameraAt);
    const cameraHeight = cameraDisplayWidth * 1086 / 1448;
    camera.setAttribute('x', (ringX - cameraDisplayWidth * .508).toFixed(2));
    camera.setAttribute('y', (ringY - cameraHeight * .2).toFixed(2));
    camera.setAttribute('width', cameraDisplayWidth.toFixed(2));
    camera.setAttribute('height', cameraHeight.toFixed(2));
    camera.setAttribute('transform', `rotate(${tilt.toFixed(2)} ${ringX.toFixed(2)} ${ringY.toFixed(2)})`);
    if (catCoin && coin) {
      const coinRing = sampleRope(coinAt);
      catCoin.style.left = `${coinRing.x.toFixed(2)}px`;
      catCoin.style.top = `${(72 + coinRing.y - 8).toFixed(2)}px`;
      catCoin.style.setProperty('--coin-size', `${coin.size.toFixed(2)}px`);
      catCoin.style.setProperty('--coin-scale', focusScale(coinAt).toFixed(3));
    }
    for (const charm of charms) {
      const ring = sampleRope(charm.at);
      const node = points[Math.round(charm.at)];
      const targetTilt = clamp((node.x - node.px) * .8 + charm.velocity * 26, -9, 9);
      charm.tilt += (targetTilt - charm.tilt) * .12;
      charm.element.style.left = `${ring.x.toFixed(2)}px`;
      charm.element.style.top = `${(72 + ring.y - 8).toFixed(2)}px`;
      charm.element.style.setProperty('--charm-tilt', `${charm.tilt.toFixed(2)}deg`);
      charm.element.style.setProperty('--charm-scale', focusScale(charm.at).toFixed(3));
    }
    if (puzzleHanger && !puzzleHanger.classList.contains('is-dragging') && !puzzleHanger.classList.contains('is-fallen')) {
      puzzleHanger.style.left = `${ringX.toFixed(2)}px`;
      puzzleHanger.style.top = `${(72 + ringY + cameraHeight * .75).toFixed(2)}px`;
    }
  }

  function resetRope() {
    sceneHeight = 520;
    scene.style.height = '';
    width = svg.clientWidth || scene.clientWidth;
    if (!width) return;
    cameraWidth = clamp(width * .11, 100, 140);
    svg.setAttribute('viewBox', `0 0 ${width} ${viewHeight}`);
    points = Array.from({ length: segments + 1 }, (_, index) => {
      const t = index / segments;
      const x = width * t;
      const y = anchorY + 129 * Math.sin(Math.PI * t);
      return { x, y, px: x, py: y };
    });
    lengths = points.slice(1).map((point, index) =>
      Math.hypot(point.x - points[index].x, point.y - points[index].y));
    if (!initialized) {
      cameraAt = middle;
      coinAt = segments * .90;
    }
    coinVelocity = 0;
    cameraVelocity = 0;
    drag = null;
    tilt = 0;
    const iconHeight = clamp(width * .14, 130, 180) * 785 / 1448;
    coin = { size: iconHeight, length: iconHeight * .42 };
    const charmHeight = iconHeight;
    for (const charm of charms) {
      const { source, crop, home } = charm.spec;
      charm.height = charmHeight * (charm.element.dataset.charm === 'violin' ? 1.24 : 1);
      const scale = charm.height / (crop[3] - crop[1]);
      charm.width = (crop[2] - crop[0]) * scale;
      if (!initialized) charm.at = segments * home;
      charm.velocity = 0;
      charm.drag = null;
      charm.tilt = 0;
      charm.element.style.setProperty('--charm-width', `${Math.max(28, charm.width).toFixed(2)}px`);
      charm.element.style.setProperty('--charm-art-width', `${charm.width.toFixed(2)}px`);
      charm.element.style.setProperty('--charm-height', `${charm.height.toFixed(2)}px`);
      charm.image.style.width = `${(source[0] * scale).toFixed(2)}px`;
      charm.image.style.height = `${(source[1] * scale).toFixed(2)}px`;
      charm.image.style.left = `${(-crop[0] * scale).toFixed(2)}px`;
      charm.image.style.top = `${(-crop[1] * scale).toFixed(2)}px`;
    }
    scene.classList.remove('is-dragging');
    draw();
    initialized = true;
    if (viewport && width > viewport.clientWidth) viewport.scrollLeft = (width - viewport.clientWidth) / 2;
  }

  function isFixed(index) {
    return index === 0 || index === segments ||
      (drag?.type === 'rope' || drag?.type === 'camera-pull') && drag.index === index ||
      coinDrag?.type === 'pull' && coinDrag.index === index ||
      charms.some(charm => charm.drag?.type === 'pull' && charm.drag.index === index);
  }

  function solve() {
    for (let iteration = 0; iteration < 10; iteration++) {
      points[0].x = 0;
      points[0].y = anchorY;
      points[segments].x = width;
      points[segments].y = anchorY;
      if (drag?.type === 'rope' || drag?.type === 'camera-pull') {
        points[drag.index].x = drag.x;
        points[drag.index].y = drag.y;
      }
      if (coinDrag?.type === 'pull') {
        points[coinDrag.index].x = coinDrag.x;
        points[coinDrag.index].y = coinDrag.y;
      }
      for (const charm of charms) {
        if (charm.drag?.type !== 'pull') continue;
        points[charm.drag.index].x = charm.drag.x;
        points[charm.drag.index].y = charm.drag.y;
      }
      for (let index = 0; index < segments; index++) {
        const a = points[index];
        const b = points[index + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy) || 1;
        const difference = (distance - lengths[index]) / distance;
        const weightA = isFixed(index) ? 0 : Math.max(.18, 1 - cameraLoad(index) * .6 - coinLoad(index) * .42 - charmLoad(index) * .35);
        const weightB = isFixed(index + 1) ? 0 : Math.max(.18, 1 - cameraLoad(index + 1) * .6 - coinLoad(index + 1) * .42 - charmLoad(index + 1) * .35);
        const total = weightA + weightB;
        if (!total) continue;
        a.x += dx * difference * weightA / total;
        a.y += dy * difference * weightA / total;
        b.x -= dx * difference * weightB / total;
        b.y -= dy * difference * weightB / total;
      }
    }
  }

  function resolveCollisions(step) {
    const cameraHeight = cameraWidth * focusScale(cameraAt) * 1086 / 1448;
    const bodies = [
      { kind: 'camera', at: cameraAt, velocity: cameraVelocity, radius: cameraWidth * focusScale(cameraAt) * .34, offset: cameraHeight * .3, dragging: !!drag && drag.type !== 'rope' },
      { kind: 'cat', at: coinAt, velocity: coinVelocity, radius: (coin?.size || 0) * focusScale(coinAt) * .48, offset: coin?.length || 0, dragging: !!coinDrag },
      ...charms.map(charm => ({ kind: 'charm', charm, at: charm.at, velocity: charm.velocity, radius: Math.max(31, charm.width * focusScale(charm.at) * .52), offset: charm.height * .42, dragging: !!charm.drag }))
    ];
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        const pointA = sampleRope(a.at);
        const pointB = sampleRope(b.at);
        const dx = pointB.x - pointA.x;
        const distance = Math.abs(dx) || 1;
        const minimum = a.radius + b.radius + Math.max(24, width * .02);
        if (distance >= minimum) continue;
        if (a.kind === 'camera' && b.kind === 'cat' && displayTarget === 'cat' &&
            !switchingContent && performance.now() < cameraCollisionArmedUntil) showContent('photo');
        const direction = dx >= 0 ? 1 : -1;
        const shift = clamp((minimum - distance) / width * segments * .42, 0, .18) * step;
        if (!a.dragging) a.at = clamp(a.at - direction * shift, .5, segments - .5);
        if (!b.dragging) b.at = clamp(b.at + direction * shift, .5, segments - .5);
        const impulse = clamp((minimum - distance) / minimum * .02, .002, .025) * step;
        if (!a.dragging) a.velocity = clamp(a.velocity - direction * impulse, -.2, .2);
        if (!b.dragging) b.velocity = clamp(b.velocity + direction * impulse, -.2, .2);
      }
    }
    cameraAt = bodies[0].at;
    cameraVelocity = bodies[0].velocity;
    coinAt = bodies[1].at;
    coinVelocity = bodies[1].velocity;
    for (const body of bodies.slice(2)) {
      body.charm.at = body.at;
      body.charm.velocity = body.velocity;
    }
  }

  function animate(now) {
    const step = lastTime ? clamp((now - lastTime) / 16.67, .5, 2) : 1;
    lastTime = now;
    for (let index = 1; index < segments; index++) {
      if ((drag?.type === 'rope' || drag?.type === 'camera-pull') && drag.index === index ||
          coinDrag?.type === 'pull' && coinDrag.index === index ||
          charms.some(charm => charm.drag?.type === 'pull' && charm.drag.index === index)) continue;
      const point = points[index];
      const vx = (point.x - point.px) * .986;
      const vy = (point.y - point.py) * .986;
      point.px = point.x;
      point.py = point.y;
      point.x += vx;
      point.y += vy + (.34 + cameraLoad(index) * .24 + coinLoad(index) * .42 + charmLoad(index) * .25) * step * step;
    }
    solve();
    if (coin && !coinDrag) {
      const tangent = sampleRope(coinAt);
      const downhill = tangent.dy / (Math.hypot(tangent.dx, tangent.dy) || 1);
      coinVelocity = clamp((coinVelocity + downhill * .012 * step) * .973, -.2, .2);
      coinAt = clamp(coinAt + coinVelocity * step, .5, segments - .5);
      if (coinAt === .5 || coinAt === segments - .5) coinVelocity *= -.25;
    }
    if (!drag || drag.type === 'rope') {
      const tangent = sampleRope(cameraAt);
      const downhill = tangent.dy / (Math.hypot(tangent.dx, tangent.dy) || 1);
      cameraVelocity = clamp((cameraVelocity + downhill * .012 * step) * .973, -.2, .2);
      cameraAt = clamp(cameraAt + cameraVelocity * step, .5, segments - .5);
      if (cameraAt === .5 || cameraAt === segments - .5) cameraVelocity *= -.25;
    }
    for (const charm of charms) {
      if (charm.drag) continue;
      const tangent = sampleRope(charm.at);
      const downhill = tangent.dy / (Math.hypot(tangent.dx, tangent.dy) || 1);
      charm.velocity = clamp((charm.velocity + downhill * .012 * step) * .973, -.2, .2);
      charm.at = clamp(charm.at + charm.velocity * step, .5, segments - .5);
      if (charm.at === .5 || charm.at === segments - .5) charm.velocity *= -.25;
    }
    resolveCollisions(step);
    activateIfCentered();
    draw();
    requestAnimationFrame(animate);
  }

  function localPointer(event) {
    const box = svg.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) * width / box.width,
      y: (event.clientY - box.top) * viewHeight / box.height
    };
  }

  function switchOnCameraCollision() {
    if (displayTarget !== 'cat' || switchingContent || !catCoin) return;
    const cameraBox = camera.getBoundingClientRect();
    const coinBox = catCoin.getBoundingClientRect();
    const dx = cameraBox.left + cameraBox.width / 2 - coinBox.left - coinBox.width / 2;
    const dy = cameraBox.top + cameraBox.height / 2 - coinBox.top - coinBox.height / 2;
    const touchDistance = Math.min(cameraBox.width, cameraBox.height) * .4 + coinBox.width * .4;
    if (Math.hypot(dx, dy) < touchDistance) showContent('photo');
  }

  function startDrag(event, cameraGrab) {
    if (event.button !== 0 || drag || !points.length) return;
    event.preventDefault();
    const pointer = localPointer(event);
    if (cameraGrab) {
      const ring = sampleRope(cameraAt);
      drag = {
        type: 'camera-pending', id: event.pointerId,
        startX: pointer.x,
        startY: pointer.y,
        offsetX: ring.x - pointer.x,
        offsetY: ring.y - pointer.y
      };
      cameraVelocity = 0;
      scene.classList.add('is-dragging');
      scene.setPointerCapture(event.pointerId);
      return;
    }
    const index = points.reduce((closest, point, candidate) => {
      if (candidate === 0 || candidate === segments) return closest;
      return Math.hypot(point.x - pointer.x, point.y - pointer.y) <
        Math.hypot(points[closest].x - pointer.x, points[closest].y - pointer.y) ? candidate : closest;
    }, middle);
    drag = {
      type: 'rope', id: event.pointerId,
      index,
      offsetX: points[index].x - pointer.x,
      offsetY: points[index].y - pointer.y,
      x: points[index].x,
      y: points[index].y
    };
    scene.classList.add('is-dragging');
    scene.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const pointer = localPointer(event);
    if (drag.type === 'camera-pending') {
      const dx = pointer.x - drag.startX;
      const dy = pointer.y - drag.startY;
      if (Math.hypot(dx, dy) < 5) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.05) {
        const index = clamp(Math.round(cameraAt), 1, segments - 1);
        const point = points[index];
        drag = {
          type: 'camera-pull', id: event.pointerId, index,
          offsetX: point.x - drag.startX,
          offsetY: point.y - drag.startY,
          x: point.x, y: point.y
        };
        cameraAt = index;
        cameraVelocity = 0;
      } else {
        drag.type = 'camera';
      }
    }
    if (drag.type === 'camera') {
      if (displayTarget === 'cat') cameraCollisionArmedUntil = performance.now() + 1800;
      const next = nearestRopePosition(pointer.x + drag.offsetX, pointer.y + drag.offsetY);
      cameraVelocity = clamp((next - cameraAt) * .08, -.16, .16);
      cameraAt = next;
      draw();
      switchOnCameraCollision();
      return;
    }
    drag.x = clamp(pointer.x + drag.offsetX, -width * .1, width * 1.1);
    drag.y = clamp(pointer.y + drag.offsetY, -20, ropeHeight + 130);
    if (displayTarget === 'cat' && drag.type === 'camera-pull') cameraCollisionArmedUntil = performance.now() + 1800;
    const point = points[drag.index];
    point.px = drag.x - clamp((drag.x - point.x) * .12, -10, 10);
    point.py = drag.y - clamp((drag.y - point.y) * .12, -10, 10);
    point.x = drag.x;
    point.y = drag.y;
    draw();
    if (drag.type === 'camera-pull') switchOnCameraCollision();
  }

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const cameraClick = drag.type === 'camera-pending';
    const selectedCamera = drag.type !== 'rope';
    drag = null;
    scene.classList.remove('is-dragging');
    if (scene.hasPointerCapture(event.pointerId)) scene.releasePointerCapture(event.pointerId);
    if (selectedCamera && event.type !== 'pointercancel') {
      if (cameraClick) window.location.assign('camera.html');
      else armCenterSelection('photo');
    }
  }

  hit.addEventListener('pointerdown', event => startDrag(event, false));
  camera.addEventListener('pointerdown', event => startDrag(event, true));
  scene.addEventListener('pointermove', moveDrag);
  scene.addEventListener('pointerup', endDrag);
  scene.addEventListener('pointercancel', endDrag);
  camera.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      window.location.assign('camera.html');
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      cameraAt = clamp(cameraAt + direction, .5, segments - .5);
      cameraVelocity = direction * .06;
      draw();
      armCenterSelection('photo');
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const point = points[Math.round(cameraAt)];
      point.py += event.key === 'ArrowDown' ? -18 : 18;
    }
  });
  if (catCoin) {
    catCoin.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !coin) return;
      event.preventDefault();
      const pointer = localPointer(event);
      const ring = sampleRope(coinAt);
      coinDrag = {
        type: 'pending', id: event.pointerId,
        startX: pointer.x, startY: pointer.y,
        offsetX: ring.x - pointer.x, offsetY: ring.y - pointer.y
      };
      coinVelocity = 0;
      catCoin.setPointerCapture(event.pointerId);
    });
    catCoin.addEventListener('pointermove', event => {
      if (!coinDrag || event.pointerId !== coinDrag.id) return;
      const pointer = localPointer(event);
      if (coinDrag.type === 'pending') {
        const dx = pointer.x - coinDrag.startX;
        const dy = pointer.y - coinDrag.startY;
        if (Math.hypot(dx, dy) < 5) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.05) {
          const index = clamp(Math.round(coinAt), 1, segments - 1);
          const point = points[index];
          coinDrag = {
            type: 'pull', id: event.pointerId, index,
            offsetX: point.x - coinDrag.startX,
            offsetY: point.y - coinDrag.startY,
            x: point.x, y: point.y
          };
          coinAt = index;
        } else coinDrag.type = 'slide';
      }
      if (coinDrag.type === 'slide') {
        const next = nearestRopePosition(pointer.x + coinDrag.offsetX, pointer.y + coinDrag.offsetY);
        coinVelocity = clamp((next - coinAt) * .08, -.16, .16);
        coinAt = next;
      } else if (coinDrag.type === 'pull') {
        coinDrag.x = clamp(pointer.x + coinDrag.offsetX, -width * .1, width * 1.1);
        coinDrag.y = clamp(pointer.y + coinDrag.offsetY, -20, ropeHeight + 130);
        const point = points[coinDrag.index];
        point.px = coinDrag.x - clamp((coinDrag.x - point.x) * .12, -10, 10);
        point.py = coinDrag.y - clamp((coinDrag.y - point.y) * .12, -10, 10);
        point.x = coinDrag.x;
        point.y = coinDrag.y;
      }
      draw();
    });
    const releaseCoin = event => {
      if (!coinDrag || event.pointerId !== coinDrag.id) return;
      coinDrag = null;
      if (catCoin.hasPointerCapture(event.pointerId)) catCoin.releasePointerCapture(event.pointerId);
      if (event.type !== 'pointercancel') armCenterSelection('cat');
    };
    catCoin.addEventListener('pointerup', releaseCoin);
    catCoin.addEventListener('pointercancel', releaseCoin);
    catCoin.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        showContent('cat');
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const direction = event.key === 'ArrowLeft' ? -1 : 1;
        coinAt = clamp(coinAt + direction, .5, segments - .5);
        coinVelocity = direction * .06;
        draw();
        armCenterSelection('cat');
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        const point = points[Math.round(coinAt)];
        point.py += event.key === 'ArrowDown' ? -18 : 18;
      }
    });
  }
  for (const charm of charms) {
    const element = charm.element;
    element.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !points.length) return;
      event.preventDefault();
      const pointer = localPointer(event);
      const ring = sampleRope(charm.at);
      charm.drag = {
        type: 'pending', id: event.pointerId,
        startX: pointer.x, startY: pointer.y,
        offsetX: ring.x - pointer.x, offsetY: ring.y - pointer.y
      };
      charm.velocity = 0;
      element.setPointerCapture(event.pointerId);
    });
    element.addEventListener('pointermove', event => {
      const movement = charm.drag;
      if (!movement || event.pointerId !== movement.id) return;
      const pointer = localPointer(event);
      if (movement.type === 'pending') {
        const dx = pointer.x - movement.startX;
        const dy = pointer.y - movement.startY;
        if (Math.hypot(dx, dy) < 5) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.05) {
          const index = clamp(Math.round(charm.at), 1, segments - 1);
          const point = points[index];
          charm.drag = {
            type: 'pull', id: event.pointerId, index,
            offsetX: point.x - movement.startX,
            offsetY: point.y - movement.startY,
            x: point.x, y: point.y
          };
          charm.at = index;
        } else charm.drag.type = 'slide';
      }
      if (charm.drag.type === 'slide') {
        const next = nearestRopePosition(pointer.x + charm.drag.offsetX, pointer.y + charm.drag.offsetY);
        charm.velocity = clamp((next - charm.at) * .08, -.16, .16);
        charm.at = next;
      } else if (charm.drag.type === 'pull') {
        charm.drag.x = clamp(pointer.x + charm.drag.offsetX, -width * .1, width * 1.1);
        charm.drag.y = clamp(pointer.y + charm.drag.offsetY, -20, ropeHeight + 130);
        const point = points[charm.drag.index];
        point.px = charm.drag.x - clamp((charm.drag.x - point.x) * .12, -10, 10);
        point.py = charm.drag.y - clamp((charm.drag.y - point.y) * .12, -10, 10);
        point.x = charm.drag.x;
        point.y = charm.drag.y;
      }
      draw();
    });
    const release = event => {
      if (!charm.drag || event.pointerId !== charm.drag.id) return;
      charm.drag = null;
      if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
      if (event.type !== 'pointercancel') armCenterSelection(element.dataset.charm);
    };
    element.addEventListener('pointerup', release);
    element.addEventListener('pointercancel', release);
    element.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const direction = event.key === 'ArrowLeft' ? -1 : 1;
        charm.at = clamp(charm.at + direction, .5, segments - .5);
        charm.velocity = direction * .06;
        draw();
        armCenterSelection(element.dataset.charm);
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        showContent(element.dataset.charm);
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        const point = points[Math.round(charm.at)];
        point.py += event.key === 'ArrowDown' ? -18 : 18;
      }
    });
  }
  window.addEventListener('resize', resetRope);
  viewport?.addEventListener('keydown', event => {
    if (event.target !== viewport || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    viewport.scrollBy({ left: event.key === 'ArrowLeft' ? -120 : 120, behavior: 'smooth' });
  });
  document.addEventListener('visibilitychange', () => { lastTime = 0; });

  resetRope();
  requestAnimationFrame(animate);
})();
