(() => {
  const stage = document.querySelector('#work-puzzle-stage');
  const board = document.querySelector('#work-puzzle-board');
  const boardCanvas = document.querySelector('#work-puzzle-canvas');
  const scatter = document.querySelector('#work-puzzle-scatter');
  const hanger = document.querySelector('#work-puzzle-hanger');
  const hangingViewport = hanger?.closest('.work-hanging-viewport');
  const piece = document.querySelector('#work-puzzle-piece');
  const pieceCanvas = document.querySelector('#work-puzzle-piece-canvas');
  const status = document.querySelector('#work-puzzle-status');
  const reset = document.querySelector('#work-puzzle-reset');
  const album = document.querySelector('#work-photo-album');
  const albumReader = document.querySelector('#work-album-reader');
  const albumMotion = document.querySelector('#work-album-motion');
  const albumBackMotion = document.querySelector('#work-album-back-motion');
  const albumPage = document.querySelector('#work-album-page');
  const albumCover = document.querySelector('#work-album-cover');
  const albumLibrary = document.querySelector('#work-album-library');
  const libraryBooks = {
    green: document.querySelector('#work-album-library-current'),
    blue: document.querySelector('#work-album-library-blue')
  };
  const albumPhoto = document.querySelector('#work-album-photo');
  const albumTurnsheet = document.querySelector('#work-album-turnsheet');
  const albumTurnPhoto = document.querySelector('#work-album-turn-photo');
  const albumPrev = document.querySelector('#work-album-prev');
  const albumNext = document.querySelector('#work-album-next');
  const flowerMeaning = document.querySelector('#work-flower-meaning');
  const musicToggle = document.querySelector('#work-music-toggle');
  const pageAudio = document.querySelector('#work-page-audio');
  if (![stage, board, boardCanvas, scatter, hanger, piece, pieceCanvas, status, reset, album, albumReader, albumMotion, albumBackMotion, albumPage, albumCover, albumLibrary, libraryBooks.green, libraryBooks.blue, albumPhoto, albumTurnsheet, albumTurnPhoto, albumPrev, albumNext].every(Boolean)) return;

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
  const greenPhotos = [
    ['摄影作品/鸢尾花.jpg', '鸢尾花'],
    ['摄影作品/林中长椅.jpg', '林中长椅'],
    ['摄影作品/湖岸.jpg', '湖岸'],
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
    ['摄影作品/晴空树影.jpg', '晴空树影'],
    ['摄影作品/浮萍双鸭.jpg', '浮萍双鸭'],
    ['摄影作品/水边白花.jpg', '水边白花'],
    ['摄影作品/松树与白天.jpg', '松树与白天'],
    ['摄影作品/柳畔白鸢尾.jpg', '柳畔白鸢尾'],
    ['摄影作品/紫鸢尾近景.jpg', '紫鸢尾近景'],
    ['摄影作品/松影鸢尾一.jpg', '松影鸢尾一'],
    ['摄影作品/草地救生圈.jpg', '草地救生圈'],
    ['摄影作品/暗处雏菊一.jpg', '暗处雏菊一'],
    ['摄影作品/蓝白碎花.jpg', '蓝白碎花'],
    ['摄影作品/暗处雏菊二.jpg', '暗处雏菊二'],
    ['摄影作品/松影鸢尾二.jpg', '松影鸢尾二'],
    ['摄影作品/树梢留白.jpg', '树梢留白']
  ];
  const bluePhotos = [
    ['摄影作品/水城/海边建筑与云.jpg', '海边建筑与云'],
    ['摄影作品/水城/椰影蓝天.jpg', '椰影蓝天'],
    ['摄影作品/水城/蓝湖与船.jpg', '蓝湖与船'],
    ['摄影作品/水城/椰影海滨步道.jpg', '椰影海滨步道'],
    ['摄影作品/水城/瓷屋.jpg', '瓷屋'],
    ['摄影作品/水城/夜色湖面.jpg', '夜色湖面']
  ];
  const albums = { green: greenPhotos, blue: bluePhotos };
  let activeAlbumKey = 'green';
  let galleryPhotos = greenPhotos;
  let photo = new Image();
  let puzzlePhotoIndex = 0;
  const placed = new Set(Array.from({ length: total }, (_, index) => index).filter(index => index !== missingIndex));
  let mode = 'initial';
  let activePhoto = 0;
  let ropeDrag = null;
  let returnTimer = 0;
  let finishTimer = 0;
  let switching = false;
  let swipeStart = null;
  let suppressPageClick = false;
  let motionFrame = 0;
  let motionToken = 0;
  let motionTimeout = 0;
  const pageStrips = [];
  const stripCount = 14;
  let currentTurnAngle = 0;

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

  function renderAlbum() {
    const [source, label] = galleryPhotos[activePhoto];
    albumPhoto.src = source;
    albumPhoto.alt = label;
  }

  function setActiveAlbum(key) {
    activeAlbumKey = key;
    galleryPhotos = albums[key];
    activePhoto = 0;
    puzzlePhotoIndex = 0;
    const front = albumCover.querySelector('.work-album-cover-front');
    front.classList.toggle('is-green', key === 'green');
    front.classList.toggle('is-blue', key === 'blue');
    front.querySelector('.work-album-cover-window').src = galleryPhotos[0][0];
    front.querySelector('.work-album-cover-title').textContent = key === 'green' ? '郁色' : '水城';
    albumPage.dataset.album = key;
  }

  const currentLibraryBook = () => libraryBooks[activeAlbumKey];

  const pageGeometry = [
    [8, 172, 57, 648, 428],
    [8.25, 132, 40, 700, 462],
    [8.5, 102, 26, 740, 489],
    [9.2, 102, 26, 740, 489]
  ];
  const turnGeometry = [
    [9.3, 0], [9.5, 8], [9.75, 28], [10, 60], [10.25, 86], [10.5, 120], [10.8, 180]
  ];

  function interpolate(points, time) {
    if (time <= points[0][0]) return points[0].slice(1);
    for (let index = 1; index < points.length; index++) {
      if (time > points[index][0]) continue;
      const previous = points[index - 1];
      const next = points[index];
      const fraction = (time - previous[0]) / (next[0] - previous[0]);
      return previous.slice(1).map((value, position) => value + (next[position + 1] - value) * fraction);
    }
    return points.at(-1).slice(1);
  }

  function setPageGeometry(time) {
    const [x, y, width, height] = interpolate(pageGeometry, time);
    for (const surface of [albumPage, albumCover]) {
      surface.style.left = `${x / 960 * 100}%`;
      surface.style.top = `${y / 540 * 100}%`;
      surface.style.width = `${width / 960 * 100}%`;
      surface.style.height = `${height / 540 * 100}%`;
    }
  }

  function buildPageMesh() {
    for (let index = 0; index < stripCount; index++) {
      const strip = document.createElement('div');
      strip.className = 'work-album-sheet-strip';
      const front = document.createElement('div');
      front.className = 'work-album-sheet-front';
      const image = document.createElement('img');
      image.alt = '';
      image.src = albumTurnPhoto.src;
      front.append(image);
      const back = document.createElement('div');
      back.className = 'work-album-sheet-back';
      strip.append(front, back);
      albumTurnsheet.append(strip);
      pageStrips.push({ strip, image });
    }
  }

  function setTurnPhoto(source) {
    albumTurnPhoto.src = source;
    pageStrips.forEach(({ image }) => { image.src = source; });
  }

  function renderPageMesh(angle) {
    currentTurnAngle = angle;
    const width = albumPage.clientWidth;
    const height = albumPage.clientHeight;
    if (!width || !height) return;
    const slice = width / stripCount;
    const progress = angle / 180;
    const bend = Math.sin(Math.PI * progress) * .16;
    let x = 0;
    let z = 0;
    albumTurnsheet.style.setProperty('--page-fold-shadow', String(Math.sin(Math.PI * progress) * .55));
    pageStrips.forEach(({ strip, image }, index) => {
      const wave = Math.sin((index + .5) / stripCount * Math.PI * 2) * bend;
      const rotation = -angle * Math.PI / 180 + wave;
      strip.style.width = `${slice + .6}px`;
      strip.style.transform = `translate3d(${x}px, 0, ${z}px) rotateY(${rotation}rad)`;
      image.style.left = `${width * .042 - index * slice}px`;
      image.style.top = `${height * .059}px`;
      image.style.width = `${width * .916}px`;
      image.style.height = `${height * .882}px`;
      x += slice * Math.cos(rotation);
      z -= slice * Math.sin(rotation);
    });
  }

  buildPageMesh();

  function stopMotion() {
    motionToken++;
    cancelAnimationFrame(motionFrame);
    clearTimeout(motionTimeout);
    [albumMotion, albumBackMotion].forEach(video => video.pause());
  }

  function showMotion(video) {
    [albumMotion, albumBackMotion].forEach(item => { item.hidden = item !== video; });
  }

  function playSegment(video, start, end, onFrame, onFinish) {
    stopMotion();
    const token = motionToken;
    showMotion(video);
    let finished = false;
    const startedAt = performance.now();
    const complete = () => {
      if (finished || token !== motionToken) return;
      finished = true;
      cancelAnimationFrame(motionFrame);
      clearTimeout(motionTimeout);
      video.pause();
      onFrame(end);
      onFinish();
    };
    const tick = () => {
      if (token !== motionToken || finished) return;
      const elapsedTime = start + (performance.now() - startedAt) / 1000;
      const mediaTime = !video.paused && video.readyState > 1 ? video.currentTime : start;
      const time = Math.max(elapsedTime, mediaTime);
      onFrame(Math.min(time, end));
      if (time >= end - .04) complete();
      else motionFrame = requestAnimationFrame(tick);
    };
    const playVideo = () => {
      if (finished || token !== motionToken) return;
      const playback = video.play();
      if (playback?.catch) playback.catch(() => {});
    };
    const seekVideo = () => {
      if (finished || token !== motionToken) return;
      if (Math.abs(video.currentTime - start) < .035) { playVideo(); return; }
      video.addEventListener('seeked', playVideo, { once: true });
      try { video.currentTime = start; } catch (_) {}
    };
    if (video.readyState === 0) video.addEventListener('loadedmetadata', seekVideo, { once: true });
    else seekVideo();
    onFrame(start);
    motionFrame = requestAnimationFrame(tick);
    motionTimeout = window.setTimeout(complete, (end - start) * 1800 + 1200);
  }

  function finishZoom() {
    mode = 'gallery';
    switching = false;
    reset.disabled = false;
    status.textContent = '点击左侧留白返回上一页，点击照片右侧、使用方向键或横向滑动翻页。';
    albumReader.focus({ preventScroll: true });
  }

  function beginZoom() {
    mode = 'zoom';
    reset.disabled = true;
    albumPage.hidden = false;
    albumPage.classList.remove('is-back-cover');
    setPageGeometry(8);
    renderAlbum();
    playSegment(albumMotion, 8, 9.2, setPageGeometry, finishZoom);
  }

  async function animateCover(from, to) {
    albumCover.hidden = false;
    albumCover.style.transform = from;
    const animation = albumCover.animate(
      [{ transform: from }, { transform: to }],
      { duration: 1150, easing: 'cubic-bezier(.3,.06,.18,1)', fill: 'forwards' }
    );
    await animation.finished.catch(() => {});
    albumCover.style.transform = to;
    animation.cancel();
  }

  async function flyCover(from, to) {
    const image = albumCover.querySelector('.work-album-cover-front').cloneNode(true);
    image.className = `work-album-flight-cover work-album-book-art is-${activeAlbumKey}`;
    image.style.left = `${from.left}px`;
    image.style.top = `${from.top}px`;
    image.style.width = `${from.width}px`;
    image.style.height = `${from.height}px`;
    document.body.append(image);
    const dx = to.left - from.left;
    const dy = to.top - from.top;
    const scaleX = to.width / from.width;
    const scaleY = to.height / from.height;
    const animation = image.animate(
      [{ transform: 'translate(0, 0) scale(1, 1)' }, { transform: `translate(${dx}px, ${dy}px) scale(${scaleX}, ${scaleY})` }],
      { duration: 900, easing: 'cubic-bezier(.22,.72,.2,1)', fill: 'forwards' }
    );
    await animation.finished.catch(() => {});
    image.remove();
  }

  async function closeToLibrary() {
    if (mode !== 'gallery' && mode !== 'back-cover') return;
    mode = 'closing';
    switching = true;
    reset.disabled = true;
    stopMotion();
    setPageGeometry(9.2);
    albumReader.classList.add('is-cover-closing');
    await animateCover('rotateY(-179deg)', 'rotateY(0deg)');
    const start = albumCover.getBoundingClientRect();
    albumLibrary.hidden = false;
    currentLibraryBook().style.visibility = 'hidden';
    const destination = currentLibraryBook().getBoundingClientRect();
    album.hidden = true;
    await flyCover(start, destination);
    albumReader.classList.remove('is-cover-closing');
    currentLibraryBook().style.visibility = '';
    reset.hidden = true;
    reset.disabled = false;
    mode = 'library';
    switching = false;
    status.textContent = '相册已合上。点击封面可再次翻开。';
    currentLibraryBook().focus({ preventScroll: true });
    currentLibraryBook().scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function openFromLibrary(key) {
    if (mode !== 'library' || switching) return;
    mode = 'opening';
    switching = true;
    setActiveAlbum(key);
    renderAlbum();
    albumPage.classList.remove('is-back-cover');
    albumPage.hidden = false;
    albumTurnsheet.classList.remove('is-turning');
    setPageGeometry(9.2);
    showMotion(albumMotion);
    albumMotion.currentTime = 9.2;
    albumCover.hidden = false;
    albumCover.style.transform = 'rotateY(0deg)';
    albumReader.classList.add('is-cover-closing');
    album.hidden = false;
    album.style.visibility = 'hidden';
    const start = currentLibraryBook().getBoundingClientRect();
    const destination = albumCover.getBoundingClientRect();
    currentLibraryBook().style.visibility = 'hidden';
    await flyCover(start, destination);
    album.style.visibility = '';
    albumLibrary.hidden = true;
    albumReader.classList.remove('is-cover-closing');
    await animateCover('rotateY(0deg)', 'rotateY(-179deg)');
    albumCover.hidden = true;
    currentLibraryBook().style.visibility = '';
    reset.hidden = false;
    mode = 'gallery';
    switching = false;
    status.textContent = '点击左侧留白返回上一页，点击照片右侧或滑动继续翻页。';
    albumReader.focus({ preventScroll: true });
    albumReader.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function turn(direction) {
    if (mode !== 'gallery' || switching) return;
    const target = activePhoto + direction;
    if (target < 0) { closeToLibrary(); return; }
    if (target > galleryPhotos.length) return;
    switching = true;
    reset.disabled = true;
    setPageGeometry(9.2);
    albumTurnsheet.classList.add('is-turning');
    if (direction > 0) {
      mode = 'turn-next';
      setTurnPhoto(galleryPhotos[activePhoto][0]);
      if (target === galleryPhotos.length) albumPage.classList.add('is-back-cover');
      else albumPhoto.src = galleryPhotos[target][0];
      renderPageMesh(0);
      playSegment(albumMotion, 9.3, 10.8, time => {
        renderPageMesh(interpolate(turnGeometry, time)[0]);
      }, () => {
        activePhoto = target;
        albumTurnsheet.classList.remove('is-turning');
        if (target === galleryPhotos.length) {
          mode = 'back-cover';
          status.textContent = '已经翻到封底，相册即将合上。';
          window.setTimeout(closeToLibrary, 650);
        } else {
          showMotion(albumMotion);
          albumMotion.currentTime = 9.2;
          renderAlbum();
          mode = 'gallery';
          switching = false;
          reset.disabled = false;
        }
      });
    } else {
      mode = 'turn-prev';
      setTurnPhoto(galleryPhotos[target][0]);
      renderPageMesh(180);
      playSegment(albumBackMotion, 0, 1.5, time => {
        renderPageMesh(interpolate(turnGeometry, 10.8 - time)[0]);
      }, () => {
        activePhoto = target;
        renderAlbum();
        albumTurnsheet.classList.remove('is-turning');
        showMotion(albumMotion);
        albumMotion.currentTime = 9.2;
        mode = 'gallery';
        switching = false;
        reset.disabled = false;
      });
    }
  }

  function finishPuzzle() {
    mode = 'finishing';
    stopMotion();
    activePhoto = puzzlePhotoIndex;
    scatter.replaceChildren();
    hanger.classList.remove('is-dragging', 'is-returning', 'is-fallen', 'is-detached', 'is-floating');
    hanger.classList.add('is-solved');
    hanger.style.setProperty('--drag-x', '0px');
    hanger.style.setProperty('--drag-y', '0px');
    board.classList.remove('is-targeted');
    board.hidden = false;
    album.hidden = true;
    album.style.visibility = '';
    albumLibrary.hidden = true;
    albumCover.hidden = true;
    albumReader.classList.remove('is-cover-closing');
    albumPage.hidden = false;
    albumPage.classList.remove('is-back-cover');
    albumTurnsheet.classList.remove('is-turning');
    showMotion(albumMotion);
    albumMotion.currentTime = 8;
    setPageGeometry(8);
    drawBoard(true);
    board.classList.add('is-flashing');
    status.textContent = '照片已拼好，相册正在展开。';
    boardCanvas.setAttribute('aria-label', `完整的${galleryPhotos[puzzlePhotoIndex][1]}摄影作品`);
    reset.hidden = false;
    reset.disabled = true;
    clearTimeout(finishTimer);
    finishTimer = window.setTimeout(() => {
      board.classList.remove('is-flashing');
      drawSeamless();
      stage.classList.add('is-album');
      album.classList.add('is-entering');
      album.hidden = false;
      albumReader.scrollIntoView({ behavior: 'smooth', block: 'center' });
      beginZoom();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        album.classList.remove('is-entering');
        board.classList.add('is-dissolving');
      }));
      finishTimer = window.setTimeout(() => {
        board.hidden = true;
        board.classList.remove('is-dissolving');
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
    stopMotion();
    mode = 'scatter';
    stage.classList.remove('is-album');
    album.classList.remove('is-entering');
    album.style.visibility = '';
    albumLibrary.hidden = true;
    albumCover.hidden = true;
    albumReader.classList.remove('is-cover-closing');
    albumPage.hidden = false;
    albumPage.classList.remove('is-back-cover');
    albumTurnsheet.classList.remove('is-turning');
    showMotion(albumMotion);
    switching = false;
    placed.clear();
    board.hidden = false;
    board.classList.remove('is-flashing', 'is-dissolving');
    album.hidden = true;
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
    const selectedPhoto = Math.min(activePhoto, galleryPhotos.length - 1);
    if (mode === 'gallery' || mode === 'library') {
      const previousMode = mode;
      mode = 'loading-scatter';
      const incoming = new Image();
      incoming.onload = () => {
        photo = incoming;
        puzzlePhotoIndex = selectedPhoto;
        startScatter();
      };
      incoming.onerror = () => {
        mode = previousMode;
        status.textContent = '这张照片暂时无法加载。';
      };
      incoming.src = galleryPhotos[selectedPhoto][0];
    } else startScatter();
  }

  function floatPieceIntoPlace() {
    if (mode !== 'initial') return;
    mode = 'piece-falling';
    piece.disabled = true;
    clearTimeout(returnTimer);
    const from = pieceCanvas.getBoundingClientRect();
    const boardRect = boardCanvas.getBoundingClientRect();
    const scaleX = boardRect.width / boardWidth;
    const scaleY = boardRect.height / boardHeight;
    const targetLeft = boardRect.left + window.scrollX + missingColumn * size * scaleX;
    const targetTop = boardRect.top + window.scrollY + missingRow * size * scaleY;
    const dx = targetLeft - from.left - window.scrollX;
    const dy = targetTop - from.top - window.scrollY;
    const finalScaleX = (size + margin * 2) * scaleX / from.width;
    const finalScaleY = (size + margin * 2) * scaleY / from.height;
    const flyingPiece = document.createElement('canvas');
    flyingPiece.width = pieceCanvas.width;
    flyingPiece.height = pieceCanvas.height;
    flyingPiece.getContext('2d').drawImage(pieceCanvas, 0, 0);
    Object.assign(flyingPiece.style, {
      position: 'absolute', zIndex: '999', pointerEvents: 'none',
      left: `${from.left + window.scrollX}px`, top: `${from.top + window.scrollY}px`,
      width: `${from.width}px`, height: `${from.height}px`,
      transformOrigin: 'top left', filter: 'drop-shadow(0 9px 9px rgba(24, 19, 27, .28))'
    });
    document.body.append(flyingPiece);
    hanger.classList.add('is-detached', 'is-floating');
    status.textContent = '拼图块正飘向照片缺口。';
    const land = () => {
      flyingPiece.remove();
      placed.add(missingIndex);
      finishPuzzle();
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !flyingPiece.animate) {
      land();
      return;
    }
    const animation = flyingPiece.animate([
      { transform: 'translate(0, 0) rotate(0deg) scale(1)' },
      { transform: `translate(${dx * .26 + 16}px, ${dy * .25}px) rotate(8deg) scale(${1 + (finalScaleX - 1) * .2}, ${1 + (finalScaleY - 1) * .2})`, offset: .28 },
      { transform: `translate(${dx * .63 - 12}px, ${dy * .61}px) rotate(-6deg) scale(${1 + (finalScaleX - 1) * .6}, ${1 + (finalScaleY - 1) * .6})`, offset: .64 },
      { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${finalScaleX}, ${finalScaleY})` }
    ], { duration: 1900, easing: 'cubic-bezier(.25,.46,.3,1)', fill: 'forwards' });
    animation.finished.then(land, land);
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
    hangingViewport?.classList.add('is-puzzle-dragging');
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
    hangingViewport?.classList.remove('is-puzzle-dragging');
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
    } else floatPieceIntoPlace();
  });
  piece.addEventListener('pointercancel', () => {
    ropeDrag = null;
    hanger.classList.remove('is-dragging');
    hangingViewport?.classList.remove('is-puzzle-dragging');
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
      floatPieceIntoPlace();
    }
  });

  reset.addEventListener('click', scatterAgain);
  Object.entries(libraryBooks).forEach(([key, book]) => {
    book.addEventListener('click', () => openFromLibrary(key));
  });
  albumPrev.addEventListener('click', () => { if (!suppressPageClick) turn(-1); });
  albumNext.addEventListener('click', () => { if (!suppressPageClick) turn(1); });
  albumReader.addEventListener('pointerdown', event => {
    if (mode === 'gallery' && event.isPrimary) swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  albumReader.addEventListener('pointerup', event => {
    if (!swipeStart || event.pointerId !== swipeStart.id) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy)) return;
    suppressPageClick = true;
    turn(dx < 0 ? 1 : -1);
    window.setTimeout(() => { suppressPageClick = false; }, 180);
  });
  albumReader.addEventListener('pointercancel', () => { swipeStart = null; });
  albumReader.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      turn(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  window.addEventListener('resize', () => {
    if (mode === 'scatter') positionScatter();
    if (mode === 'turn-next' || mode === 'turn-prev') renderPageMesh(currentTurnAngle);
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
  photo.src = galleryPhotos[puzzlePhotoIndex][0];
})();
