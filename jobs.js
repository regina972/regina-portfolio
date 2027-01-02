(() => {
  const stage = document.querySelector('.train-stage');
  const train = document.querySelector('.train-vehicle');
  const smoke = document.querySelector('.train-smoke');
  const announcement = document.querySelector('.train-announcement');
  const tabs = [...document.querySelectorAll('.train-stop')];
  const panels = [...document.querySelectorAll('.experience-card[role="tabpanel"]')];
  if (!stage || !train || tabs.length !== 4 || panels.length !== tabs.length) return;
  const vehicleImage = train.querySelector('img');
  const vehicleSources = ['vehicle-dewu-clean.png', '小火车-透明.png', 'vehicle-didi-clean.png', 'vehicle-tencent-windows.png'];
  let vehicleIndex = -1;
  vehicleSources.forEach(source => { const image = new Image(); image.src = source; });
  function setVehicle(index) {
    if (index === vehicleIndex) return;
    vehicleIndex = index;
    train.dataset.vehicle = ['dewu', 'aliyun', 'didi', 'tencent'][index];
    train.classList.toggle('is-toy', index !== 1);
    stage.classList.toggle('is-train-vehicle', index === 1);
    vehicleImage.src = vehicleSources[index];
    train.setAttribute('aria-label', `点击${index === 1 ? '小火车' : '小车'}前往下一站，或拖动选择站点`);
  }
  setVehicle(0);

  const wheelSpecs = [
    [9.9, 91, 3.5], [16.5, 91, 3.5],
    [26.5, 91, 3.5], [35.8, 91, 3.5],
    [46.0, 91, 3.5], [54.4, 91, 3.5],
    [69.5, 90, 4.8, true], [76.2, 90, 4.8, true],
    [83.2, 90, 4.8, true], [93.1, 91, 3.6]
  ];
  const wheels = wheelSpecs.map(([x, y, size, engine]) => {
    const wheel = document.createElement('span');
    wheel.className = `train-wheel${engine ? ' is-engine' : ''}`;
    wheel.style.setProperty('--wheel-x', `${x}%`);
    wheel.style.setProperty('--wheel-y', `${y}%`);
    wheel.style.setProperty('--wheel-size', `${size}%`);
    train.appendChild(wheel);
    return wheel;
  });
  const wheelAngles = wheels.map(() => 0);
  let active = -1;
  let destination = 0;
  let currentX = -train.offsetWidth;
  let motion = null;
  let frame = null;
  let pointer = null;
  let facingLeft = false;
  let firstArrival = false;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const positionFor = index => Math.max(0, stage.clientWidth - train.offsetWidth) * index / (tabs.length - 1);
  const updateBackground = x => {
    if (!firstArrival) {
      ['dewu', 'aliyun', 'didi', 'tencent'].forEach(name =>
        document.body.style.setProperty(`--${name}-background-opacity`, '0'));
      return;
    }
    const spacing = Math.max(1, positionFor(1) - positionFor(0));
    const reveal = index => {
      const proximity = clamp(1 - Math.abs(x - positionFor(index)) / spacing, 0, 1);
      return proximity * proximity * (3 - 2 * proximity) * .7;
    };
    document.body.style.setProperty('--dewu-background-opacity', reveal(0).toFixed(3));
    document.body.style.setProperty('--aliyun-background-opacity', reveal(1).toFixed(3));
    document.body.style.setProperty('--didi-background-opacity', reveal(2).toFixed(3));
    document.body.style.setProperty('--tencent-background-opacity', reveal(3).toFixed(3));
  };
  const faceTrain = reverse => {
    if (facingLeft === reverse) return;
    facingLeft = reverse;
    train.classList.toggle('is-reversing', reverse);
    wheels.forEach((wheel, index) => {
      wheel.style.setProperty('--wheel-x', `${reverse ? 100 - wheelSpecs[index][0] : wheelSpecs[index][0]}%`);
    });
  };
  const placeTrain = (x, roll = true) => {
    const delta = x - currentX;
    if (roll && Math.abs(delta) > .01) faceTrain(delta < 0);
    if (roll && delta) wheels.forEach((wheel, index) => {
      const radius = Math.max(3, wheel.offsetWidth / 2);
      wheelAngles[index] = (wheelAngles[index] + delta / radius * 180 / Math.PI) % 360;
      wheel.style.transform = `translate(-50%, -50%) rotate(${wheelAngles[index]}deg)`;
    });
    currentX = x;
    train.style.transform = `translate3d(${x}px, 0, 0)`;
    updateBackground(x);
    if (smoke) {
      const smokeX = x + train.offsetWidth * (facingLeft ? .11 : .89) - smoke.offsetWidth * .54;
      const smokeY = train.offsetTop + train.offsetHeight * .18 - smoke.offsetHeight * .84;
      smoke.style.transform = `translate3d(${smokeX}px, ${smokeY}px, 0)${facingLeft ? ' scaleX(-1)' : ''}`;
    }
  };

  function stopMotion() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    motion = null;
    train.classList.remove('is-moving');
    stage.classList.remove('is-moving');
  }

  function showExperience(index) {
    active = index;
    tabs.forEach((tab, tabIndex) => {
      const selected = tabIndex === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      tab.classList.remove('is-pending');
      panels[tabIndex].hidden = !selected;
    });
    const panel = panels[index];
    panel.classList.remove('is-entering');
    void panel.offsetWidth;
    panel.classList.add('is-entering');
    if (announcement) announcement.textContent = `已到达${tabs[index].textContent}站`;
  }

  function revealFirstArrival() {
    if (firstArrival) return;
    firstArrival = true;
    document.body.classList.add('is-first-arrival');
    document.body.classList.remove('is-train-intro');
    updateBackground(currentX);
    window.setTimeout(() => document.body.classList.remove('is-first-arrival'), 3000);
  }

  function step(now) {
    if (!motion) return;
    const progress = clamp((now - motion.start) / motion.duration, 0, 1);
    const eased = progress;
    placeTrain(motion.from + (motion.to - motion.from) * eased);

    if (progress < 1) {
      frame = requestAnimationFrame(step);
      return;
    }
    const arrived = motion.index;
    stopMotion();
    revealFirstArrival();
    showExperience(arrived);
  }

  function goTo(index, initial = false) {
    if (index < 0 || index >= tabs.length) return;
    if (!initial && (index === active && !motion && Math.abs(currentX - positionFor(index)) < 1 || motion?.index === index)) return;
    destination = index;
    setVehicle(index);
    stopMotion();
    const to = positionFor(index);
    const distance = Math.abs(to - currentX);
    motion = {
      from: currentX,
      to,
      index,
      start: performance.now(),
      duration: clamp(distance / 190 * 1000, 450, 4200)
    };
    tabs.forEach((tab, tabIndex) => {
      tab.classList.remove('is-pending');
      if (tabIndex === index && index !== active) tab.classList.add('is-pending');
    });
    train.classList.add('is-moving');
    stage.classList.add('is-moving');
    if (announcement) announcement.textContent = `正在前往${tabs[index].textContent}站`;
    frame = requestAnimationFrame(step);
  }

  function nearestStop() {
    return tabs.reduce((nearest, _, index) =>
      Math.abs(currentX - positionFor(index)) < Math.abs(currentX - positionFor(nearest)) ? index : nearest, 0);
  }

  train.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer) return;
    event.preventDefault();
    stopMotion();
    pointer = { id: event.pointerId, startX: event.clientX, originX: currentX, moved: false };
    train.setPointerCapture(event.pointerId);
  });

  train.addEventListener('pointermove', event => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const delta = event.clientX - pointer.startX;
    if (!pointer.moved && Math.abs(delta) < 5) return;
    if (!pointer.moved) {
      pointer.moved = true;
      train.classList.add('is-dragging');
      stage.classList.add('is-moving');
    }
    placeTrain(clamp(pointer.originX + delta, 0, positionFor(tabs.length - 1)));
    setVehicle(nearestStop());
  });

  function releaseTrain(event) {
    if (!pointer || event.pointerId !== pointer.id) return;
    const wasDragged = pointer.moved;
    pointer = null;
    train.classList.remove('is-dragging');
    stage.classList.remove('is-moving');
    if (train.hasPointerCapture(event.pointerId)) train.releasePointerCapture(event.pointerId);
    goTo(wasDragged ? nearestStop() : (destination + 1) % tabs.length);
  }

  train.addEventListener('pointerup', releaseTrain);
  train.addEventListener('pointercancel', releaseTrain);
  train.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    goTo((destination + 1) % tabs.length);
  });

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => goTo(index));
    tab.addEventListener('keydown', event => {
      let next = index;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      tabs[next].focus();
      goTo(next);
    });
  });

  window.addEventListener('resize', () => {
    if (pointer) return;
    stopMotion();
    if (!firstArrival) {
      placeTrain(-train.offsetWidth, false);
      goTo(destination, true);
    } else {
      placeTrain(positionFor(destination), false);
      showExperience(destination);
    }
  });

  panels.forEach(panel => { panel.hidden = true; });
  placeTrain(-train.offsetWidth, false);
  const trainImage = vehicleImage;
  const start = () => requestAnimationFrame(() => requestAnimationFrame(() => goTo(0, true)));
  if (trainImage.complete) start();
  else {
    trainImage.addEventListener('load', start, { once: true });
    trainImage.addEventListener('error', start, { once: true });
  }
})();
