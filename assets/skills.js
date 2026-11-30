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

  const wiring = document.createElementNS(svgNamespace, 'svg');
  wiring.setAttribute('class', 'skills-wiring');
  wiring.setAttribute('aria-hidden', 'true');
  wiring.setAttribute('focusable', 'false');
  const signalLayer = document.createElementNS(svgNamespace, 'g');
  const branchRoutes = new Map();
  const hubRoutes = [];
  let active = null;

  const network = groups.map((group, groupIndex) => {
    const branch = document.createElement('section');
    branch.className = 'skills-group';
    const heading = document.createElement('h4');
    heading.textContent = group.title;
    const hub = document.createElement('span');
    hub.className = 'skills-hub';
    hub.setAttribute('aria-hidden', 'true');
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
        active?.row.classList.remove('is-skill-active');
        active = { row, groupIndex };
        row.classList.add('is-skill-active');
        showSignal();
      });
      row.addEventListener('pointerleave', () => {
        if (active?.row !== row) return;
        row.classList.remove('is-skill-active');
        active = null;
        showSignal();
      });
      return { row, badge };
    });
    branch.append(hub, heading, list);
    return { branch, hub, nodes };
  });

  container.classList.add('skills-map');
  // One column per group on wide screens; four groups fold to two rows of two instead of three and one.
  container.style.setProperty('--skills-columns', Math.min(network.length, 5));
  container.style.setProperty('--skills-columns-medium', network.length === 4 ? 2 : 3);
  container.replaceChildren(wiring, ...network.map(group => group.branch));

  function drawPath(pathData, className) {
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('d', pathData);
    path.setAttribute('class', className);
    return path;
  }

  function addSignal(route, reverse, delay) {
    const trace = drawPath(route, 'skills-trace');
    const pulse = drawPath(route, 'skills-signal');
    pulse.setAttribute('pathLength', '100');
    pulse.style.setProperty('--signal-delay', delay);
    if (reverse) pulse.classList.add('is-signal-reversed');
    signalLayer.append(trace, pulse);
  }

  function showSignal() {
    signalLayer.replaceChildren();
    for (const { hub } of network) hub.classList.remove('is-skill-source', 'is-skill-neighbor');
    if (!active || !branchRoutes.has(active.row)) return;

    const { row, groupIndex } = active;
    addSignal(branchRoutes.get(row), true, '0s');
    network[groupIndex].hub.classList.add('is-skill-source');
    for (const { from, to, route } of hubRoutes) {
      if (from !== groupIndex && to !== groupIndex) continue;
      const reversed = to === groupIndex;
      addSignal(route, reversed, '.55s');
      network[reversed ? from : to].hub.classList.add('is-skill-neighbor');
    }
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
    const crossLinks = [];
    hubRoutes.length = 0;
    let rowStart = 0;

    function connectHubs(from, to, route) {
      crossLinks.push(route);
      hubRoutes.push({ from, to, route });
    }

    hubs.forEach((hub, index) => {
      const { nodes } = network[index];
      const spine = hub.x - 13;
      for (const { row, badge } of nodes) {
        const node = center(badge);
        const route = `M ${hub.x} ${hub.y} Q ${spine} ${hub.y} ${spine} ${hub.y + 11} V ${node.y - 7} Q ${spine} ${node.y} ${node.x} ${node.y}`;
        branches.push(route);
        branchRoutes.set(row, route);
      }

      const previous = hubs[index - 1];
      if (!previous) return;
      if (Math.abs(previous.y - hub.y) < 3) {
        const bend = Math.min(26, (hub.x - previous.x) / 5);
        connectHubs(index - 1, index, `M ${previous.x} ${previous.y} C ${previous.x + bend} ${previous.y - 27} ${hub.x - bend} ${hub.y - 27} ${hub.x} ${hub.y}`);
        if (index - rowStart > 1) {
          const adjacent = hubs[index - 2];
          crossLinks.push(`M ${adjacent.x} ${adjacent.y} C ${adjacent.x + 39} ${adjacent.y - 39} ${hub.x - 39} ${hub.y - 39} ${hub.x} ${hub.y}`);
        }
      } else {
        const previousRow = hubs[rowStart];
        const rail = Math.min(previousRow.x, hub.x) - 24;
        connectHubs(rowStart, index, `M ${previousRow.x} ${previousRow.y} Q ${rail} ${previousRow.y} ${rail} ${previousRow.y + 17} V ${hub.y - 17} Q ${rail} ${hub.y} ${hub.x} ${hub.y}`);
        rowStart = index;
      }
    });

    wiring.replaceChildren(drawPath(crossLinks.join(' '), 'skills-crosslinks'), drawPath(branches.join(' '), 'skills-branches'), signalLayer);
    showSignal();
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
