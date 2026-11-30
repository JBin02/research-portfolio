function renderSkills(container, groups) {
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const icons = {
    'Python': 'M12 3H8a3 3 0 0 0-3 3v3h7m0 12h4a3 3 0 0 0 3-3v-3h-7M5 8H4a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2v-1h7a3 3 0 0 0 3-3V7a4 4 0 0 0-4-4h-3m7 13h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2h-1M8 6h.01M16 18h.01',
    'C': 'M18 6a7.5 7.5 0 1 0 0 12',
    'C++': 'M11 7a6 6 0 1 0 0 10m2-5h4m-2-2v4m4-2h4m-2-2v4',
    'ROS 1/2': 'M4 5h.01M12 5h.01M20 5h.01M4 12h.01M12 12h.01M20 12h.01M4 19h.01M12 19h.01M20 19h.01',
    'OpenCV': 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
    'PyTorch': 'M12 3c-5 4-7 7-7 11a7 7 0 0 0 14 0c0-2-.9-4.3-2.5-6-1 3-3 4-4.5 4.5.6-3.3.6-6.4 0-9.5Z',
    '2D LiDAR': 'M12 19h.01M8 15a6 6 0 0 1 8 0M5 12a10 10 0 0 1 14 0M2 9a14 14 0 0 1 20 0',
    'LiDAR–IMU odometry': 'M3 16h18M12 21V3m-4 9 4 4 4-8m-12 4h1m14 0h1',
    'Extended Kalman filters': 'M3 6h18M3 12h18M3 18h18M6 4v4m9 2v4m-5 2v4',
    'GNSS': 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm-3 5h6M12 9v6M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
    'Waypoint tracking': 'M3 17h.01m5-7h.01m7 4h.01m6-8h.01M3 17l5-7 7 4 6-8',
    'Occupancy grids': 'M4 4h16v16H4zM4 9h16M4 15h16M9 4v16m6-16v16M9 9h6v6H9z',
    'V2X SPaT/MAP': 'M3 9a12 12 0 0 1 18 0m-15 3a8 8 0 0 1 12 0m-9 3a4 4 0 0 1 6 0m-3 4h.01',
    'PID control': 'M4 19h16M4 19V5m0 11 6-7 4 3 6-5m-4 0h4v4',
    'Model-following control': 'M3 16c5 0 5-8 9-8s4 5 9 5M3 20c5 0 5-8 9-8s4 5 9 5',
    'Wheel encoders': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm0-6v3m0 12v3M3 12h3m12 0h3',
    'Field validation': 'M8 5H5v15h14V5h-3m-7-2h6v4H9Zm-1 10 3 3 5-6',
    'MATLAB': 'M3 18 8 8l4 6 3-9 6 13H3Zm5-2h10',
    'MORAI': 'M7 20 10 4m7 16L14 4m-2 16v-3m0-4v-2m0-4V5',
    'CarSim': 'M4 16V11l3-5h10l3 5v5H4Zm0-5h16M7 16v3m10-3v3M7 13h.01m10 0h.01',
    'CarMaker': 'M3 16v-4l3-2 3-4h7l5 6v4H3Zm7-10v5h9M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
    'CATIA': 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 9 8-4.5M12 12 4 7.5M12 12v9',
    '3D Printing': 'M4 4h16v16H4zM4 8h16m-8 0v3m-2 0h4l-2 3-2-3ZM7 17h10',
    'CIDA': 'M5 19 19 5l2 2L7 21l-2-2Zm4-4 2 2m1-5 2 2m1-5 2 2',
  };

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
      const icon = document.createElementNS(svgNamespace, 'svg');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('class', 'skills-icon');
      icon.setAttribute('aria-hidden', 'true');
      icon.setAttribute('focusable', 'false');
      const path = document.createElementNS(svgNamespace, 'path');
      path.setAttribute('d', icons[skill] || 'M12 3 21 12 12 21 3 12Z');
      if (skill === 'ROS 1/2') path.setAttribute('stroke-width', '3');
      icon.append(path);
      const badge = document.createElement('span');
      badge.className = 'skills-symbol';
      badge.append(icon);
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
