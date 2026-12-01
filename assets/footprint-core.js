/* Footprint-following model for the caddy project page.

   A browser port of the cart's path follower: a Kalman filter on the person, a queue of recorded footprints,
   pure pursuit with a lookahead that grows with the trail, the speed law with its caps, and the fallbacks used
   when the person cannot be seen. The LiDAR is reduced to line-of-sight rays inside ±90° and 6 m; clustering
   and track matching are not simulated. No DOM here, so the same file runs under Node for tests and figures. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const EPSILON = 1e-4;

  const PARAMS = {
    step: 0.01, framePeriod: 0.05,
    // LiDAR: 0.68 m ahead of the drive axle, front half only
    lidarForward: 0.68, fieldOfView: Math.PI / 2, rangeMin: 0.15, rangeMax: 6.0, rayStep: Math.PI / 720, minPoints: 5, noise: 0.01,
    // footprint queue
    spacingMin: 0.15, jumpMax: 0.75, reach: 0.20, passWidth: 0.60, capacity: 256,
    // following law
    followDistance: 1.5, distanceGain: 1.2, headingGain: 0.5, tolerance: 0.05, speedMax: 2.5, yawMax: 1.5,
    accel: 1.0, decel: 2.0, yawAccel: 1.0, timeout: 0.30,
    lookaheadGain: 0.5, lookaheadMin: 0.4, lookaheadMax: 2.5,
    stopDistance: 1.1, feedGain: 0.5, deadband: 0.15, feedMax: 1.5, brakeAccel: 1.5,
    keepOn: 0.79, keepOff: 0.17, rotateOnly: Math.PI / 3, nearHoldTime: 0.2,
    // person filter
    filterQ: 0.25, filterR: 0.10, predictMax: 2.0, sigmaMax: 0.8,
    // hairpin (direct) fallback
    hairpinBearing: 1.745, hairpinTrail: 1.920, exitBearing: 0.26, exitMargin: 0, exitTime: 1.0,
    hairpinGain: 1.2, hairpinYawAccel: 2.0, hairpinYawMax: 1.0, hairpinFollow: 1.5, hairpinSpeedMax: 0.8, hairpinStopAngle: 1.4,
    // perception board: grace and give-up counts in 20 Hz frames
    holdFrames: 10, lostFramesFootprint: 60, lostFramesDirect: 20,
    entryDepth: 1.0, entryHalfWidth: 0.6,
    // obstacle zones in the LiDAR frame
    boxLength: 1.0, boxLookahead: 0.5, boxHalfWidth: 0.45, corridorHalfWidth: 0.40, obstacleFrames: 3, graceFrames: 10,
    attachOn: 0.5, attachOff: 0.7, personWidthMax: 1.0,
    // direct following: speed from the forward distance, yaw rate from the bearing
    directStart: 1.05, directStandby: 1.25, directGain: 1.7, directYawGain: 1.2, directFar: 4.0, directYawRate: 1.5,
    // bodies
    bodyFront: 0.84, bodyRear: 0.20, bodyHalfWidth: 0.34, personRadius: 0.17, coneRadius: 0.09, stopDecel: 3.0,
  };

  const clamp = (value, low, high) => (value > high ? high : value < low ? low : value);
  const wrap = angle => {
    while (angle > Math.PI) angle -= TAU;
    while (angle < -Math.PI) angle += TAU;
    return angle;
  };
  const distance = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  const rate = (target, previous, perSecond, dt) => previous + clamp(target - previous, -perSecond * dt, perSecond * dt);
  // A larger magnitude is reached at the acceleration limit, a smaller one at the deceleration limit.
  const rateAsym = (target, previous, up, down, dt) => rate(target, previous, Math.abs(target) > Math.abs(previous) ? up : down, dt);

  function makeRandom(seed) {
    let state = seed >>> 0;
    const uniform = () => {
      state = (state + 0x6D2B79F5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return { uniform, normal: () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(TAU * uniform()) };
  }

  // ---- Path follower (drive board, 100 Hz) ----------------------------------------------------------------

  function createFollower(P) {
    const dt = P.step;
    const timeoutTicks = Math.round(P.timeout / dt), exitTicks = Math.round(P.exitTime / dt), nearTicks = Math.round(P.nearHoldTime / dt);
    const filter = { valid: false, p: [0, 0], v: [0, 0], pp: [1, 1], pv: [0, 0], vv: [1, 1], ticks: 0 };
    const state = {
      trail: [], filter, received: false, age: 0, latest: [0, 0], v: 0, w: 0, keep: false, direct: false, exit: 0,
      nearCount: 0, nearState: false, overflow: false, hairpins: 0, accepted: 0, out: {},
    };

    function predict() {
      if (!filter.valid) return;
      const q = P.filterQ, qpp = q * dt * dt * dt / 3, qpv = q * dt * dt / 2, qvv = q * dt;
      for (let axis = 0; axis < 2; axis++) {
        filter.p[axis] += filter.v[axis] * dt;
        const pp = filter.pp[axis] + 2 * dt * filter.pv[axis] + dt * dt * filter.vv[axis] + qpp;
        const pv = filter.pv[axis] + dt * filter.vv[axis] + qpv;
        filter.vv[axis] += qvv;
        filter.pp[axis] = pp;
        filter.pv[axis] = pv;
      }
    }

    function update(z) {
      const r = P.filterR * P.filterR;
      if (!filter.valid) {
        filter.p = [z[0], z[1]];
        filter.v = [0, 0];
        filter.pp = [r, r];
        filter.pv = [0, 0];
        filter.vv = [1, 1];
        filter.valid = true;
      } else {
        for (let axis = 0; axis < 2; axis++) {
          const s = filter.pp[axis] + r, k1 = filter.pp[axis] / s, k2 = filter.pv[axis] / s, residual = z[axis] - filter.p[axis];
          filter.p[axis] += k1 * residual;
          filter.v[axis] += k2 * residual;
          const vv = filter.vv[axis] - k2 * filter.pv[axis];
          filter.pp[axis] *= 1 - k1;
          filter.pv[axis] *= 1 - k1;
          filter.vv[axis] = vv;
        }
      }
      filter.ticks = 0;
    }

    const sigma = () => Math.sqrt(Math.max(0, filter.pp[0], filter.pp[1]));

    function trailLength() {
      let length = 0;
      for (let i = 1; i < state.trail.length; i++) length += distance(state.trail[i - 1][0], state.trail[i - 1][1], state.trail[i][0], state.trail[i][1]);
      return length;
    }

    // Angle between the first and the last segment of the trail: a folded trail means a U-turn.
    function trailTurn() {
      const trail = state.trail, n = trail.length;
      if (n < 3) return 0;
      const first = Math.atan2(trail[1][1] - trail[0][1], trail[1][0] - trail[0][0]);
      const last = Math.atan2(trail[n - 1][1] - trail[n - 2][1], trail[n - 1][0] - trail[n - 2][0]);
      return Math.abs(wrap(last - first));
    }

    // Drop footprints the cart has reached or driven past. The newest one, the person, always stays.
    function popConsumed(pose) {
      const trail = state.trail;
      while (trail.length > 1) {
        const head = trail[0], next = trail[1];
        if (distance(pose.x, pose.y, head[0], head[1]) <= P.reach) {
          trail.shift();
          continue;
        }
        const sx = next[0] - head[0], sy = next[1] - head[1], length2 = sx * sx + sy * sy;
        if (length2 < EPSILON * EPSILON) {
          trail.shift();
          continue;
        }
        const rx = pose.x - head[0], ry = pose.y - head[1];
        if ((rx * sx + ry * sy) / length2 <= 0) break;
        if (Math.abs(rx * sy - ry * sx) / Math.sqrt(length2) > P.passWidth) break;
        trail.shift();
      }
    }

    // The point a given arc length ahead along cart → oldest footprint → … → newest.
    function lookaheadPoint(pose, lookahead) {
      let px = pose.x, py = pose.y, remaining = lookahead;
      for (const point of state.trail) {
        const segment = distance(px, py, point[0], point[1]);
        if (segment >= remaining && segment > EPSILON) {
          const ratio = remaining / segment;
          return [px + (point[0] - px) * ratio, py + (point[1] - py) * ratio];
        }
        remaining -= segment;
        px = point[0];
        py = point[1];
      }
      return [px, py];
    }

    // One target frame from the perception board (20 Hz). An invalid frame leaves the filter predicting.
    function onTarget(x, y, valid) {
      if (!valid) return;
      update([x, y]);
      state.received = true;
      state.age = 0;
      state.latest = [x, y];
      const trail = state.trail;
      if (state.direct) {
        state.trail = [[x, y]];
        return;
      }
      if (trail.length) {
        const tail = trail[trail.length - 1], spacing = distance(tail[0], tail[1], x, y);
        if (spacing < P.spacingMin || spacing > P.jumpMax) return;
      }
      if (trail.length >= P.capacity) {
        state.overflow = true;
        return;
      }
      trail.push([x, y]);
      state.accepted++;
    }

    function step(pose) {
      if (state.received && state.age < 65535) state.age++;
      if (filter.ticks < 65535) filter.ticks++;
      predict();
      const spread = sigma();
      const observed = state.received && state.age <= timeoutTicks;
      const predictable = filter.valid && filter.ticks * dt <= P.predictMax && spread <= P.sigmaMax;
      const predicting = !observed && predictable;
      const fresh = observed || predictable;
      const px = filter.valid ? filter.p[0] : state.latest[0], py = filter.valid ? filter.p[1] : state.latest[1];
      // While predicting, the end of the trail is dragged along with the prediction.
      if (predicting && state.trail.length) state.trail[state.trail.length - 1] = [px, py];

      popConsumed(pose);
      let pathLength = trailLength();
      const line = distance(pose.x, pose.y, px, py);
      const bearing = line > EPSILON ? wrap(Math.atan2(py - pose.y, px - pose.x) - pose.theta) : 0;
      const turn = trailTurn();

      if (fresh) {
        if (!state.direct) {
          if (Math.abs(bearing) > P.hairpinBearing || (state.trail.length >= 3 && pathLength > 0.5 && turn > P.hairpinTrail)) {
            state.direct = true;
            state.exit = 0;
            state.hairpins++;
            state.trail = state.trail.length ? [state.trail[state.trail.length - 1]] : [[px, py]];
            pathLength = 0;
          }
        } else if (observed && Math.abs(bearing) < P.exitBearing && (!P.exitMargin || line > P.followDistance + P.exitMargin)) {
          if (++state.exit >= exitTicks) {
            state.direct = false;
            state.exit = 0;
          }
        } else {
          state.exit = 0;
        }
      }

      let separation = state.trail.length ? distance(pose.x, pose.y, state.trail[0][0], state.trail[0][1]) + pathLength : 0;
      if (state.direct) separation = line;
      let error = separation - (state.direct ? P.hairpinFollow : P.followDistance);

      const personSpeed = fresh ? Math.hypot(filter.v[0], filter.v[1]) : 0;
      let feed = 0, along = 0;
      if (fresh && line > EPSILON) {
        along = (filter.v[0] * (px - pose.x) + filter.v[1] * (py - pose.y)) / line;
        if (Math.abs(along) < P.deadband) along = 0;
        if (along > 0) feed = clamp(P.feedGain * along, 0, P.feedMax);
      }

      const stopZone = fresh && line <= P.stopDistance;
      const near = fresh && line <= P.followDistance + P.tolerance;
      let nearHold = false;
      if (!state.direct && near) {
        const approaching = along < -P.deadband, standing = personSpeed < P.deadband;
        state.nearCount = approaching || standing ? Math.min(65535, state.nearCount + 1) : 0;
        if (!state.nearState && state.nearCount >= nearTicks) state.nearState = true;
        if (state.nearState && state.nearCount === 0) state.nearState = false;
        if (state.nearState) {
          nearHold = true;
          if (approaching && state.trail.length > 1) {
            state.trail = [state.trail[state.trail.length - 1]];
            pathLength = 0;
            separation = line;
            error = separation - P.followDistance;
          }
        }
      }
      if (!near) {
        state.nearCount = 0;
        state.nearState = false;
      }

      const ready = state.direct
        ? state.trail.length > 0 && !stopZone
        : state.trail.length > 0 && (error > P.tolerance || feed > 0) && !stopZone && !nearHold;

      let wantV = 0, wantW = 0, alpha = 0, curvature = 0, lookahead = 0, goal = null, rotateOnly = false, following = false, pTerm = 0, cap = 0;
      if (fresh && ready && !state.overflow) {
        following = true;
        if (state.direct) {
          goal = [px, py];
          lookahead = line;
        } else {
          lookahead = clamp(P.lookaheadGain * separation, P.lookaheadMin, P.lookaheadMax);
          goal = lookaheadPoint(pose, lookahead);
        }
        const dx = goal[0] - pose.x, dy = goal[1] - pose.y, reach = Math.hypot(dx, dy);
        alpha = wrap(Math.atan2(dy, dx) - pose.theta);
        curvature = reach > EPSILON ? 2 * Math.sin(alpha) / reach : 0;

        pTerm = Math.max(0, P.distanceGain * error);
        wantV = clamp((pTerm + feed) * Math.cos(alpha), 0, state.direct ? P.hairpinSpeedMax : P.speedMax);
        // Never faster than the cart can brake: within the path error and before the stop distance.
        const capPath = Math.max(error > 0 ? Math.sqrt(2 * P.brakeAccel * error) : 0, feed);
        const capLine = line > P.stopDistance ? Math.sqrt(2 * P.brakeAccel * (line - P.stopDistance)) : 0;
        cap = Math.min(capPath, capLine);
        if (wantV > cap) wantV = cap;
        if (predicting) wantV *= 0.5;
        if (Math.abs(curvature) > 1e-3) wantV = clamp(wantV, 0, P.yawMax / Math.abs(curvature));
        if (state.direct) {
          if (Math.abs(alpha) > P.hairpinStopAngle) wantV = 0;
        } else if (Math.abs(alpha) >= P.rotateOnly) {
          rotateOnly = true;
          wantV = 0;
        }
      }

      state.v = rateAsym(wantV, state.v, P.accel, P.decel, dt);

      if (following) {
        if (rotateOnly) wantW = (state.direct ? P.hairpinGain : P.headingGain) * alpha;
        else if (state.direct) wantW = P.hairpinGain * alpha;
        else wantW = state.v * curvature;
        const limit = state.direct ? P.hairpinYawMax : P.yawMax;
        wantW = clamp(wantW, -limit, limit);
        state.keep = false;
      } else if (fresh && line > EPSILON) {
        // Standing still, the cart still turns to face a person who moves off to the side or is only predicted.
        if (Math.abs(bearing) > P.keepOn && (personSpeed > P.deadband || state.direct || predicting)) state.keep = true;
        else if (Math.abs(bearing) < P.keepOff) state.keep = false;
        if (state.keep) {
          const quick = state.direct || predicting;
          const limit = quick ? P.hairpinYawMax : P.yawMax;
          wantW = clamp((quick ? P.hairpinGain : P.headingGain) * bearing, -limit, limit);
        }
      } else {
        state.keep = false;
      }
      state.w = rate(wantW, state.w, state.direct || predicting ? P.hairpinYawAccel : P.yawAccel, dt);

      const out = state.out;
      out.v = state.v;
      out.w = state.w;
      out.fresh = fresh;
      out.observed = observed;
      out.predicting = predicting;
      out.predictTime = filter.ticks * dt;
      out.sigma = spread;
      out.person = [px, py];
      out.known = filter.valid;
      out.personSpeed = personSpeed;
      out.line = line;
      out.bearing = bearing;
      out.trailTurn = turn;
      out.pathLength = pathLength;
      out.separation = separation;
      out.error = error;
      out.feed = feed;
      out.pTerm = pTerm;
      out.cap = cap;
      out.stopZone = stopZone;
      out.nearHold = nearHold;
      out.following = following;
      out.goal = goal;
      out.alpha = alpha;
      out.curvature = curvature;
      out.lookahead = lookahead;
      out.rotateOnly = rotateOnly;
      out.direct = state.direct;
      out.keep = state.keep;
      out.footprints = state.trail.length;
      return out;
    }

    return { state, onTarget, step };
  }

  // ---- Direct following (perception board): aim at the person ------------------------------------------------

  function createDirect(P) {
    const dt = P.step;
    const state = { v: 0, w: 0, turn: 0, target: null, hold: false, keep: false, farTicks: 0, moving: 0, out: {} };

    function onFrame(z, hold) {
      if (z) {
        if (state.target) state.moving = 0.7 * state.moving + 0.3 * distance(state.target[0], state.target[1], z[0], z[1]) / P.framePeriod;
        state.target = z;
      }
      state.hold = hold;
    }

    function step(pose) {
      const out = state.out;
      let x = 0, y = 0, range = 0, angle = 0, forward = 0, turn = 0;
      out.far = false;
      if (state.target) {
        const dx = state.target[0] - pose.x, dy = state.target[1] - pose.y, c = Math.cos(pose.theta), s = Math.sin(pose.theta);
        x = c * dx + s * dy - P.lidarForward;
        y = -s * dx + c * dy;
        range = Math.hypot(x, y);
        angle = Math.atan2(y, x);
      }
      const keepFacing = () => {
        if (Math.abs(angle) > P.keepOn && state.moving > P.deadband) state.keep = true;
        else if (Math.abs(angle) < P.keepOff) state.keep = false;
        if (state.keep) turn = angle;
      };
      if (!state.target || state.hold) {
        state.keep = false;
      } else if (range > P.directFar) {
        if (++state.farTicks >= 10) out.far = true;
      } else if (range >= P.directStandby) {
        state.farTicks = 0;
        state.keep = false;
        forward = Math.max(0, x - P.directStart);
        turn = angle;
      } else {
        state.farTicks = 0;
        keepFacing();
      }
      state.v = rateAsym(clamp(P.directGain * forward, 0, P.speedMax), state.v, 1.2, P.decel, dt);
      state.turn = rate(clamp(turn, -2.5, 2.5), state.turn, P.directYawRate, dt);
      state.w = P.directYawGain * state.turn;
      out.v = state.v;
      out.w = state.w;
      out.x = x;
      out.y = y;
      out.range = range;
      out.angle = angle;
      out.following = forward > 0;
      return out;
    }

    return { state, onFrame, step };
  }

  // ---- Walking paths --------------------------------------------------------------------------------------

  function makePath(points) {
    const s = [0];
    for (let i = 1; i < points.length; i++) s.push(s[i - 1] + distance(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]));
    return { points, s, length: s[s.length - 1] };
  }

  function pathAt(path, along) {
    const { points, s } = path, last = points.length - 1;
    const target = clamp(along, 0, path.length);
    let low = 0, high = last;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (s[middle] <= target) low = middle;
      else high = middle;
    }
    const span = s[high] - s[low], ratio = span > 1e-9 ? (target - s[low]) / span : 0;
    const a = points[low], b = points[high];
    return { x: a[0] + (b[0] - a[0]) * ratio, y: a[1] + (b[1] - a[1]) * ratio, heading: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }

  // Shortest distance from a point to the part of the path walked so far.
  function pathOffset(path, x, y, upTo, from) {
    const { points, s } = path;
    let best = Infinity;
    if (from) {
      const bx = points[0][0] - from[0], by = points[0][1] - from[1];
      const t = clamp(((x - from[0]) * bx + (y - from[1]) * by) / (bx * bx + by * by || 1), 0, 1);
      best = Math.hypot(x - from[0] - bx * t, y - from[1] - by * t);
    }
    for (let i = 1; i < points.length && s[i - 1] <= upTo; i++) {
      const ax = points[i - 1][0], ay = points[i - 1][1], bx = points[i][0] - ax, by = points[i][1] - ay;
      const t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1), 0, 1);
      const d = Math.hypot(x - ax - bx * t, y - ay - by * t);
      if (d < best) best = d;
    }
    return best;
  }

  // Shortest distance from a point to the part of the path that is still to be walked.
  function pathAhead(path, x, y, from) {
    const { points, s } = path;
    let best = Infinity;
    for (let i = 1; i < points.length; i++) {
      if (s[i] < from) continue;
      const d = Math.hypot(x - points[i][0], y - points[i][1]);
      if (d < best) best = d;
    }
    return best;
  }

  // A pen that draws straight legs and arcs; a positive arc angle turns left.
  function trace(x, y, heading) {
    const points = [[x, y]];
    const pen = {
      line(length) {
        const count = Math.ceil(length / 0.02);
        for (let i = 1; i <= count; i++) points.push([x + Math.cos(heading) * length * i / count, y + Math.sin(heading) * length * i / count]);
        x += Math.cos(heading) * length;
        y += Math.sin(heading) * length;
        return pen;
      },
      arc(radius, angle) {
        const side = Math.sign(angle), count = Math.ceil(Math.abs(radius * angle) / 0.02);
        const cx = x - side * radius * Math.sin(heading), cy = y + side * radius * Math.cos(heading), from = heading - side * Math.PI / 2;
        for (let i = 1; i <= count; i++) {
          const phi = from + angle * i / count;
          points.push([cx + radius * Math.cos(phi), cy + radius * Math.sin(phi)]);
        }
        heading += angle;
        [x, y] = points[points.length - 1];
        return pen;
      },
      through(list) {
        for (const point of list) points.push(point);
        [x, y] = points[points.length - 1];
        return pen;
      },
      path: () => makePath(points),
    };
    return pen;
  }

  // Points beside a path, a fixed distance to its left (positive) or right, every `spacing` metres.
  function beside(path, offset, spacing, from, to) {
    const list = [];
    for (let along = from; along <= to + 1e-6; along += spacing) {
      const at = pathAt(path, along);
      list.push([at.x - Math.sin(at.heading) * offset, at.y + Math.cos(at.heading) * offset]);
    }
    return list;
  }

  function boundsOf(path, margin, extra) {
    const xs = path.points.map(point => point[0]).concat(extra.map(point => point[0]));
    const ys = path.points.map(point => point[1]).concat(extra.map(point => point[1]));
    return { minX: Math.min(...xs) - margin, maxX: Math.max(...xs) + margin, minY: Math.min(...ys) - margin, maxY: Math.max(...ys) + margin };
  }

  // ---- Scenarios -------------------------------------------------------------------------------------------

  const START = [0, 0, 0];
  const AHEAD = 1.5;

  const SCENARIOS = {
    lane: {
      name: 'Cone lane',
      note: 'A lane of cones with two right-angle corners. The dashed cart aims straight at the person and cuts each corner.',
      ghost: true,
      build() {
        const path = trace(AHEAD, 0, 0).line(3).arc(0.9, -Math.PI / 2).line(3.2).arc(0.9, Math.PI / 2).line(3.4).path();
        const cones = [];
        for (const cone of beside(path, 0.85, 0.3, 0.2, path.length - 0.3).concat(beside(path, -0.85, 0.3, 0.2, path.length - 0.3))) {
          if (cones.every(other => distance(other[0], other[1], cone[0], cone[1]) > 0.62)) cones.push(cone);
        }
        return { path, cones, solids: [], walls: [], cart: START, speed: () => 1.0, wait: 0.8, bounds: boundsOf(path, 1.25, [[-0.2, 0]]) };
      },
    },
    curves: {
      name: 'S-curve',
      note: 'An S-curve and a wide U-turn at walking pace. Try the wheel-slip and hide buttons here.',
      build() {
        const bend = [];
        for (let i = 1; i <= 200; i++) {
          const u = i / 200, s = Math.sin(Math.PI * u);
          bend.push([AHEAD + 3 + 5 * u, 1.6 * s * s]);
        }
        const path = trace(AHEAD, 0, 0).line(3).through(bend).arc(1.2, Math.PI).line(6.5).path();
        return { path, cones: [], solids: [], walls: [], cart: START, speed: () => 1.0, wait: 0.8, bounds: boundsOf(path, 1.35, [[-0.5, 0]]) };
      },
    },
    uturn: {
      name: 'Turns back',
      note: 'The person turns round on the spot and walks back past the cart, out of the LiDAR\u2019s front half.',
      build() {
        const path = trace(AHEAD, 0, 0).line(3).arc(0.35, Math.PI).line(6).path();
        return { path, cones: [], solids: [], walls: [], cart: START, speed: () => 1.0, wait: 0.8, bounds: { minX: -3.2, maxX: 6.4, minY: -2.85, maxY: 3.55 } };
      },
    },
    range: {
      name: 'Runs ahead',
      note: 'After a few steps the person runs at 4 m/s. The cart tops out at 2.5 m/s and the person leaves the 6 m range.',
      build() {
        const path = trace(AHEAD, 0, 0).line(21).path();
        return { path, cones: [], solids: [], walls: [], cart: START, speed: along => (along < 2.5 ? 1.1 : 4.0), accel: 2.5, wait: 0.8, bounds: boundsOf(path, 2.4, [[-0.6, 0]]) };
      },
    },
    gap: {
      name: 'Narrow gap',
      note: 'The person slips between two posts 0.8 m apart. The footprints lead through, but the cart is too wide.',
      build() {
        const path = trace(AHEAD, 0, 0).line(3).arc(2.2, -Math.PI / 5).line(2.2).arc(2.2, Math.PI / 5).line(5).path();
        const at = pathAt(path, 5.6);
        const post = side => ({ x: at.x - Math.sin(at.heading) * 0.4 * side, y: at.y + Math.cos(at.heading) * 0.4 * side, r: 0.07 });
        return { path, cones: [], solids: [post(1), post(-1)], walls: [], cart: START, speed: () => 1.0, wait: 0.8, bounds: boundsOf(path, 1.6, [[-0.6, 0]]) };
      },
    },
    walk: {
      name: 'Walk it yourself',
      note: 'Click or tap the map and the person walks there. Try stepping behind a tree, or round the back of the cart.',
      free: true,
      build() {
        const bounds = { minX: -3.2, maxX: 11.2, minY: -4.6, maxY: 4.6 };
        return { path: null, person: [AHEAD, 0, 0], cones: [], solids: [{ x: 4.4, y: 2.2, r: 0.45 }, { x: 7.6, y: -1.6, r: 0.45 }], walls: [], cart: START, walkSpeed: 1.3, bounds };
      },
    },
  };

  // ---- World: person, cart, LiDAR and the supervising rules -----------------------------------------------------

  function createWorld(key, options) {
    options = options || {};
    const P = Object.assign({}, PARAMS, options.params);
    const leader = options.leader || null;
    const scenario = SCENARIOS[key];
    const plan = leader ? leader.plan : (options.plan || scenario.build(P));
    const world = { key, P, plan, scenario, leader, controller: options.controller || 'footprint' };
    const everyFrame = Math.round(P.framePeriod / P.step);
    const rays = Math.round(2 * P.fieldOfView / P.rayStep) + 1;
    const rayCos = new Float64Array(rays), raySin = new Float64Array(rays);
    for (let i = 0; i < rays; i++) {
      rayCos[i] = Math.cos(-P.fieldOfView + i * P.rayStep);
      raySin[i] = Math.sin(-P.fieldOfView + i * P.rayStep);
    }
    world.scan = { ranges: new Float32Array(rays), ids: new Int16Array(rays), cos: rayCos, sin: raySin, count: rays };
    let random = makeRandom(1);

    function follow() {
      world.mode = 'follow';
      world.reason = '';
      world.follower = createFollower(P);
      world.direct = createDirect(P);
      world.fails = 0;
      world.hold = false;
      world.grace = P.graceFrames;
      world.blocked = 0;
      world.target = null;
    }

    function reset() {
      random = makeRandom(options.seed || 11);
      world.tick = 0;
      world.t = 0;
      world.cart = { x: plan.cart[0], y: plan.cart[1], theta: plan.cart[2], v: 0, w: 0 };
      world.odom = { x: plan.cart[0], y: plan.cart[1], theta: plan.cart[2] };
      world.driven = [[plan.cart[0], plan.cart[1]]];
      world.hits = 0;
      world.seen = false;
      world.hidden = false;
      world.entry = 0;
      world.blockedBy = 0;
      world.zoneLength = P.boxLength;
      world.corridor = null;
      world.slipLeft = 0;
      world.manualFor = 0;
      world.pulled = 0;
      world.stoppedFor = 0;
      world.relative = [0, 0];
      world.maxOffset = 0;
      if (leader) {
        world.person = leader.person;
        world.walked = leader.walked;
        world.cones = leader.cones;
        world.solids = leader.solids;
      } else {
        const start = plan.path ? pathAt(plan.path, 0) : { x: plan.person[0], y: plan.person[1], heading: plan.person[2] };
        world.person = { x: start.x, y: start.y, heading: start.heading, speed: 0, s: 0, goal: null };
        world.walked = [[start.x, start.y]];
        world.cones = plan.cones.map(([x, y]) => ({ x, y, hit: 0 }));
        world.solids = plan.solids.map(solid => Object.assign({ attached: false }, solid));
      }
      follow();
      world.mode = options.devSim ? 'follow' : 'idle';
      world.out = world.follower.state.out;
    }

    function movePerson(dt) {
      const person = world.person;
      if (plan.path) {
        const want = world.t < (plan.wait || 0) || person.s >= plan.path.length ? 0 : plan.speed(person.s, world.t);
        person.speed = options.devSim ? want : person.speed + clamp(want - person.speed, -4 * dt, (plan.accel || 1.5) * dt);
        person.s = Math.min(plan.path.length, person.s + person.speed * dt);
        const at = pathAt(plan.path, person.s);
        person.x = at.x;
        person.y = at.y;
        if (person.speed > 0.05) person.heading = at.heading;
      } else {
        let want = 0;
        if (person.goal) {
          const dx = person.goal[0] - person.x, dy = person.goal[1] - person.y, left = Math.hypot(dx, dy);
          if (left < 0.03) {
            person.goal = null;
          } else {
            want = Math.min(plan.walkSpeed, Math.sqrt(2 * 2.5 * left));
            person.heading = Math.atan2(dy, dx);
          }
        }
        person.speed += clamp(want - person.speed, -4 * dt, 2.5 * dt);
        person.x += Math.cos(person.heading) * person.speed * dt;
        person.y += Math.sin(person.heading) * person.speed * dt;
        // People walk round things: pushed out of an obstacle, the step that is left slides along its edge.
        for (const solid of world.solids) {
          const dx = person.x - solid.x, dy = person.y - solid.y, apart = Math.hypot(dx, dy) || 1e-6, room = solid.r + P.personRadius + 0.08;
          if (apart >= room) continue;
          const side = Math.cos(person.heading) * -dy + Math.sin(person.heading) * dx >= 0 ? 1 : -1;
          person.x = solid.x + dx / apart * room - dy / apart * side * person.speed * dt * 0.6;
          person.y = solid.y + dy / apart * room + dx / apart * side * person.speed * dt * 0.6;
        }
      }
      if (world.tick % everyFrame === 0) {
        const last = world.walked[world.walked.length - 1];
        if (distance(last[0], last[1], person.x, person.y) > 0.04) world.walked.push([person.x, person.y]);
        if (world.walked.length > 4000) world.walked.splice(0, 1000);
      }
    }

    function brake(reason) {
      if (world.mode !== 'follow') return;
      world.mode = 'brake';
      world.reason = reason;
    }

    // One LiDAR frame: cast the rays, decide whether the person is seen, send the target, check the obstacle zones.
    function sense() {
      const cart = world.cart, c = Math.cos(cart.theta), s = Math.sin(cart.theta);
      const ox = cart.x + P.lidarForward * c, oy = cart.y + P.lidarForward * s;
      const local = (x, y) => [c * (x - ox) + s * (y - oy), -s * (x - ox) + c * (y - oy)];
      const person = world.person, relative = local(person.x, person.y);
      world.relative = relative;

      const circles = [[relative[0], relative[1], P.personRadius, 0]];
      world.solids.forEach((solid, index) => {
        const at = local(solid.x, solid.y);
        if (at[0] > -solid.r && Math.hypot(at[0], at[1]) < P.rangeMax + solid.r) circles.push([at[0], at[1], solid.r, index + 1]);
      });
      const walls = plan.walls.map(([x1, y1, x2, y2], index) => {
        const a = local(x1, y1), b = local(x2, y2);
        return [a[0], a[1], b[0] - a[0], b[1] - a[1], 1000 + index];
      });
      const { ranges, ids } = world.scan;
      let onPerson = 0;
      for (let i = 0; i < rays; i++) {
        const ux = rayCos[i], uy = raySin[i];
        let best = P.rangeMax, id = -1;
        for (const circle of circles) {
          const along = circle[0] * ux + circle[1] * uy;
          if (along <= 0) continue;
          const off2 = circle[0] * circle[0] + circle[1] * circle[1] - along * along, r2 = circle[2] * circle[2];
          if (off2 > r2) continue;
          const hit = along - Math.sqrt(r2 - off2);
          if (hit > P.rangeMin && hit < best) {
            best = hit;
            id = circle[3];
          }
        }
        for (const wall of walls) {
          const cross = ux * wall[3] - uy * wall[2];
          if (Math.abs(cross) < 1e-9) continue;
          const hit = (wall[0] * wall[3] - wall[1] * wall[2]) / cross, along = (wall[0] * uy - wall[1] * ux) / cross;
          if (along < 0 || along > 1) continue;
          if (hit > P.rangeMin && hit < best) {
            best = hit;
            id = wall[4];
          }
        }
        ranges[i] = id < 0 ? 0 : best;
        ids[i] = id;
        if (id === 0) onPerson++;
      }

      let visible;
      if (options.devSim) {
        const window = plan.occlusion;
        visible = Math.hypot(relative[0], relative[1]) <= P.rangeMax && Math.abs(Math.atan2(relative[1], relative[0])) <= P.fieldOfView
          && !(window && world.t >= window[0] && world.t <= window[1]);
      } else {
        visible = onPerson >= P.minPoints && !world.hidden;
      }
      world.seen = visible;

      // Obstacle zones. The front box grows with speed; the cart-to-person corridor is used by direct following only.
      const length = Math.max(0.1, P.boxLength + Math.abs(cart.v) * P.boxLookahead);
      world.zoneLength = length;
      let corridor = null;
      if (world.controller === 'direct' && world.target) {
        const odom = world.odom, dx = world.target[0] - odom.x, dy = world.target[1] - odom.y, co = Math.cos(odom.theta), so = Math.sin(odom.theta);
        const tx = co * dx + so * dy - P.lidarForward, ty = -so * dx + co * dy, l2 = tx * tx + ty * ty;
        if (l2 > 0.01) corridor = [tx, ty, l2, Math.sqrt(l2)];
      }
      world.corridor = corridor;
      const inBox = {}, inCorridor = {};
      for (let i = 0; i < rays; i++) {
        const id = ids[i];
        if (id < 1) continue;
        const x = ranges[i] * rayCos[i], y = ranges[i] * raySin[i];
        if (x >= 0 && x <= length && Math.abs(y) <= P.boxHalfWidth) inBox[id] = (inBox[id] || 0) + 1;
        if (corridor) {
          const t = (x * corridor[0] + y * corridor[1]) / corridor[2];
          if (t > 0 && t < 1 && Math.abs(x * corridor[1] - y * corridor[0]) / corridor[3] <= P.corridorHalfWidth) inCorridor[id] = (inCorridor[id] || 0) + 1;
        }
      }
      // Small things that stay within reach of the tracked person (a hand, a bag) count as part of the person.
      world.solids.forEach((solid, index) => {
        const reach = visible && solid.r * 2 <= P.personWidthMax ? distance(solid.x, solid.y, person.x, person.y) : Infinity;
        solid.attached = reach <= P.attachOn || (solid.attached && reach <= P.attachOff);
        if (solid.attached) {
          delete inBox[index + 1];
          delete inCorridor[index + 1];
        }
      });
      let found = 0;
      for (const id in inBox) if (inBox[id] >= P.minPoints) found |= 1;
      for (const id in inCorridor) if (inCorridor[id] >= P.minPoints) found |= 2;
      world.blockedBy = found;

      if (world.mode === 'idle') {
        const inWindow = visible && relative[0] >= 0 && relative[0] <= P.entryDepth && Math.abs(relative[1]) <= P.entryHalfWidth;
        world.entry = inWindow ? world.entry + 1 : 0;
        if (world.entry >= (plan.path ? 1 : 8)) follow();
      }
      if (world.mode !== 'follow') return;

      let z = null;
      if (visible) {
        const mx = relative[0] + P.noise * random.normal(), my = relative[1] + P.noise * random.normal();
        const odom = world.odom, co = Math.cos(odom.theta), so = Math.sin(odom.theta), bx = P.lidarForward + mx, by = my;
        z = [odom.x + co * bx - so * by, odom.y + so * bx + co * by];
        world.target = z;
        world.fails = 0;
      } else {
        world.fails++;
      }
      world.hold = world.fails >= P.holdFrames;
      if (world.controller === 'footprint') world.follower.onTarget(z ? z[0] : 0, z ? z[1] : 0, !!z);
      else world.direct.onFrame(z, world.hold);

      world.blocked = found && world.grace === 0 ? world.blocked + 1 : 0;
      if (world.grace > 0) world.grace--;
      if (world.blocked >= P.obstacleFrames) brake('obstacle');

      if (world.fails >= (world.controller === 'footprint' ? P.lostFramesFootprint : P.lostFramesDirect)) brake('lost');
    }

    function knockCones() {
      const cart = world.cart, c = Math.cos(cart.theta), s = Math.sin(cart.theta), bit = leader ? 2 : 1, pad = P.coneRadius;
      for (const cone of world.cones) {
        if (cone.hit & bit) continue;
        const dx = cone.x - cart.x, dy = cone.y - cart.y, forward = c * dx + s * dy, left = -s * dx + c * dy;
        if (forward > -P.bodyRear - pad && forward < P.bodyFront + pad && Math.abs(left) < P.bodyHalfWidth + pad) {
          cone.hit |= bit;
          world.hits++;
        }
      }
    }

    function step() {
      const dt = P.step, cart = world.cart, odom = world.odom;
      if (!leader) movePerson(dt);
      if (world.tick % everyFrame === 0) sense();

      let v = 0, w = 0;
      if (world.mode === 'follow') {
        if (world.controller === 'footprint') {
          world.out = world.follower.step(odom);
        } else {
          world.out = world.direct.step(odom);
          if (world.out.far) brake('far');
        }
        v = world.out.v;
        w = world.out.w;
      }
      if (world.mode !== 'follow') {
        v = rate(0, cart.v, P.stopDecel, dt);
        w = rate(0, cart.w, 4, dt);
        if (world.mode === 'brake' && Math.abs(v) <= 0.05) {
          world.mode = 'manual';
          world.pulled = 0;
          v = 0;
        }
        if (world.mode === 'manual' && scenario.free) {
          const stuck = world.reason === 'obstacle' && (world.blockedBy > 0 || world.pulled < 0.3) && world.pulled < 1.8;
          if (stuck && world.manualFor > 1.0) {
            // Handed back in front of an obstacle, a person would pull the cart clear. The free scenario does that for them.
            v = rate(-0.4, cart.v, 1.0, dt);
            world.pulled += Math.abs(v) * dt;
          } else if (!stuck && world.manualFor > 1.5 && Math.abs(cart.v) < 0.02) {
            // The follow button is pressed again, so the person can step back in front of the cart.
            world.mode = 'idle';
            world.reason = '';
            world.entry = 0;
          }
        }
      }
      world.manualFor = world.mode === 'manual' ? world.manualFor + dt : 0;

      // Ideal plant. Wheel slip turns the odometry heading without turning the cart.
      const slip = world.slipLeft > 0 ? (20 * Math.PI / 180) / 0.5 : 0;
      if (world.slipLeft > 0) world.slipLeft -= dt;
      const middle = cart.theta + 0.5 * w * dt;
      cart.x += v * Math.cos(middle) * dt;
      cart.y += v * Math.sin(middle) * dt;
      cart.theta += w * dt;
      odom.theta += slip * dt;
      const believed = odom.theta + 0.5 * w * dt;
      odom.x += v * Math.cos(believed) * dt;
      odom.y += v * Math.sin(believed) * dt;
      odom.theta += w * dt;
      cart.v = v;
      cart.w = w;

      knockCones();
      if (world.tick % everyFrame === 0) {
        const last = world.driven[world.driven.length - 1];
        if (distance(last[0], last[1], cart.x, cart.y) > 0.04) world.driven.push([cart.x, cart.y]);
        if (world.driven.length > 4000) world.driven.splice(0, 1000);
        if (plan.path && options.measure) world.maxOffset = Math.max(world.maxOffset, pathOffset(plan.path, cart.x, cart.y, world.person.s, plan.cart));
      }
      world.stoppedFor = Math.abs(v) < 0.02 && world.person.speed < 0.02 ? world.stoppedFor + dt : 0;
      world.tick++;
      world.t = world.tick * dt;
    }

    // Where a point of the odometry frame lies on the map: the footprints as the cart believes them.
    function believed(x, y) {
      const odom = world.odom, cart = world.cart;
      const co = Math.cos(odom.theta), so = Math.sin(odom.theta), dx = x - odom.x, dy = y - odom.y;
      const bx = co * dx + so * dy, by = -so * dx + co * dy, c = Math.cos(cart.theta), s = Math.sin(cart.theta);
      return [cart.x + c * bx - s * by, cart.y + s * bx + c * by];
    }

    // A click on the map drops a post, or picks up the one already there.
    function placeSolid(x, y) {
      const solids = world.solids, near = solids.findIndex(solid => solid.placed && distance(solid.x, solid.y, x, y) < solid.r + 0.25);
      if (near >= 0) {
        solids.splice(near, 1);
        return true;
      }
      if (plan.path && pathAhead(plan.path, x, y, world.person.s) < 0.2 + P.personRadius + 0.15) return false;
      if (distance(x, y, world.person.x, world.person.y) < 0.2 + P.personRadius + 0.1) return false;
      if (solids.filter(solid => solid.placed).length >= 8) solids.splice(solids.findIndex(solid => solid.placed), 1);
      solids.push({ x, y, r: 0.2, placed: true, attached: false });
      return true;
    }

    world.reset = reset;
    world.step = step;
    world.believed = believed;
    world.placeSolid = placeSolid;
    world.walkTo = (x, y) => {
      const b = plan.bounds;
      let gx = clamp(x, b.minX + 0.3, b.maxX - 0.3), gy = clamp(y, b.minY + 0.3, b.maxY - 0.3);
      for (const solid of world.solids) {
        const dx = gx - solid.x, dy = gy - solid.y, apart = Math.hypot(dx, dy) || 1e-6, room = solid.r + P.personRadius + 0.15;
        if (apart < room) {
          gx = solid.x + dx / apart * room;
          gy = solid.y + dy / apart * room;
        }
      }
      world.person.goal = [gx, gy];
    };
    world.slip = () => { world.slipLeft = 0.5; };
    world.hide = on => { world.hidden = on; };
    world.finished = () => !!plan.path && ((world.person.s >= plan.path.length && world.stoppedFor > 1.6) || world.manualFor > 2.6);
    reset();
    return world;
  }

  const api = { PARAMS, SCENARIOS, createWorld, createFollower, createDirect, makePath, pathAt, pathOffset, trace, clamp, wrap };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FootprintModel = api;
})(typeof window === 'undefined' ? globalThis : window);
