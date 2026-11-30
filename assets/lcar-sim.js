// IROVA L-car mission simulation for the project page.
// A kinematic cart follows a worker and records its route, drives the route back to the drop-off site with
// Regulated Pure Pursuit, and then drives it forward again to rejoin the worker. Pedestrians inside the camera
// corridor slow the cart from 4 m and stop it within 2 m. The worker walks a route the real cart recorded
// (content/lcar-route.json, local metres only). It is a simplified model, not the cart software.
(function (root) {
  'use strict';

  const SETTINGS = {
    follow: { distance: 1.6, distanceGain: 7, bearingGain: 3.2, maxSpeed: 1.4, maxYawRate: 1.6, recordStep: 0.1 },
    pursuit: {
      lookaheadBase: 1.2, lookaheadGain: 0.5, lookaheadMin: 0.8, lookaheadMax: 4,
      cruiseSpeed: 1.5, minSpeed: 0.12, maxYawRate: 2.5, headingSlowGain: 0.5,
      lateralAccel: 0.5, accel: 0.4, decel: 0.4, curvatureWindow: 0.4,
      goalTolerance: 0.5, slowDownDistance: 1,
      rotateEnter: 1.22, rotateExit: 0.26, rotateRate: 0.6,
    },
    camera: { offset: 0.61, corridor: 0.7, stop: 2, slow: 4, range: 9 },
    drive: { speedLag: 0.15, yawLag: 0.12 },
    worker: { speed: 0.95, accel: 0.9, pauses: [{ at: 0.34, seconds: 3 }, { at: 0.66, seconds: 2.5 }] },
    pedestrian: { speed: 1.2, sideSpeed: 0.9, spawnAhead: 10, waitGap: 1.3, waitSeconds: 1.2, sideOffset: 1.6, standSeconds: 9 },
    controlPeriod: 0.05,
    physicsStep: 0.025,
  };

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const wrapAngle = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

  // ---- Polylines with arc length -------------------------------------------------------------------------

  function makeTrack(points, minSpacing = 0) {
    const x = [], y = [], s = [];
    for (const [px, py] of points) {
      const last = x.length - 1;
      if (last >= 0) {
        const gap = Math.hypot(px - x[last], py - y[last]);
        if (gap < Math.max(minSpacing, 1e-6)) continue;
        s.push(s[last] + gap);
      } else {
        s.push(0);
      }
      x.push(px);
      y.push(py);
    }
    return { x, y, s, count: x.length, length: s[s.length - 1] || 0 };
  }

  function pointAt(track, distance) {
    const target = clamp(distance, 0, track.length);
    let low = 0, high = track.count - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (track.s[middle] <= target) low = middle;
      else high = middle;
    }
    const span = track.s[high] - track.s[low] || 1;
    const ratio = (target - track.s[low]) / span;
    return {
      x: track.x[low] + (track.x[high] - track.x[low]) * ratio,
      y: track.y[low] + (track.y[high] - track.y[low]) * ratio,
      heading: Math.atan2(track.y[high] - track.y[low], track.x[high] - track.x[low]),
    };
  }

  // Menger curvature of the circle through the waypoint and the points one window before and after it.
  function curvatureAt(track, index, windowLength) {
    const a = pointAt(track, track.s[index] - windowLength);
    const c = pointAt(track, track.s[index] + windowLength);
    const bx = track.x[index], by = track.y[index];
    const sides = Math.hypot(bx - a.x, by - a.y) * Math.hypot(c.x - bx, c.y - by) * Math.hypot(a.x - c.x, a.y - c.y);
    const doubleArea = Math.abs((bx - a.x) * (c.y - a.y) - (by - a.y) * (c.x - a.x));
    return sides > 1e-9 ? 2 * doubleArea / sides : 0;
  }

  // Speed limit for every waypoint: slow enough for the curve, reachable within the acceleration limits.
  function planSpeeds(track, curvature) {
    const p = SETTINGS.pursuit;
    const speed = curvature.map(kappa => clamp(kappa > 1e-6 ? Math.sqrt(p.lateralAccel / kappa) : p.cruiseSpeed, p.minSpeed, p.cruiseSpeed));
    for (let i = track.count - 2; i >= 0; i--) {
      speed[i] = Math.min(speed[i], Math.sqrt(speed[i + 1] ** 2 + 2 * p.decel * (track.s[i + 1] - track.s[i])));
    }
    for (let i = 1; i < track.count; i++) {
      speed[i] = Math.min(speed[i], Math.sqrt(speed[i - 1] ** 2 + 2 * p.accel * (track.s[i] - track.s[i - 1])));
    }
    return speed;
  }

  // True when the route stays close to straight for the next `distance` metres.
  function straightAhead(tracker, distance) {
    const { track, curvature, index } = tracker;
    if (track.length - track.s[index] < distance) return false;
    for (let i = index; i < track.count && track.s[i] - track.s[index] < distance; i++) {
      if (curvature[i] > 0.1) return false;
    }
    return true;
  }

  function makeTracker(points) {
    const track = makeTrack(points, 0.05);
    const curvature = track.x.map((_, index) => curvatureAt(track, index, SETTINGS.pursuit.curvatureWindow));
    return { track, curvature, speedLimit: planSpeeds(track, curvature), index: 0, speedCommand: 0, rotating: false };
  }

  // ---- Controllers ---------------------------------------------------------------------------------------

  // Follow mode: the worker's range and bearing from the LiDAR become speed and yaw-rate references (P control).
  function followCommand(cart, worker) {
    const f = SETTINGS.follow;
    const distance = Math.hypot(worker.x - cart.x, worker.y - cart.y);
    const bearing = wrapAngle(Math.atan2(worker.y - cart.y, worker.x - cart.x) - cart.heading);
    if (Math.abs(bearing) > Math.PI / 2) return { speed: 0, yawRate: 0, distance, bearing, visible: false };
    return {
      speed: clamp(f.distanceGain * (distance - f.distance), 0, f.maxSpeed),
      yawRate: clamp(f.bearingGain * bearing, -f.maxYawRate, f.maxYawRate),
      distance, bearing, visible: true,
    };
  }

  // Route driving: Regulated Pure Pursuit for a differential drive. `obstacle` is the range of the nearest
  // object inside the camera corridor, or Infinity.
  function pursuitCommand(tracker, cart, obstacle, dt) {
    const p = SETTINGS.pursuit, camera = SETTINGS.camera;
    const { track } = tracker;
    const last = track.count - 1;

    // Progress only moves forward, so a route that crosses itself is not picked up at the wrong place.
    let offTrack = Infinity;
    for (let i = tracker.index, end = Math.min(last, tracker.index + 80); i <= end; i++) {
      const distance = Math.hypot(track.x[i] - cart.x, track.y[i] - cart.y);
      if (distance < offTrack) {
        offTrack = distance;
        tracker.index = i;
      }
    }
    const index = tracker.index;
    const remaining = track.length - track.s[index];
    const goalDistance = Math.hypot(track.x[last] - cart.x, track.y[last] - cart.y);
    const result = { speed: 0, yawRate: 0, lookahead: null, lookaheadDistance: 0, bearing: 0, offTrack, remaining, arrived: false, rotating: false };

    if (goalDistance < p.goalTolerance && remaining < 2 * p.goalTolerance) {
      tracker.speedCommand = 0;
      result.arrived = true;
      return result;
    }

    const obstacleScale = obstacle <= camera.stop ? 0 : clamp((obstacle - camera.stop) / (camera.slow - camera.stop), 0, 1);
    const goalLimit = Math.max(p.minSpeed, p.cruiseSpeed * remaining / p.slowDownDistance);
    const planned = Math.min(tracker.speedLimit[index], goalLimit) * obstacleScale;

    // Look farther ahead at speed, and no farther than the turning radius on a curve.
    let lookaheadDistance = clamp(p.lookaheadBase + p.lookaheadGain * planned, p.lookaheadMin, p.lookaheadMax);
    const kappa = tracker.curvature[index];
    if (kappa > 1e-6) lookaheadDistance = Math.max(p.lookaheadMin, Math.min(lookaheadDistance, 1 / kappa));

    const lookahead = { x: track.x[last], y: track.y[last] };
    let before = Math.hypot(track.x[index] - cart.x, track.y[index] - cart.y);
    for (let i = index + 1; i <= last; i++) {
      const distance = Math.hypot(track.x[i] - cart.x, track.y[i] - cart.y);
      if (distance >= lookaheadDistance) {
        const ratio = distance > before ? clamp((lookaheadDistance - before) / (distance - before), 0, 1) : 1;
        lookahead.x = track.x[i - 1] + (track.x[i] - track.x[i - 1]) * ratio;
        lookahead.y = track.y[i - 1] + (track.y[i] - track.y[i - 1]) * ratio;
        break;
      }
      before = distance;
    }
    const bearing = wrapAngle(Math.atan2(lookahead.y - cart.y, lookahead.x - cart.x) - cart.heading);
    Object.assign(result, { lookahead, lookaheadDistance, bearing });

    // A target far to the side or behind is faced by turning on the spot (with hysteresis) before driving on.
    if (Math.abs(bearing) > p.rotateEnter) tracker.rotating = true;
    else if (Math.abs(bearing) < p.rotateExit) tracker.rotating = false;
    if (tracker.rotating) {
      tracker.speedCommand = 0;
      result.rotating = true;
      result.yawRate = Math.sign(bearing) * p.rotateRate;
      return result;
    }

    const target = planned / (1 + p.headingSlowGain * Math.abs(bearing));
    // Stopping for an obstacle is immediate; every other change follows the acceleration limits.
    tracker.speedCommand = obstacleScale === 0 ? 0 : clamp(target, tracker.speedCommand - p.decel * dt, tracker.speedCommand + p.accel * dt);
    result.speed = tracker.speedCommand;
    result.yawRate = clamp(2 * tracker.speedCommand * Math.sin(bearing) / lookaheadDistance, -p.maxYawRate, p.maxYawRate);
    return result;
  }

  // Range of the nearest pedestrian inside the corridor ahead of the depth camera.
  function corridorRange(cart, pedestrians) {
    const camera = SETTINGS.camera;
    const cos = Math.cos(cart.heading), sin = Math.sin(cart.heading);
    let nearest = Infinity;
    for (const person of pedestrians) {
      const dx = person.x - cart.x, dy = person.y - cart.y;
      const ahead = cos * dx + sin * dy - camera.offset;
      const side = -sin * dx + cos * dy;
      if (ahead > 0 && Math.abs(side) <= camera.corridor) nearest = Math.min(nearest, Math.hypot(ahead, side));
    }
    return nearest <= camera.range ? nearest : Infinity;
  }

  // ---- Mission -------------------------------------------------------------------------------------------

  function createMission(routePoints) {
    const walk = makeTrack(routePoints);
    // Room around the route for the cart's run-up and, below it, the drop-off label.
    const margin = 3.2;
    const bounds = { minX: Math.min(...walk.x) - margin, maxX: Math.max(...walk.x) + margin, minY: Math.min(...walk.y) - margin - 1.4, maxY: Math.max(...walk.y) + margin };
    const mission = { walk, bounds, settings: SETTINGS };

    function reset() {
      const start = pointAt(walk, 0);
      const standOff = SETTINGS.follow.distance + 0.3;
      Object.assign(mission, {
        time: 0,
        phase: 'follow',
        phaseTime: 0,
        holdTime: 0,
        cart: { x: start.x - Math.cos(start.heading) * standOff, y: start.y - Math.sin(start.heading) * standOff, heading: start.heading, speed: 0, yawRate: 0 },
        command: { speed: 0, yawRate: 0 },
        worker: { x: start.x, y: start.y, heading: start.heading, travelled: 0, speed: 0, pauseIndex: 0, pauseLeft: 0, arrived: false },
        recorded: [],
        odometer: 0,
        lastRecordAt: -Infinity,
        tracker: null,
        pursuit: null,
        follow: null,
        obstacle: Infinity,
        obstacleState: 'clear',
        pedestrians: [],
        scriptedSent: false,
        controlClock: 0,
        history: [],
        historyClock: 0,
        laps: mission.laps || 0,
      });
      record();
    }

    function record() {
      mission.recorded.push([mission.cart.x, mission.cart.y]);
      mission.lastRecordAt = mission.odometer;
    }

    function moveWorker(dt) {
      const w = SETTINGS.worker, worker = mission.worker;
      if (worker.arrived) return;
      const pause = w.pauses[worker.pauseIndex];
      if (pause && worker.pauseLeft <= 0 && worker.travelled >= pause.at * walk.length) {
        worker.pauseLeft = pause.seconds;
        worker.pauseIndex += 1;
      }
      const left = walk.length - worker.travelled;
      const target = worker.pauseLeft > 0 ? 0 : Math.min(w.speed, Math.sqrt(2 * w.accel * Math.max(left, 0)));
      if (worker.pauseLeft > 0 && worker.speed < 0.02) worker.pauseLeft -= dt;
      worker.speed = clamp(target, worker.speed - w.accel * dt, worker.speed + w.accel * dt);
      worker.travelled = Math.min(walk.length, worker.travelled + worker.speed * dt);
      const place = pointAt(walk, worker.travelled);
      Object.assign(worker, { x: place.x, y: place.y, heading: place.heading });
      if (left < 0.02) Object.assign(worker, { arrived: true, speed: 0 });
    }

    function startRouteDrive(phase) {
      const points = phase === 'return' ? mission.recorded.slice().reverse() : mission.recorded;
      mission.tracker = makeTracker(points);
      mission.phase = phase;
      mission.phaseTime = 0;
      mission.pursuit = null;
      // Walkers are placed along the previous drive's waypoints, so they leave with it.
      mission.pedestrians = mission.pedestrians.filter(person => person.kind === 'standing');
    }

    // A pedestrian walks up the route toward the cart, waits in front of it, steps aside and walks on.
    function sendPedestrian() {
      if (!mission.tracker || (mission.phase !== 'return' && mission.phase !== 'rejoin')) return false;
      const { track, index } = mission.tracker;
      const from = track.s[index] + SETTINGS.pedestrian.spawnAhead;
      if (from > track.length - 1) return false;
      const place = pointAt(track, from);
      mission.pedestrians.push({ kind: 'walker', along: from, side: 0.15, stage: 'approach', wait: SETTINGS.pedestrian.waitSeconds, x: place.x, y: place.y });
      return true;
    }

    function placePedestrian(x, y) {
      const near = mission.pedestrians.findIndex(person => Math.hypot(person.x - x, person.y - y) < 0.8);
      if (near >= 0) {
        mission.pedestrians.splice(near, 1);
        return;
      }
      if (mission.pedestrians.length >= 6) mission.pedestrians.shift();
      mission.pedestrians.push({ kind: 'standing', x, y, left: SETTINGS.pedestrian.standSeconds });
    }

    function movePedestrians(dt) {
      const p = SETTINGS.pedestrian;
      const tracker = mission.tracker;
      mission.pedestrians = mission.pedestrians.filter(person => {
        if (person.kind === 'standing') {
          person.left -= dt;
          return person.left > 0;
        }
        if (!tracker) return false;
        const { track } = tracker;
        const cartAlong = track.s[tracker.index];
        if (person.stage === 'approach') {
          person.along -= p.speed * dt;
          if (person.along - cartAlong < SETTINGS.camera.offset + p.waitGap) person.stage = 'wait';
        } else if (person.stage === 'wait') {
          person.wait -= dt;
          if (person.wait <= 0) person.stage = 'aside';
        } else if (person.stage === 'aside') {
          person.side += p.sideSpeed * dt;
          if (person.side >= p.sideOffset) person.stage = 'pass';
        } else {
          person.along -= p.speed * dt;
        }
        const place = pointAt(track, person.along);
        person.x = place.x - Math.sin(place.heading) * person.side;
        person.y = place.y + Math.cos(place.heading) * person.side;
        return person.along > 0.3 && person.along > cartAlong - 6;
      });
    }

    function control(dt) {
      if (mission.phase === 'follow') {
        mission.follow = followCommand(mission.cart, mission.worker);
        mission.command = { speed: mission.follow.speed, yawRate: mission.follow.yawRate };
        mission.obstacle = Infinity;
        mission.obstacleState = 'clear';
      } else if (mission.phase === 'return' || mission.phase === 'rejoin') {
        mission.obstacle = corridorRange(mission.cart, mission.pedestrians);
        mission.obstacleState = mission.obstacle <= SETTINGS.camera.stop ? 'stop' : mission.obstacle < SETTINGS.camera.slow ? 'slow' : 'clear';
        mission.pursuit = pursuitCommand(mission.tracker, mission.cart, mission.obstacle, dt);
        mission.command = { speed: mission.pursuit.speed, yawRate: mission.pursuit.yawRate };
      } else {
        mission.command = { speed: 0, yawRate: 0 };
      }
    }

    function drive(dt) {
      const cart = mission.cart, lag = SETTINGS.drive;
      cart.speed += (mission.command.speed - cart.speed) * (1 - Math.exp(-dt / lag.speedLag));
      cart.yawRate += (mission.command.yawRate - cart.yawRate) * (1 - Math.exp(-dt / lag.yawLag));
      cart.x += cart.speed * Math.cos(cart.heading) * dt;
      cart.y += cart.speed * Math.sin(cart.heading) * dt;
      cart.heading = wrapAngle(cart.heading + cart.yawRate * dt);
      mission.odometer += Math.abs(cart.speed) * dt;
    }

    function advancePhase(dt) {
      mission.phaseTime += dt;
      if (mission.phase === 'follow') {
        if (mission.odometer - mission.lastRecordAt >= SETTINGS.follow.recordStep) record();
        const settled = mission.worker.arrived && mission.cart.speed < 0.03;
        mission.holdTime = settled ? mission.holdTime + dt : 0;
        if (mission.holdTime > 2.5) {
          record();
          mission.holdTime = 0;
          startRouteDrive('return');
        }
      } else if (mission.phase === 'return') {
        const { track, index } = mission.tracker;
        // One pedestrian shows up on the first straight stretch, where the whole slow-stop-resume sequence is visible.
        if (!mission.scriptedSent && track.s[index] > 0.25 * track.length && straightAhead(mission.tracker, 12)) mission.scriptedSent = sendPedestrian();
        if (mission.pursuit && mission.pursuit.arrived && mission.cart.speed < 0.03) {
          mission.phase = 'unload';
          mission.phaseTime = 0;
        }
      } else if (mission.phase === 'unload') {
        if (mission.phaseTime > 3) startRouteDrive('rejoin');
      } else if (mission.phase === 'rejoin') {
        if (mission.pursuit && mission.pursuit.arrived && mission.cart.speed < 0.03) {
          mission.phase = 'done';
          mission.phaseTime = 0;
        }
      } else if (mission.phaseTime > 4) {
        mission.laps += 1;
        reset();
      }
    }

    function step(dt) {
      mission.time += dt;
      if (mission.phase === 'follow') moveWorker(dt);
      movePedestrians(dt);
      mission.controlClock -= dt;
      if (mission.controlClock <= 1e-9) {
        mission.controlClock += SETTINGS.controlPeriod;
        control(SETTINGS.controlPeriod);
      }
      drive(dt);
      advancePhase(dt);
      mission.historyClock -= dt;
      if (mission.historyClock <= 1e-9) {
        mission.historyClock += 0.2;
        mission.history.push(mission.cart.speed);
        if (mission.history.length > 200) mission.history.shift();
      }
    }

    reset();
    return Object.assign(mission, { reset, step, sendPedestrian, placePedestrian });
  }

  // ---- Drawing -------------------------------------------------------------------------------------------

  const INK = {
    ground: '#1d1c1a', grid: '#2c2a26', gridStrong: '#38352f', text: '#c8c0b4', bright: '#f3eee5',
    walk: '#6d665b', recorded: '#e9b872', cart: '#f3eee5', cartEdge: '#191816', worker: '#7fd0c2',
    lookahead: '#8ec8f0', pedestrian: '#f2906a', stop: '#e2685f', slow: '#e9b872', clear: '#7cc79a',
  };
  const STATE_INK = { stop: INK.stop, slow: INK.slow, clear: INK.clear };
  const FONT = '"Segoe UI", Helvetica, Arial, sans-serif';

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
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  }

  // Top view of the cart, drawn in metres with its drive axle at the origin and its nose toward +x.
  function drawCart(context, pixelsPerMetre) {
    const line = 1.4 / pixelsPerMetre;
    context.lineWidth = line;
    context.strokeStyle = INK.cartEdge;
    context.fillStyle = '#3d3a35';
    for (const side of [-1, 1]) context.fillRect(-0.14, side * 0.3 - 0.045, 0.28, 0.09);
    context.fillStyle = INK.cart;
    roundedRect(context, -0.17, -0.27, 0.9, 0.54, 0.09);
    context.fill();
    context.stroke();
    context.fillStyle = '#e9b872';
    roundedRect(context, 0.6, -0.2, 0.09, 0.4, 0.03);
    context.fill();
    dot(context, 0.5, 0, 0.075, '#24221f');
  }

  function drawPerson(context, x, y, radius, color) {
    dot(context, x, y, radius, color);
    context.lineWidth = Math.max(1, radius * 0.3);
    context.strokeStyle = '#1d1c1a';
    context.stroke();
  }

  // Mapping between route metres and route-view pixels (y up in metres, down on screen).
  function routeFrame(bounds, width, height) {
    const { minX, maxX, minY, maxY } = bounds;
    const scale = Math.min(width / (maxX - minX), height / (maxY - minY));
    const offsetX = (width - (maxX - minX) * scale) / 2, offsetY = (height - (maxY - minY) * scale) / 2;
    return {
      scale,
      sx: x => offsetX + (x - minX) * scale,
      sy: y => height - offsetY - (y - minY) * scale,
      toMetres: (px, py) => [minX + (px - offsetX) / scale, minY + (height - offsetY - py) / scale],
    };
  }

  function drawRouteView(canvas, mission) {
    const { context, width, height } = sizeCanvas(canvas);
    const walk = mission.walk;
    const { minX, maxX, minY, maxY } = mission.bounds;
    const { scale, sx, sy } = routeFrame(mission.bounds, width, height);

    context.fillStyle = INK.ground;
    context.fillRect(0, 0, width, height);
    context.lineWidth = 1;
    context.strokeStyle = INK.grid;
    context.beginPath();
    for (let x = Math.ceil(minX / 5) * 5; x <= maxX; x += 5) {
      context.moveTo(Math.round(sx(x)) + 0.5, 0);
      context.lineTo(Math.round(sx(x)) + 0.5, height);
    }
    for (let y = Math.ceil(minY / 5) * 5; y <= maxY; y += 5) {
      context.moveTo(0, Math.round(sy(y)) + 0.5);
      context.lineTo(width, Math.round(sy(y)) + 0.5);
    }
    context.stroke();

    // The worker's walk.
    context.setLineDash([4, 5]);
    context.strokeStyle = INK.walk;
    context.lineWidth = 1.2;
    context.beginPath();
    for (let i = 0; i < walk.count; i++) context[i ? 'lineTo' : 'moveTo'](sx(walk.x[i]), sy(walk.y[i]));
    context.stroke();
    context.setLineDash([]);

    // Waypoints the cart recorded so far.
    const recorded = mission.recorded;
    if (mission.phase === 'follow') {
      context.fillStyle = INK.recorded;
      for (let i = 0; i < recorded.length; i += 3) context.fillRect(sx(recorded[i][0]) - 1, sy(recorded[i][1]) - 1, 2, 2);
    } else {
      context.strokeStyle = INK.recorded;
      context.globalAlpha = 0.85;
      context.lineWidth = 2;
      context.beginPath();
      for (let i = 0; i < recorded.length; i++) context[i ? 'lineTo' : 'moveTo'](sx(recorded[i][0]), sy(recorded[i][1]));
      context.stroke();
      context.globalAlpha = 1;
    }

    // Drop-off site at the first waypoint, collection point where the worker is.
    const first = recorded[0];
    context.fillStyle = '#2b2925';
    context.strokeStyle = INK.text;
    context.lineWidth = 1.4;
    roundedRect(context, sx(first[0]) - 6, sy(first[1]) - 6, 12, 12, 2.5);
    context.fill();
    context.stroke();
    label(context, 'Drop-off site', sx(first[0]) + 11, sy(first[1]) + 17, { size: 11.5, weight: 600, color: INK.bright });
    if (mission.worker.arrived) {
      label(context, 'Collection point', sx(mission.worker.x) - 10, sy(mission.worker.y) + 20, { size: 11.5, weight: 600, color: INK.bright, align: 'right' });
    }

    // Pure Pursuit target.
    const pursuit = mission.pursuit;
    const driving = mission.phase === 'return' || mission.phase === 'rejoin';
    if (driving && pursuit && pursuit.lookahead) {
      context.strokeStyle = INK.lookahead;
      context.lineWidth = 1.2;
      context.setLineDash([3, 3]);
      context.beginPath();
      context.moveTo(sx(mission.cart.x), sy(mission.cart.y));
      context.lineTo(sx(pursuit.lookahead.x), sy(pursuit.lookahead.y));
      context.stroke();
      context.setLineDash([]);
      context.beginPath();
      context.arc(sx(pursuit.lookahead.x), sy(pursuit.lookahead.y), 4, 0, Math.PI * 2);
      context.stroke();
    }

    for (const person of mission.pedestrians) drawPerson(context, sx(person.x), sy(person.y), 4.2, INK.pedestrian);
    drawPerson(context, sx(mission.worker.x), sy(mission.worker.y), 4.8, INK.worker);

    // The cart is drawn larger than life so it stays readable at this scale.
    const cartScale = Math.max(scale, 22);
    context.save();
    context.translate(sx(mission.cart.x), sy(mission.cart.y));
    context.rotate(-mission.cart.heading);
    context.scale(cartScale, cartScale);
    drawCart(context, cartScale);
    context.restore();

    // Scale bar.
    const bar = 5 * scale;
    const right = width - 14;
    context.strokeStyle = INK.text;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(right - bar, height - 14.5);
    context.lineTo(right, height - 14.5);
    context.moveTo(right - bar + 0.5, height - 19);
    context.lineTo(right - bar + 0.5, height - 10);
    context.moveTo(right - 0.5, height - 19);
    context.lineTo(right - 0.5, height - 10);
    context.stroke();
    label(context, '5 m', right - bar - 7, height - 10.5, { size: 11, align: 'right' });
  }

  function drawCartView(canvas, mission) {
    const { context, width, height } = sizeCanvas(canvas);
    const camera = mission.settings.camera;
    const chart = 46;
    const viewHeight = height - chart;
    const ahead = 8.6, behind = 1.9;
    const scale = viewHeight / (ahead + behind);
    const originX = width / 2, originY = viewHeight - behind * scale;
    const cart = mission.cart;
    const cos = Math.cos(cart.heading), sin = Math.sin(cart.heading);
    // World point to the screen with the cart at the origin facing up.
    const place = (x, y) => {
      const dx = x - cart.x, dy = y - cart.y;
      return [originX - (-sin * dx + cos * dy) * scale, originY - (cos * dx + sin * dy) * scale];
    };
    const local = (forward, left) => [originX - left * scale, originY - forward * scale];

    context.fillStyle = INK.ground;
    context.fillRect(0, 0, width, height);
    context.save();
    context.beginPath();
    context.rect(0, 0, width, viewHeight);
    context.clip();

    // Range rings, labelled off to the left so the labels stay clear of the corridor and the worker.
    context.lineWidth = 1;
    for (let range = 2; range <= 10; range += 2) {
      context.strokeStyle = INK.grid;
      context.beginPath();
      context.arc(originX, originY, range * scale, Math.PI, 2 * Math.PI);
      context.stroke();
      const labelX = originX - range * scale * 0.92 - 4, labelY = originY - range * scale * 0.39 - 3;
      if (labelX > 26) label(context, `${range} m`, labelX, labelY, { size: 10, color: '#8f887c', align: 'right' });
    }

    const following = mission.phase === 'follow';
    const driving = mission.phase === 'return' || mission.phase === 'rejoin';

    if (following) {
      // LiDAR field of view (±90°) and the 1.6 m following distance.
      context.fillStyle = 'rgba(127, 208, 194, .07)';
      context.beginPath();
      context.moveTo(originX, originY);
      context.arc(originX, originY, 7.5 * scale, Math.PI, 2 * Math.PI);
      context.fill();
      context.setLineDash([5, 4]);
      context.strokeStyle = INK.worker;
      context.lineWidth = 1.3;
      context.beginPath();
      context.arc(originX, originY, mission.settings.follow.distance * scale, Math.PI * 1.15, Math.PI * 1.85);
      context.stroke();
      context.setLineDash([]);
      const [wx, wy] = place(mission.worker.x, mission.worker.y);
      context.strokeStyle = 'rgba(127, 208, 194, .75)';
      context.beginPath();
      context.moveTo(originX, originY);
      context.lineTo(wx, wy);
      context.stroke();
      if (mission.follow) label(context, `${mission.follow.distance.toFixed(2)} m`, wx + 14, wy - 6, { size: 12, weight: 650, color: INK.worker });
    }

    if (driving) {
      // Camera corridor: stop within 2 m, slow to 4 m, clear beyond.
      const half = camera.corridor * scale;
      const zones = [[0, camera.stop, INK.stop, 'STOP'], [camera.stop, camera.slow, INK.slow, 'SLOW'], [camera.slow, ahead, INK.clear, 'CLEAR']];
      for (const [from, to, color, name] of zones) {
        const [, top] = local(camera.offset + to, 0);
        const [, bottom] = local(camera.offset + from, 0);
        context.globalAlpha = mission.obstacleState === name.toLowerCase() ? 0.3 : 0.13;
        context.fillStyle = color;
        context.fillRect(originX - half, top, half * 2, bottom - top);
        context.globalAlpha = 1;
        label(context, name, originX - half - 7, (top + bottom) / 2 + 4, { size: 10.5, weight: 700, color, align: 'right' });
      }
      context.setLineDash([4, 4]);
      context.strokeStyle = '#8f887c';
      context.beginPath();
      context.moveTo(originX - half, 0);
      context.lineTo(originX - half, local(camera.offset, 0)[1]);
      context.moveTo(originX + half, 0);
      context.lineTo(originX + half, local(camera.offset, 0)[1]);
      context.stroke();
      context.setLineDash([]);
      label(context, '±0.7 m', originX + half + 6, 14, { size: 10, color: '#8f887c' });

      // The recorded route and the lookahead target.
      const { track } = mission.tracker;
      context.strokeStyle = INK.recorded;
      context.lineWidth = 2;
      context.beginPath();
      for (let i = 0; i < track.count; i++) {
        const [px, py] = place(track.x[i], track.y[i]);
        context[i ? 'lineTo' : 'moveTo'](px, py);
      }
      context.stroke();
      const pursuit = mission.pursuit;
      if (pursuit && pursuit.lookahead) {
        const [lx, ly] = place(pursuit.lookahead.x, pursuit.lookahead.y);
        context.strokeStyle = INK.lookahead;
        context.lineWidth = 1.3;
        context.setLineDash([4, 3]);
        context.beginPath();
        context.moveTo(originX, originY);
        context.lineTo(lx, ly);
        context.stroke();
        context.setLineDash([]);
        dot(context, lx, ly, 4.5, INK.lookahead);
        label(context, `Ld ${pursuit.lookaheadDistance.toFixed(1)} m`, lx + 9, ly + 4, { size: 11.5, weight: 650, color: INK.lookahead });
      }
    }

    if (following || mission.phase === 'done') {
      context.fillStyle = INK.recorded;
      const recorded = mission.recorded;
      for (let i = Math.max(0, recorded.length - 260); i < recorded.length; i++) {
        const [px, py] = place(recorded[i][0], recorded[i][1]);
        context.fillRect(px - 1.2, py - 1.2, 2.4, 2.4);
      }
    }

    for (const person of mission.pedestrians) {
      const [px, py] = place(person.x, person.y);
      drawPerson(context, px, py, 0.26 * scale, INK.pedestrian);
    }
    if (!driving || Math.hypot(mission.worker.x - cart.x, mission.worker.y - cart.y) < 12) {
      const [wx, wy] = place(mission.worker.x, mission.worker.y);
      drawPerson(context, wx, wy, 0.27 * scale, INK.worker);
    }

    context.save();
    context.translate(originX, originY);
    context.rotate(-Math.PI / 2);
    context.scale(scale, scale);
    drawCart(context, scale);
    context.restore();
    context.restore();

    // State badge.
    const badge = following ? ['FOLLOW', INK.worker]
      : driving ? [mission.pursuit && mission.pursuit.rotating ? 'TURN' : mission.obstacleState.toUpperCase(), mission.pursuit && mission.pursuit.rotating ? INK.lookahead : STATE_INK[mission.obstacleState]]
      : [mission.phase === 'unload' ? 'UNLOAD' : 'ARRIVED', INK.text];
    context.font = `700 11px ${FONT}`;
    const badgeWidth = context.measureText(badge[0]).width + 18;
    context.fillStyle = '#16151399';
    context.strokeStyle = badge[1];
    context.lineWidth = 1.2;
    roundedRect(context, 10.5, 10.5, badgeWidth, 22, 11);
    context.fill();
    context.stroke();
    label(context, badge[0], 10.5 + badgeWidth / 2, 25.5, { size: 11, weight: 700, color: badge[1], align: 'center' });

    // Speed over the last 40 s.
    const top = viewHeight;
    context.fillStyle = '#171614';
    context.fillRect(0, top, width, chart);
    context.strokeStyle = INK.gridStrong;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, top + 0.5);
    context.lineTo(width, top + 0.5);
    context.stroke();
    // The trace keeps to the lower part of the strip, under its two labels.
    const history = mission.history;
    const maxSpeed = 1.6;
    context.strokeStyle = INK.bright;
    context.lineWidth = 1.4;
    context.beginPath();
    for (let i = 0; i < history.length; i++) {
      const px = width - (history.length - 1 - i) * (width / 200);
      const py = top + chart - 4 - clamp(history[i] / maxSpeed, 0, 1) * (chart - 23);
      context[i ? 'lineTo' : 'moveTo'](px, py);
    }
    context.stroke();
    label(context, 'speed, last 40 s', 8, top + 13, { size: 10, color: '#8f887c' });
    label(context, `${Math.max(0, cart.speed).toFixed(2)} m/s`, width - 8, top + 13, { size: 11, weight: 650, color: INK.bright, align: 'right' });
  }

  // ---- Page widget ---------------------------------------------------------------------------------------

  const PHASE_TEXT = {
    follow: 'The cart keeps 1.6 m behind the worker and saves a waypoint every 0.1 m.',
    return: 'Loaded, the cart drives the recorded waypoints in reverse order to the drop-off site.',
    unload: 'At the drop-off site the load is taken off.',
    rejoin: 'Empty again, the cart drives the same route forward to the worker.',
    done: 'Back with the worker at the collection point. The run starts over.',
  };

  function build(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function mount(container, routePoints) {
    const mission = createMission(routePoints);
    const stage = build('div', 'lcar-sim-stage');
    const views = [['Route view', 'lcar-sim-map', 'Top view of the route with the worker, the cart and the waypoints it records.'], ['Cart view', 'lcar-sim-cam', 'View around the cart, heading up, with the following distance or the camera corridor.']].map(([title, className, description]) => {
      const figure = build('figure', `lcar-sim-view ${className}`);
      const canvas = build('canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', description);
      figure.append(canvas, build('figcaption', '', title));
      stage.append(figure);
      return canvas;
    });
    const [routeCanvas, cartCanvas] = views;

    const phases = build('ol', 'lcar-sim-phases');
    const phaseItems = {};
    for (const [key, name] of [['follow', 'Follow'], ['return', 'Return'], ['rejoin', 'Rejoin']]) {
      phaseItems[key] = build('li', '', name);
      phases.append(phaseItems[key]);
    }
    const status = build('p', 'lcar-sim-status');
    const readouts = build('dl', 'lcar-sim-readouts');
    const values = {};
    for (const [key, name] of [['speed', 'Speed'], ['gap', 'Worker distance'], ['waypoints', 'Waypoints'], ['camera', 'Obstacle']]) {
      const item = build('div');
      values[key] = { term: build('dt', '', name), value: build('dd', '', '–') };
      item.append(values[key].term, values[key].value);
      readouts.append(item);
    }

    const controls = build('div', 'lcar-sim-controls');
    const toggle = build('button', 'lcar-sim-button', 'Pause');
    const restart = build('button', 'lcar-sim-button', 'Restart');
    const pedestrian = build('button', 'lcar-sim-button', 'Send a pedestrian');
    for (const button of [toggle, restart, pedestrian]) button.type = 'button';
    const rate = build('label', 'lcar-sim-rate', 'Speed');
    const select = build('select');
    for (const factor of [1, 2, 4, 8]) {
      const option = build('option', '', `${factor}×`);
      option.value = factor;
      select.append(option);
    }
    select.value = '4';
    rate.append(select);
    controls.append(toggle, restart, pedestrian, rate);

    const head = build('div', 'lcar-sim-head');
    head.append(phases, status);
    container.classList.add('lcar-sim');
    container.replaceChildren(head, stage, readouts, controls);

    let playing = !root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let onScreen = true;
    let previous = 0;
    let backlog = 0;
    let frame = 0;

    function refresh() {
      drawRouteView(routeCanvas, mission);
      drawCartView(cartCanvas, mission);
      const active = mission.phase === 'unload' ? 'return' : mission.phase === 'done' ? 'rejoin' : mission.phase;
      for (const [key, item] of Object.entries(phaseItems)) item.classList.toggle('is-active', key === active);
      status.textContent = PHASE_TEXT[mission.phase];
      values.speed.value.textContent = `${Math.max(0, mission.cart.speed).toFixed(2)} m/s`;
      const driving = mission.phase === 'return' || mission.phase === 'rejoin';
      values.gap.term.textContent = driving ? 'Lookahead' : 'Worker distance';
      values.gap.value.textContent = driving
        ? (mission.pursuit && mission.pursuit.lookahead ? `${mission.pursuit.lookaheadDistance.toFixed(1)} m` : '–')
        : `${Math.hypot(mission.worker.x - mission.cart.x, mission.worker.y - mission.cart.y).toFixed(2)} m`;
      values.waypoints.value.textContent = String(mission.recorded.length);
      values.camera.value.textContent = !driving ? '–'
        : mission.obstacle === Infinity ? 'clear' : `${mission.obstacleState} · ${mission.obstacle.toFixed(1)} m`;
      values.camera.value.dataset.state = driving ? mission.obstacleState : '';
      pedestrian.disabled = !driving;
      toggle.textContent = playing ? 'Pause' : 'Play';
    }

    function tick(now) {
      frame = 0;
      if (!playing || !onScreen || document.hidden) return;
      const elapsed = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      backlog += elapsed * Number(select.value);
      const step = SETTINGS.physicsStep;
      while (backlog >= step) {
        mission.step(step);
        backlog -= step;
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
      mission.reset();
      refresh();
    });
    pedestrian.addEventListener('click', () => {
      mission.sendPedestrian();
      refresh();
    });

    // A click or tap on the route view puts a pedestrian there; a second one on the same spot removes it.
    routeCanvas.addEventListener('click', event => {
      const box = routeCanvas.getBoundingClientRect();
      const [x, y] = routeFrame(mission.bounds, box.width, box.height).toMetres(event.clientX - box.left, event.clientY - box.top);
      mission.placePedestrian(x, y);
      refresh();
    });

    if ('IntersectionObserver' in root) {
      new IntersectionObserver(entries => {
        onScreen = entries[entries.length - 1].isIntersecting;
        run();
      }, { rootMargin: '120px' }).observe(container);
    }
    document.addEventListener('visibilitychange', run);
    if ('ResizeObserver' in root) new ResizeObserver(refresh).observe(stage);

    refresh();
    run();
    return mission;
  }

  const api = { mount, createMission, makeTracker, pursuitCommand, followCommand, corridorRange, settings: SETTINGS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LcarSimulation = api;
})(typeof window === 'undefined' ? globalThis : window);
