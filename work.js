(() => {
  const scene = document.querySelector('.work-hanging-camera');
  const svg = scene?.querySelector('.work-cord');
  const line = scene?.querySelector('.work-cord-line');
  const hit = scene?.querySelector('.work-cord-hit');
  const camera = scene?.querySelector('.work-camera-icon');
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
  let cameraWidth = 152;
  let cameraAt = middle;
  let cameraVelocity = 0;
  let drag = null;
  let lastCameraClick = null;
  let lastTime = 0;
  let tilt = 0;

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

  function draw() {
    if (!points.length) return;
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
    const cameraHeight = cameraWidth * 1086 / 1448;
    camera.setAttribute('x', (ringX - cameraWidth * .508).toFixed(2));
    camera.setAttribute('y', (ringY - cameraHeight * .2).toFixed(2));
    camera.setAttribute('width', cameraWidth.toFixed(2));
    camera.setAttribute('height', cameraHeight.toFixed(2));
    camera.setAttribute('transform', `rotate(${tilt.toFixed(2)} ${ringX.toFixed(2)} ${ringY.toFixed(2)})`);
  }

  function resetRope() {
    width = svg.clientWidth || scene.clientWidth;
    if (!width) return;
    cameraWidth = clamp(width * .12, 110, 152);
    svg.setAttribute('viewBox', `0 0 ${width} ${viewHeight}`);
    points = Array.from({ length: segments + 1 }, (_, index) => {
      const t = index / segments;
      const x = width * t;
      const y = anchorY + 129 * Math.sin(Math.PI * t);
      return { x, y, px: x, py: y };
    });
    lengths = points.slice(1).map((point, index) =>
      Math.hypot(point.x - points[index].x, point.y - points[index].y));
    cameraAt = middle;
    cameraVelocity = 0;
    drag = null;
    lastCameraClick = null;
    tilt = 0;
    scene.classList.remove('is-dragging');
    draw();
  }

  function isFixed(index) {
    return index === 0 || index === segments ||
      (drag?.type === 'rope' || drag?.type === 'camera-pull') && drag.index === index;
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
      for (let index = 0; index < segments; index++) {
        const a = points[index];
        const b = points[index + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy) || 1;
        const difference = (distance - lengths[index]) / distance;
        const weightA = isFixed(index) ? 0 : 1 - cameraLoad(index) * .6;
        const weightB = isFixed(index + 1) ? 0 : 1 - cameraLoad(index + 1) * .6;
        const total = weightA + weightB;
        if (!total) continue;
        a.x += dx * difference * weightA / total;
        a.y += dy * difference * weightA / total;
        b.x -= dx * difference * weightB / total;
        b.y -= dy * difference * weightB / total;
      }
    }
  }

  function animate(now) {
    const step = lastTime ? clamp((now - lastTime) / 16.67, .5, 2) : 1;
    lastTime = now;
    for (let index = 1; index < segments; index++) {
      if ((drag?.type === 'rope' || drag?.type === 'camera-pull') && drag.index === index) continue;
      const point = points[index];
      const vx = (point.x - point.px) * .986;
      const vy = (point.y - point.py) * .986;
      point.px = point.x;
      point.py = point.y;
      point.x += vx;
      point.y += vy + (.34 + cameraLoad(index) * .24) * step * step;
    }
    solve();
    if (!drag || drag.type === 'rope') {
      const tangent = sampleRope(cameraAt);
      const downhill = tangent.dy / (Math.hypot(tangent.dx, tangent.dy) || 1);
      cameraVelocity = clamp((cameraVelocity + downhill * .012 * step) * .973, -.2, .2);
      cameraAt = clamp(cameraAt + cameraVelocity * step, .5, segments - .5);
      if (cameraAt === .5 || cameraAt === segments - .5) cameraVelocity *= -.25;
    }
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
      const next = nearestRopePosition(pointer.x + drag.offsetX, pointer.y + drag.offsetY);
      cameraVelocity = clamp((next - cameraAt) * .08, -.16, .16);
      cameraAt = next;
      draw();
      return;
    }
    drag.x = clamp(pointer.x + drag.offsetX, -width * .1, width * 1.1);
    drag.y = clamp(pointer.y + drag.offsetY, -20, ropeHeight + 130);
    const point = points[drag.index];
    point.px = drag.x - clamp((drag.x - point.x) * .12, -10, 10);
    point.py = drag.y - clamp((drag.y - point.y) * .12, -10, 10);
    point.x = drag.x;
    point.y = drag.y;
    draw();
  }

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const cameraClick = drag.type === 'camera-pending' && event.type !== 'pointercancel';
    drag = null;
    scene.classList.remove('is-dragging');
    if (scene.hasPointerCapture(event.pointerId)) scene.releasePointerCapture(event.pointerId);
    if (cameraClick) {
      const now = performance.now();
      if (lastCameraClick !== null && now - lastCameraClick < 380) {
        window.location.assign('camera.html');
      } else {
        lastCameraClick = now;
      }
    } else {
      lastCameraClick = null;
    }
  }

  hit.addEventListener('pointerdown', event => startDrag(event, false));
  camera.addEventListener('pointerdown', event => startDrag(event, true));
  scene.addEventListener('pointermove', moveDrag);
  scene.addEventListener('pointerup', endDrag);
  scene.addEventListener('pointercancel', endDrag);
  camera.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      window.location.assign('camera.html');
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      cameraAt = clamp(cameraAt + direction, .5, segments - .5);
      cameraVelocity = direction * .06;
      draw();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === ' ') {
      event.preventDefault();
      const point = points[Math.round(cameraAt)];
      point.py += event.key === 'ArrowDown' ? -18 : 18;
    }
  });
  window.addEventListener('resize', resetRope);
  document.addEventListener('visibilitychange', () => { lastTime = 0; });

  resetRope();
  requestAnimationFrame(animate);
})();
