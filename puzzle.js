(() => {
  const stage = document.querySelector('#work-puzzle-stage');
  const board = document.querySelector('#work-puzzle-board');
  const boardCanvas = document.querySelector('#work-puzzle-canvas');
  const scatter = document.querySelector('#work-puzzle-scatter');
  const hanger = document.querySelector('#work-puzzle-hanger');
  const piece = document.querySelector('#work-puzzle-piece');
  const pieceCanvas = document.querySelector('#work-puzzle-piece-canvas');
  const status = document.querySelector('#work-puzzle-status');
  const reset = document.querySelector('#work-puzzle-reset');
  const carousel = document.querySelector('#work-photo-carousel');
  const cardsHost = document.querySelector('#work-photo-cards');
  const flowerMeaning = document.querySelector('#work-flower-meaning');
  const musicToggle = document.querySelector('#work-music-toggle');
  const pageAudio = document.querySelector('#work-page-audio');
  if (![stage, board, boardCanvas, scatter, hanger, piece, pieceCanvas, status, reset, carousel, cardsHost].every(Boolean)) return;

  const columns = 6;
  const rows = 4;
  const size = 120;
  const margin = 28;
  const boardWidth = columns * size + margin * 2;
  const boardHeight = rows * size + margin * 2;
  const missingColumn = 4;
  const missingRow = 1;
  const missingIndex = missingRow * columns + missingColumn;
  const total = columns * rows;
  const galleryPhotos = [
    ['摄影作品/林中长椅.jpg', '林中长椅'],
    ['摄影作品/湖岸.jpg', '湖岸'],
    ['摄影作品/鸢尾花.jpg', '鸢尾花'],
    ['摄影作品/玫瑰.jpg', '玫瑰'],
    ['摄影作品/雏菊.jpg', '雏菊'],
    ['摄影作品/树下长椅.jpg', '树下长椅'],
    ['摄影作品/白色小花.jpg', '白色小花'],
    ['摄影作品/柳岸小舟.jpg', '柳岸小舟'],
    ['摄影作品/林间小径.jpg', '林间小径'],
    ['摄影作品/湖边鸢尾.jpg', '湖边鸢尾'],
    ['摄影作品/鸢尾花丛.jpg', '鸢尾花丛'],
    ['摄影作品/蓝色黄昏.jpg', '蓝色黄昏'],
    ['摄影作品/浮萍池.jpg', '浮萍池'],
    ['摄影作品/林间光影.jpg', '林间光影'],
    ['摄影作品/白桥.jpg', '白桥'],
    ['摄影作品/弯弯湖岸.jpg', '弯弯湖岸'],
    ['摄影作品/蔷薇花影.jpg', '蔷薇花影'],
    ['摄影作品/逆光蔷薇.jpg', '逆光蔷薇'],
    ['摄影作品/晴空树影.jpg', '晴空树影'],
    ['摄影作品/池中双鸭.jpg', '池中双鸭'],
    ['摄影作品/水边白花.jpg', '水边白花']
  ];
  let photo = new Image();
  let puzzlePhotoIndex = 2;
  const placed = new Set(Array.from({ length: total }, (_, index) => index).filter(index => index !== missingIndex));
  let mode = 'initial';
  let activePhoto = 2;
  let ropeDrag = null;
  let returnTimer = 0;
  let finishTimer = 0;
  let switching = false;
  let swipeStart = null;
  let suppressCardClick = false;

  const rightTab = (column, row) => (column + row) % 2 ? -1 : 1;
  const bottomTab = (column, row) => (column + row) % 2 ? 1 : -1;

  function edge(path, x1, y1, x2, y2, sign) {
    if (!sign) { path.lineTo(x2, y2); return; }
    const dx = x2 - x1;
    const dy = y2 - y1;
    const outwardX = dy / size;
    const outwardY = -dx / size;
    const point = (fraction, depth) => [x1 + dx * fraction + outwardX * depth, y1 + dy * fraction + outwardY * depth];
    const depth = sign * size * .2;
    path.lineTo(...point(.37, 0));
    path.bezierCurveTo(...point(.34, 0), ...point(.35, depth), ...point(.5, depth));
    path.bezierCurveTo(...point(.65, depth), ...point(.66, 0), ...point(.63, 0));
    path.lineTo(x2, y2);
  }

  function shape(column, row) {
    const path = new Path2D();
    const top = row === 0 ? 0 : -bottomTab(column, row - 1);
    const right = column === columns - 1 ? 0 : rightTab(column, row);
    const bottom = row === rows - 1 ? 0 : bottomTab(column, row);
    const left = column === 0 ? 0 : -rightTab(column - 1, row);
    path.moveTo(0, 0);
    edge(path, 0, 0, size, 0, top);
    edge(path, size, 0, size, size, right);
    edge(path, size, size, 0, size, bottom);
    edge(path, 0, size, 0, 0, left);
    path.closePath();
    return path;
  }

  function contextFor(canvas, width, height) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const context = canvas.getContext('2d');
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return context;
  }

  function paintPhotoPiece(context, column, row, bright = false) {
    const path = shape(column, row);
    context.save();
    context.translate(margin + column * size, margin + row * size);
    context.save();
    context.clip(path);
    context.drawImage(photo, -column * size, -row * size, columns * size, rows * size);
    context.restore();
    context.lineWidth = bright ? 2 : 1.05;
    context.setLineDash([4, 4]);
    context.strokeStyle = bright ? '#fff' : 'rgba(255, 255, 255, .88)';
    context.stroke(path);
    context.restore();
  }

  function drawBoard(bright = false) {
    if (!photo.complete || !photo.naturalWidth) return;
    const context = contextFor(boardCanvas, boardWidth, boardHeight);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, boardWidth, boardHeight);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const index = row * columns + column;
        if (placed.has(index)) continue;
        context.save();
        context.translate(margin + column * size, margin + row * size);
        const hole = shape(column, row);
        context.fillStyle = '#fff';
        context.fill(hole);
        context.setLineDash([5, 5]);
        context.lineWidth = 1;
        context.strokeStyle = '#b6a8ba';
        context.stroke(hole);
        context.restore();
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        if (placed.has(row * columns + column)) paintPhotoPiece(context, column, row, bright);
      }
    }
  }

  function drawSeamless() {
    if (!photo.complete || !photo.naturalWidth) return;
    const context = contextFor(boardCanvas, boardWidth, boardHeight);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, boardWidth, boardHeight);
    context.drawImage(photo, margin, margin, columns * size, rows * size);
  }

  function drawDetached(canvas, column, row) {
    if (!photo.complete || !photo.naturalWidth) return;
    const context = contextFor(canvas, size + margin * 2, size + margin * 2);
    const path = shape(column, row);
    context.translate(margin, margin);
    context.save();
    context.clip(path);
    context.drawImage(photo, -column * size, -row * size, columns * size, rows * size);
    context.restore();
    context.lineWidth = 1.05;
    context.setLineDash([4, 4]);
    context.strokeStyle = 'rgba(255, 255, 255, .88)';
    context.stroke(path);
  }

  function overSlot(index, clientX, clientY) {
    const rect = boardCanvas.getBoundingClientRect();
    const x = (clientX - rect.left) * boardWidth / rect.width;
    const y = (clientY - rect.top) * boardHeight / rect.height;
    const column = index % columns;
    const row = Math.floor(index / columns);
    const centerX = margin + (column + .5) * size;
    const centerY = margin + (row + .5) * size;
    return Math.abs(x - centerX) < size * .68 && Math.abs(y - centerY) < size * .68;
  }

  const cards = galleryPhotos.map(([source, label], index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'work-photo-card';
    card.setAttribute('aria-label', `查看摄影作品：${label}`);
    const image = document.createElement('img');
    image.src = source;
    image.alt = label;
    image.draggable = false;
    card.append(image);
    card.addEventListener('click', () => {
      if (mode !== 'gallery' || index === activePhoto || suppressCardClick) return;
      let direction = (index - activePhoto + galleryPhotos.length) % galleryPhotos.length;
      if (direction > galleryPhotos.length / 2) direction -= galleryPhotos.length;
      turn(direction);
    });
    cardsHost.append(card);
    return card;
  });

  const cardOffset = (index, active) => {
    let offset = (index - active + cards.length) % cards.length;
    if (offset > cards.length / 2) offset -= cards.length;
    return offset;
  };

  function renderCarousel() {
    const width = carousel.clientWidth;
    const narrow = width < 620;
    const cardWidth = Math.min(776, width);
    const gap = narrow ? 6 : 14;
    const availableScale = (width - cardWidth - gap * 2) / (cardWidth * 2);
    const sideScale = Math.max(narrow ? .18 : .12, Math.min(.36, availableScale));
    const step = cardWidth * (1 + sideScale) / 2 + gap;
    stage.style.setProperty('--gallery-card-width', `${cardWidth}px`);
    stage.style.setProperty('--gallery-inset', `${28 * cardWidth / 776}px`);
    const boardTop = parseFloat(getComputedStyle(board).top) || 0;
    stage.style.setProperty('--gallery-center-y', `${boardTop + cardWidth * 536 / 776 / 2}px`);
    stage.style.setProperty('--gallery-stage-height', `${Math.max(680, boardTop + cardWidth * 536 / 776 + 80)}px`);
    cards.forEach((card, index) => {
      const offset = cardOffset(index, activePhoto);
      const distance = Math.abs(offset);
      card.dataset.offset = String(offset);
      card.dataset.distance = String(distance);
      card.tabIndex = distance > 1 ? -1 : 0;
      card.style.setProperty('--card-x', `${offset * step}px`);
      card.style.setProperty('--card-scale', distance === 0 ? '1' : String(sideScale));
      card.style.setProperty('--card-veil', distance === 0 ? '0' : '.05');
      card.style.setProperty('--card-layer', String(3 - distance));
      card.setAttribute('aria-pressed', String(distance === 0));
    });
  }

  function turn(direction) {
    if (mode !== 'gallery' || switching) return;
    switching = true;
    const nextPhoto = (activePhoto + direction + cards.length) % cards.length;
    const wrapping = cards.filter((card, index) => Math.abs(cardOffset(index, nextPhoto) - Number(card.dataset.offset)) > 2);
    wrapping.forEach(card => card.classList.add('is-wrapping'));
    activePhoto = nextPhoto;
    renderCarousel();
    requestAnimationFrame(() => requestAnimationFrame(() => wrapping.forEach(card => card.classList.remove('is-wrapping'))));
    window.setTimeout(() => { switching = false; }, 740);
  }

  function finishPuzzle() {
    mode = 'finishing';
    scatter.replaceChildren();
    hanger.classList.remove('is-dragging', 'is-returning', 'is-fallen', 'is-detached');
    hanger.classList.add('is-solved');
    hanger.style.setProperty('--drag-x', '0px');
    hanger.style.setProperty('--drag-y', '0px');
    board.classList.remove('is-targeted');
    board.hidden = false;
    carousel.hidden = true;
    drawBoard(true);
    board.classList.add('is-flashing');
    status.textContent = '照片已拼好，可以左右切换查看摄影作品。';
    boardCanvas.setAttribute('aria-label', `完整的${galleryPhotos[puzzlePhotoIndex][1]}摄影作品`);
    reset.hidden = false;
    reset.disabled = true;
    clearTimeout(finishTimer);
    finishTimer = window.setTimeout(() => {
      board.classList.remove('is-flashing');
      drawSeamless();
      stage.classList.add('is-gallery');
      carousel.classList.add('is-entering');
      carousel.hidden = false;
      renderCarousel();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        carousel.classList.remove('is-entering');
        board.classList.add('is-dissolving');
      }));
      finishTimer = window.setTimeout(() => {
        board.hidden = true;
        board.classList.remove('is-dissolving');
        mode = 'gallery';
        reset.disabled = false;
      }, 980);
    }, 560);
  }

  function placeOne(index, element) {
    if (mode !== 'scatter' || placed.has(index)) return;
    placed.add(index);
    element.remove();
    board.classList.remove('is-targeted');
    drawBoard();
    status.textContent = `已拼回 ${placed.size} / ${total} 块。`;
    if (placed.size === total) finishPuzzle();
  }

  function makeScatteredPiece(index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'work-scatter-piece';
    button.dataset.index = String(index);
    button.setAttribute('aria-label', `第 ${index + 1} 块拼图，拖到对应空缺处`);
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    button.append(canvas);
    scatter.append(button);
    drawDetached(canvas, index % columns, Math.floor(index / columns));
    let currentDrag = null;
    button.addEventListener('pointerdown', event => {
      if (mode !== 'scatter' || event.button !== 0) return;
      event.preventDefault();
      currentDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: parseFloat(button.style.left), top: parseFloat(button.style.top) };
      button.setPointerCapture(event.pointerId);
      button.style.zIndex = '30';
    });
    button.addEventListener('pointermove', event => {
      if (!currentDrag || event.pointerId !== currentDrag.id) return;
      button.style.left = `${currentDrag.left + event.clientX - currentDrag.x}px`;
      button.style.top = `${currentDrag.top + event.clientY - currentDrag.y}px`;
      board.classList.toggle('is-targeted', overSlot(index, event.clientX, event.clientY));
    });
    button.addEventListener('pointerup', event => {
      if (!currentDrag || event.pointerId !== currentDrag.id) return;
      currentDrag = null;
      if (overSlot(index, event.clientX, event.clientY)) placeOne(index, button);
      else { board.classList.remove('is-targeted'); button.style.zIndex = '5'; }
    });
    button.addEventListener('pointercancel', () => { currentDrag = null; board.classList.remove('is-targeted'); });
    button.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); placeOne(index, button); }
    });
    return button;
  }

  function positionScatter(animate = false) {
    const buttons = [...scatter.querySelectorAll('.work-scatter-piece')];
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const stageRect = stage.getBoundingClientRect();
    const boardRect = board.getBoundingClientRect();
    const boardScale = boardRect.width / boardWidth;
    const boardLeft = boardRect.left - stageRect.left;
    const boardTop = boardRect.top - stageRect.top;
    const boardRight = boardLeft + boardRect.width;
    const boardBottom = boardTop + boardRect.height;
    const compact = width < 1100;
    const pieceWidth = Math.min(compact ? (width < 620 ? 90 : 72) : 132, (size + margin * 2) * boardScale);
    const slots = [];
    if (compact) {
      const countAcross = width < 620 ? 4 : 6;
      const countRows = 12 / countAcross;
      for (let side = 0; side < 2; side++) {
        const start = side === 0 ? 12 : boardBottom + 12;
        const end = side === 0 ? boardTop - pieceWidth - 12 : height - pieceWidth - 12;
        for (let row = 0; row < countRows; row++) {
          for (let column = 0; column < countAcross; column++) {
            slots.push({
              left: (column + .5) * width / countAcross - pieceWidth / 2,
              top: start + (end - start) * (countRows === 1 ? 0 : row / (countRows - 1)),
              side: side === 0 ? 'top' : 'bottom'
            });
          }
        }
      }
    } else {
      for (let index = 0; index < 8; index++) {
        const left = (index + .5) * width / 8 - pieceWidth / 2;
        slots.push({ left, top: boardTop - pieceWidth - 12, side: 'top' });
        slots.push({ left, top: boardBottom + 12, side: 'bottom' });
      }
      for (let index = 0; index < 4; index++) {
        const top = boardTop + (index + .5) * boardRect.height / 4 - pieceWidth / 2;
        slots.push({ left: boardLeft - pieceWidth - 12, top, side: 'left' });
        slots.push({ left: boardRight + 12, top, side: 'right' });
      }
    }
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    const destinations = buttons.map((button, index) => {
      const slot = slots[index];
      const left = Math.max(0, Math.min(width - pieceWidth, slot.left + (Math.random() - .5) * 9));
      const top = Math.max(0, Math.min(height - pieceWidth, slot.top + (Math.random() - .5) * 7));
      button.style.width = `${pieceWidth}px`;
      button.style.height = `${pieceWidth}px`;
      const rotation = `${Math.round((Math.random() - .5) * 30)}deg`;
      if (animate) {
        button.classList.add('is-scattering');
        button.style.transitionDelay = `${(Math.random() * .4).toFixed(2)}s`;
        button.style.left = `${slot.side === 'right' || slot.side === 'bottom' ? width + 130 : -pieceWidth - 130}px`;
        button.style.top = `${top + (Math.random() - .5) * 110}px`;
        button.style.setProperty('--piece-rotation', slot.side === 'right' || slot.side === 'bottom' ? '50deg' : '-50deg');
      }
      return { button, left, top, rotation };
    });
    const settle = () => destinations.forEach(({ button, left, top, rotation }) => {
      button.style.left = `${left}px`;
      button.style.top = `${top}px`;
      button.style.setProperty('--piece-rotation', rotation);
    });
    if (animate) {
      requestAnimationFrame(() => requestAnimationFrame(settle));
      window.setTimeout(() => buttons.forEach(button => { button.classList.remove('is-scattering'); button.style.transitionDelay = ''; }), 1850);
    } else settle();
  }

  function startScatter() {
    clearTimeout(finishTimer);
    mode = 'scatter';
    stage.classList.remove('is-gallery');
    carousel.classList.remove('is-entering');
    placed.clear();
    board.hidden = false;
    board.classList.remove('is-flashing', 'is-dissolving');
    carousel.hidden = true;
    reset.disabled = false;
    hanger.classList.add('is-solved');
    piece.disabled = true;
    boardCanvas.setAttribute('aria-label', `散开的 24 块${galleryPhotos[puzzlePhotoIndex][1]}摄影作品拼图`);
    drawBoard();
    scatter.replaceChildren();
    for (let index = 0; index < total; index++) makeScatteredPiece(index);
    positionScatter(true);
    status.textContent = '24 块拼图已打散，拖动每块到对应空缺。';
  }

  function scatterAgain() {
    if (mode === 'loading-scatter') return;
    if (mode === 'gallery' && activePhoto !== puzzlePhotoIndex) {
      mode = 'loading-scatter';
      const incoming = new Image();
      incoming.onload = () => {
        photo = incoming;
        puzzlePhotoIndex = activePhoto;
        startScatter();
      };
      incoming.onerror = () => {
        mode = 'gallery';
        status.textContent = '这张照片暂时无法加载。';
      };
      incoming.src = galleryPhotos[activePhoto][0];
    } else startScatter();
  }

  piece.addEventListener('pointerdown', event => {
    if (mode !== 'initial' || event.button !== 0) return;
    event.preventDefault();
    clearTimeout(returnTimer);
    hanger.classList.remove('is-returning', 'is-fallen');
    ropeDrag = {
      id: event.pointerId, x: event.clientX, y: event.clientY, moved: false,
      baseX: parseFloat(hanger.style.getPropertyValue('--drag-x')) || 0,
      baseY: parseFloat(hanger.style.getPropertyValue('--drag-y')) || 0
    };
    piece.setPointerCapture(event.pointerId);
    hanger.classList.add('is-dragging');
  });
  piece.addEventListener('pointermove', event => {
    if (!ropeDrag || event.pointerId !== ropeDrag.id) return;
    const dx = event.clientX - ropeDrag.x;
    const dy = event.clientY - ropeDrag.y;
    if (Math.hypot(dx, dy) > 5) ropeDrag.moved = true;
    if (!ropeDrag.moved) return;
    if (Math.hypot(dx, dy) > 68) hanger.classList.add('is-detached');
    hanger.style.setProperty('--drag-x', `${ropeDrag.baseX + dx}px`);
    hanger.style.setProperty('--drag-y', `${ropeDrag.baseY + dy}px`);
    board.classList.toggle('is-targeted', overSlot(missingIndex, event.clientX, event.clientY));
  });
  piece.addEventListener('pointerup', event => {
    if (!ropeDrag || event.pointerId !== ropeDrag.id) return;
    const moved = ropeDrag.moved;
    const detached = hanger.classList.contains('is-detached');
    ropeDrag = null;
    hanger.classList.remove('is-dragging');
    board.classList.remove('is-targeted');
    if (moved && overSlot(missingIndex, event.clientX, event.clientY)) {
      placed.add(missingIndex);
      finishPuzzle();
    } else if (detached) {
      hanger.classList.add('is-fallen');
    } else if (moved) {
      hanger.classList.add('is-returning');
      hanger.style.setProperty('--drag-x', '0px');
      hanger.style.setProperty('--drag-y', '0px');
      returnTimer = window.setTimeout(() => hanger.classList.remove('is-returning', 'is-detached'), 360);
    }
  });
  piece.addEventListener('pointercancel', () => {
    ropeDrag = null;
    hanger.classList.remove('is-dragging');
    if (!hanger.classList.contains('is-fallen')) {
      hanger.style.setProperty('--drag-x', '0px');
      hanger.style.setProperty('--drag-y', '0px');
      hanger.classList.remove('is-detached');
    }
    board.classList.remove('is-targeted');
  });
  piece.addEventListener('keydown', event => {
    if (mode === 'initial' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      placed.add(missingIndex);
      finishPuzzle();
    }
  });

  reset.addEventListener('click', scatterAgain);
  carousel.addEventListener('pointerdown', event => {
    if (mode === 'gallery' && event.isPrimary) swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  carousel.addEventListener('pointerup', event => {
    if (!swipeStart || event.pointerId !== swipeStart.id) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy)) return;
    suppressCardClick = true;
    turn(dx < 0 ? 1 : -1);
    window.setTimeout(() => { suppressCardClick = false; }, 100);
  });
  carousel.addEventListener('pointercancel', () => { swipeStart = null; });
  carousel.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      turn(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  window.addEventListener('resize', () => {
    if (mode === 'gallery') renderCarousel();
    if (mode === 'scatter') positionScatter();
  });

  if (flowerMeaning) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const typed = document.createElement('span');
    typed.className = 'work-flower-typed';
    typed.setAttribute('aria-hidden', 'true');
    flowerMeaning.replaceChildren(typed);
    let revealed = false;
    let typingTimer = 0;
    let count = 0;
    let deleting = false;
    const phrase = () => revealed ? '想念你' : '鸢尾花的花语';
    const type = () => {
      const characters = Array.from(phrase());
      if (reduceMotion) { typed.textContent = phrase(); return; }
      count += deleting ? -1 : 1;
      typed.textContent = characters.slice(0, count).join('');
      let delay = deleting ? 135 : 230;
      if (count === characters.length) { deleting = true; delay = 1600; }
      else if (count === 0) { deleting = false; delay = 520; }
      typingTimer = window.setTimeout(type, delay);
    };
    const restart = () => {
      clearTimeout(typingTimer);
      count = 0;
      deleting = false;
      typed.textContent = '';
      flowerMeaning.setAttribute('aria-label', phrase());
      typingTimer = window.setTimeout(type, 180);
    };
    flowerMeaning.addEventListener('click', () => {
      revealed = !revealed;
      flowerMeaning.classList.toggle('is-revealed', revealed);
      flowerMeaning.setAttribute('aria-pressed', String(revealed));
      restart();
    });
    restart();
  }

  if (musicToggle && pageAudio) {
    const label = musicToggle.querySelector('span');
    pageAudio.volume = .5;
    const syncMusic = () => {
      const playing = !pageAudio.paused;
      musicToggle.classList.toggle('is-playing', playing);
      musicToggle.setAttribute('aria-pressed', String(playing));
      musicToggle.setAttribute('aria-label', `${playing ? '暂停' : '播放'}页面音乐：圭塘路`);
      if (label) label.textContent = playing ? '暂停音乐' : '播放音乐';
    };
    musicToggle.addEventListener('click', async () => {
      if (pageAudio.paused) {
        try { await pageAudio.play(); }
        catch (_) { if (label) label.textContent = '无法播放'; }
      } else pageAudio.pause();
    });
    pageAudio.addEventListener('play', syncMusic);
    pageAudio.addEventListener('pause', syncMusic);
  }

  photo.onload = () => { drawBoard(); drawDetached(pieceCanvas, missingColumn, missingRow); };
  photo.onerror = () => { status.textContent = '摄影作品暂时无法加载。'; };
  photo.src = galleryPhotos[2][0];
})();
