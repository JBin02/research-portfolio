const mapWidth = 690;
const mapHeight = 350;
const routeSamples = 160;
const fullTurn = Math.PI * 2;

function prepareCanvas(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = mapWidth * ratio;
  canvas.height = mapHeight * ratio;
  const context = canvas.getContext('2d');
  context.scale(ratio, ratio);
  return context;
}

function line(context, x1, y1, x2, y2, color, width = 1) {
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function circle(context, x, y, radius, color) {
  context.beginPath();
  context.arc(x, y, radius, 0, fullTurn);
  context.fillStyle = color;
  context.fill();
}

function coursePoint(progress) {
  const angle = progress * fullTurn;
  const x = 228 * Math.sin(angle);
  const y = 70 * Math.sin(2 * angle) + .23 * x;
  return { x: 345 + x, y: 168 + y };
}

function courseLine(context, start, end, color, width) {
  const count = Math.max(2, Math.ceil((end - start) * routeSamples));
  context.beginPath();
  for (let i = 0; i <= count; i++) {
    const point = coursePoint(start + (end - start) * i / count);
    if (i === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  }
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function drawCourse(context) {
  const ground = context.createLinearGradient(0, 0, mapWidth, mapHeight);
  ground.addColorStop(0, '#182733');
  ground.addColorStop(.57, '#243643');
  ground.addColorStop(1, '#18252f');
  context.fillStyle = ground;
  context.fillRect(0, 0, mapWidth, mapHeight);

  for (let x = 14; x < mapWidth; x += 19) {
    line(context, x, 0, x, mapHeight, (x - 14) % 76 === 0 ? '#354853' : '#2a3c47');
  }
  for (let y = 4; y < mapHeight; y += 19) {
    line(context, 0, y, mapWidth, y, (y - 4) % 76 === 0 ? '#354853' : '#2a3c47');
  }

  context.strokeStyle = '#475f65';
  context.setLineDash([2, 5]);
  context.strokeRect(53.5, 43.5, 583, 260);
  context.setLineDash([]);
  const zones = [[69, 55, 57, 43], [97, 264, 112, 21], [281, 63, 110, 19], [462, 63, 86, 38], [554, 262, 67, 23]];
  for (const [x, y, width, height] of zones) {
    context.fillStyle = '#283e45';
    context.fillRect(x, y, width, height);
    context.strokeStyle = '#48605f';
    context.strokeRect(x + .5, y + .5, width, height);
    for (let stripe = x + 6; stripe < x + width - 3; stripe += 8) {
      line(context, stripe, y + 4, stripe, y + height - 4, '#344e53');
    }
  }

  context.lineCap = 'round';
  context.lineJoin = 'round';
  courseLine(context, 0, 1, '#0f1a2294', 60);
  courseLine(context, 0, 1, '#4b6268', 52);
  courseLine(context, 0, 1, '#314752', 49);
  courseLine(context, 0, 1, '#21303c', 36);
  courseLine(context, 0, 1, '#293d47', 28);
  context.setLineDash([4, 9]);
  courseLine(context, 0, 1, '#b4c6c6', 1.5);
  context.setLineDash([]);

  for (const progress of [.13, .35, .61, .88]) {
    const point = coursePoint(progress);
    circle(context, point.x, point.y, 4.2, '#789983');
    circle(context, point.x, point.y, 1.75, '#c8dac5');
  }

  for (const [x, y] of [[64, 143], [185, 56], [259, 249], [428, 116], [536, 302], [622, 150], [418, 296], [315, 271]]) {
    line(context, x - 4, y, x + 4, y, '#709196');
    line(context, x, y - 4, x, y + 4, '#709196');
  }

  context.font = '11px ui-monospace, Consolas, monospace';
  context.fillStyle = '#a7babe';
  context.fillText('N', 652, 34);
  line(context, 655, 58, 655, 41, '#a7babe');
  line(context, 655, 41, 650, 47, '#a7babe');
  line(context, 655, 41, 660, 47, '#a7babe');
}

function drawRover(context, progress, signal) {
  const point = coursePoint(progress);
  const next = coursePoint(progress + .0015);
  const heading = Math.atan2(next.y - point.y, next.x - point.x);
  const drifts = signal === 'degraded';
  const pose = {
    x: point.x + (drifts ? 5 + Math.cos(progress * fullTurn) * 4 : 0),
    y: point.y + (drifts ? 6 + Math.sin(progress * fullTurn) * 5 : 0),
  };
  const accent = '#cff891';

  courseLine(context, progress - .115, progress, '#a5dc7590', 2.2);
  context.save();
  context.translate(pose.x, pose.y);
  context.rotate(heading);
  context.beginPath();
  context.ellipse(0, 0, drifts ? 38 : 25, drifts ? 20 : 13, 0, 0, fullTurn);
  context.fillStyle = drifts ? '#cff89124' : '#cff89118';
  context.fill();
  context.strokeStyle = '#cff89183';
  context.setLineDash(drifts ? [3, 4] : []);
  context.lineWidth = 1;
  context.stroke();
  context.setLineDash([]);

  context.beginPath();
  context.moveTo(0, 0);
  context.arc(0, 0, 68, -.72, .72);
  context.closePath();
  const beam = context.createRadialGradient(0, 0, 7, 0, 0, 68);
  beam.addColorStop(0, '#cff89163');
  beam.addColorStop(1, '#cff89113');
  context.fillStyle = beam;
  context.fill();
  for (let index = -3; index <= 3; index++) {
    const angle = index * .21;
    const distance = 46 + (Math.cos(index * 1.9 + progress * 14) + 1) * 10;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    line(context, 9, 0, x, y, '#cff89149');
    circle(context, x, y, 1.5, accent);
  }

  context.fillStyle = '#101b1e';
  for (const x of [-9, 5]) {
    context.fillRect(x, -10, 6, 4);
    context.fillRect(x, 6, 6, 4);
  }
  context.beginPath();
  context.roundRect(-12, -7, 24, 14, 3);
  context.fillStyle = accent;
  context.fill();
  context.lineWidth = 1.5;
  context.strokeStyle = '#14251f';
  context.stroke();
  context.fillStyle = '#37654e';
  context.fillRect(-7, -4, 7, 8);
  circle(context, 6, 0, 2.25, '#243d30');
  context.restore();
}

function setupRover(canvas) {
  const context = prepareCanvas(canvas);
  const course = document.createElement('canvas');
  drawCourse(prepareCanvas(course));
  const mode = document.querySelector('#position-source');
  const play = document.querySelector('#play-control');
  const signals = document.querySelectorAll('[data-signal]');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let running = !motion.matches;
  let visible = true;
  let progress = .12;
  let signal = 'good';
  let lastTime = 0;
  let frame = 0;

  function paint() {
    context.drawImage(course, 0, 0, mapWidth, mapHeight);
    drawRover(context, progress, signal);
  }

  function animate(time) {
    if (lastTime) progress = (progress + Math.min(time - lastTime, 50) / 18500) % 1;
    lastTime = time;
    paint();
    frame = requestAnimationFrame(animate);
  }

  function updatePlayback() {
    const label = running ? 'Pause simulation' : 'Play simulation';
    play.classList.toggle('is-paused', !running);
    play.setAttribute('aria-label', label);
    play.title = label;
    cancelAnimationFrame(frame);
    lastTime = 0;
    paint();
    if (running && visible && !document.hidden) frame = requestAnimationFrame(animate);
  }

  signals.forEach(button => button.addEventListener('click', () => {
    signal = button.dataset.signal;
    signals.forEach(control => control.setAttribute('aria-pressed', String(control === button)));
    mode.textContent = signal === 'good' ? 'GNSS + odometry' : 'Dead reckoning';
    paint();
  }));
  play.addEventListener('click', () => {
    running = !running;
    updatePlayback();
  });
  motion.addEventListener('change', () => {
    running = !motion.matches;
    updatePlayback();
  });
  document.addEventListener('visibilitychange', updatePlayback);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  });
  observer.observe(canvas);
  updatePlayback();
}

function drawRouteArt(canvas) {
  const context = prepareCanvas(canvas);
  context.fillStyle = '#dce5df';
  context.fillRect(0, 0, mapWidth, mapHeight);
  context.save();
  context.translate(345, 172);
  context.rotate(-.16);

  for (let x = -420; x < 480; x += 80) {
    for (let y = -275; y < 315; y += 62) {
      const parcel = Math.abs((x * 7 + y * 11) % 9);
      context.fillStyle = parcel < 3 ? '#c5d6c9' : '#cddbd4';
      context.fillRect(x + 7, y + 7, 65, 47);
      context.fillStyle = parcel < 3 ? '#b6cbbd' : '#bccdc4';
      context.fillRect(x + 13, y + 13, 19 + parcel * 3, 12);
      context.fillRect(x + 40, y + 30, 22, 16);
      context.strokeStyle = '#adbfba';
      context.strokeRect(x + 7.5, y + 7.5, 64, 46);
    }
  }

  for (let x = -420; x < 490; x += 80) line(context, x, -275, x, 315, '#f3f6ef', 2);
  for (let y = -275; y < 315; y += 62) line(context, -420, y, 490, y, '#f3f6ef', 2);

  const route = [[-260, 97], [-180, 97], [-180, 35], [-100, 35], [-100, -27], [60, -27], [60, -89], [220, -89]];
  context.beginPath();
  route.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = 9;
  context.strokeStyle = '#f5f8f1';
  context.stroke();
  context.lineWidth = 4;
  context.strokeStyle = '#2c6656';
  context.stroke();
  for (const [x, y] of route.slice(1, -1)) {
    circle(context, x, y, 7, '#eef6ed');
    circle(context, x, y, 4.5, '#538271');
  }
  for (const [x, y] of [route[0], route[route.length - 1]]) {
    circle(context, x, y, 11, '#2c6656');
    circle(context, x, y, 5.5, '#e5f5dc');
  }
  context.restore();
}

function drawSystemArt(canvas, illustration) {
  const context = prepareCanvas(canvas);
  const isSensor = illustration === 'sensor';
  context.fillStyle = '#e3ebe4';
  context.fillRect(0, 0, mapWidth, mapHeight);
  for (let x = 20; x < mapWidth; x += 22) line(context, x, 0, x, mapHeight, '#cfded3');
  for (let y = 12; y < mapHeight; y += 22) line(context, 0, y, mapWidth, y, '#cfded3');

  if (isSensor) {
    const originX = 158;
    const originY = 215;
    context.beginPath();
    context.moveTo(originX, originY);
    context.arc(originX, originY, 360, -.51, .15);
    context.closePath();
    context.fillStyle = '#3c786232';
    context.fill();
    for (let ray = 0; ray < 19; ray++) {
      const angle = -.51 + ray * .036;
      const distance = 275 + (Math.sin(ray * .88) + 1) * 39;
      const x = originX + Math.cos(angle) * distance;
      const y = originY + Math.sin(angle) * distance;
      line(context, originX, originY, x, y, '#578f7c86');
      circle(context, x, y, 3, '#357464');
    }
    context.fillStyle = '#314d44';
    context.beginPath();
    context.roundRect(originX - 51, originY - 19, 56, 37, 5);
    context.fill();
    circle(context, originX, originY, 5, '#acd397');
    return;
  }

  const blocks = [[82, 146], [292, 146], [502, 146]];
  for (const [x, y] of blocks) {
    context.fillStyle = '#f6f8f1';
    context.fillRect(x, y, 104, 61);
    context.strokeStyle = '#2c6656';
    context.lineWidth = 2;
    context.strokeRect(x, y, 104, 61);
    for (let pin = 0; pin < 3; pin++) circle(context, x + 29 + pin * 23, y + 30, 3, '#578f7c');
  }
  for (const x of [186, 396]) {
    line(context, x, 175, x + 106, 175, '#397f6b', 2);
    circle(context, x + 53, 175, 5, '#397f6b');
  }
  context.setLineDash([5, 7]);
  line(context, 554, 207, 554, 251, '#598774', 2);
  line(context, 554, 251, 134, 251, '#598774', 2);
  line(context, 134, 251, 134, 207, '#598774', 2);
}

window.drawPortfolioArt = function drawPortfolioArt(canvas) {
  const { illustration } = canvas.dataset;
  if (illustration === 'route') drawRouteArt(canvas);
  else drawSystemArt(canvas, illustration);
};

const roverCanvas = document.querySelector('#rover-canvas');
if (roverCanvas) setupRover(roverCanvas);
