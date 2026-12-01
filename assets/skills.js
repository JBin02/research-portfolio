// Skills: the groups stand side by side and are drawn as the layers of one fully connected network. Every skill is
// a unit with an output after its name, and every output is linked to every unit of the next group. Lines come in
// from the left edge of the panel, and after the last group the network ends in one output that leaves on the
// right. The drawing sits behind the lists and never moves them.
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
  // Geometry of the drawing, in CSS pixels.
  const clearance = 9;    // from the end of a name to its output, at least
  const overshoot = 80;   // how far a line runs past the map; the edge of the panel cuts it off
  const shortest = 14;    // a link shorter than this is left out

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

  // The skill under the pointer ("2:0" is the first skill of the third group): its links are lit, the rest dimmed.
  let focus = null;
  function attend(key) {
    focus = key;
    container.classList.toggle('has-active', focus != null);
    network.forEach((group, index) => {
      group.branch.classList.toggle('is-active', focus != null && focus.split(':')[0] === String(index));
      group.rows.forEach(({ row }, position) => row.classList.toggle('is-active', focus === `${index}:${position}`));
    });
    for (const mark of wiring.querySelectorAll('[data-of]')) {
      mark.classList.toggle('is-active', focus != null && mark.dataset.of.split(' ').includes(focus));
    }
  }

  const network = groups.map((group, index) => {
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

    const rows = group.items.map((skill, position) => {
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
        if (event.pointerType === 'mouse') attend(`${index}:${position}`);
      });
      row.addEventListener('pointerleave', () => attend(null));
      return { row, badge, label };
    });
    branch.append(hub, heading, list);
    return { branch, rows };
  });

  container.classList.add('skills-map');
  container.style.setProperty('--skills-columns', Math.min(network.length, 5));
  container.replaceChildren(wiring, ...network.map(group => group.branch));

  const round = value => Math.round(value * 10) / 10;

  // A mark of the drawing. "stage" is its turn when the network is first drawn, from the inputs to the output;
  // "owners" are the skills it belongs to, for the pointer.
  function draw(tag, attributes, stage, owners) {
    const node = document.createElementNS(svgNamespace, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.style.setProperty('--stage', stage);
    node.dataset.of = [].concat(owners).join(' ');
    return node;
  }

  // Where everything is, relative to the map. Groups that start at the same height form a row, so the drawing
  // follows the columns when they wrap on a narrow screen.
  function measure() {
    const bounds = container.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    const box = node => {
      const rect = node.getBoundingClientRect();
      const left = rect.left - bounds.left;
      const top = rect.top - bounds.top;
      return { left, right: left + rect.width, x: left + rect.width / 2, y: top + rect.height / 2 };
    };
    const rows = new Map();
    network.forEach((group, index) => {
      const frame = group.branch.getBoundingClientRect();
      const layer = {
        left: frame.left - bounds.left,
        right: frame.right - bounds.left,
        width: frame.width,
        units: group.rows.map(({ badge, label }, position) => ({ key: `${index}:${position}`, badge: box(badge), label: box(label) })),
      };
      const top = Math.round(frame.top - bounds.top);
      if (!rows.has(top)) rows.set(top, []);
      rows.get(top).push(layer);
    });
    return { width: bounds.width, height: bounds.height, rows: [...rows.values()] };
  }

  function connect() {
    const layout = measure();
    if (!layout) return;
    const { width, rows } = layout;
    wiring.setAttribute('viewBox', `0 0 ${width} ${layout.height}`);
    const links = [];
    const leads = [];
    const dots = [];

    const curve = (from, to, pull) => `M ${round(from.x)} ${round(from.y)} C ${round(from.x + pull)} ${round(from.y)} ${round(to.x - pull)} ${round(to.y)} ${round(to.x)} ${round(to.y)}`;
    const straight = (from, x) => `M ${round(from.x)} ${round(from.y)} H ${round(x)}`;
    const wire = (d, stage, owners, feed) => links.push(draw('path', { class: feed ? 'skills-link is-feed' : 'skills-link', d, pathLength: 1 }, stage, owners));
    // A unit is entered just under the rim of its badge, so no gap shows between the link and the badge.
    const entryOf = unit => ({ x: unit.badge.left + 1, y: unit.badge.y, key: unit.key });

    // The outputs of a group stand in one line to the right of its names; a longer name pushes its own output out.
    function outputsOf(layer, stage) {
      const port = Math.max(layer.left + layer.width * .66, Math.max(...layer.units.map(unit => unit.label.right)) + 12);
      return layer.units.map(unit => {
        const point = { x: Math.max(port, unit.label.right + clearance), y: unit.badge.y, key: unit.key };
        if (unit.label.right + 14 < point.x) leads.push(draw('path', { class: 'skills-lead', d: straight({ x: unit.label.right + 7, y: point.y }, point.x - 5) }, stage, unit.key));
        dots.push(draw('circle', { class: 'skills-port', cx: round(point.x), cy: round(point.y), r: 2.1 }, stage, unit.key));
        return point;
      });
    }

    // The columns have wrapped into one: the groups lie under each other, and the links arc down the right side.
    const stacked = rows.length > 1 && rows.every(row => row.length === 1);
    let stage = 0;
    let pending = null;   // in the stacked layout, the outputs of the group above

    rows.forEach((row, rowIndex) => {
      const isLastRow = rowIndex === rows.length - 1;
      row.forEach((layer, column) => {
        const next = row[column + 1];
        // Inputs: from the left edge of the panel, or from the group above.
        if (column === 0 && !pending) {
          for (const unit of layer.units) wire(straight({ x: -overshoot, y: unit.badge.y }, unit.badge.left + 1), stage, unit.key, true);
        }
        const outputs = outputsOf(layer, stage + 1);
        if (pending) {
          const room = width - Math.max(...outputs.map(point => point.x), ...pending.map(point => point.x)) + 10;
          for (const from of pending) {
            for (const to of outputs) {
              const bulge = Math.min(room, Math.max(18, (to.y - from.y) * .3));
              wire(`M ${round(from.x)} ${round(from.y)} C ${round(from.x + bulge)} ${round(from.y)} ${round(to.x + bulge)} ${round(to.y)} ${round(to.x)} ${round(to.y)}`, stage, [from.key, to.key]);
            }
          }
          pending = null;
        }
        if (next) {
          // Every output to every unit of the next group.
          for (const from of outputs) {
            for (const to of next.units.map(entryOf)) {
              if (to.x - from.x >= shortest) wire(curve(from, to, (to.x - from.x) * .52), stage + 2, [from.key, to.key]);
            }
          }
        } else if (isLastRow) {
          // The network ends in one output, and its line leaves through the right edge of the panel.
          const owners = layer.units.map(unit => unit.key);
          const exit = {
            x: Math.max(layer.right - 8, Math.max(...outputs.map(point => point.x)) + 22),
            y: outputs.reduce((sum, point) => sum + point.y, 0) / outputs.length,
          };
          for (const from of outputs) wire(curve(from, exit, (exit.x - from.x) * .52), stage + 2, from.key);
          wire(straight({ x: exit.x + 4.5, y: exit.y }, width + overshoot), stage + 3, owners, true);
          dots.push(draw('circle', { class: 'skills-output', cx: round(exit.x), cy: round(exit.y), r: 4.5 }, stage + 3, owners));
        } else if (stacked) {
          pending = outputs;
        } else {
          // The row is full: the lines leave on the right and the network goes on in the next row.
          for (const from of outputs) wire(straight(from, width + overshoot), stage + 2, from.key, true);
        }
        stage += 2;
      });
    });

    wiring.replaceChildren(...links, ...leads, ...dots);
    if (focus != null) attend(focus);
  }

  connect();
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(connect);
    observer.observe(container);
    for (const group of network) observer.observe(group.branch);
  } else {
    window.addEventListener('resize', connect);
  }

  // The network is drawn once, from the inputs to the output, when the top of the map has come well into view.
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
