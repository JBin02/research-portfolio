// Skills: the groups stand side by side and are drawn as the layers of one network. The drawing sits behind the
// lists and never moves them; which drawing is used is the "style" (see the painters at the end of this function).
function renderSkills(container, groups, style) {
  const variant = style || new URLSearchParams(location.search).get('skills') || 'dense';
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

  // What the pointer rests on: a whole group ("2"), or one skill ("2:0" is the first skill of the third group).
  let focus = null;
  function attend(next) {
    focus = next;
    const owner = focus == null ? null : focus.split(':')[0];
    container.classList.toggle('has-active', focus != null);
    container.classList.toggle('has-unit', focus != null && focus.includes(':'));
    network.forEach((group, index) => {
      group.branch.classList.toggle('is-active', owner === String(index));
      group.rows.forEach(({ row }, position) => row.classList.toggle('is-active', focus === `${index}:${position}`));
    });
    for (const mark of wiring.querySelectorAll('[data-of]')) {
      mark.classList.toggle('is-active', focus != null && mark.dataset.of.split(' ').some(key => key === focus || key === owner));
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
      row.addEventListener('pointerleave', () => attend(String(index)));
      return { row, badge, label };
    });
    branch.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' && focus == null) attend(String(index));
    });
    branch.addEventListener('pointerleave', () => attend(null));
    if (variant === 'conv' || (variant === 'e2e' && index < groups.length - 2)) branch.classList.add('is-stack');
    branch.append(hub, heading, list);
    return { branch, hub, heading, list, rows };
  });

  container.classList.add('skills-map', `is-${variant}`);
  container.style.setProperty('--skills-columns', Math.min(network.length, 5));
  container.replaceChildren(wiring, ...network.map(group => group.branch));

  function draw(tag, attributes = {}, owners) {
    const node = document.createElementNS(svgNamespace, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (owners != null) node.dataset.of = [].concat(owners).join(' ');
    return node;
  }
  const round = value => Math.round(value * 10) / 10;

  // Where everything is, relative to the container. Groups that start at the same height form a row, so the
  // drawing also works when the columns wrap on a narrow screen.
  function measure() {
    const bounds = container.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    const box = node => {
      const rect = node.getBoundingClientRect();
      const left = rect.left - bounds.left;
      const top = rect.top - bounds.top;
      return { left, top, right: left + rect.width, bottom: top + rect.height, width: rect.width, height: rect.height, x: left + rect.width / 2, y: top + rect.height / 2 };
    };
    const layers = network.map((group, index) => ({
      index,
      box: box(group.branch),
      hub: box(group.hub),
      heading: box(group.heading),
      list: box(group.list),
      units: group.rows.map(({ row, badge, label }, position) => ({ key: `${index}:${position}`, row: box(row), badge: box(badge), label: box(label) })),
    }));
    const rows = new Map();
    for (const layer of layers) {
      const top = Math.round(layer.box.top);
      if (!rows.has(top)) rows.set(top, []);
      rows.get(top).push(layer);
    }
    return { width: bounds.width, height: bounds.height, rows: [...rows.values()] };
  }

  // A steady pseudo-random number in [0, 1) for a pair of keys: the "weight" of a link.
  function weigh(from, to, salt = '') {
    let hash = 2166136261;
    for (const letter of `${from}>${to}${salt}`) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
    return ((hash >>> 0) % 997) / 997;
  }

  // The outputs of a group stand in one line to the right of its names.
  const portOf = layer => Math.max(layer.box.left + layer.box.width * .66, Math.max(...layer.units.map(unit => unit.label.right)) + 12);
  const entryOf = unit => ({ x: unit.badge.left - 2.5, y: unit.badge.y, key: unit.key });

  // Lines that come in from the left edge of the panel, one per unit.
  function drawFeeds(layer) {
    return layer.units.map(unit => draw('path', { class: 'skills-link is-feed', d: `M -80 ${round(unit.badge.y)} H ${round(unit.badge.left - 2.5)}`, style: '--order: 0' }, unit.key));
  }

  // Every unit of a group gets an output after its name, and every output is linked to every target.
  function drawFan(layer, targets, order, weighted) {
    const links = [];
    const dots = [];
    const port = portOf(layer);
    for (const unit of layer.units) {
      const y = unit.badge.y;
      if (unit.label.right + 14 < port) links.push(draw('path', { class: 'skills-lead', d: `M ${round(unit.label.right + 7)} ${round(y)} H ${round(port - 5)}`, style: `--order: ${order}` }, unit.key));
      dots.push(draw('circle', { class: 'skills-port', cx: round(port), cy: round(y), r: 2.1, style: `--order: ${order}` }, unit.key));
      for (const target of targets) {
        const pull = (target.x - port) * .52;
        const link = draw('path', {
          class: 'skills-link',
          d: `M ${round(port)} ${round(y)} C ${round(port + pull)} ${round(y)} ${round(target.x - pull)} ${round(target.y)} ${round(target.x)} ${round(target.y)}`,
          style: `--order: ${order + 1}`,
        }, [unit.key, target.key]);
        if (weighted) {
          const strength = weigh(unit.key, target.key);
          link.classList.add(weigh(unit.key, target.key, 'sign') < .36 ? 'is-minus' : 'is-plus');
          link.style.setProperty('--weight', round(.7 + strength * 1.7));
          link.style.setProperty('--strength', round(.26 + strength * .5));
        }
        links.push(link);
      }
    }
    return { links, dots };
  }

  // The last group of a row ends in one output, and its line leaves through the right edge of the panel.
  function drawOutput(layer, order, width, weighted) {
    const middle = layer.units.reduce((sum, unit) => sum + unit.badge.y, 0) / layer.units.length;
    const exit = { x: layer.box.right - 8, y: middle, key: `out${layer.index}` };
    const { links, dots } = drawFan(layer, [exit], order, weighted);
    const owners = layer.units.map(unit => unit.key);
    links.push(draw('path', { class: 'skills-link is-feed', d: `M ${round(exit.x + 4.5)} ${round(exit.y)} H ${round(width + 80)}`, style: `--order: ${order + 2}` }, owners));
    dots.push(draw('circle', { class: 'skills-output', cx: round(exit.x), cy: round(exit.y), r: 4.5, style: `--order: ${order + 2}` }, owners));
    return { links, dots };
  }

  // A group as a stack of feature maps: one map per skill, the front one under the list.
  const step = 5;
  function plateOf(layer) {
    const left = layer.list.left - 9;
    const top = layer.list.top - 7;
    const size = { width: layer.box.right - left - 26, height: layer.list.bottom + 7 - top };
    return { layer, depth: layer.units.length, left, top, right: left + size.width, bottom: top + size.height, ...size };
  }
  function drawStack(plate, order) {
    const sheets = [];
    for (let level = plate.depth - 1; level >= 0; level--) {
      sheets.push(draw('rect', {
        class: level ? 'skills-plate' : 'skills-plate is-front', x: round(plate.left + level * step), y: round(plate.top + level * step),
        width: round(plate.width), height: round(plate.height), rx: 7, style: `--order: ${order}`,
      }, plate.layer.index));
    }
    return sheets;
  }
  // A small kernel to the right of the names, on the second row, projects onto the first unit of the next stack.
  const kernelSize = 19;
  function drawKernel(plate, next, order) {
    const source = plate.layer.units[Math.min(1, plate.layer.units.length - 1)];
    const target = next.layer.units[0];
    const kernel = { left: plate.right - kernelSize - 9, top: source.badge.y - kernelSize / 2 };
    if (plate.layer.units.some(unit => Math.abs(unit.badge.y - source.badge.y) < kernelSize && unit.label.right > kernel.left - 6)) return [];
    const point = { x: next.left + 4.5, y: target.badge.y };
    const group = draw('g', { class: 'skills-kernel', style: `--order: ${order}` }, [plate.layer.index, next.layer.index]);
    group.append(
      draw('path', { class: 'skills-ray', d: `M ${round(kernel.left + kernelSize)} ${round(kernel.top)} L ${round(point.x)} ${round(point.y - 2.5)} M ${round(kernel.left + kernelSize)} ${round(kernel.top + kernelSize)} L ${round(point.x)} ${round(point.y + 2.5)}` }),
      draw('rect', { class: 'skills-window', x: round(kernel.left), y: round(kernel.top), width: kernelSize, height: kernelSize, rx: 2 }),
      draw('path', {
        class: 'skills-cells',
        d: [1, 2].map(cell => `M ${round(kernel.left + cell * kernelSize / 3)} ${round(kernel.top)} v ${kernelSize} M ${round(kernel.left)} ${round(kernel.top + cell * kernelSize / 3)} h ${kernelSize}`).join(' '),
      }),
      draw('rect', { class: 'skills-pixel', x: round(point.x - 2.5), y: round(point.y - 2.5), width: 5, height: 5, rx: 1 }),
    );
    return [group];
  }
  // The first stack is fed the same way by a kernel that lies outside the panel: only its two rays show.
  function drawIntake(plate) {
    const unit = plate.layer.units[0];
    const point = { x: plate.left + 4.5, y: unit.badge.y };
    const pitch = plate.layer.units[1] ? plate.layer.units[1].badge.y - unit.badge.y : 38;
    const reach = 62;
    const far = { x: point.x - reach * 2.4, y: point.y + pitch * 2.4 };
    const spread = 2.5 + (kernelSize / 2 - 2.5) * 2.4;
    const group = draw('g', { class: 'skills-kernel', style: '--order: 0' }, plate.layer.index);
    group.append(
      draw('path', { class: 'skills-ray', d: `M ${round(far.x)} ${round(far.y - spread)} L ${round(point.x)} ${round(point.y - 2.5)} M ${round(far.x)} ${round(far.y + spread)} L ${round(point.x)} ${round(point.y + 2.5)}` }),
      draw('rect', { class: 'skills-pixel', x: round(point.x - 2.5), y: round(point.y - 2.5), width: 5, height: 5, rx: 1 }),
    );
    return [group];
  }

  const painters = {
    // Fully connected layers. Every skill is a unit, and every unit is linked to every unit of the next group.
    // Lines come in from the left edge and one line leaves on the right.
    dense({ rows, width }, weighted = false) {
      const links = [];
      const dots = [];
      for (const row of rows) {
        row.forEach((layer, column) => {
          const next = row[column + 1];
          if (column === 0) links.push(...drawFeeds(layer));
          const part = next ? drawFan(layer, next.units.map(entryOf), column * 2 + 1, weighted) : drawOutput(layer, column * 2 + 1, width, weighted);
          links.push(...part.links);
          dots.push(...part.dots);
        });
      }
      return [...links, ...dots];
    },

    // The same network with trained weights: a heavier line is a stronger link, and the cool lines are negative.
    weights(layout) {
      return painters.dense(layout, true);
    },

    // Convolution layers. Each group lies on a stack of feature maps, one map per skill, and a small kernel on
    // one stack projects onto a unit of the next.
    conv({ rows }) {
      const marks = [];
      for (const row of rows) {
        const plates = row.map(plateOf);
        plates.forEach((plate, column) => marks.push(...drawStack(plate, column * 2 + 1)));
        marks.push(...drawIntake(plates[0]));
        plates.forEach((plate, column) => {
          if (plates[column + 1]) marks.push(...drawKernel(plate, plates[column + 1], column * 2 + 2));
        });
      }
      return marks;
    },

    // End to end. The first groups are convolution layers, the last two are fully connected, and the network
    // ends in one output: something comes in on the left, and one line leaves on the right.
    e2e({ rows, width }) {
      const sheets = [];
      const kernels = [];
      const links = [];
      const dots = [];
      const isConv = layer => layer.index < network.length - 2;
      for (const row of rows) {
        row.forEach((layer, column) => {
          const next = row[column + 1];
          const order = column * 2 + 1;
          if (isConv(layer)) {
            const plate = plateOf(layer);
            sheets.push(...drawStack(plate, order));
            if (column === 0) kernels.push(...drawIntake(plate));
            if (next && isConv(next)) kernels.push(...drawKernel(plate, plateOf(next), order + 1));
            if (!next || isConv(next)) return;
          } else if (column === 0) {
            links.push(...drawFeeds(layer));
          }
          const part = next ? drawFan(layer, next.units.map(entryOf), order, false) : drawOutput(layer, order, width, false);
          links.push(...part.links);
          dots.push(...part.dots);
        });
      }
      return [...sheets, ...kernels, ...links, ...dots];
    },

    // Layer blocks. A group is one layer: a block for its units and a flat volume under their names. Between
    // two layers the volume changes height in a straight line, as in an architecture diagram, and after the
    // last layer it narrows to one output.
    blocks({ rows, width }) {
      const volumes = [];
      const shapes = [];
      for (const row of rows) {
        const caps = row.map(layer => {
          const first = layer.units[0].badge;
          const last = layer.units[layer.units.length - 1].badge;
          return { left: first.left - 5, right: first.right + 5, top: first.top - 5, bottom: last.bottom + 5, port: portOf(layer), layer };
        });
        caps.forEach((cap, column) => {
          const next = caps[column + 1];
          const order = column * 2 + 1;
          const owners = next ? [cap.layer.index, next.layer.index] : cap.layer.index;
          if (column === 0) {
            volumes.push(draw('path', { class: 'skills-band', d: `M -80 ${round(cap.top)} H ${round(cap.left)} V ${round(cap.bottom)} H -80 Z`, style: '--order: 0' }, cap.layer.index));
            volumes.push(draw('path', { class: 'skills-edge', d: `M -80 ${round(cap.top)} H ${round(cap.left)} M -80 ${round(cap.bottom)} H ${round(cap.left)}`, style: '--order: 0' }, cap.layer.index));
          }
          const middle = (cap.top + cap.bottom) / 2;
          const far = next ? { x: next.left, top: next.top, bottom: next.bottom } : { x: cap.layer.box.right - 6, top: middle - 5, bottom: middle + 5 };
          const tail = next ? '' : ` H ${round(width + 80)}`;
          volumes.push(draw('path', {
            class: 'skills-band',
            d: `M ${round(cap.right)} ${round(cap.top)} H ${round(cap.port)} L ${round(far.x)} ${round(far.top)}${tail}`
              + ` V ${round(far.bottom)}${next ? '' : ` H ${round(far.x)}`} L ${round(cap.port)} ${round(cap.bottom)} H ${round(cap.right)} Z`,
            style: `--order: ${order + 1}`,
          }, owners));
          volumes.push(draw('path', {
            class: 'skills-edge',
            d: `M ${round(cap.right)} ${round(cap.top)} H ${round(cap.port)} L ${round(far.x)} ${round(far.top)}${tail}`
              + ` M ${round(cap.right)} ${round(cap.bottom)} H ${round(cap.port)} L ${round(far.x)} ${round(far.bottom)}${tail}`,
            style: `--order: ${order + 1}`,
          }, owners));
          shapes.push(draw('rect', { class: 'skills-block-shape', x: round(cap.left), y: round(cap.top), width: round(cap.right - cap.left), height: round(cap.bottom - cap.top), rx: 9, style: `--order: ${order}` }, cap.layer.index));
        });
      }
      return [...volumes, ...shapes];
    },
  };

  function connect() {
    const layout = measure();
    if (!layout) return;
    wiring.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
    wiring.replaceChildren(...(painters[variant] || painters.dense)(layout));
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

  // The drawing appears once, from the first group to the last, when the top of the map has come well into view.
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
