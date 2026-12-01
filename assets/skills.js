// Skills: a top-view drawing of a small autonomous car (in index.html) beside the list of skill groups.
// Each group is numbered, and the same number sits in a balloon on the part of the car where that group does its work.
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
  // Which part of the drawing a group belongs to, by the words in its title.
  const anchors = [
    ['computer', /program|software|robotic/i],
    ['lidar', /percept|vision|sensing/i],
    ['board', /embedded|firmware|electronic/i],
    ['twin', /simulat/i],
    ['body', /design|cad|mechanical/i],
  ];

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

  const sheet = container.closest('.skills-sheet');
  const drawing = sheet?.querySelector('.skills-drawing');
  const free = new Map(anchors);
  const branches = new Map();

  function highlight(part) {
    if (!sheet) return;
    if (part) sheet.dataset.active = part;
    else delete sheet.dataset.active;
    for (const [name, branch] of branches) branch.classList.toggle('is-active', name === part);
  }

  const sections = groups.map((group, index) => {
    const branch = document.createElement('section');
    branch.className = 'skills-group';
    const heading = document.createElement('h4');
    const number = document.createElement('span');
    number.className = 'skills-number';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = index + 1;
    heading.append(number, group.title);

    // Tie the group to its part of the drawing and write the group's number into that balloon.
    const part = [...free.keys()].find(name => free.get(name).test(group.title));
    if (part && drawing) {
      free.delete(part);
      branches.set(part, branch);
      const label = drawing.querySelector(`.balloon[data-part="${part}"] text`);
      if (label) label.textContent = index + 1;
      branch.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') highlight(part);
      });
      branch.addEventListener('pointerleave', () => highlight(null));
    } else {
      number.hidden = true;
    }

    const list = document.createElement('ul');
    list.className = 'skills-nodes';
    list.setAttribute('role', 'list');
    for (const skill of group.items) {
      const row = document.createElement('li');
      const badge = document.createElement('span');
      const label = document.createElement('span');
      badge.className = 'skills-symbol';
      badge.append(drawSymbol(skill));
      label.className = 'skills-label';
      label.textContent = skill;
      row.append(badge, label);
      list.append(row);
    }
    branch.append(heading, list);
    return branch;
  });

  container.replaceChildren(...sections);
  if (!drawing) return;

  // A balloon without a group is left out; pointing at a part lights its group in the list.
  for (const name of free.keys()) drawing.querySelector(`.balloon[data-part="${name}"]`)?.setAttribute('hidden', '');
  for (const node of drawing.querySelectorAll('[data-part]')) {
    const part = node.dataset.part;
    if (!branches.has(part)) continue;
    node.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') highlight(part);
    });
    node.addEventListener('pointerleave', () => highlight(null));
  }
}
