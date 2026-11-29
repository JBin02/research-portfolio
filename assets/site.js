const mapWidth = 690;
const mapHeight = 350;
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

function drawRouteArt(canvas) {
  const context = prepareCanvas(canvas);
  context.fillStyle = '#dfe3e6';
  context.fillRect(0, 0, mapWidth, mapHeight);
  context.save();
  context.translate(345, 172);
  context.rotate(-.16);

  for (let x = -420; x < 480; x += 80) {
    for (let y = -275; y < 315; y += 62) {
      const parcel = Math.abs((x * 7 + y * 11) % 9);
      context.fillStyle = parcel < 3 ? '#c8d1da' : '#d0d8df';
      context.fillRect(x + 7, y + 7, 65, 47);
      context.fillStyle = parcel < 3 ? '#b6c3d0' : '#bdc9d4';
      context.fillRect(x + 13, y + 13, 19 + parcel * 3, 12);
      context.fillRect(x + 40, y + 30, 22, 16);
      context.strokeStyle = '#aab7c3';
      context.strokeRect(x + 7.5, y + 7.5, 64, 46);
    }
  }

  for (let x = -420; x < 490; x += 80) line(context, x, -275, x, 315, '#f2f4f5', 2);
  for (let y = -275; y < 315; y += 62) line(context, -420, y, 490, y, '#f2f4f5', 2);

  const route = [[-260, 97], [-180, 97], [-180, 35], [-100, 35], [-100, -27], [60, -27], [60, -89], [220, -89]];
  context.beginPath();
  route.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = 9;
  context.strokeStyle = '#f4f6f8';
  context.stroke();
  context.lineWidth = 4;
  context.strokeStyle = '#405a75';
  context.stroke();
  for (const [x, y] of route.slice(1, -1)) {
    circle(context, x, y, 7, '#f0f3f6');
    circle(context, x, y, 4.5, '#56718d');
  }
  for (const [x, y] of [route[0], route[route.length - 1]]) {
    circle(context, x, y, 11, '#405a75');
    circle(context, x, y, 5.5, '#e8eff7');
  }
  context.restore();
}

function drawSystemArt(canvas, illustration) {
  const context = prepareCanvas(canvas);
  const isSensor = illustration === 'sensor';
  context.fillStyle = '#e4e8ec';
  context.fillRect(0, 0, mapWidth, mapHeight);
  for (let x = 20; x < mapWidth; x += 22) line(context, x, 0, x, mapHeight, '#d2dbe2');
  for (let y = 12; y < mapHeight; y += 22) line(context, 0, y, mapWidth, y, '#d2dbe2');

  if (isSensor) {
    const originX = 158;
    const originY = 215;
    context.beginPath();
    context.moveTo(originX, originY);
    context.arc(originX, originY, 360, -.51, .15);
    context.closePath();
    context.fillStyle = '#52719532';
    context.fill();
    for (let ray = 0; ray < 19; ray++) {
      const angle = -.51 + ray * .036;
      const distance = 275 + (Math.sin(ray * .88) + 1) * 39;
      const x = originX + Math.cos(angle) * distance;
      const y = originY + Math.sin(angle) * distance;
      line(context, originX, originY, x, y, '#557a9f86');
      circle(context, x, y, 3, '#486689');
    }
    context.fillStyle = '#34495b';
    context.beginPath();
    context.roundRect(originX - 51, originY - 19, 56, 37, 5);
    context.fill();
    circle(context, originX, originY, 5, '#a9c6e1');
    return;
  }

  const blocks = [[82, 146], [292, 146], [502, 146]];
  for (const [x, y] of blocks) {
    context.fillStyle = '#f6f7f8';
    context.fillRect(x, y, 104, 61);
    context.strokeStyle = '#405a75';
    context.lineWidth = 2;
    context.strokeRect(x, y, 104, 61);
    for (let pin = 0; pin < 3; pin++) circle(context, x + 29 + pin * 23, y + 30, 3, '#557a9f');
  }
  for (const x of [186, 396]) {
    line(context, x, 175, x + 106, 175, '#4d6f94', 2);
    circle(context, x + 53, 175, 5, '#4d6f94');
  }
  context.setLineDash([5, 7]);
  line(context, 554, 207, 554, 251, '#647d98', 2);
  line(context, 554, 251, 134, 251, '#647d98', 2);
  line(context, 134, 251, 134, 207, '#647d98', 2);
}

window.drawPortfolioArt = function drawPortfolioArt(canvas) {
  const { illustration } = canvas.dataset;
  if (illustration === 'route') drawRouteArt(canvas);
  else drawSystemArt(canvas, illustration);
};

