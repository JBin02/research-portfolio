/* Footprint-following simulation: drawing and controls. The model lives in footprint-core.js. */
(function (root) {
  'use strict';

  const Model = root.FootprintModel;
  const TAU = Math.PI * 2;
  const INK = {
    ground: '#1d1c1a', grid: '#2a2825', text: '#c8c0b4', faint: '#8f887c', bright: '#f3eee5',
    walk: '#6d665b', footprint: '#e9b872', cart: '#f3eee5', cartEdge: '#191816', person: '#7fd0c2',
    lookahead: '#8ec8f0', ghost: '#f2906a', cone: '#f08a3c', stop: '#e2685f', solid: '#8f887c', beam: '#8ec8f0',
  };
  const TONE = { follow: '#7fd0c2', predict: '#e9b872', direct: '#8ec8f0', stop: '#f0897f', hold: '#c8c0b4' };
  const FONT = '"Segoe UI", Helvetica, Arial, sans-serif';

  // ---- What the cart is doing, in words --------------------------------------------------------------------

  function describe(world) {
    const out = world.out || {};
    if (world.mode === 'idle') return ['hold', 'Waiting', 'Waiting for a person to stand in the entry window, within 1 m in front of the cart.'];
    if (world.mode !== 'follow') {
      if (world.reason === 'obstacle' && world.cart.v < -0.02) return ['stop', 'Handed back', 'In manual mode the person pulls the cart clear of the obstacle.'];
      if (world.reason === 'obstacle') return ['stop', 'Obstacle stop', 'Something stayed in the stop box for three frames. The cart brakes and hands control back.'];
      return ['stop', 'Target lost', 'No valid target for 3 s. The cart has stopped, handed control back and asks the person to walk slowly.'];
    }
    if (out.direct && out.predicting) return ['predict', 'Hairpin, predicted', `Out of view for ${out.predictTime.toFixed(1)} s. The cart turns toward the Kalman prediction to get the person back in front.`];
    if (out.direct) return ['direct', 'Hairpin, direct', 'The trail folded back, so it was dropped. The cart turns toward the person directly, at 0.8 m/s at most.'];
    if (out.predicting) return ['predict', 'Predicting', `No observation for ${out.predictTime.toFixed(1)} s. The cart follows the Kalman prediction at half speed.`];
    if (!out.fresh) return ['stop', 'No target', 'The prediction has run out, so the cart stops. Without a target for 3 s it hands control back.'];
    if (out.rotateOnly) return ['follow', 'Turning in place', 'The lookahead point is more than 60° off the heading. The cart turns first and drives afterwards.'];
    if (out.stopZone) return ['hold', 'Too close', 'The person is inside the 1.1 m stop distance.'];
    if (out.following) return ['follow', 'Following footprints', `Pure pursuit toward a point ${out.lookahead.toFixed(1)} m along the recorded trail.`];
    return ['hold', 'In position', 'Within 1.5 m along the trail. The cart waits for the person to move on.'];
  }

  function describeGhost(world) {
    if (world.mode === 'idle') return 'waiting';
    if (world.mode !== 'follow') return world.reason === 'obstacle' ? 'stopped: obstacle' : 'stopped: lost';
    if (world.hold || !world.seen) return 'lost sight';
    return world.out && world.out.following ? 'following' : 'in position';
  }

  // ---- Drawing helpers -------------------------------------------------------------------------------------

  function sizeCanvas(canvas) {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(root.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(box.width)), height = Math.max(1, Math.round(box.height));
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const context = canvas.getContext('2d');
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { context, width, height };
  }

  function label(context, text, x, y, options = {}) {
    context.font = `${options.weight || 500} ${options.size || 11}px ${FONT}`;
    context.textAlign = options.align || 'left';
    context.textBaseline = options.baseline || 'alphabetic';
    context.fillStyle = options.color || INK.text;
    context.fillText(text, x, y);
  }

  function roundedRect(context, x, y, width, height, radius) {
    context.beginPath();
    if (context.roundRect) context.roundRect(x, y, width, height, radius);
    else context.rect(x, y, width, height);
  }

  function dot(context, x, y, radius, color) {
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fillStyle = color;
    context.fill();
  }

  function polyline(context, points, place) {
    context.beginPath();
    points.forEach((point, index) => {
      const [x, y] = place(point[0], point[1]);
      if (index) context.lineTo(x, y);
      else context.moveTo(x, y);
    });
  }

  // The cart seen from above, drawn in metres with the drive axle at the origin and the nose along +x.
  function drawCart(context, P, style) {
    const width = P.bodyHalfWidth * 2, length = P.bodyFront + P.bodyRear;
    if (style.ghost) {
      context.setLineDash([0.12, 0.09]);
      context.lineWidth = 0.045;
      context.strokeStyle = INK.ghost;
      roundedRect(context, -P.bodyRear, -P.bodyHalfWidth, length, width, 0.12);
      context.stroke();
      context.setLineDash([]);
      dot(context, P.lidarForward, 0, 0.06, INK.ghost);
      return;
    }
    context.fillStyle = '#4a463f';
    for (const side of [-1, 1]) {
      roundedRect(context, -0.14, side * 0.29 - 0.055, 0.28, 0.11, 0.04);
      context.fill();
    }
    context.fillStyle = INK.cart;
    context.strokeStyle = INK.cartEdge;
    context.lineWidth = 0.03;
    roundedRect(context, -P.bodyRear + 0.06, -0.2, length - 0.1, 0.4, 0.14);
    context.fill();
    context.stroke();
    dot(context, P.lidarForward, 0, 0.085, INK.cartEdge);
    dot(context, P.lidarForward, 0, 0.05, TONE[style.tone] || INK.person);
  }

  function drawPerson(context, x, y, heading, scale, seen) {
    const radius = Math.max(4, 0.19 * scale);
    context.beginPath();
    context.arc(x, y, radius, 0, TAU);
    context.fillStyle = seen ? INK.person : '#2f3a37';
    context.fill();
    context.lineWidth = 1.5;
    context.strokeStyle = seen ? INK.cartEdge : INK.person;
    context.stroke();
    context.beginPath();
    context.moveTo(x + Math.cos(heading) * radius * 0.2, y - Math.sin(heading) * radius * 0.2);
    context.lineTo(x + Math.cos(heading) * radius * 1.5, y - Math.sin(heading) * radius * 1.5);
    context.strokeStyle = INK.person;
    context.lineWidth = 2;
    context.stroke();
  }

  // ---- Map view ----------------------------------------------------------------------------------------------

  function mapBounds(world) {
    const plan = world.plan;
    if (world.key !== 'range') return plan.bounds;
    // The long straight is followed by a window that travels with the cart.
    const from = Math.max(plan.bounds.minX, Math.min(world.cart.x - 3.2, plan.bounds.maxX - 14));
    return { minX: from, maxX: from + 14, minY: -3.6, maxY: 3.6 };
  }

  function mapFrame(bounds, width, height) {
    const scale = Math.min(width / (bounds.maxX - bounds.minX), height / (bounds.maxY - bounds.minY));
    const offsetX = (width - (bounds.maxX - bounds.minX) * scale) / 2, offsetY = (height - (bounds.maxY - bounds.minY) * scale) / 2;
    return {
      scale,
      place: (x, y) => [offsetX + (x - bounds.minX) * scale, height - offsetY - (y - bounds.minY) * scale],
      toMetres: (px, py) => [bounds.minX + (px - offsetX) / scale, bounds.minY + (height - offsetY - py) / scale],
    };
  }

  function drawMap(canvas, world, ghost) {
    const { context, width, height } = sizeCanvas(canvas);
    const P = world.P, bounds = mapBounds(world), frame = mapFrame(bounds, width, height), { scale, place } = frame;
    const cart = world.cart, out = world.out || {}, follower = world.follower.state;
    const [tone] = describe(world);
    context.fillStyle = INK.ground;
    context.fillRect(0, 0, width, height);

    // 1 m grid
    context.strokeStyle = INK.grid;
    context.lineWidth = 1;
    context.beginPath();
    const [left, bottom] = frame.toMetres(0, height), [right, top] = frame.toMetres(width, 0);
    for (let x = Math.ceil(left); x <= right; x++) {
      const px = Math.round(place(x, 0)[0]) + 0.5;
      context.moveTo(px, 0);
      context.lineTo(px, height);
    }
    for (let y = Math.ceil(bottom); y <= top; y++) {
      const py = Math.round(place(0, y)[1]) + 0.5;
      context.moveTo(0, py);
      context.lineTo(width, py);
    }
    context.stroke();

    // What the LiDAR can see from here: the fan of rays, cut short by whatever they hit.
    const c = Math.cos(cart.theta), s = Math.sin(cart.theta), ox = cart.x + P.lidarForward * c, oy = cart.y + P.lidarForward * s;
    const scan = world.scan;
    context.beginPath();
    context.moveTo(...place(ox, oy));
    for (let i = 0; i < scan.count; i += 4) {
      const range = scan.ids[i] < 0 ? P.rangeMax : scan.ranges[i];
      const lx = range * scan.cos[i], ly = range * scan.sin[i];
      context.lineTo(...place(ox + c * lx - s * ly, oy + s * lx + c * ly));
    }
    context.closePath();
    context.fillStyle = world.mode === 'follow' || world.mode === 'idle' ? 'rgba(142, 200, 240, 0.075)' : 'rgba(142, 200, 240, 0.03)';
    context.fill();

    // Walls and posts
    context.lineCap = 'round';
    context.strokeStyle = INK.solid;
    context.lineWidth = Math.max(3, 0.12 * scale);
    for (const [x1, y1, x2, y2] of world.plan.walls) {
      context.beginPath();
      context.moveTo(...place(x1, y1));
      context.lineTo(...place(x2, y2));
      context.stroke();
    }
    for (const solid of world.solids) {
      const [x, y] = place(solid.x, solid.y);
      context.beginPath();
      context.arc(x, y, Math.max(4.5, solid.r * scale), 0, TAU);
      context.fillStyle = '#6a645b';
      context.fill();
      context.lineWidth = 1.5;
      context.strokeStyle = solid.placed ? INK.footprint : INK.text;
      context.stroke();
    }

    // Cones: standing ones are solid, knocked ones are left as a ring.
    for (const cone of world.cones) {
      const [x, y] = place(cone.x, cone.y), radius = Math.max(2.6, 0.1 * scale);
      if (cone.hit) {
        context.beginPath();
        context.arc(x, y, radius + 1.5, 0, TAU);
        context.lineWidth = 1.5;
        context.strokeStyle = cone.hit & 1 ? INK.stop : INK.ghost;
        context.stroke();
        context.beginPath();
        context.moveTo(x - radius * 0.6, y - radius * 0.6);
        context.lineTo(x + radius * 0.6, y + radius * 0.6);
        context.moveTo(x + radius * 0.6, y - radius * 0.6);
        context.lineTo(x - radius * 0.6, y + radius * 0.6);
        context.stroke();
      } else {
        dot(context, x, y, radius, INK.cone);
      }
    }

    // Paths already travelled
    context.lineJoin = 'round';
    context.lineWidth = 1.5;
    context.strokeStyle = INK.walk;
    polyline(context, world.walked, place);
    context.stroke();
    if (ghost) {
      context.setLineDash([5, 4]);
      context.strokeStyle = INK.ghost;
      polyline(context, ghost.driven, place);
      context.stroke();
      context.setLineDash([]);
    }
    context.strokeStyle = 'rgba(243, 238, 229, 0.5)';
    polyline(context, world.driven, place);
    context.stroke();

    // Footprints in the queue, where the cart believes they are
    if (world.mode === 'follow' && follower.trail.length) {
      const trail = follower.trail.map(point => world.believed(point[0], point[1]));
      context.strokeStyle = 'rgba(233, 184, 114, 0.55)';
      context.lineWidth = 1.5;
      polyline(context, [[cart.x, cart.y]].concat(trail), place);
      context.stroke();
      const radius = Math.max(2, 0.055 * scale);
      trail.forEach((point, index) => {
        const [x, y] = place(point[0], point[1]);
        dot(context, x, y, index === trail.length - 1 ? radius + 1 : radius, INK.footprint);
      });
      if (out.goal && out.following) {
        const goal = world.believed(out.goal[0], out.goal[1]), [gx, gy] = place(goal[0], goal[1]);
        context.beginPath();
        context.arc(gx, gy, Math.max(4, 0.11 * scale), 0, TAU);
        context.lineWidth = 2;
        context.strokeStyle = INK.lookahead;
        context.stroke();
      }
    }

    // The filter's estimate while the person is not observed
    if (world.mode === 'follow' && out.known && !out.observed) {
      const at = world.believed(out.person[0], out.person[1]), [x, y] = place(at[0], at[1]);
      context.beginPath();
      context.arc(x, y, Math.max(5, out.sigma * scale), 0, TAU);
      context.fillStyle = 'rgba(233, 184, 114, 0.12)';
      context.fill();
      context.setLineDash([4, 3]);
      context.lineWidth = 1.5;
      context.strokeStyle = out.predicting ? INK.footprint : INK.faint;
      context.stroke();
      context.setLineDash([]);
      dot(context, x, y, 2.5, out.predicting ? INK.footprint : INK.faint);
    }

    // Carts
    const sprite = (pose, style) => {
      const [x, y] = place(pose.x, pose.y);
      context.save();
      context.translate(x, y);
      context.rotate(-pose.theta);
      context.scale(scale, scale);
      if (style.box) {
        const length = style.box;
        context.lineWidth = 1.5 / scale;
        context.strokeStyle = style.blocked ? INK.stop : 'rgba(243, 238, 229, 0.2)';
        context.fillStyle = style.blocked ? 'rgba(226, 104, 95, 0.22)' : 'rgba(0, 0, 0, 0)';
        context.beginPath();
        context.rect(P.lidarForward, -P.boxHalfWidth, length, P.boxHalfWidth * 2);
        context.fill();
        context.stroke();
      }
      if (style.entry) {
        context.setLineDash([0.1, 0.08]);
        context.lineWidth = 1.5 / scale;
        context.strokeStyle = INK.person;
        context.strokeRect(P.lidarForward, -P.entryHalfWidth, P.entryDepth, P.entryHalfWidth * 2);
        context.setLineDash([]);
      }
      drawCart(context, P, style);
      context.restore();
    };
    if (ghost) sprite(ghost.cart, { ghost: true });
    sprite(cart, { tone, box: world.mode === 'follow' || world.mode === 'brake' ? world.zoneLength : 0, blocked: world.blockedBy > 0 || world.reason === 'obstacle', entry: world.mode === 'idle' });

    const person = world.person, [px, py] = place(person.x, person.y);
    drawPerson(context, px, py, person.heading, scale, world.seen || world.mode !== 'follow');
    if (person.goal) {
      const [gx, gy] = place(person.goal[0], person.goal[1]);
      context.beginPath();
      context.moveTo(gx - 5, gy);
      context.lineTo(gx + 5, gy);
      context.moveTo(gx, gy - 5);
      context.lineTo(gx, gy + 5);
      context.lineWidth = 1.5;
      context.strokeStyle = INK.person;
      context.stroke();
    }

    // Scale bar
    const bar = 2 * scale, bx = width - 14 - bar, by = height - 14;
    context.beginPath();
    context.moveTo(bx, by - 4);
    context.lineTo(bx, by);
    context.lineTo(bx + bar, by);
    context.lineTo(bx + bar, by - 4);
    context.lineWidth = 1.5;
    context.strokeStyle = INK.faint;
    context.stroke();
    label(context, '2 m', bx + bar / 2, by - 6, { align: 'center', color: INK.faint });
  }

  // ---- LiDAR view: the cart's own frame, nose up ---------------------------------------------------------------

  function drawLidar(canvas, world) {
    const { context, width, height } = sizeCanvas(canvas);
    const P = world.P, out = world.out || {}, scan = world.scan, follower = world.follower.state;
    const [tone] = describe(world);
    const ahead = 4.3, behind = 1.25, scale = Math.min(width / 5.6, height / (ahead + behind));
    const originX = width / 2, originY = height - behind * scale - (height - (ahead + behind) * scale) / 2;
    const place = (forward, leftward) => [originX - leftward * scale, originY - forward * scale];
    context.fillStyle = INK.ground;
    context.fillRect(0, 0, width, height);

    // Front half: scanned. Rear half: blind.
    context.save();
    context.beginPath();
    context.rect(0, 0, width, originY);
    context.clip();
    context.fillStyle = 'rgba(142, 200, 240, 0.06)';
    context.fillRect(0, 0, width, originY);
    context.strokeStyle = '#34322d';
    context.lineWidth = 1;
    for (let ring = 1; ring <= 6; ring++) {
      context.beginPath();
      context.arc(originX, originY, ring * scale, Math.PI, TAU);
      context.stroke();
    }
    context.restore();
    for (let ring = 1; ring <= 4; ring++) label(context, `${ring} m`, originX + 4, originY - ring * scale + 12, { color: INK.faint, size: 10 });
    context.beginPath();
    context.moveTo(0, originY + 0.5);
    context.lineTo(width, originY + 0.5);
    context.strokeStyle = '#4a463f';
    context.stroke();
    label(context, 'out of view', width - 8, originY + 14, { align: 'right', color: INK.faint, size: 10 });

    // Stop box
    if (world.mode === 'follow' || world.mode === 'brake' || world.reason === 'obstacle') {
      const blocked = world.blockedBy > 0 || world.reason === 'obstacle';
      const [x0, y0] = place(world.zoneLength, P.boxHalfWidth);
      context.fillStyle = blocked ? 'rgba(226, 104, 95, 0.24)' : 'rgba(243, 238, 229, 0.045)';
      context.strokeStyle = blocked ? INK.stop : 'rgba(243, 238, 229, 0.32)';
      context.lineWidth = 1.5;
      context.beginPath();
      context.rect(x0, y0, P.boxHalfWidth * 2 * scale, world.zoneLength * scale);
      context.fill();
      context.stroke();
      label(context, 'stop box', x0 + P.boxHalfWidth * 2 * scale + 5, originY - 6, { color: blocked ? TONE.stop : INK.faint, size: 10 });
    } else if (world.mode === 'idle') {
      const [x0, y0] = place(P.entryDepth, P.entryHalfWidth);
      context.setLineDash([4, 3]);
      context.strokeStyle = INK.person;
      context.lineWidth = 1.5;
      context.strokeRect(x0, y0, P.entryHalfWidth * 2 * scale, P.entryDepth * scale);
      context.setLineDash([]);
      label(context, 'entry window', x0 + P.entryHalfWidth * 2 * scale + 5, y0 + 11, { color: INK.person, size: 10 });
    }

    // The cart, nose up, LiDAR at the origin
    context.save();
    context.translate(originX, originY);
    context.rotate(-Math.PI / 2);
    context.scale(scale, scale);
    context.translate(-P.lidarForward, 0);
    drawCart(context, P, { tone });
    context.restore();

    // Recorded trail and the pure-pursuit arc, in the cart's frame
    const odom = world.odom, co = Math.cos(odom.theta), so = Math.sin(odom.theta);
    const local = point => [co * (point[0] - odom.x) + so * (point[1] - odom.y) - P.lidarForward, -so * (point[0] - odom.x) + co * (point[1] - odom.y)];
    if (world.mode === 'follow' && follower.trail.length) {
      const trail = follower.trail.map(local);
      context.strokeStyle = 'rgba(233, 184, 114, 0.5)';
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(...place(-P.lidarForward, 0));
      for (const point of trail) context.lineTo(...place(point[0], point[1]));
      context.stroke();
      for (const point of trail) dot(context, ...place(point[0], point[1]), 2.4, INK.footprint);
      if (out.goal && out.following) {
        const goal = local(out.goal), [gx, gy] = place(goal[0], goal[1]);
        if (!out.direct && Math.abs(out.curvature) > 0.02) {
          // The arc the cart would drive: through the axle, tangent to the heading, through the goal.
          const radius = 1 / out.curvature, [cx, cy] = place(-P.lidarForward, radius);
          const start = radius > 0 ? 0 : Math.PI;
          context.beginPath();
          context.arc(cx, cy, Math.abs(radius) * scale, start, start - 2 * out.alpha, out.alpha > 0);
          context.strokeStyle = INK.lookahead;
          context.lineWidth = 2;
          context.stroke();
        } else {
          context.beginPath();
          context.moveTo(...place(-P.lidarForward, 0));
          context.lineTo(gx, gy);
          context.strokeStyle = INK.lookahead;
          context.lineWidth = 2;
          context.stroke();
        }
        context.beginPath();
        context.arc(gx, gy, 5, 0, TAU);
        context.fillStyle = INK.ground;
        context.fill();
        context.strokeStyle = INK.lookahead;
        context.lineWidth = 2;
        context.stroke();
      }
    }

    // Scan points
    const length = world.mode === 'follow' || world.mode === 'brake' || world.reason === 'obstacle' ? world.zoneLength : -1;
    for (let i = 0; i < scan.count; i += 2) {
      const id = scan.ids[i];
      if (id < 0) continue;
      const forward = scan.ranges[i] * scan.cos[i], leftward = scan.ranges[i] * scan.sin[i];
      if (forward > ahead + 0.2 || Math.abs(leftward) > 3) continue;
      const inBox = id > 0 && forward <= length && Math.abs(leftward) <= P.boxHalfWidth;
      const [x, y] = place(forward, leftward);
      context.fillStyle = id === 0 ? (world.hidden ? INK.faint : INK.person) : inBox ? TONE.stop : '#a39b8e';
      context.fillRect(x - 1, y - 1, 2, 2);
    }

    // The person as the filter sees them
    if (world.mode === 'follow' && out.known) {
      const estimate = local(out.person), [x, y] = place(estimate[0], estimate[1]);
      if (!out.observed) {
        context.beginPath();
        context.arc(x, y, Math.max(6, out.sigma * scale), 0, TAU);
        context.fillStyle = 'rgba(233, 184, 114, 0.12)';
        context.fill();
        context.setLineDash([4, 3]);
        context.strokeStyle = out.predicting ? INK.footprint : INK.faint;
        context.lineWidth = 1.5;
        context.stroke();
        context.setLineDash([]);
        dot(context, x, y, 2.5, out.predicting ? INK.footprint : INK.faint);
        const side = x < 76 ? 1 : x > width - 76 ? -1 : x < originX ? -1 : 1;
        if (y > 14 && y < height - 4) label(context, out.predicting ? 'prediction' : 'expired', x + side * 11, y + 4, { color: out.predicting ? INK.footprint : INK.faint, size: 10, align: side < 0 ? 'right' : 'left' });
      } else {
        context.beginPath();
        context.arc(x, y, Math.max(7, 0.26 * scale), 0, TAU);
        context.strokeStyle = INK.person;
        context.lineWidth = 1.5;
        context.stroke();
      }
    }

    label(context, '±90°, 6 m', 8, 16, { color: INK.faint, size: 10 });
  }

  // ---- Controls ------------------------------------------------------------------------------------------------

  function build(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function mount(container) {
    let key = 'lane';
    let world = null, ghost = null;

    const tabs = build('div', 'fp-sim-tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Scenario');
    const tabButtons = {};
    for (const [name, scenario] of Object.entries(Model.SCENARIOS)) {
      const button = build('button', 'fp-sim-tab', scenario.name);
      button.type = 'button';
      button.addEventListener('click', () => choose(name));
      tabButtons[name] = button;
      tabs.append(button);
    }
    const note = build('p', 'fp-sim-note');

    const stage = build('div', 'fp-sim-stage');
    const views = [['Map', 'fp-sim-map', 'Top view: the person, the footprints the cart has recorded, the cart and the area its LiDAR can see.'], ['LiDAR view', 'fp-sim-lidar', 'The cart’s own frame, nose up: scan points, the recorded trail, the pursuit arc and the stop box.']].map(([title, className, description]) => {
      const figure = build('figure', `fp-sim-view ${className}`);
      const canvas = build('canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', description);
      figure.append(canvas, build('figcaption', '', title));
      stage.append(figure);
      return canvas;
    });
    const [mapCanvas, lidarCanvas] = views;

    const legend = build('ul', 'fp-sim-legend');
    for (const [className, text] of [['is-person', 'Person'], ['is-footprint', 'Recorded footprints'], ['is-lookahead', 'Lookahead point'], ['is-cart', 'Cart, footprint following'], ['is-ghost', 'Cart, direct following'], ['is-view', 'Seen by the LiDAR']]) {
      const item = build('li', className, text);
      legend.append(item);
    }

    const status = build('p', 'fp-sim-status');
    const chip = build('strong', 'fp-sim-chip');
    const sentence = build('span');
    status.append(chip, sentence);

    const readouts = build('dl', 'fp-sim-readouts');
    const values = {};
    for (const [name, title] of [['trail', 'Along the trail'], ['speed', 'Speed'], ['target', 'Target'], ['box', 'Stop box'], ['other', 'Direct following']]) {
      const item = build('div');
      values[name] = { item, term: build('dt', '', title), value: build('dd', '', '–') };
      item.append(values[name].term, values[name].value);
      readouts.append(item);
    }

    const controls = build('div', 'fp-sim-controls');
    const toggle = build('button', 'fp-sim-button', 'Pause');
    const restart = build('button', 'fp-sim-button', 'Restart');
    const hide = build('button', 'fp-sim-button', 'Hide the person');
    const slip = build('button', 'fp-sim-button', 'Wheel slip');
    for (const button of [toggle, restart, hide, slip]) button.type = 'button';
    hide.setAttribute('aria-pressed', 'false');
    hide.title = 'Blocks the LiDAR’s view of the person until pressed again';
    slip.title = 'Turns the odometry heading by 20° without turning the cart';
    const compare = build('label', 'fp-sim-check');
    const compareBox = build('input');
    compareBox.type = 'checkbox';
    compare.append(compareBox, document.createTextNode('Show direct following'));
    const rateLabel = build('label', 'fp-sim-rate', 'Speed');
    const select = build('select');
    for (const factor of [0.5, 1, 2, 4]) {
      const option = build('option', '', `${factor}×`);
      option.value = factor;
      select.append(option);
    }
    select.value = '1';
    rateLabel.append(select);
    controls.append(toggle, restart, hide, slip, compare, rateLabel);

    container.classList.add('fp-sim');
    container.replaceChildren(tabs, note, stage, legend, status, readouts, controls);

    let playing = !root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let onScreen = true, previous = 0, backlog = 0, frame = 0, restartAt = 0;

    function setGhost(on) {
      ghost = on ? Model.createWorld(key, { leader: world, controller: 'direct', seed: 23 }) : null;
      if (ghost) ghost.hide(world.hidden);
      compareBox.checked = on;
      legend.querySelector('.is-ghost').hidden = !on;
      values.other.item.hidden = !on;
    }

    function choose(name) {
      key = name;
      const scenario = Model.SCENARIOS[name];
      world = Model.createWorld(name, { seed: 11, measure: true });
      setGhost(Boolean(scenario.ghost));
      for (const [other, button] of Object.entries(tabButtons)) button.setAttribute('aria-pressed', String(other === name));
      note.textContent = scenario.free ? scenario.note : `${scenario.note} Click the map to drop a post, and again to pick it up.`;
      hide.setAttribute('aria-pressed', 'false');
      restartAt = 0;
      backlog = 0;
      refresh();
      run();
    }

    function resetWorlds() {
      const placed = world.solids.filter(solid => solid.placed);
      world.reset();
      for (const solid of placed) world.solids.push(solid);
      if (ghost) ghost.reset();
      const hidden = hide.getAttribute('aria-pressed') === 'true';
      world.hide(hidden);
      if (ghost) ghost.hide(hidden);
      restartAt = 0;
    }

    function refresh() {
      drawMap(mapCanvas, world, ghost);
      drawLidar(lidarCanvas, world);
      const out = world.out || {}, [tone, short, text] = describe(world);
      chip.textContent = short;
      chip.style.color = TONE[tone];
      sentence.textContent = text;
      const following = world.mode === 'follow';
      values.trail.value.textContent = following && out.separation !== undefined ? `${out.separation.toFixed(2)} m` : '–';
      values.speed.value.textContent = `${Math.max(0, world.cart.v).toFixed(2)} m/s`;
      values.target.value.textContent = !following ? '–' : out.observed ? 'observed' : out.predicting ? `predicted, σ ${out.sigma.toFixed(2)} m` : 'none';
      values.target.value.style.color = !following || out.observed ? '' : out.predicting ? TONE.predict : TONE.stop;
      const blocked = world.blockedBy > 0 || world.reason === 'obstacle';
      if (world.cones.length) {
        const own = world.cones.filter(cone => cone.hit & 1).length, other = world.cones.filter(cone => cone.hit & 2).length;
        values.box.term.textContent = 'Cones knocked over';
        values.box.value.textContent = ghost ? `${own}, direct ${other}` : String(own);
        values.box.value.style.color = '';
      } else {
        values.box.term.textContent = 'Stop box';
        values.box.value.textContent = !following && !blocked ? '–' : blocked ? 'obstacle' : `clear, ${world.zoneLength.toFixed(1)} m`;
        values.box.value.style.color = blocked ? TONE.stop : '';
      }
      if (ghost) values.other.value.textContent = describeGhost(ghost);
      toggle.textContent = playing ? 'Pause' : 'Play';
    }

    function tick(now) {
      frame = 0;
      if (!playing || !onScreen || document.hidden) return;
      const elapsed = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      if (restartAt) {
        if (now >= restartAt) resetWorlds();
      } else {
        backlog += elapsed * Number(select.value);
        const step = world.P.step;
        while (backlog >= step) {
          world.step();
          if (ghost) ghost.step();
          backlog -= step;
        }
        if (world.finished()) restartAt = now + 1800;
      }
      refresh();
      frame = root.requestAnimationFrame(tick);
    }

    function run() {
      if (frame || !playing || !onScreen || document.hidden) return;
      previous = root.performance.now();
      frame = root.requestAnimationFrame(tick);
    }

    toggle.addEventListener('click', () => {
      playing = !playing;
      refresh();
      run();
    });
    restart.addEventListener('click', () => {
      resetWorlds();
      refresh();
      run();
    });
    hide.addEventListener('click', () => {
      const on = hide.getAttribute('aria-pressed') !== 'true';
      hide.setAttribute('aria-pressed', String(on));
      world.hide(on);
      if (ghost) ghost.hide(on);
      refresh();
    });
    slip.addEventListener('click', () => {
      world.slip();
      if (ghost) ghost.slip();
    });
    compareBox.addEventListener('change', () => {
      setGhost(compareBox.checked);
      if (ghost) resetWorlds();
      refresh();
    });

    // A click or tap on the map drops a post or, in the free scenario, tells the person where to walk.
    mapCanvas.addEventListener('click', event => {
      const box = mapCanvas.getBoundingClientRect();
      const frameOfMap = mapFrame(mapBounds(world), box.width, box.height);
      const [x, y] = frameOfMap.toMetres(event.clientX - box.left, event.clientY - box.top);
      if (world.scenario.free) world.walkTo(x, y);
      else world.placeSolid(x, y);
      refresh();
    });

    if ('IntersectionObserver' in root) {
      new IntersectionObserver(entries => {
        onScreen = entries[entries.length - 1].isIntersecting;
        run();
      }, { rootMargin: '120px' }).observe(container);
    }
    document.addEventListener('visibilitychange', run);
    if ('ResizeObserver' in root) new ResizeObserver(() => refresh()).observe(stage);

    choose(key);
    // A handle for scripted use: the worlds, the scenario switch and a way to advance time by hand.
    const handle = {
      world: () => world,
      ghost: () => ghost,
      choose,
      step(count) {
        for (let i = 0; i < count; i++) {
          world.step();
          if (ghost) ghost.step();
        }
        refresh();
      },
    };
    api.instance = handle;
    return handle;
  }

  const api = { mount, describe };
  root.FootprintSimulation = api;
})(window);
