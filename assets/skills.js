// Skills: the groups stand side by side, drawn as a route map. A ribbon of lines runs above the columns; one line
// leaves it for each group, passes the group's marker and runs down through that group's skills like stations.
function renderSkills(container, groups) {
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const logos = {
    'Python': 'python.svg',
    'C': 'c.svg',
    'C++': 'cplusplus.svg',
    'ROS 1/2': 'ros.svg',
    'OpenCV': 'opencv.svg',
    'PyTorch': 'pytorch.svg',
    'STM32': 'stmicroelectronics.svg',
    'Arduino': 'arduino.svg',
    'MATLAB': 'matlab.svg',
    'MORAI': 'morai.png',
    'CarSim': 'carsim.png',
    'CARLA': 'carla.png',
    'CATIA': 'catia.png',
  };
  const glyphs = {
    'STM32': { color: '#245aa3', d: 'M8 8h8v8H8zM10 3v3m4-3v3M10 18v3m4-3v3M3 10h3m-3 4h3m12-4h3m-3 4h3m-10-2h2' },
    '2D LiDAR': { color: '#176ab2', d: 'M12 19h.01M8 15a6 6 0 0 1 8 0M5 12a10 10 0 0 1 14 0M2 9a14 14 0 0 1 20 0' },
    'LiDAR–IMU odometry': { color: '#12857a', d: 'M3 16h18M12 21V3m-4 9 4 4 4-8m-12 4h1m14 0h1' },
    'Extended Kalman filters': { color: '#7750bc', d: 'M3 6h18M3 12h18M3 18h18M6 4v4m9 2v4m-5 2v4' },
    'GNSS': { color: '#4d782e', d: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm-3 5h6M12 9v6M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2' },
    'CarMaker': { color: '#2574b7', d: 'M3 16v-4l3-2 3-4h7l5 6v4h-2m-4 0H9m-4 0H3m7-10v5h9M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z' },
    'AutoCAD': { color: '#c73354', d: 'M5 19 19 5l2 2L7 21l-2-2Zm4-4 2 2m1-5 2 2m1-5 2 2' },
    '3D Printing': { color: '#7750bc', d: 'M4 4h16v16H4zM4 8h16m-8 0v3m-2 0h4l-2 3-2-3ZM7 17h10' },
  };
  // One colour per group, in list order. The set was checked on the panel's dark surface: neighbours stay distinct
  // under the common colour-vision deficiencies. A sixth group and beyond use the stylesheet's default colour.
  const lineColors = ['#cc9140', '#4f9ae8', '#e6704a', '#3bb091', '#9980ea'];
  // Geometry of the ribbon, in CSS pixels.
  const pitch = 5;      // distance between neighbouring lines in the ribbon
  const turn = 10;      // length of the 45° step where a line leaves the ribbon
  const lead = 24;      // from the lowest line of the ribbon down to the centre of the group markers
  const origin = 3.5;   // where the ribbon starts, under its end cap

  function drawGlyph(skill) {
    const { color, d } = glyphs[skill] || { color: '#876749', d: 'M12 3 21 12 12 21 3 12Z' };
    const icon = document.createElementNS(svgNamespace, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('class', 'skills-icon');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('focusable', 'false');
    icon.style.color = color;
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('d', d);
    icon.append(path);
    return icon;
  }

  function drawSymbol(skill) {
    if (!logos[skill]) return drawGlyph(skill);
    const image = new Image(20, 20);
    image.className = 'skills-logo';
    if (skill === 'MORAI') image.classList.add('skills-wordmark');
    image.alt = '';
    image.decoding = 'async';
    image.addEventListener('error', () => image.replaceWith(drawGlyph(skill)), { once: true });
    image.src = `assets/skill-icons/${logos[skill]}`;
    return image;
  }

  const wiring = document.createElementNS(svgNamespace, 'svg');
  wiring.setAttribute('class', 'skills-wiring');
  wiring.setAttribute('aria-hidden', 'true');
  wiring.setAttribute('focusable', 'false');

  function highlight(index) {
    container.classList.toggle('has-active', index != null);
    network.forEach((group, position) => group.branch.classList.toggle('is-active', position === index));
    for (const line of wiring.querySelectorAll('.skills-line')) line.classList.toggle('is-active', Number(line.dataset.group) === index);
  }

  const network = groups.map((group, index) => {
    const branch = document.createElement('section');
    branch.className = 'skills-group';
    if (lineColors[index]) branch.style.setProperty('--skills-line', lineColors[index]);
    const heading = document.createElement('h4');
    heading.textContent = group.title;
    const hub = document.createElement('span');
    hub.className = 'skills-hub';
    hub.setAttribute('aria-hidden', 'true');
    const list = document.createElement('ul');
    list.className = 'skills-nodes';
    list.setAttribute('role', 'list');

    const badges = group.items.map(skill => {
      const row = document.createElement('li');
      const badge = document.createElement('span');
      const label = document.createElement('span');
      badge.className = 'skills-symbol';
      badge.append(drawSymbol(skill));
      label.className = 'skills-label';
      label.textContent = skill;
      row.append(badge, label);
      list.append(row);
      return badge;
    });
    branch.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') highlight(index);
    });
    branch.addEventListener('pointerleave', () => highlight(null));
    branch.append(hub, heading, list);
    return { branch, hub, badges };
  });

  container.classList.add('skills-map');
  container.style.setProperty('--skills-columns', Math.min(network.length, 5));
  container.replaceChildren(wiring, ...network.map(group => group.branch));

  function draw(tag, attributes) {
    const node = document.createElementNS(svgNamespace, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  function connect() {
    const bounds = container.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    wiring.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);

    function center(node) {
      const box = node.getBoundingClientRect();
      return { x: box.left - bounds.left + box.width / 2, y: box.top - bounds.top + box.height / 2 };
    }

    // Groups that start at the same height form a row. Each row has its own ribbon, so the map also works when
    // the columns wrap on a narrow screen.
    const rows = new Map();
    network.forEach((group, index) => {
      const top = Math.round(group.branch.getBoundingClientRect().top - bounds.top);
      if (!rows.has(top)) rows.set(top, []);
      rows.get(top).push({ index, hub: center(group.hub), end: center(group.badges[group.badges.length - 1] || group.hub) });
    });

    const lines = [];
    const caps = [];
    for (const row of rows.values()) {
      const base = row[0].hub.y - lead;
      row.forEach(({ index, hub, end }, order) => {
        // The line of the first column is the lowest in the ribbon and leaves first, so no two lines cross.
        const level = base - order * pitch;
        const route = row.length > 1
          ? `M ${origin} ${level} H ${hub.x - turn} L ${hub.x} ${level + turn} V ${end.y}`
          : `M ${hub.x} ${hub.y} V ${end.y}`;
        const line = draw('path', { d: route, class: 'skills-line', pathLength: 1 });
        line.dataset.group = index;
        line.style.setProperty('--order', index);
        if (lineColors[index]) line.style.stroke = lineColors[index];
        if (network[index].branch.classList.contains('is-active')) line.classList.add('is-active');
        lines.push(line);
      });
      if (row.length > 1) {
        const top = base - (row.length - 1) * pitch;
        caps.push(draw('rect', { class: 'skills-cap', x: 0, y: top - 4.5, width: 7, height: base - top + 9, rx: 3.5 }));
      }
    }
    wiring.replaceChildren(...lines, ...caps);
  }

  connect();
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(connect);
    observer.observe(container);
    for (const group of network) observer.observe(group.branch);
  } else {
    window.addEventListener('resize', connect);
  }

  // The lines are drawn once, when the top of the map has come well into view.
  function arrive() {
    const box = container.getBoundingClientRect();
    if (box.top > window.innerHeight * .78 || box.bottom < 0) return;
    container.classList.add('is-drawn');
    window.removeEventListener('scroll', arrive);
    window.removeEventListener('resize', arrive);
  }
  window.addEventListener('scroll', arrive, { passive: true });
  window.addEventListener('resize', arrive);
  arrive();
}
