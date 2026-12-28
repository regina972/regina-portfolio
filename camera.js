(() => {
  const video = document.querySelector('#camera-preview');
  const placeholder = document.querySelector('#camera-placeholder');
  const viewfinder = document.querySelector('#camera-viewfinder');
  const toggle = document.querySelector('#camera-toggle');
  const shutter = document.querySelector('#camera-shutter');
  const flash = document.querySelector('#camera-flash');
  const status = document.querySelector('#camera-status');
  const boardSection = document.querySelector('#photo-board');
  const board = document.querySelector('#photo-board-list');
  const empty = document.querySelector('#photo-board-empty');
  const dialog = document.querySelector('#camera-dialog');
  const dialogTitle = document.querySelector('#camera-dialog-title');
  const dialogMessage = document.querySelector('#camera-dialog-message');
  const dialogConfirm = document.querySelector('#camera-dialog-confirm');
  const dialogClose = document.querySelector('#camera-dialog-close');
  const drawing = document.querySelector('#camera-drawing');
  const undo = document.querySelector('#camera-undo');
  const clear = document.querySelector('#camera-clear');
  const drop = document.querySelector('#camera-drop');
  const colors = [...document.querySelectorAll('[data-draw-color]')];
  if (!video || !placeholder || !viewfinder || !toggle || !shutter || !flash || !status || !boardSection || !board || !empty || !dialog || !dialogTitle || !dialogMessage || !dialogConfirm || !dialogClose) return;

  const ink = drawing.getContext('2d');
  let strokes = [];
  let activeStroke = null;
  let drawWidth = 0;
  let drawHeight = 0;
  let selectedColor = colors[0].dataset.drawColor;
  let fallFrame = 0;
  let lastFallTime = 0;
  let fallStarted = 0;

  function updateDrawingTools() {
    undo.disabled = clear.disabled = !strokes.length;
    drop.disabled = !strokes.some(stroke => !stroke.dropped && stroke !== activeStroke);
  }

  function paint() {
    ink.clearRect(0, 0, drawWidth, drawHeight);
    for (const stroke of strokes) {
      const points = stroke.points;
      if (!points.length) continue;
      ink.beginPath();
      ink.strokeStyle = stroke.color;
      ink.fillStyle = stroke.color;
      ink.lineWidth = 5;
      ink.lineCap = 'round';
      ink.lineJoin = 'round';
      if (points.length === 1) {
        ink.arc(points[0].x, points[0].y, 2.5, 0, Math.PI * 2);
        ink.fill();
      } else {
        ink.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) ink.lineTo(points[i].x, points[i].y);
        ink.stroke();
      }
    }
  }

  function resizeDrawing() {
    const width = drawing.clientWidth;
    const height = drawing.clientHeight;
    if (!width || !height) return;
    if (drawWidth && drawHeight) {
      const sx = width / drawWidth;
      const sy = height / drawHeight;
      for (const stroke of strokes) for (const point of stroke.points) {
        point.x *= sx; point.px *= sx;
        point.y *= sy; point.py *= sy;
      }
      for (const stroke of strokes) if (stroke.lengths) {
        stroke.lengths = stroke.points.slice(1).map((point, index) => Math.hypot(point.x - stroke.points[index].x, point.y - stroke.points[index].y));
      }
    }
    drawWidth = width;
    drawHeight = height;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    drawing.width = Math.round(width * ratio);
    drawing.height = Math.round(height * ratio);
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint();
  }

  function pointFromEvent(event) {
    const rect = drawing.getBoundingClientRect();
    return { x: Math.max(3, Math.min(drawWidth - 3, event.clientX - rect.left)), y: Math.max(3, Math.min(drawHeight - 3, event.clientY - rect.top)) };
  }

  drawing.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.preventDefault();
    drawing.setPointerCapture(event.pointerId);
    const { x, y } = pointFromEvent(event);
    activeStroke = { color: selectedColor, dropped: false, points: [{ x, y, px: x, py: y }] };
    strokes.push(activeStroke);
    updateDrawingTools();
    paint();
  });
  drawing.addEventListener('pointermove', event => {
    if (!activeStroke || !drawing.hasPointerCapture(event.pointerId)) return;
    const { x, y } = pointFromEvent(event);
    const points = activeStroke.points;
    const last = points[points.length - 1];
    if (Math.hypot(x - last.x, y - last.y) < 5) return;
    points.push({ x, y, px: x, py: y });
    paint();
  });
  function finishStroke() { activeStroke = null; updateDrawingTools(); }
  drawing.addEventListener('pointerup', finishStroke);
  drawing.addEventListener('pointercancel', finishStroke);
  colors.forEach(button => button.addEventListener('click', () => {
    selectedColor = button.dataset.drawColor;
    colors.forEach(color => {
      const selected = color === button;
      color.classList.toggle('is-selected', selected);
      color.setAttribute('aria-pressed', String(selected));
    });
  }));
  undo.addEventListener('click', () => {
    strokes.pop();
    paint();
    updateDrawingTools();
  });
  clear.addEventListener('click', () => {
    strokes = [];
    cancelAnimationFrame(fallFrame);
    fallFrame = 0;
    paint();
    updateDrawingTools();
  });

  function fall(time) {
    const dt = Math.min((time - lastFallTime) / 16.67 || 1, 2);
    lastFallTime = time;
    const floor = drawHeight - 4;
    let moving = false;
    for (const stroke of strokes.filter(item => item.dropped && !item.settled)) {
      const points = stroke.points;
      for (const point of points) {
        const vx = (point.x - point.px) * .985;
        const vy = (point.y - point.py) * .985;
        point.px = point.x;
        point.py = point.y;
        point.x += vx * dt;
        point.y += vy * dt + .58 * dt * dt;
        if (point.y > floor) { point.y = floor; point.py = point.y + vy * .12; }
        point.x = Math.max(3, Math.min(drawWidth - 3, point.x));
      }
      for (let pass = 0; pass < 5; pass++) {
        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1], b = points[i];
          const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const difference = (length - stroke.lengths[i - 1]) / length * .5;
          const dx = (b.x - a.x) * difference, dy = (b.y - a.y) * difference;
          a.x += dx; a.y += dy; b.x -= dx; b.y -= dy;
        }
        for (const point of points) {
          point.x = Math.max(3, Math.min(drawWidth - 3, point.x));
          point.y = Math.min(floor, point.y);
        }
      }
      if (points.some(point => point.y < floor - 1 || Math.abs(point.y - point.py) > .5)) moving = true;
    }
    paint();
    if (moving && time - fallStarted < 7000) fallFrame = requestAnimationFrame(fall);
    else {
      strokes.forEach(stroke => { if (stroke.dropped) stroke.settled = true; });
      fallFrame = 0;
      setStatus('画笔已经落下，可以继续画，也可以拍照。');
    }
  }

  drop.addEventListener('click', () => {
    const fresh = strokes.filter(stroke => !stroke.dropped && stroke !== activeStroke);
    if (!fresh.length) return;
    for (const stroke of fresh) {
      stroke.dropped = true;
      stroke.settled = false;
      stroke.lengths = stroke.points.slice(1).map((point, index) => Math.hypot(point.x - stroke.points[index].x, point.y - stroke.points[index].y));
    }
    updateDrawingTools();
    if (!fallFrame) {
      lastFallTime = 0;
      fallStarted = performance.now();
      fallFrame = requestAnimationFrame(fall);
    }
    setStatus('画笔正在掉落…');
  });
  new ResizeObserver(resizeDrawing).observe(drawing);

  let stream = null;
  let busy = false;
  let dialogAction = null;
  const objectUrls = new Set();
  const setStatus = message => { status.textContent = message; };
  const updateEmpty = () => {
    const hasPhotos = board.children.length > 0;
    boardSection.hidden = !hasPhotos;
    empty.hidden = hasPhotos;
  };

  function closeDialog() {
    if (dialog.close) dialog.close();
    else dialog.removeAttribute('open');
  }

  function showDialog(title, message, confirmText, action) {
    dialogTitle.textContent = title;
    dialogMessage.textContent = message;
    dialogConfirm.textContent = confirmText;
    dialogAction = action;
    if (!dialog.open) {
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }

  function showOpenDialog() {
    showDialog('打开摄像头', '要打开摄像头拍照吗？浏览器接下来会请求摄像头权限。', '打开摄像头', startCamera);
  }

  dialogConfirm.addEventListener('click', () => {
    const action = dialogAction;
    dialogAction = null;
    closeDialog();
    action?.();
  });
  dialogClose.addEventListener('click', () => {
    dialogAction = null;
    closeDialog();
  });

  function openDatabase() {
    if (!('indexedDB' in window)) return Promise.resolve(null);
    return new Promise(resolve => {
      try {
        const request = indexedDB.open('regina-photo-board', 1);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains('photos')) {
            request.result.createObjectStore('photos', { keyPath: 'id' });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
        request.onblocked = () => resolve(null);
      } catch (_) { resolve(null); }
    });
  }

  const database = openDatabase();

  async function readPhotos() {
    const db = await database;
    if (!db) return [];
    return new Promise(resolve => {
      try {
        const request = db.transaction('photos', 'readonly').objectStore('photos').getAll();
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => resolve([]);
      } catch (_) { resolve([]); }
    });
  }

  async function storePhoto(photo) {
    const db = await database;
    if (!db) return false;
    return new Promise(resolve => {
      try {
        const transaction = db.transaction('photos', 'readwrite');
        transaction.objectStore('photos').put(photo);
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => resolve(false);
        transaction.onabort = () => resolve(false);
      } catch (_) { resolve(false); }
    });
  }

  async function deletePhoto(id) {
    const db = await database;
    if (!db) return;
    try {
      db.transaction('photos', 'readwrite').objectStore('photos').delete(id);
    } catch (_) {}
  }

  function pinPhoto(photo) {
    const url = URL.createObjectURL(photo.blob);
    objectUrls.add(url);
    const card = document.createElement('article');
    card.className = 'photo-print';
    card.style.setProperty('--photo-tilt', `${[-3, 2, -1, 3][board.children.length % 4]}deg`);

    const image = document.createElement('img');
    image.src = url;
    image.alt = '拍摄的照片';
    const footer = document.createElement('div');
    footer.className = 'photo-print-footer';
    const date = document.createElement('time');
    date.dateTime = new Date(photo.createdAt).toISOString();
    date.textContent = new Date(photo.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    const remove = document.createElement('button');
    remove.className = 'photo-remove';
    remove.type = 'button';
    remove.textContent = '取下';
    remove.setAttribute('aria-label', `取下 ${date.textContent} 拍摄的照片`);
    remove.addEventListener('click', async () => {
      await deletePhoto(photo.id);
      URL.revokeObjectURL(url);
      objectUrls.delete(url);
      card.remove();
      updateEmpty();
    });
    footer.append(date, remove);
    card.append(image, footer);
    board.prepend(card);
    updateEmpty();
  }

  async function animateCapture(blob) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const url = URL.createObjectURL(blob);
    objectUrls.add(url);
    const ghost = document.createElement('img');
    ghost.className = 'camera-capture-ghost';
    ghost.src = url;
    ghost.alt = '';
    viewfinder.append(ghost);
    await new Promise(resolve => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        resolve();
      };
      ghost.addEventListener('animationend', finish, { once: true });
      setTimeout(finish, 780);
    });
    ghost.remove();
    URL.revokeObjectURL(url);
    objectUrls.delete(url);
  }

  function stopCamera(message = '摄像头已关闭。') {
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
    video.pause();
    video.srcObject = null;
    video.hidden = true;
    placeholder.hidden = false;
    shutter.disabled = true;
    toggle.textContent = '打开摄像头';
    if (message) setStatus(message);
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('摄像头未开启。');
      showDialog('无法打开摄像头', '当前环境无法访问摄像头。请通过 HTTPS 或本地服务器打开页面。', '重试', startCamera);
      return;
    }
    busy = true;
    toggle.disabled = true;
    setStatus('正在打开摄像头…');
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'user' }, width: { ideal: 1280 }, height: { ideal: 960 } }
      });
      stream = nextStream;
      video.srcObject = stream;
      video.classList.add('is-mirrored');
      video.hidden = false;
      placeholder.hidden = true;
      await video.play();
      toggle.textContent = '关闭摄像头';
      shutter.disabled = false;
      setStatus('镜头已准备好，按红色快门拍照。');
    } catch (error) {
      stopCamera('');
      setStatus('摄像头未开启。');
      if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
        showDialog('摄像头权限未开启', '摄像头权限未开启，请在浏览器设置中允许访问后重试。', '重试', startCamera);
      } else if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
        showDialog('没有找到摄像头', '没有找到可用摄像头。', '重试', startCamera);
      } else {
        showDialog('无法打开摄像头', '摄像头暂时无法打开，请重试。', '重试', startCamera);
      }
    } finally {
      busy = false;
      toggle.disabled = false;
    }
  }

  toggle.addEventListener('click', () => {
    if (busy) return;
    if (stream) stopCamera();
    else showOpenDialog();
  });

  shutter.addEventListener('click', async () => {
    if (!stream || busy) return;
    if (!video.videoWidth || !video.videoHeight) {
      setStatus('画面还没有准备好，请稍后再试。');
      return;
    }
    busy = true;
    shutter.disabled = true;
    try {
      const canvas = document.createElement('canvas');
      const frameRatio = drawWidth / drawHeight;
      canvas.width = Math.min(video.videoWidth, 1280);
      canvas.height = Math.round(canvas.width / frameRatio);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas unavailable');
      const sourceWidth = Math.min(video.videoWidth, video.videoHeight * frameRatio);
      const sourceHeight = Math.min(video.videoHeight, video.videoWidth / frameRatio);
      const sourceX = (video.videoWidth - sourceWidth) / 2;
      const sourceY = (video.videoHeight - sourceHeight) / 2;
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
      context.drawImage(video, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.drawImage(drawing, 0, 0, canvas.width, canvas.height);
      flash.classList.remove('is-flashing');
      void flash.offsetWidth;
      flash.classList.add('is-flashing');
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .86));
      if (!blob) throw new Error('Photo unavailable');
      const photo = {
        id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        createdAt: Date.now(), blob
      };
      const saved = storePhoto(photo);
      await animateCapture(blob);
      pinPhoto(photo);
      requestAnimationFrame(() => boardSection.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
      setStatus(await saved ? '拍好了！照片已贴到下方的小黑板。' : '拍好了！照片已贴上；此浏览器中刷新页面可能无法保留。');
    } catch (_) {
      setStatus('照片没有保存成功，请再拍一次。');
    } finally {
      busy = false;
      shutter.disabled = !stream;
    }
  });

  readPhotos().then(photos => {
    photos.sort((a, b) => a.createdAt - b.createdAt).forEach(pinPhoto);
    updateEmpty();
  });
  requestAnimationFrame(showOpenDialog);
  window.addEventListener('pagehide', () => {
    stopCamera('');
    objectUrls.forEach(url => URL.revokeObjectURL(url));
  });
})();
