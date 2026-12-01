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

  const field = createSkillsField(container.parentElement.querySelector('.skills-field'));
  const wiring = document.createElementNS(svgNamespace, 'svg');
  wiring.setAttribute('class', 'skills-wiring');
  wiring.setAttribute('aria-hidden', 'true');
  wiring.setAttribute('focusable', 'false');
  const signalLayer = document.createElementNS(svgNamespace, 'g');
  const branchRoutes = new Map();
  let active = null;

  const network = groups.map((group, groupIndex) => {
    const branch = document.createElement('section');
    branch.className = 'skills-group';
    const heading = document.createElement('h4');
    heading.textContent = group.title;
    const hub = document.createElement('span');
    hub.className = 'skills-hub';
    hub.setAttribute('aria-hidden', 'true');
    function activateGroup() {
      hub.classList.add('is-skill-source');
      field?.activate(groupIndex);
    }
    function clearGroup() {
      hub.classList.remove('is-skill-source');
      field?.activate(null);
    }
    branch.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') activateGroup();
    });
    branch.addEventListener('pointerleave', clearGroup);
    branch.addEventListener('pointercancel', clearGroup);
    const list = document.createElement('ul');
    list.className = 'skills-nodes';
    list.setAttribute('role', 'list');

    const nodes = group.items.map(skill => {
      const row = document.createElement('li');
      const badge = document.createElement('span');
      const label = document.createElement('span');
      badge.className = 'skills-symbol';
      badge.append(drawSymbol(skill));
      label.className = 'skills-label';
      label.textContent = skill;
      row.append(badge, label);
      list.append(row);
      row.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse') return;
        active?.classList.remove('is-skill-active');
        active = row;
        row.classList.add('is-skill-active');
        showSignal();
      });
      function clearRow() {
        if (active !== row) return;
        row.classList.remove('is-skill-active');
        active = null;
        showSignal();
      }
      row.addEventListener('pointerleave', clearRow);
      row.addEventListener('pointercancel', clearRow);
      return { row, badge };
    });
    branch.append(hub, heading, list);
    return { branch, hub, nodes };
  });

  container.classList.add('skills-map');
  container.style.setProperty('--skills-columns', Math.min(network.length, 5));
  container.replaceChildren(wiring, ...network.map(group => group.branch));

  function drawPath(pathData, className) {
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('d', pathData);
    path.setAttribute('class', className);
    return path;
  }

  function showSignal() {
    signalLayer.replaceChildren();
    const route = branchRoutes.get(active);
    if (!route) return;
    const pulse = drawPath(route, 'skills-signal');
    pulse.setAttribute('pathLength', '100');
    signalLayer.append(drawPath(route, 'skills-trace'), pulse);
  }

  function connect() {
    const bounds = container.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    wiring.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);

    function center(node) {
      const box = node.getBoundingClientRect();
      return { x: box.left - bounds.left + box.width / 2, y: box.top - bounds.top + box.height / 2 };
    }

    const hubs = network.map(({ hub }) => center(hub));
    const branches = [];

    hubs.forEach((hub, index) => {
      const { nodes } = network[index];
      const spine = hub.x - 13;
      for (const { row, badge } of nodes) {
        const node = center(badge);
        const route = `M ${hub.x} ${hub.y} Q ${spine} ${hub.y} ${spine} ${hub.y + 11} V ${node.y - 7} Q ${spine} ${node.y} ${node.x} ${node.y}`;
        branches.push(route);
        branchRoutes.set(row, route);
      }
    });

    wiring.replaceChildren(drawPath(branches.join(' '), 'skills-branches'), signalLayer);
    showSignal();
    field?.layout(network.map(({ hub }) => hub.getBoundingClientRect()));
  }

  connect();
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(connect);
    observer.observe(container);
    for (const group of network) observer.observe(group.branch);
  } else {
    window.addEventListener('resize', connect);
  }
}

function createSkillsField(canvas) {
  const context = canvas?.getContext('2d');
  if (!context) return null;

  const still = document.createElement('canvas');
  const backdrop = still.getContext('2d');
  if (!backdrop) return null;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const colors = ['202, 160, 108', '158, 178, 183'];
  const unit = Math.PI * 2;
  let width = 0;
  let height = 0;
  let visible = !('IntersectionObserver' in window);
  let frame = 0;
  let lastDraw = 0;
  let focus = null;
  let focusStart = 0;
  let ambient = [];
  let connections = [];
  let highlighted = [];

  function route(from, to, bend, color, opacity) {
    return {
      from,
      to,
      control: {
        x: (from.x + to.x) / 2 - (to.y - from.y) * bend,
        y: (from.y + to.y) / 2 + (to.x - from.x) * bend,
      },
      color,
      opacity,
    };
  }

  function stroke(pen, link, weight, opacity = link.opacity) {
    pen.beginPath();
    pen.moveTo(link.from.x, link.from.y);
    pen.quadraticCurveTo(link.control.x, link.control.y, link.to.x, link.to.y);
    pen.lineWidth = weight;
    pen.strokeStyle = `rgba(${link.color}, ${opacity})`;
    pen.stroke();
  }

  function dot(pen, x, y, radius, color) {
    pen.beginPath();
    pen.arc(x, y, radius, 0, unit);
    pen.fillStyle = color;
    pen.fill();
  }

  function position(link, progress) {
    const start = 1 - progress;
    return {
      x: start * start * link.from.x + 2 * start * progress * link.control.x + progress * progress * link.to.x,
      y: start * start * link.from.y + 2 * start * progress * link.control.y + progress * progress * link.to.y,
    };
  }

  function pulse(link, progress, opacity) {
    const { x, y } = position(link, progress);
    dot(context, x, y, 4.5, `rgba(${link.color}, ${opacity * .16})`);
    dot(context, x, y, 1.55, `rgba(${link.color}, ${opacity})`);
  }

  function draw(time) {
    context.clearRect(0, 0, width, height);
    context.drawImage(still, 0, 0, width, height);
    const animate = !motion.matches && time != null;
    if (animate) {
      for (const { links, offset, period, reverse } of ambient) {
        const progress = ((time + offset) % period) / (period * .83);
        if (progress >= 1) continue;
        const head = reverse ? 1 - progress : progress;
        const strength = Math.min(1, progress * 7, (1 - progress) * 7);
        const index = Math.min(Math.floor(head * links.length), links.length - 1);
        const link = links[index];
        pulse(link, head * links.length - index, strength * .94);
        for (let step = 1; step <= 3; step++) {
          const tail = (head * links.length) + step * (reverse ? .038 : -.038);
          if (tail < 0 || tail >= links.length) continue;
          const edge = Math.floor(tail);
          const point = position(links[edge], tail - edge);
          dot(context, point.x, point.y, 1.45 - step * .22, `rgba(${link.color}, ${strength * (.7 - step * .16)})`);
        }
      }
    }
    for (const { link, delay } of highlighted) {
      stroke(context, link, 1.1, .45);
      if (!animate) continue;
      const progress = ((time - focusStart + 3000 - delay) % 3000) / 1050;
      if (progress >= 0 && progress < 1) pulse(link, progress, Math.sin(Math.PI * progress));
    }
  }

  function tick(time) {
    if (time - lastDraw >= 30) {
      draw(time);
      lastDraw = time;
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    const animate = width > 0 && visible && !document.hidden && !motion.matches;
    if (animate && !frame) frame = requestAnimationFrame(tick);
    if (!animate && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (width && !animate) draw();
  }

  function layout(hubs) {
    const bounds = canvas.getBoundingClientRect();
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;

    const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2400000 / (width * height)));
    for (const surface of [canvas, still]) {
      surface.width = Math.round(width * scale);
      surface.height = Math.round(height * scale);
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    backdrop.setTransform(scale, 0, 0, scale, 0, 0);

    // A stable layout keeps the pattern from shifting as visitors enter the panel.
    let seed = 47;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    const columns = Math.max(4, Math.min(11, Math.round(width / 124) + 1));
    const rows = Math.max(5, Math.min(16, Math.round(height / 60) + 1));
    const mesh = Array.from({ length: columns }, (_, column) =>
      Array.from({ length: rows }, (_, row) => ({
        x: width * (column + (random() - .5) * .68) / (columns - 1),
        y: height * (row + (random() - .5) * .94) / (rows - 1),
        incoming: [],
        outgoing: [],
        ring: random() > .85,
      }))
    );

    function connectMesh(from, to, major) {
      const color = colors[major ? 0 : 1];
      const link = route(from, to, (random() - .5) * .7, color, major ? .27 : .16);
      stroke(backdrop, link, major ? .86 : .62);
      from.outgoing.push(link);
      to.incoming.push(link);
    }

    for (let column = 1; column < columns; column++) {
      mesh[column].forEach((node, row) => {
        const previous = mesh[column - 1];
        connectMesh(previous[row], node, true);
        const neighbor = row + (random() < .5 ? -1 : 1);
        if (previous[neighbor]) connectMesh(previous[neighbor], node, false);
        if (mesh[column][row + 2] && random() < .52) connectMesh(node, mesh[column][row + 2], false);
      });
    }

    // Follow neighboring nodes across the panel so pulses keep moving through junctions.
    ambient = mesh[0].filter((_, row) => rows <= 9 || row % 2 === 0).map((start, index) => {
      const links = [];
      let node = start;
      for (let column = 1; column < columns; column++) {
        const choices = node.outgoing.filter(link => mesh[column].includes(link.to));
        const link = choices[Math.floor(random() * choices.length)];
        links.push(link);
        node = link.to;
      }
      const period = (columns - 1) * 850 + random() * 3800;
      return { links, period, offset: random() * period, reverse: index % 3 === 1 };
    });

    const nodes = mesh.flat();
    for (const node of nodes) {
      dot(backdrop, node.x, node.y, node.ring ? 2.2 : 1.25, node.ring ? '#d2ad7c88' : '#c9b29877');
      if (node.ring) {
        backdrop.beginPath();
        backdrop.arc(node.x, node.y, 5.2, 0, unit);
        backdrop.lineWidth = .65;
        backdrop.strokeStyle = '#e3be873e';
        backdrop.stroke();
      }
    }

    connections = hubs.map(hub => {
      const anchor = { x: hub.left + hub.width / 2 - bounds.left, y: hub.top + hub.height / 2 - bounds.top };
      const nearby = nodes.filter(node => node.outgoing.length && node.x > 0 && node.x < width && node.y > 0 && node.y < height)
        .map(node => ({ node, distance: Math.hypot(node.x - anchor.x, node.y - anchor.y) }))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 2);
      return nearby.flatMap(({ node }, index) => {
        const lead = route(anchor, node, index ? .22 : -.22, colors[0], .34);
        stroke(backdrop, lead, .8);
        return [
          { link: lead, delay: 0 },
          ...node.outgoing.slice(0, 3).map(link => ({ link, delay: 310 })),
          ...node.incoming.slice(0, 2).map(link => ({
            link: { ...link, from: link.to, to: link.from },
            delay: 310,
          })),
        ];
      });
    });

    highlighted = connections[focus] || [];
    draw();
    sync();
  }

  function activate(index) {
    if (focus === index) return;
    focus = index;
    highlighted = connections[index] || [];
    focusStart = performance.now();
    sync();
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(canvas);
  }
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  return { layout, activate };
}
