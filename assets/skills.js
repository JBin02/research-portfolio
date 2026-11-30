function renderSkills(container, groups) {
  const svgNamespace = 'http://www.w3.org/2000/svg';

  // Official marks are loaded from pinned releases of two open icon libraries on jsDelivr.
  const devicon = 'https://cdn.jsdelivr.net/gh/devicons/devicon@v2.18.0/icons';
  const simpleIcons = 'https://cdn.jsdelivr.net/npm/simple-icons@16.39.0/icons';
  const logos = {
    'Python': { src: `${devicon}/python/python-original.svg` },
    'C++': { src: `${devicon}/cplusplus/cplusplus-original.svg` },
    'ROS 1/2': { src: `${devicon}/ros/ros-original.svg` },
    'OpenCV': { src: `${devicon}/opencv/opencv-original.svg` },
    'PyTorch': { src: `${devicon}/pytorch/pytorch-original.svg` },
    'MATLAB': { src: `${devicon}/matlab/matlab-original.svg` },
    'Arduino': { src: `${devicon}/arduino/arduino-original.svg` },
    // Simple Icons files are one-colour shapes, tinted here.
    'C': { src: `${simpleIcons}/c.svg`, tint: '#5c6bc0' },
    'AutoCAD': { src: `${simpleIcons}/autocad.svg`, tint: '#e51050' },
    'STM32': { src: `${simpleIcons}/stmicroelectronics.svg`, tint: '#03234b' },
  };

  // Drawn symbols: used for tools without a library mark, and as a stand-in if a mark cannot be loaded.
  const glyphs = {
    'Python': { color: '#3572a5', d: 'M12 3H8a3 3 0 0 0-3 3v3h7m0 12h4a3 3 0 0 0 3-3v-3h-7M5 8H4a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2v-1h7a3 3 0 0 0 3-3V7a4 4 0 0 0-4-4h-3m7 13h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2h-1M8 6h.01M16 18h.01' },
    'C': { color: '#5c6bc0', d: 'M18 6a7.5 7.5 0 1 0 0 12' },
    'C++': { color: '#2f6fb2', d: 'M11 7a6 6 0 1 0 0 10m2-5h4m-2-2v4m4-2h4m-2-2v4' },
    'ROS 1/2': { color: '#22314e', d: 'M4 5h.01M12 5h.01M20 5h.01M4 12h.01M12 12h.01M20 12h.01M4 19h.01M12 19h.01M20 19h.01', width: 3 },
    'OpenCV': { color: '#2f7d4f', d: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z' },
    'PyTorch': { color: '#de4c2c', d: 'M12 3c-5 4-7 7-7 11a7 7 0 0 0 14 0c0-2-.9-4.3-2.5-6-1 3-3 4-4.5 4.5.6-3.3.6-6.4 0-9.5Z' },
    'STM32': { color: '#1d3c6e', d: 'M8 8h8v8H8zM10 3v3m4-3v3M10 18v3m4-3v3M3 10h3m-3 4h3m12-4h3m-3 4h3' },
    'Arduino': { color: '#0e8f96', d: 'M3 7h18v10H3zM7 7V4m4 3V4m6 13v3m-4-3v3M7 11h4m3 0h3' },
    'MATLAB': { color: '#d9622b', d: 'M3 18 8 8l4 6 3-9 6 13H3Zm5-2h10' },
    'MORAI': { color: '#5b54d6', d: 'M7 20 10 4m7 16L14 4m-2 16v-3m0-4v-2m0-4V5' },
    'CarSim': { color: '#d4472a', d: 'M4 16V11l3-5h10l3 5v5H4Zm0-5h16M7 16v3m10-3v3M7 13h.01m10 0h.01' },
    'CarMaker': { color: '#2a7bd4', d: 'M3 16v-4l3-2 3-4h7l5 6v4H3Zm7-10v5h9M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z' },
    'CARLA': { color: '#d98200', d: 'M9 3h6a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm3 4h.01M12 10h.01M12 13h.01M12 17v4m-3 0h6' },
    'CATIA': { color: '#0e8290', d: 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 9 8-4.5M12 12 4 7.5M12 12v9' },
    'AutoCAD': { color: '#cf2a4f', d: 'M5 19 19 5l2 2L7 21l-2-2Zm4-4 2 2m1-5 2 2m1-5 2 2' },
    '3D Printing': { color: '#7a4fd0', d: 'M4 4h16v16H4zM4 8h16m-8 0v3m-2 0h4l-2 3-2-3ZM7 17h10' },
  };
  const plainGlyph = { color: '#8a6a45', d: 'M12 3 21 12 12 21 3 12Z' };

  function drawGlyph(skill) {
    const { color, d, width } = glyphs[skill] || plainGlyph;
    const icon = document.createElementNS(svgNamespace, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('class', 'skills-icon');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('focusable', 'false');
    icon.style.color = color;
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('d', d);
    if (width) path.setAttribute('stroke-width', width);
    icon.append(path);
    return icon;
  }

  function drawSymbol(skill) {
    const logo = logos[skill];
    if (!logo) return drawGlyph(skill);
    const image = new Image(20, 20);
    let mark = image;
    if (logo.tint) {
      mark = document.createElement('span');
      mark.className = 'skills-logo skills-logo-tinted';
      mark.style.setProperty('--logo', `url("${logo.src}")`);
      mark.style.color = logo.tint;
    } else {
      image.className = 'skills-logo';
      image.alt = '';
      image.decoding = 'async';
    }
    // If the library file cannot be loaded, the drawn symbol takes its place.
    image.addEventListener('error', () => mark.replaceWith(drawGlyph(skill)), { once: true });
    image.src = logo.src;
    return mark;
  }

  const wiring = document.createElementNS(svgNamespace, 'svg');
  wiring.setAttribute('class', 'skills-wiring');
  wiring.setAttribute('aria-hidden', 'true');
  wiring.setAttribute('focusable', 'false');

  const network = groups.map(group => {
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
      badge.className = 'skills-symbol';
      badge.append(drawSymbol(skill));
      row.append(badge, document.createTextNode(skill));
      list.append(row);
      return badge;
    });
    branch.append(hub, heading, list);
    return { branch, hub, nodes };
  });

  container.classList.add('skills-map');
  container.replaceChildren(wiring, ...network.map(group => group.branch));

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
    let rowStart = 0;

    hubs.forEach((hub, index) => {
      const { nodes } = network[index];
      const spine = hub.x - 13;
      for (const badge of nodes) {
        const node = center(badge);
        branches.push(`M ${hub.x} ${hub.y} Q ${spine} ${hub.y} ${spine} ${hub.y + 11} V ${node.y - 7} Q ${spine} ${node.y} ${node.x} ${node.y}`);
      }

      const previous = hubs[index - 1];
      if (!previous) return;
      if (Math.abs(previous.y - hub.y) < 3) {
        const bend = Math.min(26, (hub.x - previous.x) / 5);
        crossLinks.push(`M ${previous.x} ${previous.y} C ${previous.x + bend} ${previous.y - 27} ${hub.x - bend} ${hub.y - 27} ${hub.x} ${hub.y}`);
        if (index - rowStart > 1) {
          const adjacent = hubs[index - 2];
          crossLinks.push(`M ${adjacent.x} ${adjacent.y} C ${adjacent.x + 39} ${adjacent.y - 39} ${hub.x - 39} ${hub.y - 39} ${hub.x} ${hub.y}`);
        }
      } else {
        const previousRow = hubs[rowStart];
        const rail = Math.min(previousRow.x, hub.x) - 24;
        crossLinks.push(`M ${previousRow.x} ${previousRow.y} Q ${rail} ${previousRow.y} ${rail} ${previousRow.y + 17} V ${hub.y - 17} Q ${rail} ${hub.y} ${hub.x} ${hub.y}`);
        rowStart = index;
      }
    });

    wiring.replaceChildren(...[crossLinks, branches].map((links, index) => {
      const path = document.createElementNS(svgNamespace, 'path');
      path.setAttribute('class', index ? 'skills-branches' : 'skills-crosslinks');
      path.setAttribute('d', links.join(' '));
      return path;
    }));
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
