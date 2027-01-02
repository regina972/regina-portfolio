(() => {
  const root = document.querySelector('#block-model');
  if (!root) return;

  const stage = root.querySelector('#block-model-stage');
  const grid = root.querySelector('#block-model-grid');
  const status = root.querySelector('#block-model-status');
  const mixButton = root.querySelector('#block-model-mix');
  const resetButton = root.querySelector('#block-model-reset');
  const faces = [
    { side: 'front', x: 0, y: 0 },
    { side: 'right', x: 0, y: -90 },
    { side: 'back', x: 0, y: 180 },
    { side: 'left', x: 0, y: 90 },
    { side: 'top', x: -90, y: 0 },
    { side: 'bottom', x: 90, y: 0 }
  ];
  const blocks = [];
  let viewX = -6;
  let viewY = -9;
  let stageDrag = null;

  function setFace(block, index) {
    block.face = index;
    block.x = faces[index].x;
    block.y = faces[index].y;
    block.z = 0;
    updateBlock(block);
  }
  function updateBlock(block) {
    block.cube.style.setProperty('--cube-x', `${block.x}deg`);
    block.cube.style.setProperty('--cube-y', `${block.y}deg`);
    block.cube.style.setProperty('--cube-z', `${block.z}deg`);
  }
  function snapToFace(block) {
    const distance = (a, b) => Math.abs((((a - b + 180) % 360) + 360) % 360 - 180);
    let closest = 0;
    let smallest = Infinity;
    faces.forEach((face, index) => {
      const score = distance(block.x, face.x) ** 2 + distance(block.y, face.y) ** 2;
      if (score < smallest) { smallest = score; closest = index; }
    });
    setFace(block, closest);
  }
  function updateView() {
    grid.style.setProperty('--view-x', `${viewX}deg`);
    grid.style.setProperty('--view-y', `${viewY}deg`);
  }
  function reset() {
    grid.replaceChildren(...blocks.map(block => block.cell));
    for (const block of blocks) setFace(block, 0);
    viewX = -6;
    viewY = -9;
    updateView();
    status.textContent = '十六个方块已复原为完整画面。';
  }

  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      const cell = document.createElement('div');
      cell.className = 'block-model-cell';
      cell.tabIndex = 0;
      cell.setAttribute('role', 'button');
      cell.setAttribute('aria-label', `图块 ${row + 1}-${column + 1}，拖动翻面并自动对齐角度，点击可翻面`);
      cell.title = '拖动翻面，松手后自动对齐';
      const cube = document.createElement('div');
      cube.className = 'block-model-cube';
      for (const face of faces) {
        const side = document.createElement('div');
        side.className = 'block-model-face';
        side.dataset.side = face.side;
        const sticker = document.createElement('span');
        sticker.className = 'block-model-sticker';
        sticker.style.backgroundPosition = `${column * 100 / 3}% ${row * 100 / 3}%`;
        side.append(sticker);
        cube.append(side);
      }
      cell.append(cube);
      grid.append(cell);
      const block = { cell, cube, face: 0, x: 0, y: 0, z: 0, drag: null, ignoreClick: false };
      blocks.push(block);
      const turn = () => {
        setFace(block, (block.face + 1) % faces.length);
        status.textContent = `第${row + 1}行第${column + 1}列方块已旋转。`;
      };
      cell.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        event.stopPropagation();
        cell.setPointerCapture(event.pointerId);
        block.drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: block.x, y: block.y, z: block.z, moved: false };
        cell.classList.add('is-dragging');
      });
      cell.addEventListener('pointermove', event => {
        const drag = block.drag;
        if (!drag || event.pointerId !== drag.id) return;
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        if (Math.hypot(dx, dy) > 5) drag.moved = true;
        if (!drag.moved) return;
        block.x = drag.x - dy * .8;
        block.y = drag.y + dx * .8;
        updateBlock(block);
      });
      const release = event => {
        const drag = block.drag;
        if (!drag || event.pointerId !== drag.id) return;
        block.drag = null;
        cell.classList.remove('is-dragging');
        if (event.type === 'pointercancel') {
          block.x = drag.x;
          block.y = drag.y;
          block.z = drag.z;
          updateBlock(block);
        } else if (drag.moved) {
          block.ignoreClick = true;
          snapToFace(block);
          status.textContent = `第${row + 1}行第${column + 1}列方块已翻面并对齐。`;
        }
      };
      cell.addEventListener('pointerup', release);
      cell.addEventListener('pointercancel', release);
      cell.addEventListener('click', () => {
        if (block.ignoreClick) { block.ignoreClick = false; return; }
        turn();
      });
      cell.addEventListener('keydown', event => {
        if (event.key.startsWith('Arrow')) {
          event.preventDefault();
          const step = 90;
          if (event.key === 'ArrowLeft') block.y -= step;
          if (event.key === 'ArrowRight') block.y += step;
          if (event.key === 'ArrowUp') block.x -= step;
          if (event.key === 'ArrowDown') block.x += step;
          snapToFace(block);
          return;
        }
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        turn();
      });
    }
  }

  mixButton.addEventListener('click', () => {
    // Shuffle tile positions while every cube keeps its front side upright.
    const shuffled = blocks.slice();
    for (let index = shuffled.length - 1; index > 0; index--) {
      const pick = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[pick]] = [shuffled[pick], shuffled[index]];
    }
    if (shuffled.every((block, index) => block === blocks[index])) [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    for (const block of blocks) setFace(block, 0);
    grid.replaceChildren(...shuffled.map(block => block.cell));
    status.textContent = '十六个正面图块已随机打乱位置，方向保持正确。';
  });
  resetButton.addEventListener('click', reset);
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('.block-model-cell')) return;
    stage.setPointerCapture(event.pointerId);
    stageDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, viewX, viewY };
    grid.classList.add('is-dragging');
  });
  stage.addEventListener('pointermove', event => {
    if (!stageDrag || event.pointerId !== stageDrag.id) return;
    viewX = Math.max(-42, Math.min(42, stageDrag.viewX - (event.clientY - stageDrag.y) * .3));
    viewY = Math.max(-50, Math.min(50, stageDrag.viewY + (event.clientX - stageDrag.x) * .3));
    updateView();
  });
  const endDrag = event => {
    if (!stageDrag || event.pointerId !== stageDrag.id) return;
    stageDrag = null;
    grid.classList.remove('is-dragging');
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  updateView();
})();
