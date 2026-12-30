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
  const collapsePage = document.querySelector('#camera-page-collapse');
  const drawing = document.querySelector('#camera-drawing');
  const clear = document.querySelector('#camera-clear');
  const drop = document.querySelector('#camera-drop');
  const colors = [...document.querySelectorAll('[data-draw-color]')];
  const brushSelect = document.querySelector('#camera-brush-select');
  const modes = [...document.querySelectorAll('[data-drop-mode]')];
  const pickerButton = document.querySelector('#camera-color-picker');
  const pickerPanel = document.querySelector('#camera-color-panel');
  const hueRing = document.querySelector('#camera-hue-ring');
  const hueCursor = document.querySelector('#camera-hue-cursor');
  const svField = document.querySelector('#camera-sv-field');
  const svCursor = document.querySelector('#camera-sv-cursor');
  const alphaSlider = document.querySelector('#camera-alpha');
  const brushSize = document.querySelector('#camera-brush-size');
  if (!video || !placeholder || !viewfinder || !toggle || !shutter || !flash || !status || !boardSection || !board || !empty || !dialog || !dialogTitle || !dialogMessage || !dialogConfirm || !dialogClose || !collapsePage) return;

  const ink = drawing.getContext('2d');
  let strokes = [];
  let activeStroke = null;
  let drawWidth = 0;
  let drawHeight = 0;
  let selectedColor = colors[0].dataset.drawColor;
  let selectedAlpha = 1;
  let selectedHsv = hexToHsv(selectedColor);
  let selectedBrush = 'pen';
  let selectedMode = 'soft';
  let fallFrame = 0;
  let lastFallTime = 0;
  let fallStarted = 0;

  function hexToHsv(hex) {
    const [r, g, b] = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
    let h = 0;
    if (delta) {
      if (max === r) h = ((g - b) / delta) % 6;
      else if (max === g) h = (b - r) / delta + 2;
      else h = (r - g) / delta + 4;
      h = (h * 60 + 360) % 360;
    }
    return { h, s: max ? delta / max : 0, v: max };
  }

  function hsvToHex({ h, s, v }) {
    const channel = n => {
      const k = (n + h / 60) % 6;
      return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0');
    };
    return `#${channel(5)}${channel(3)}${channel(1)}`;
  }

  function updateDrawingTools() {
    clear.disabled = !strokes.length;
    drop.disabled = !strokes.some(stroke => !stroke.dropped && stroke !== activeStroke);
  }

  function paintPath(points, offset = 0) {
    ink.beginPath();
    ink.moveTo(points[0].x + offset, points[0].y);
    for (let i = 1; i < points.length; i++) {
      const jitter = offset ? Math.sin(i * 2.7) * .7 : 0;
      ink.lineTo(points[i].x + offset + jitter, points[i].y + jitter);
    }
    ink.stroke();
  }

  function paint() {
    ink.clearRect(0, 0, drawWidth, drawHeight);
    for (const stroke of strokes) {
      const points = stroke.points;
      if (!points.length) continue;
      ink.save();
      ink.strokeStyle = stroke.color;
      ink.fillStyle = stroke.color;
      ink.lineWidth = stroke.brush === 'marker' ? stroke.size * 2.1 : stroke.brush === 'pencil' ? Math.max(1, stroke.size * .42) : stroke.size;
      ink.globalAlpha = stroke.alpha * (stroke.brush === 'marker' ? .48 : stroke.brush === 'pencil' ? .76 : 1);
      ink.lineCap = 'round';
      ink.lineJoin = 'round';
      if (points.length === 1) {
        ink.beginPath();
        ink.arc(points[0].x, points[0].y, ink.lineWidth / 2, 0, Math.PI * 2);
        ink.fill();
      } else {
        paintPath(points);
        if (stroke.brush === 'pencil') {
          ink.globalAlpha = stroke.alpha * .22;
          ink.lineWidth = Math.max(1, stroke.size * .17);
          paintPath(points, 1.5);
          paintPath(points, -1.5);
        }
      }
      ink.restore();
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
      for (const stroke of strokes) if (stroke.rigid) {
        const body = stroke.rigid;
        body.base.forEach(point => { point.x *= sx; point.y *= sy; });
        body.cx *= sx; body.cy *= sy;
        body.x *= sx; body.y *= sy;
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
    activeStroke = { color: selectedColor, alpha: selectedAlpha, brush: selectedBrush, size: Number(brushSize.value), dropped: false, points: [{ x, y, px: x, py: y }] };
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
  const clamp01 = value => Math.max(0, Math.min(1, value));
  function syncPicker(source = null) {
    selectedColor = hsvToHex(selectedHsv);
    colors.forEach(color => {
      const selected = color === source;
      color.classList.toggle('is-selected', selected);
      color.setAttribute('aria-pressed', String(selected));
    });
    pickerButton.classList.toggle('is-selected', !source);
    pickerButton.style.setProperty('--picker-color', selectedColor);
    pickerPanel.style.setProperty('--picker-color', selectedColor);
    pickerPanel.style.setProperty('--picker-hue', `${selectedHsv.h}deg`);
    const angle = selectedHsv.h * Math.PI / 180;
    hueCursor.style.left = `${75 + Math.sin(angle) * 65}px`;
    hueCursor.style.top = `${75 - Math.cos(angle) * 65}px`;
    svCursor.style.left = `${selectedHsv.s * 100}%`;
    svCursor.style.top = `${(1 - selectedHsv.v) * 100}%`;
    hueRing.setAttribute('aria-valuenow', String(Math.round(selectedHsv.h)));
    alphaSlider.value = String(Math.round(selectedAlpha * 100));
  }
  function closePicker() {
    pickerPanel.hidden = true;
    pickerButton.setAttribute('aria-expanded', 'false');
  }
  colors.forEach(button => button.addEventListener('click', () => {
    selectedHsv = hexToHsv(button.dataset.drawColor);
    selectedAlpha = 1;
    syncPicker(button);
    closePicker();
  }));
  pickerButton.addEventListener('click', () => {
    pickerPanel.hidden = !pickerPanel.hidden;
    pickerButton.setAttribute('aria-expanded', String(!pickerPanel.hidden));
  });
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('.camera-picker-wrap')) closePicker();
  });
  function changeHue(event) {
    const rect = hueRing.getBoundingClientRect();
    const dx = event.clientX - rect.left - rect.width / 2;
    const dy = event.clientY - rect.top - rect.height / 2;
    selectedHsv.h = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
    syncPicker();
  }
  hueRing.addEventListener('pointerdown', event => {
    if (svField.contains(event.target)) return;
    hueRing.setPointerCapture(event.pointerId);
    changeHue(event);
  });
  hueRing.addEventListener('pointermove', event => {
    if (hueRing.hasPointerCapture(event.pointerId)) changeHue(event);
  });
  function changeSaturationValue(event) {
    const rect = svField.getBoundingClientRect();
    selectedHsv.s = clamp01((event.clientX - rect.left) / rect.width);
    selectedHsv.v = 1 - clamp01((event.clientY - rect.top) / rect.height);
    syncPicker();
  }
  svField.addEventListener('pointerdown', event => {
    event.stopPropagation();
    svField.setPointerCapture(event.pointerId);
    changeSaturationValue(event);
  });
  svField.addEventListener('pointermove', event => {
    if (svField.hasPointerCapture(event.pointerId)) changeSaturationValue(event);
  });
  svField.addEventListener('pointerup', event => event.stopPropagation());
  hueRing.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    selectedHsv.h = (selectedHsv.h + (['ArrowRight', 'ArrowUp'].includes(event.key) ? 5 : -5) + 360) % 360;
    syncPicker();
  });
  svField.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'ArrowLeft') selectedHsv.s = clamp01(selectedHsv.s - .05);
    if (event.key === 'ArrowRight') selectedHsv.s = clamp01(selectedHsv.s + .05);
    if (event.key === 'ArrowUp') selectedHsv.v = clamp01(selectedHsv.v + .05);
    if (event.key === 'ArrowDown') selectedHsv.v = clamp01(selectedHsv.v - .05);
    syncPicker();
  });
  alphaSlider.addEventListener('input', () => {
    selectedAlpha = Number(alphaSlider.value) / 100;
    syncPicker();
  });
  brushSelect.addEventListener('change', () => { selectedBrush = brushSelect.value; });
  modes.forEach(button => button.addEventListener('click', () => {
    selectedMode = button.dataset.dropMode;
    modes.forEach(mode => {
      const selected = mode === button;
      mode.classList.toggle('is-selected', selected);
      mode.setAttribute('aria-pressed', String(selected));
    });
  }));
  syncPicker(colors[0]);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closePicker();
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== 'z') return;
    if (event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA'].includes(event.target.tagName))) return;
    if (!strokes.length) return;
    event.preventDefault();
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

  function fallSoft(stroke, dt) {
    const floor = drawHeight - Math.max(4, stroke.size / 2);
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
    return points.some(point => Math.abs(point.y - point.py) > .3 || Math.abs(point.x - point.px) > .3);
  }

  function positionRigid(stroke) {
    const body = stroke.rigid;
    const cos = Math.cos(body.angle), sin = Math.sin(body.angle);
    stroke.points.forEach((point, index) => {
      const source = body.base[index];
      const dx = source.x - body.cx, dy = source.y - body.cy;
      point.x = body.cx + body.x + dx * cos - dy * sin;
      point.y = body.cy + body.y + dx * sin + dy * cos;
    });
  }

  function fallRigid(stroke, dt) {
    const body = stroke.rigid;
    const floor = drawHeight - Math.max(4, stroke.size / 2);
    body.vy += .58 * dt;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.omega * dt;
    positionRigid(stroke);
    const lowest = Math.max(...stroke.points.map(point => point.y));
    if (lowest >= floor) {
      body.y -= lowest - floor;
      body.vy = Math.abs(body.vy) < .8 ? 0 : -body.vy * .27;
      body.vx *= .86;
      body.omega *= .72;
      if (Math.abs(body.omega) < .001) body.omega = 0;
      positionRigid(stroke);
      if (!body.vy && !body.omega && Math.abs(body.vx) < .15) {
        stroke.settled = true;
        return false;
      }
    }
    return true;
  }

  function fall(time) {
    const dt = Math.max(1, Math.min((time - lastFallTime) / 16.67 || 1, 2));
    lastFallTime = time;
    let moving = false;
    for (const stroke of strokes.filter(item => item.dropped && !item.settled)) {
      if (stroke.mode === 'rigid' ? fallRigid(stroke, dt) : fallSoft(stroke, dt)) moving = true;
    }
    paint();
    if (moving && time - fallStarted < 7000) fallFrame = requestAnimationFrame(fall);
    else {
      strokes.forEach(stroke => { if (stroke.dropped) stroke.settled = true; });
      fallFrame = 0;
      setStatus('');
    }
  }

  drop.addEventListener('click', () => {
    const fresh = strokes.filter(stroke => !stroke.dropped && stroke !== activeStroke);
    if (!fresh.length) return;
    for (const stroke of fresh) {
      stroke.dropped = true;
      stroke.settled = false;
      stroke.mode = selectedMode;
      if (selectedMode === 'soft') {
        stroke.lengths = stroke.points.slice(1).map((point, index) => Math.hypot(point.x - stroke.points[index].x, point.y - stroke.points[index].y));
      } else {
        const xs = stroke.points.map(point => point.x), ys = stroke.points.map(point => point.y);
        stroke.rigid = {
          base: stroke.points.map(point => ({ x: point.x, y: point.y })),
          cx: (Math.min(...xs) + Math.max(...xs)) / 2,
          cy: (Math.min(...ys) + Math.max(...ys)) / 2,
          x: 0, y: 0, vx: 0, vy: 0,
          angle: 0, omega: stroke.points.length > 1 ? .003 : 0
        };
      }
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
  let presentingPhoto = false;
  let dialogAction = null;
  const objectUrls = new Set();
  const setStatus = message => { status.textContent = message; };
  const updateEmpty = () => {
    const hasPhotos = board.children.length > 0;
    boardSection.hidden = !hasPhotos && !presentingPhoto;
    empty.hidden = hasPhotos || presentingPhoto;
  };

  function closeDialog() {
    if (dialog.close) dialog.close();
    else dialog.removeAttribute('open');
  }

  function showDialog(title, message, confirmText, action, closeText = '稍后') {
    dialogTitle.textContent = title;
    dialogMessage.textContent = message;
    dialogMessage.hidden = !message;
    if (message) dialog.setAttribute('aria-describedby', 'camera-dialog-message');
    else dialog.removeAttribute('aria-describedby');
    dialogConfirm.textContent = confirmText;
    dialogClose.textContent = closeText;
    dialogAction = action;
    if (!dialog.open) {
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }

  function showOpenDialog() {
    showDialog('打开摄像头', '', '好', startCamera, '不要');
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

  collapsePage.addEventListener('click', () => {
    if (document.body.classList.contains('is-folding')) return;
    document.body.classList.add('is-folding');
    const delay = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 390;
    setTimeout(() => window.location.assign('work.html'), delay);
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

  function waitForAnimation(element, timeout) {
    return new Promise(resolve => {
      const finish = () => {
        clearTimeout(timer);
        element.removeEventListener('animationend', onEnd);
        resolve();
      };
      const onEnd = event => { if (event.target === element) finish(); };
      const timer = setTimeout(finish, timeout);
      element.addEventListener('animationend', onEnd);
    });
  }

  async function animateCapture(blob) {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const url = URL.createObjectURL(blob);
    objectUrls.add(url);
    const still = document.createElement('img');
    still.className = 'camera-capture-still';
    still.src = url;
    still.alt = '';
    try {
      presentingPhoto = true;
      if (still.decode) await still.decode().catch(() => {});
      viewfinder.append(still);
      video.pause();
      if (!reduceMotion) {
        await new Promise(resolve => setTimeout(resolve, 460));
        still.classList.add('is-shrinking');
        await waitForAnimation(still, 900);
      }
      still.remove();
      boardSection.classList.add('is-preparing');
      boardSection.hidden = false;
      empty.hidden = true;
      if (!reduceMotion) {
        void boardSection.offsetWidth;
        boardSection.classList.remove('is-preparing');
        boardSection.classList.add('is-revealing');
      } else {
        boardSection.classList.remove('is-preparing');
      }
      boardSection.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      if (!reduceMotion) await waitForAnimation(boardSection, 950);
    } finally {
      presentingPhoto = false;
      still.remove();
      boardSection.classList.remove('is-preparing', 'is-revealing');
      URL.revokeObjectURL(url);
      objectUrls.delete(url);
      if (stream) video.play().catch(() => {});
    }
  }

  function stopCamera(message = '摄像头已关闭。') {
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
    video.pause();
    video.srcObject = null;
    video.hidden = true;
    placeholder.hidden = false;
    shutter.disabled = true;
    toggle.hidden = false;
    if (message) setStatus(message);
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('摄像头未开启。');
      showDialog('无法打开摄像头', '当前页面无法访问摄像头。请使用项目中的“本地预览.command”从 localhost 打开，或使用 HTTPS 页面。', '重试', startCamera);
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
      toggle.hidden = true;
      shutter.disabled = false;
      setStatus('镜头已准备好，按红色快门拍照。');
    } catch (error) {
      stopCamera('');
      setStatus('摄像头未开启。');
      if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
        const message = location.protocol === 'file:'
          ? '本地文件的摄像头权限未开启。请双击“本地预览.command”从 localhost 打开，并在 Safari 中允许该地址使用摄像头。'
          : '摄像头权限未开启，请在 Safari 的网站设置中允许当前地址访问后重试。';
        showDialog('摄像头权限未开启', message, '重试', startCamera);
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
      setStatus(await saved ? '拍好了！照片已贴到下方的小黑板。' : '拍好了！照片已贴上；此浏览器中刷新页面可能无法保留。');
    } catch (_) {
      updateEmpty();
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
