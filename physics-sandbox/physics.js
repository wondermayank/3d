/**
 * Lightweight 3D Rigid Body + Verlet Rope & Cloth Physics Engine
 * Supports: Boxes (3D OBB SAT + multi-contact), Balls (Spheres), Ropes, Cloths,
 * Gravity, Bounce (Restitution), Slow-Motion (timeScale), Wind, Grab/Fling, Arena Walls.
 */

const EPS = 1e-6;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function v3(x = 0, y = 0, z = 0) {
  return { x, y, z };
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function lenSq(v) {
  return v.x * v.x + v.y * v.y + v.z * v.z;
}

function norm(v) {
  const l = Math.hypot(v.x, v.y, v.z);
  if (l < EPS) return { x: 0, y: 1, z: 0 };
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

function quatNormalize(q) {
  const l = Math.hypot(q.x, q.y, q.z, q.w);
  if (l < EPS) return { x: 0, y: 0, z: 0, w: 1 };
  const inv = 1 / l;
  return { x: q.x * inv, y: q.y * inv, z: q.z * inv, w: q.w * inv };
}

// Convert quaternion to 3 orthonormal basis axes (columns of rotation matrix)
function quatToAxes(q) {
  const { x, y, z, w } = q;
  const xx = x * x, yy = y * y, zz = z * z;
  const xy = x * y, xz = x * z, yz = y * z;
  const wx = w * x, wy = w * y, wz = w * z;
  return [
    { x: 1 - 2 * (yy + zz), y: 2 * (xy + wz), z: 2 * (xz - wy) },
    { x: 2 * (xy - wz), y: 1 - 2 * (xx + zz), z: 2 * (yz + wx) },
    { x: 2 * (xz + wy), y: 2 * (yz - wx), z: 1 - 2 * (xx + yy) },
  ];
}

function rotateVecByQuat(v, q) {
  const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  const ix = qw * v.x + qy * v.z - qz * v.y;
  const iy = qw * v.y + qz * v.x - qx * v.z;
  const iz = qw * v.z + qx * v.y - qy * v.x;
  const iw = -qx * v.x - qy * v.y - qz * v.z;
  return {
    x: ix * qw + iw * -qx + iy * -qz - iz * -qy,
    y: iy * qw + iw * -qy + iz * -qx - ix * -qz,
    z: iz * qw + iw * -qz + ix * -qy - iy * -qx,
  };
}

function rotateVecByInvQuat(v, q) {
  return rotateVecByQuat(v, { x: -q.x, y: -q.y, z: -q.z, w: q.w });
}

// Compute 3x3 world inverse inertia tensor (flat 9-element array)
function computeWorldInvInertia(body) {
  if (body.invMass === 0) return [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const [ax, ay, az] = body._axes || quatToAxes(body.quat);
  const il = body.invInertiaLocal;
  // M = R * diag(il) * R^T
  const m00 = ax.x * ax.x * il.x + ay.x * ay.x * il.y + az.x * az.x * il.z;
  const m01 = ax.x * ax.y * il.x + ay.x * ay.y * il.y + az.x * az.y * il.z;
  const m02 = ax.x * ax.z * il.x + ay.x * ay.z * il.y + az.x * az.z * il.z;
  const m11 = ax.y * ax.y * il.x + ay.y * ay.y * il.y + az.y * az.y * il.z;
  const m12 = ax.y * ax.z * il.x + ay.y * ay.z * il.y + az.y * az.z * il.z;
  const m22 = ax.z * ax.z * il.x + ay.z * ay.z * il.y + az.z * az.z * il.z;
  return [m00, m01, m02, m01, m11, m12, m02, m12, m22];
}

function mulMat3Vec(m, v) {
  return {
    x: m[0] * v.x + m[1] * v.y + m[2] * v.z,
    y: m[3] * v.x + m[4] * v.y + m[5] * v.z,
    z: m[6] * v.x + m[7] * v.y + m[8] * v.z,
  };
}

// Clip polygon against a plane: dot(n, p) >= d
function clipPolygonAgainstPlane(poly, n, d) {
  if (!poly.length) return [];
  const out = [];
  let prev = poly[poly.length - 1];
  let prevDist = dot(n, prev) - d;
  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i];
    const currDist = dot(n, curr) - d;
    if (currDist >= -1e-5) {
      if (prevDist < -1e-5) {
        const t = prevDist / (prevDist - currDist);
        out.push({
          x: prev.x + (curr.x - prev.x) * t,
          y: prev.y + (curr.y - prev.y) * t,
          z: prev.z + (curr.z - prev.z) * t,
        });
      }
      out.push(curr);
    } else if (prevDist >= -1e-5) {
      const t = prevDist / (prevDist - currDist);
      out.push({
        x: prev.x + (curr.x - prev.x) * t,
        y: prev.y + (curr.y - prev.y) * t,
        z: prev.z + (curr.z - prev.z) * t,
      });
    }
    prev = curr;
    prevDist = currDist;
  }
  return out;
}

function getBoxFaceVerts(box, faceAxisIdx, sign) {
  const axes = box._axes;
  const h = box.half;
  const hs = [h.x, h.y, h.z];
  const uIdx = (faceAxisIdx + 1) % 3;
  const vIdx = (faceAxisIdx + 2) % 3;
  const n = axes[faceAxisIdx];
  const u = axes[uIdx];
  const v = axes[vIdx];
  const cn = sign * hs[faceAxisIdx];
  const cu = hs[uIdx];
  const cv = hs[vIdx];

  const center = {
    x: box.pos.x + n.x * cn,
    y: box.pos.y + n.y * cn,
    z: box.pos.z + n.z * cn,
  };

  const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  return signs.map(([su, sv]) => ({
    x: center.x + u.x * (su * cu) + v.x * (sv * cv),
    y: center.y + u.y * (su * cu) + v.y * (sv * cv),
    z: center.z + u.z * (su * cu) + v.z * (sv * cv),
  }));
}

function closestPointsBetweenSegments(p1, d1, len1, p2, d2, len2) {
  // Segments centered at p1, p2 with unit directions d1, d2 and half-extents len1, len2
  const r = { x: p1.x - p2.x, y: p1.y - p2.y, z: p1.z - p2.z };
  const a = dot(d1, d1);
  const e = dot(d2, d2);
  const f = dot(d2, r);
  const b = dot(d1, d2);
  const c = dot(d1, r);
  const denom = a * e - b * b;
  let s = 0;
  let t = 0;
  if (denom > EPS) {
    s = clamp((b * f - c * e) / denom, -len1, len1);
  }
  t = (b * s + f) / e;
  if (t < -len2) {
    t = -len2;
    s = clamp((-b * len2 - c) / a, -len1, len1);
  } else if (t > len2) {
    t = len2;
    s = clamp((b * len2 - c) / a, -len1, len1);
  }
  const c1 = { x: p1.x + d1.x * s, y: p1.y + d1.y * s, z: p1.z + d1.z * s };
  const c2 = { x: p2.x + d2.x * t, y: p2.y + d2.y * t, z: p2.z + d2.z * t };
  return {
    x: 0.5 * (c1.x + c2.x),
    y: 0.5 * (c1.y + c2.y),
    z: 0.5 * (c1.z + c2.z),
  };
}

export class PhysicsWorld {
  constructor(opts = {}) {
    this.gravity = opts.gravity ?? 9.8; // downward magnitude (+9.8 = -9.8 on Y)
    this.bounce = opts.bounce ?? 0.45;  // global restitution 0..1
    this.friction = opts.friction ?? 0.5;
    this.timeScale = opts.timeScale ?? 1.0;
    this.paused = false;
    this.wind = opts.wind ?? 0.0;
    this.arenaWalls = opts.arenaWalls ?? true;
    this.bounds = { x: 10.5, z: 10.5, y: 24 };
    this.floorY = 0;

    this.bodies = [];
    this.ropes = [];
    this.cloths = [];
    this._nextId = 1;
    this._time = 0;
    this._grab = null;
    this.onImpact = opts.onImpact || null;
    this.tearFactor = opts.tearFactor ?? 3.0; // cloth tears when a link stretches past rest*tearFactor
    this._acc = 0;
    this._stepOnce = false;
  }

  clear() {
    this.bodies = [];
    this.ropes = [];
    this.cloths = [];
    this._grab = null;
  }

  addBox({
    x = 0, y = 3, z = 0,
    w = 1, h = 1, d = 1,
    mass = 1.2,
    color = '#3b82f6',
    pinned = false,
    quat = null,
    vel = null,
    angVel = null,
  } = {}) {
    const hx = w * 0.5, hy = h * 0.5, hz = d * 0.5;
    const invMass = pinned || mass <= 0 ? 0 : 1 / mass;
    const ix = invMass === 0 ? 0 : 3 / (mass * (hy * hy + hz * hz));
    const iy = invMass === 0 ? 0 : 3 / (mass * (hx * hx + hz * hz));
    const iz = invMass === 0 ? 0 : 3 / (mass * (hx * hx + hy * hy));
    const body = {
      id: this._nextId++,
      type: 'box',
      pos: { x, y, z },
      vel: vel ? { ...vel } : { x: 0, y: 0, z: 0 },
      quat: quat ? quatNormalize(quat) : { x: 0, y: 0, z: 0, w: 1 },
      angVel: angVel ? { ...angVel } : { x: 0, y: 0, z: 0 },
      half: { x: hx, y: hy, z: hz },
      size: { x: w, y: h, z: d },
      mass,
      invMass,
      invInertiaLocal: { x: ix, y: iy, z: iz },
      pinned,
      color,
      spawn: { x, y, z },
    };
    body._axes = quatToAxes(body.quat);
    body._invI = computeWorldInvInertia(body);
    this.bodies.push(body);
    return body;
  }

  addBall({
    x = 0, y = 4, z = 0,
    radius = 0.55,
    mass = 1.0,
    color = '#f97316',
    pinned = false,
    vel = null,
    angVel = null,
  } = {}) {
    const invMass = pinned || mass <= 0 ? 0 : 1 / mass;
    const invI = invMass === 0 ? 0 : 1 / (0.4 * mass * radius * radius);
    const body = {
      id: this._nextId++,
      type: 'sphere',
      pos: { x, y, z },
      vel: vel ? { ...vel } : { x: 0, y: 0, z: 0 },
      quat: { x: 0, y: 0, z: 0, w: 1 },
      angVel: angVel ? { ...angVel } : { x: 0, y: 0, z: 0 },
      radius,
      mass,
      invMass,
      invInertiaLocal: { x: invI, y: invI, z: invI },
      pinned,
      color,
      spawn: { x, y, z },
    };
    body._axes = quatToAxes(body.quat);
    body._invI = computeWorldInvInertia(body);
    this.bodies.push(body);
    return body;
  }

  wake(b) { b.asleep = false; b.sleepT = 0; }
  wakeAll() { for (const b of this.bodies) this.wake(b); }

  setBodyPinned(body, pinned) {
    if (!body) return;
    body.pinned = !!pinned;
    if (body.pinned) {
      body.invMass = 0;
      body.invInertiaLocal = { x: 0, y: 0, z: 0 };
      body.vel.x = body.vel.y = body.vel.z = 0;
      body.angVel.x = body.angVel.y = body.angVel.z = 0;
    } else {
      body.invMass = 1 / body.mass;
      if (body.type === 'sphere') {
        const invI = 1 / (0.4 * body.mass * body.radius * body.radius);
        body.invInertiaLocal = { x: invI, y: invI, z: invI };
      } else {
        const { x: hx, y: hy, z: hz } = body.half;
        body.invInertiaLocal = {
          x: 3 / (body.mass * (hy * hy + hz * hz)),
          y: 3 / (body.mass * (hx * hx + hz * hz)),
          z: 3 / (body.mass * (hx * hx + hy * hy)),
        };
      }
    }
    body._invI = computeWorldInvInertia(body);
  }

  resetBody(body) {
    if (body) this.wake(body);
    if (!body) return;
    body.pos = { ...body.spawn };
    body.vel = { x: 0, y: 0, z: 0 };
    body.angVel = { x: 0, y: 0, z: 0 };
    body.quat = { x: 0, y: 0, z: 0, w: 1 };
    body._axes = quatToAxes(body.quat);
    body._invI = computeWorldInvInertia(body);
  }

  removeBody(body) {
    this.wakeAll();
    const idx = this.bodies.indexOf(body);
    if (idx !== -1) this.bodies.splice(idx, 1);
  }

  addRope({
    x = 0, y = 6.2, z = 0,
    segments = 14,
    segLen = 0.34,
    radius = 0.1,
    color = '#64748b',
    bobColor = '#8b5cf6',
    withBob = true,
    pinEnd = false,
    spanX = 0,
  } = {}) {
    const nodes = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const px = x + (pinEnd ? (t - 0.5) * spanX : t * 0.15);
      const py = pinEnd ? y - Math.sin(t * Math.PI) * 0.45 : y - i * segLen;
      const pz = z;
      const isPinned = i === 0 || (pinEnd && i === segments);
      const isBob = withBob && !pinEnd && i === segments;
      nodes.push({
        pos: { x: px, y: py, z: pz },
        prev: { x: px, y: py, z: pz },
        pinned: isPinned,
        invMass: isPinned ? 0 : isBob ? 0.35 : 1.0,
        radius: isBob ? 0.32 : radius,
      });
    }
    const constraints = [];
    for (let i = 0; i < segments; i++) {
      const a = nodes[i].pos;
      const b = nodes[i + 1].pos;
      const rest = pinEnd ? Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) : segLen;
      constraints.push({ i, j: i + 1, rest });
    }
    const rope = {
      id: this._nextId++,
      type: 'rope',
      nodes,
      constraints,
      radius,
      color,
      bobColor,
      withBob: withBob && !pinEnd,
      pinEnd,
      spawn: { x, y, z, segments, segLen, spanX },
    };
    this.ropes.push(rope);
    return rope;
  }

  removeRope(rope) {
    const idx = this.ropes.indexOf(rope);
    if (idx !== -1) this.ropes.splice(idx, 1);
  }

  addCloth({
    x = -2.0, y = 6.2, z = -1.8,
    cols = 19,
    rows = 17,
    spacing = 0.22,
    color = '#0ea5e9',
    pinMode = 'corners', // 'corners' | 'top' | 'none'
  } = {}) {
    const nodes = [];
    const halfW = ((cols - 1) * spacing) * 0.5;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = x + c * spacing - halfW;
        const py = y - r * spacing;
        const pz = z + (r % 2 === 0 ? 0.01 : -0.01); // slight ripple break
        let pinned = false;
        if (r === 0) {
          if (pinMode === 'top') pinned = true;
          else if (pinMode === 'corners') {
            pinned = c === 0 || c === cols - 1 || c === Math.floor((cols - 1) / 2);
          }
        }
        nodes.push({
          pos: { x: px, y: py, z: pz },
          prev: { x: px, y: py, z: pz },
          pinned,
          invMass: pinned ? 0 : 1.0,
          radius: 0.08,
        });
      }
    }
    const constraints = [];
    const idx = (r, c) => r * cols + c;
    const ek = (u, v) => (u < v ? u * 65536 + v : v * 65536 + u);
    const alive = new Set();
    const addC = (u, v, stiffness, kind, dep) => {
      const pa = nodes[u].pos, pb = nodes[v].pos;
      const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y, pb.z - pa.z);
      constraints.push({ i: u, j: v, rest, stiffness, kind, dep: dep || null, key: ek(u, v) });
      if (kind === 's') alive.add(ek(u, v));
    };
    const cellDep = (r, c) => [ek(idx(r, c), idx(r, c + 1)), ek(idx(r + 1, c), idx(r + 1, c + 1)),
                               ek(idx(r, c), idx(r + 1, c)), ek(idx(r, c + 1), idx(r + 1, c + 1))];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (c + 1 < cols) addC(idx(r, c), idx(r, c + 1), 0.96, 's');
        if (r + 1 < rows) addC(idx(r, c), idx(r + 1, c), 0.96, 's');
        if (r + 1 < rows && c + 1 < cols) {
          const dep = cellDep(r, c);
          addC(idx(r, c), idx(r + 1, c + 1), 0.72, 'd', dep);
          addC(idx(r + 1, c), idx(r, c + 1), 0.72, 'd', dep);
        }
        if (c + 2 < cols) addC(idx(r, c), idx(r, c + 2), 0.35, 'b', [ek(idx(r, c), idx(r, c + 1)), ek(idx(r, c + 1), idx(r, c + 2))]);
        if (r + 2 < rows) addC(idx(r, c), idx(r + 2, c), 0.35, 'b', [ek(idx(r, c), idx(r + 1, c)), ek(idx(r + 1, c), idx(r + 2, c))]);
      }
    }
    // Triangle indices for every cell whose four edges are still intact (torn cells vanish).
    const buildIndex = () => {
      const out = [];
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          if (!cellDep(r, c).every(k => alive.has(k))) continue;
          const a0 = idx(r, c), b0 = idx(r, c + 1), c0 = idx(r + 1, c), d0 = idx(r + 1, c + 1);
          out.push(a0, b0, c0, b0, d0, c0);
        }
      }
      return out;
    };
    const cloth = {
      id: this._nextId++,
      type: 'cloth',
      cols,
      rows,
      spacing,
      nodes,
      constraints,
      color,
      pinMode,
      alive,
      buildIndex,
      version: 0,
      selfCollide: true,
      _torn: false,
    };
    this.cloths.push(cloth);
    return cloth;
  }

  removeCloth(cloth) {
    const idx = this.cloths.indexOf(cloth);
    if (idx !== -1) this.cloths.splice(idx, 1);
  }

  // Grab / Fling interaction
  startGrab(target, point) {
    if (!target) return;
    if (target.kind === 'body') {
      const b = target.body;
      this.wake(b);
      const localOffset = rotateVecByInvQuat(
        { x: point.x - b.pos.x, y: point.y - b.pos.y, z: point.z - b.pos.z },
        b.quat
      );
      this._grab = {
        kind: 'body',
        body: b,
        localOffset,
        target: { ...point },
        lastTarget: { ...point },
      };
    } else if (target.kind === 'node') {
      this._grab = {
        kind: 'node',
        node: target.node,
        wasPinned: target.node.pinned,
        target: { ...point },
        lastTarget: { ...point },
      };
    }
  }

  moveGrab(point) {
    if (!this._grab) return;
    this._grab.lastTarget = { ...this._grab.target };
    this._grab.target = { ...point };
  }

  endGrab() {
    this._grab = null;
  }

  step(rawDt) {
    let dt = Math.min(rawDt, 0.1);
    if (this.paused) {
      if (!this._stepOnce) return;
      this._stepOnce = false;
      dt = 1 / 60;
    }
    // Fixed-timestep accumulator: identical behaviour at 60/120/144 Hz.
    this._acc = Math.min(this._acc + dt * this.timeScale, 0.1);
    const H = (1 / 240) * Math.min(1, this.timeScale * 2);
    let n = 0;
    while (this._acc >= H && n < 16) { this._stepSub(H); this._acc -= H; n++; }
  }

  _stepSub(dt) {
    this._time += dt;
    const g = -this.gravity;

    // 1. Apply grab force & gravity to rigid bodies
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (b.invMass === 0 || b.asleep) continue;
      b.vel.y += g * dt;
      // Gentle air drag
      const linDamp = Math.pow(0.992, dt * 60);
      const angDamp = Math.pow(0.985, dt * 60);
      b.vel.x *= linDamp;
      b.vel.y *= linDamp;
      b.vel.z *= linDamp;
      b.angVel.x *= angDamp;
      b.angVel.y *= angDamp;
      b.angVel.z *= angDamp;
    }

    if (this._grab && this._grab.kind === 'body') {
      const b = this._grab.body;
      if (b.invMass > 0) {
        const worldAnchor = rotateVecByQuat(this._grab.localOffset, b.quat);
        const grabWorld = {
          x: b.pos.x + worldAnchor.x,
          y: b.pos.y + worldAnchor.y,
          z: b.pos.z + worldAnchor.z,
        };
        const dx = this._grab.target.x - grabWorld.x;
        const dy = this._grab.target.y - grabWorld.y;
        const dz = this._grab.target.z - grabWorld.z;
        const stiffness = 140;
        const damping = 18;
        const fx = dx * stiffness - b.vel.x * damping;
        const fy = dy * stiffness - b.vel.y * damping;
        const fz = dz * stiffness - b.vel.z * damping;
        b.vel.x += fx * b.invMass * dt;
        b.vel.y += fy * b.invMass * dt;
        b.vel.z += fz * b.invMass * dt;
        const torque = cross(worldAnchor, { x: fx * 0.35, y: fy * 0.35, z: fz * 0.35 });
        const dAng = mulMat3Vec(b._invI, torque);
        b.angVel.x += dAng.x * dt;
        b.angVel.y += dAng.y * dt;
        b.angVel.z += dAng.z * dt;
      } else {
        b.pos.x = this._grab.target.x;
        b.pos.y = Math.max(this.floorY + 0.25, this._grab.target.y);
        b.pos.z = this._grab.target.z;
      }
    }

    // Update axes & world inertia before collision detection
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      b._br = b.type === 'sphere' ? b.radius : Math.hypot(b.half.x, b.half.y, b.half.z);
      b._axes = quatToAxes(b.quat);
      b._invI = computeWorldInvInertia(b);
    }

    // 2. Gather all rigid-body contacts
    const contacts = [];
    this._collectWallContacts(contacts);
    const nBodies = this.bodies.length;
    const order = this.bodies.slice().sort((u, v) => (u.pos.x - u._br) - (v.pos.x - v._br));
    for (let i = 0; i < nBodies; i++) {
      const A = order[i];
      const maxX = A.pos.x + A._br;
      for (let j = i + 1; j < nBodies; j++) {
        const B = order[j];
        if (B.pos.x - B._br > maxX) break;
        const rs = A._br + B._br;
        if (Math.abs(A.pos.y - B.pos.y) > rs || Math.abs(A.pos.z - B.pos.z) > rs) continue;
        if (A.invMass === 0 && B.invMass === 0) continue;
        if (A.asleep && B.asleep) continue;
        if (A.asleep !== B.asleep) {
          const sl = A.asleep ? A : B, aw = A.asleep ? B : A;
          if (aw.invMass > 0 && lenSq(aw.vel) > 0.3) this.wake(sl);
        }
        this._collidePair(A, B, contacts);
      }
    }

    // 3. Sequential impulse solver (6 iterations)
    const iters = 12;
    for (let it = 0; it < iters; it++) {
      for (let c = 0; c < contacts.length; c++) {
        this._resolveContact(contacts[c], it === 0);
      }
    }

    // 4. Positional correction (Baumgarte-style projection to stop sinking)
    for (let c = 0; c < contacts.length; c++) {
      this._correctPosition(contacts[c]);
    }

    // 5. Integrate rigid body positions & orientations
    for (let i = 0; i < nBodies; i++) {
      const b = this.bodies[i];
      if (b.invMass === 0) continue;
      if (b.asleep) { b.vel.x = b.vel.y = b.vel.z = 0; b.angVel.x = b.angVel.y = b.angVel.z = 0; continue; }
      // Clamp extreme velocities for numerical safety
      const vSq = lenSq(b.vel);
      if (vSq > 3600) {
        const s = 60 / Math.sqrt(vSq);
        b.vel.x *= s; b.vel.y *= s; b.vel.z *= s;
      }
      const wSq = lenSq(b.angVel);
      if (wSq > 900) {
        const s = 30 / Math.sqrt(wSq);
        b.angVel.x *= s; b.angVel.y *= s; b.angVel.z *= s;
      }
      if (this.gravity > 0.5 && vSq < 0.0064 && lenSq(b.angVel) < 0.0064 && !(this._grab && this._grab.body === b)) {
        b.sleepT = (b.sleepT || 0) + dt;
        if (b.sleepT > 0.6) { b.asleep = true; continue; }
      } else b.sleepT = 0;
      b.pos.x += b.vel.x * dt;
      b.pos.y += b.vel.y * dt;
      b.pos.z += b.vel.z * dt;

      // Integrate quaternion: q += 0.5 * dt * (w_quat * q)
      const wx = b.angVel.x, wy = b.angVel.y, wz = b.angVel.z;
      const q = b.quat;
      const dq = {
        x: 0.5 * (wx * q.w + wy * q.z - wz * q.y),
        y: 0.5 * (wy * q.w + wz * q.x - wx * q.z),
        z: 0.5 * (wz * q.w + wx * q.y - wy * q.x),
        w: 0.5 * (-wx * q.x - wy * q.y - wz * q.z),
      };
      b.quat = quatNormalize({
        x: q.x + dq.x * dt,
        y: q.y + dq.y * dt,
        z: q.z + dq.z * dt,
        w: q.w + dq.w * dt,
      });
      b._axes = quatToAxes(b.quat);
    }

    // 6. Step Verlet Ropes & Cloths
    this._stepRopes(dt, g);
    this._stepCloths(dt, g);
  }

  _collectWallContacts(contacts) {
    const bx = this.bounds.x;
    const bz = this.bounds.z;
    const by = this.bounds.y;

    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (b.invMass === 0) continue;

      if (b.type === 'sphere') {
        const r = b.radius;
        if (b.pos.y - r < this.floorY) {
          contacts.push({
            A: null, B: b,
            n: { x: 0, y: 1, z: 0 },
            p: { x: b.pos.x, y: b.pos.y - r, z: b.pos.z },
            depth: this.floorY - (b.pos.y - r),
          });
        }
        if (this.arenaWalls) {
          if (b.pos.x - r < -bx) {
            contacts.push({ A: null, B: b, n: { x: 1, y: 0, z: 0 }, p: { x: b.pos.x - r, y: b.pos.y, z: b.pos.z }, depth: -bx - (b.pos.x - r) });
          } else if (b.pos.x + r > bx) {
            contacts.push({ A: null, B: b, n: { x: -1, y: 0, z: 0 }, p: { x: b.pos.x + r, y: b.pos.y, z: b.pos.z }, depth: (b.pos.x + r) - bx });
          }
          if (b.pos.z - r < -bz) {
            contacts.push({ A: null, B: b, n: { x: 0, y: 0, z: 1 }, p: { x: b.pos.x, y: b.pos.y, z: b.pos.z - r }, depth: -bz - (b.pos.z - r) });
          } else if (b.pos.z + r > bz) {
            contacts.push({ A: null, B: b, n: { x: 0, y: 0, z: -1 }, p: { x: b.pos.x, y: b.pos.y, z: b.pos.z + r }, depth: (b.pos.z + r) - bz });
          }
          if (b.pos.y + r > by) {
            contacts.push({ A: null, B: b, n: { x: 0, y: -1, z: 0 }, p: { x: b.pos.x, y: b.pos.y + r, z: b.pos.z }, depth: (b.pos.y + r) - by });
          }
        }
      } else if (b.type === 'box') {
        const [ax, ay, az] = b._axes;
        const { x: hx, y: hy, z: hz } = b.half;
        for (let sx = -1; sx <= 1; sx += 2) {
          for (let sy = -1; sy <= 1; sy += 2) {
            for (let sz = -1; sz <= 1; sz += 2) {
              const px = b.pos.x + ax.x * (sx * hx) + ay.x * (sy * hy) + az.x * (sz * hz);
              const py = b.pos.y + ax.y * (sx * hx) + ay.y * (sy * hy) + az.y * (sz * hz);
              const pz = b.pos.z + ax.z * (sx * hx) + ay.z * (sy * hy) + az.z * (sz * hz);
              if (py < this.floorY) {
                contacts.push({ A: null, B: b, n: { x: 0, y: 1, z: 0 }, p: { x: px, y: py, z: pz }, depth: this.floorY - py });
              }
              if (this.arenaWalls) {
                if (px < -bx) contacts.push({ A: null, B: b, n: { x: 1, y: 0, z: 0 }, p: { x: px, y: py, z: pz }, depth: -bx - px });
                else if (px > bx) contacts.push({ A: null, B: b, n: { x: -1, y: 0, z: 0 }, p: { x: px, y: py, z: pz }, depth: px - bx });
                if (pz < -bz) contacts.push({ A: null, B: b, n: { x: 0, y: 0, z: 1 }, p: { x: px, y: py, z: pz }, depth: -bz - pz });
                else if (pz > bz) contacts.push({ A: null, B: b, n: { x: 0, y: 0, z: -1 }, p: { x: px, y: py, z: pz }, depth: pz - bz });
                if (py > by) contacts.push({ A: null, B: b, n: { x: 0, y: -1, z: 0 }, p: { x: px, y: py, z: pz }, depth: py - by });
              }
            }
          }
        }
      }
    }
  }

  _collidePair(A, B, contacts) {
    if (A.type === 'sphere' && B.type === 'sphere') {
      const dx = B.pos.x - A.pos.x;
      const dy = B.pos.y - A.pos.y;
      const dz = B.pos.z - A.pos.z;
      const rSum = A.radius + B.radius;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq >= rSum * rSum) return;
      const d = Math.sqrt(dSq);
      const n = d > EPS ? { x: dx / d, y: dy / d, z: dz / d } : { x: 0, y: 1, z: 0 };
      const depth = rSum - d;
      const p = {
        x: A.pos.x + n.x * (A.radius - depth * 0.5),
        y: A.pos.y + n.y * (A.radius - depth * 0.5),
        z: A.pos.z + n.z * (A.radius - depth * 0.5),
      };
      contacts.push({ A, B, n, p, depth });
    } else if (A.type === 'sphere' && B.type === 'box') {
      this._collideSphereBox(A, B, contacts, false);
    } else if (A.type === 'box' && B.type === 'sphere') {
      this._collideSphereBox(B, A, contacts, true);
    } else if (A.type === 'box' && B.type === 'box') {
      this._collideBoxBox(A, B, contacts);
    }
  }

  _collideSphereBox(S, B, contacts, flip) {
    const rel = { x: S.pos.x - B.pos.x, y: S.pos.y - B.pos.y, z: S.pos.z - B.pos.z };
    const [bx, by, bz] = B._axes;
    const lx = dot(rel, bx);
    const ly = dot(rel, by);
    const lz = dot(rel, bz);
    const h = B.half;
    const cx = clamp(lx, -h.x, h.x);
    const cy = clamp(ly, -h.y, h.y);
    const cz = clamp(lz, -h.z, h.z);
    const dx = lx - cx, dy = ly - cy, dz = lz - cz;
    const dSq = dx * dx + dy * dy + dz * dz;
    if (dSq > S.radius * S.radius) return;

    let nLocal, depth;
    if (dSq > 1e-8) {
      const d = Math.sqrt(dSq);
      nLocal = { x: dx / d, y: dy / d, z: dz / d };
      depth = S.radius - d;
    } else {
      // Sphere center is inside box
      const px = h.x - Math.abs(lx);
      const py = h.y - Math.abs(ly);
      const pz = h.z - Math.abs(lz);
      if (px <= py && px <= pz) {
        nLocal = { x: lx >= 0 ? 1 : -1, y: 0, z: 0 };
        depth = S.radius + px;
      } else if (py <= pz) {
        nLocal = { x: 0, y: ly >= 0 ? 1 : -1, z: 0 };
        depth = S.radius + py;
      } else {
        nLocal = { x: 0, y: 0, z: lz >= 0 ? 1 : -1 };
        depth = S.radius + pz;
      }
    }

    // nLocal points from Box B toward Sphere S
    const nFromBToS = {
      x: bx.x * nLocal.x + by.x * nLocal.y + bz.x * nLocal.z,
      y: bx.y * nLocal.x + by.y * nLocal.y + bz.y * nLocal.z,
      z: bx.z * nLocal.x + by.z * nLocal.y + bz.z * nLocal.z,
    };
    const pWorld = {
      x: B.pos.x + bx.x * cx + by.x * cy + bz.x * cz,
      y: B.pos.y + bx.y * cx + by.y * cy + bz.y * cz,
      z: B.pos.z + bx.z * cx + by.z * cy + bz.z * cz,
    };
    if (flip) {
      // A = Box, B = Sphere -> n must point from A to B (Box -> Sphere)
      contacts.push({ A: B, B: S, n: nFromBToS, p: pWorld, depth });
    } else {
      // A = Sphere, B = Box -> n must point from A to B (Sphere -> Box)
      contacts.push({ A: S, B: B, n: { x: -nFromBToS.x, y: -nFromBToS.y, z: -nFromBToS.z }, p: pWorld, depth });
    }
  }

  _collideBoxBox(A, B, contacts) {
    const axesA = A._axes;
    const axesB = B._axes;
    const hA = [A.half.x, A.half.y, A.half.z];
    const hB = [B.half.x, B.half.y, B.half.z];
    const t = { x: B.pos.x - A.pos.x, y: B.pos.y - A.pos.y, z: B.pos.z - A.pos.z };

    // Precompute R[i][j] = dot(Ai, Bj) and absR
    const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const absR = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        R[i][j] = dot(axesA[i], axesB[j]);
        absR[i][j] = Math.abs(R[i][j]) + 1e-6;
      }
    }

    let minPen = Infinity;
    let bestCode = -1; // 0..2: A faces, 3..5: B faces, 6..14: edge-edge
    let bestNormal = null;

    // Helper for face axes
    const tA = [dot(t, axesA[0]), dot(t, axesA[1]), dot(t, axesA[2])];
    for (let i = 0; i < 3; i++) {
      const ra = hA[i];
      const rb = hB[0] * absR[i][0] + hB[1] * absR[i][1] + hB[2] * absR[i][2];
      const pen = ra + rb - Math.abs(tA[i]);
      if (pen < 0) return;
      if (pen < minPen) {
        minPen = pen;
        bestCode = i;
        const s = tA[i] < 0 ? -1 : 1;
        bestNormal = { x: axesA[i].x * s, y: axesA[i].y * s, z: axesA[i].z * s };
      }
    }

    const tB = [dot(t, axesB[0]), dot(t, axesB[1]), dot(t, axesB[2])];
    for (let j = 0; j < 3; j++) {
      const ra = hA[0] * absR[0][j] + hA[1] * absR[1][j] + hA[2] * absR[2][j];
      const rb = hB[j];
      const pen = ra + rb - Math.abs(tB[j]);
      if (pen < 0) return;
      // Slight bias (0.995) prefers face contacts over nearly-tied faces
      if (pen < minPen * 0.995) {
        minPen = pen;
        bestCode = 3 + j;
        const s = tB[j] < 0 ? -1 : 1;
        bestNormal = { x: axesB[j].x * s, y: axesB[j].y * s, z: axesB[j].z * s };
      }
    }

    // 9 edge-edge cross axes
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const axis = cross(axesA[i], axesB[j]);
        const l = Math.hypot(axis.x, axis.y, axis.z);
        if (l < 1e-3) continue;
        const n = { x: axis.x / l, y: axis.y / l, z: axis.z / l };
        const ra =
          hA[0] * Math.abs(dot(n, axesA[0])) +
          hA[1] * Math.abs(dot(n, axesA[1])) +
          hA[2] * Math.abs(dot(n, axesA[2]));
        const rb =
          hB[0] * Math.abs(dot(n, axesB[0])) +
          hB[1] * Math.abs(dot(n, axesB[1])) +
          hB[2] * Math.abs(dot(n, axesB[2]));
        const dist = dot(t, n);
        const pen = ra + rb - Math.abs(dist);
        if (pen < 0) return;
        // Prefer face contacts slightly (1.03 factor) to avoid jittery edge contacts on flat stacks
        if (pen * 1.03 < minPen) {
          minPen = pen;
          bestCode = 6 + i * 3 + j;
          const s = dist < 0 ? -1 : 1;
          bestNormal = { x: n.x * s, y: n.y * s, z: n.z * s };
        }
      }
    }

    if (bestCode >= 6) {
      // Edge-edge contact
      const i = Math.floor((bestCode - 6) / 3);
      const j = (bestCode - 6) % 3;
      const signA = [
        dot(bestNormal, axesA[0]) >= 0 ? 1 : -1,
        dot(bestNormal, axesA[1]) >= 0 ? 1 : -1,
        dot(bestNormal, axesA[2]) >= 0 ? 1 : -1,
      ];
      const signB = [
        dot(bestNormal, axesB[0]) >= 0 ? -1 : 1,
        dot(bestNormal, axesB[1]) >= 0 ? -1 : 1,
        dot(bestNormal, axesB[2]) >= 0 ? -1 : 1,
      ];
      signA[i] = 0;
      signB[j] = 0;
      const pA = {
        x: A.pos.x + axesA[0].x * signA[0] * hA[0] + axesA[1].x * signA[1] * hA[1] + axesA[2].x * signA[2] * hA[2],
        y: A.pos.y + axesA[0].y * signA[0] * hA[0] + axesA[1].y * signA[1] * hA[1] + axesA[2].y * signA[2] * hA[2],
        z: A.pos.z + axesA[0].z * signA[0] * hA[0] + axesA[1].z * signA[1] * hA[1] + axesA[2].z * signA[2] * hA[2],
      };
      const pB = {
        x: B.pos.x + axesB[0].x * signB[0] * hB[0] + axesB[1].x * signB[1] * hB[1] + axesB[2].x * signB[2] * hB[2],
        y: B.pos.y + axesB[0].y * signB[0] * hB[0] + axesB[1].y * signB[1] * hB[1] + axesB[2].y * signB[2] * hB[2],
        z: B.pos.z + axesB[0].z * signB[0] * hB[0] + axesB[1].z * signB[1] * hB[1] + axesB[2].z * signB[2] * hB[2],
      };
      const p = closestPointsBetweenSegments(pA, axesA[i], hA[i], pB, axesB[j], hB[j]);
      contacts.push({ A, B, n: bestNormal, p, depth: minPen });
      return;
    }

    // Face-to-face Sutherland-Hodgman clipping
    const refIsA = bestCode < 3;
    const refBox = refIsA ? A : B;
    const incBox = refIsA ? B : A;
    const refAxisIdx = refIsA ? bestCode : bestCode - 3;
    const refAxes = refBox._axes;
    const incAxes = incBox._axes;
    const refHalf = [refBox.half.x, refBox.half.y, refBox.half.z];

    // Outward normal of reference face pointing toward incident box
    const refNormal = refIsA
      ? bestNormal
      : { x: -bestNormal.x, y: -bestNormal.y, z: -bestNormal.z };
    const refSign = dot(refNormal, refAxes[refAxisIdx]) >= 0 ? 1 : -1;

    // Pick most anti-aligned face on incident box
    let incAxisIdx = 0;
    let incSign = 1;
    let minDot = Infinity;
    for (let k = 0; k < 3; k++) {
      const d = dot(refNormal, incAxes[k]);
      if (d < minDot) { minDot = d; incAxisIdx = k; incSign = 1; }
      if (-d < minDot) { minDot = -d; incAxisIdx = k; incSign = -1; }
    }

    let poly = getBoxFaceVerts(incBox, incAxisIdx, incSign);
    const uIdx = (refAxisIdx + 1) % 3;
    const vIdx = (refAxisIdx + 2) % 3;
    const uAxis = refAxes[uIdx];
    const vAxis = refAxes[vIdx];
    const uCenter = dot(refBox.pos, uAxis);
    const vCenter = dot(refBox.pos, vAxis);

    // Clip incident quad against the 4 side planes of reference face
    poly = clipPolygonAgainstPlane(poly, uAxis, uCenter - refHalf[uIdx]);
    poly = clipPolygonAgainstPlane(poly, { x: -uAxis.x, y: -uAxis.y, z: -uAxis.z }, -(uCenter + refHalf[uIdx]));
    poly = clipPolygonAgainstPlane(poly, vAxis, vCenter - refHalf[vIdx]);
    poly = clipPolygonAgainstPlane(poly, { x: -vAxis.x, y: -vAxis.y, z: -vAxis.z }, -(vCenter + refHalf[vIdx]));

    const refPlaneD = dot(refBox.pos, refNormal) + refHalf[refAxisIdx];
    let added = 0;
    for (let k = 0; k < poly.length; k++) {
      const pt = poly[k];
      const depth = refPlaneD - dot(pt, refNormal);
      if (depth >= -1e-4) {
        contacts.push({
          A,
          B,
          n: bestNormal,
          p: pt,
          depth: Math.max(0, depth),
        });
        added++;
      }
    }
    if (added === 0) {
      contacts.push({
        A,
        B,
        n: bestNormal,
        p: {
          x: 0.5 * (A.pos.x + B.pos.x),
          y: 0.5 * (A.pos.y + B.pos.y),
          z: 0.5 * (A.pos.z + B.pos.z),
        },
        depth: minPen,
      });
    }
  }

  _resolveContact(c, allowAudio) {
    const { A, B, n, p } = c;
    const invMA = A ? A.invMass : 0;
    const invMB = B ? B.invMass : 0;
    const invM = invMA + invMB;
    if (invM === 0) return;

    const rA = A ? { x: p.x - A.pos.x, y: p.y - A.pos.y, z: p.z - A.pos.z } : null;
    const rB = B ? { x: p.x - B.pos.x, y: p.y - B.pos.y, z: p.z - B.pos.z } : null;

    const velAt = (body, r) => {
      if (!body) return { x: 0, y: 0, z: 0 };
      const wXr = cross(body.angVel, r);
      return { x: body.vel.x + wXr.x, y: body.vel.y + wXr.y, z: body.vel.z + wXr.z };
    };

    const vA = velAt(A, rA);
    const vB = velAt(B, rB);
    const rv = { x: vB.x - vA.x, y: vB.y - vA.y, z: vB.z - vA.z };
    const vn = dot(rv, n);
    if (vn > 0) return;

    // Suppress micro-bounces so resting stacks settle cleanly
    const e = -vn < 0.75 ? 0 : this.bounce;

    const angFactor = (body, r, dir) => {
      if (!body || body.invMass === 0) return 0;
      const rxD = cross(r, dir);
      const invIrxd = mulMat3Vec(body._invI, rxD);
      return dot(cross(invIrxd, r), dir);
    };

    const kNormal = invM + angFactor(A, rA, n) + angFactor(B, rB, n);
    if (kNormal < EPS) return;

    const jn = (-(1 + e) * vn) / kNormal;
    if (jn <= 0) return;

    if (allowAudio && this.onImpact && -vn > 1.8) {
      this.onImpact(-vn, A, B);
    }

    const impN = { x: n.x * jn, y: n.y * jn, z: n.z * jn };
    this._applyImpulse(A, rA, { x: -impN.x, y: -impN.y, z: -impN.z });
    this._applyImpulse(B, rB, impN);

    // Tangential friction impulse
    const vA2 = velAt(A, rA);
    const vB2 = velAt(B, rB);
    const rv2 = { x: vB2.x - vA2.x, y: vB2.y - vA2.y, z: vB2.z - vA2.z };
    const vn2 = dot(rv2, n);
    const tang = { x: rv2.x - n.x * vn2, y: rv2.y - n.y * vn2, z: rv2.z - n.z * vn2 };
    const tLen = Math.hypot(tang.x, tang.y, tang.z);
    if (tLen > 1e-5) {
      const tDir = { x: tang.x / tLen, y: tang.y / tLen, z: tang.z / tLen };
      const kTang = invM + angFactor(A, rA, tDir) + angFactor(B, rB, tDir);
      if (kTang > EPS) {
        let jt = -dot(rv2, tDir) / kTang;
        const maxF = jn * this.friction;
        jt = clamp(jt, -maxF, maxF);
        const impT = { x: tDir.x * jt, y: tDir.y * jt, z: tDir.z * jt };
        this._applyImpulse(A, rA, { x: -impT.x, y: -impT.y, z: -impT.z });
        this._applyImpulse(B, rB, impT);
      }
    }
  }

  _applyImpulse(body, r, imp) {
    if (!body || body.invMass === 0) return;
    body.vel.x += imp.x * body.invMass;
    body.vel.y += imp.y * body.invMass;
    body.vel.z += imp.z * body.invMass;
    const torque = cross(r, imp);
    const dW = mulMat3Vec(body._invI, torque);
    body.angVel.x += dW.x;
    body.angVel.y += dW.y;
    body.angVel.z += dW.z;
  }

  _correctPosition(c) {
    const slop = 0.004;
    const percent = 0.45;
    const pen = Math.max(0, c.depth - slop);
    if (pen <= 0) return;
    const invMA = c.A ? c.A.invMass : 0;
    const invMB = c.B ? c.B.invMass : 0;
    const invM = invMA + invMB;
    if (invM === 0) return;
    const corr = (pen / invM) * percent;
    if (c.A && invMA > 0) {
      c.A.pos.x -= c.n.x * corr * invMA;
      c.A.pos.y -= c.n.y * corr * invMA;
      c.A.pos.z -= c.n.z * corr * invMA;
    }
    if (c.B && invMB > 0) {
      c.B.pos.x += c.n.x * corr * invMB;
      c.B.pos.y += c.n.y * corr * invMB;
      c.B.pos.z += c.n.z * corr * invMB;
    }
  }

  _stepRopes(dt, g) {
    const damp = Math.pow(0.992, dt * 60);
    const dt2 = dt * dt;
    for (let r = 0; r < this.ropes.length; r++) {
      const rope = this.ropes[r];
      const nodes = rope.nodes;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.pinned) continue;
        if (this._grab && this._grab.kind === 'node' && this._grab.node === n) {
          n.prev.x = n.pos.x;
          n.prev.y = n.pos.y;
          n.prev.z = n.pos.z;
          n.pos.x = this._grab.target.x;
          n.pos.y = Math.max(this.floorY + n.radius, this._grab.target.y);
          n.pos.z = this._grab.target.z;
          continue;
        }
        const vx = (n.pos.x - n.prev.x) * damp;
        const vy = (n.pos.y - n.prev.y) * damp;
        const vz = (n.pos.z - n.prev.z) * damp;
        n.prev.x = n.pos.x;
        n.prev.y = n.pos.y;
        n.prev.z = n.pos.z;
        const windF = this.wind ? Math.sin(this._time * 2.3 + i * 0.4) * this.wind * 1.4 : 0;
        n.pos.x += vx + windF * dt2;
        n.pos.y += vy + g * dt2;
        n.pos.z += vz;
      }

      // Distance constraints + rigid body collisions
      const iters = 10;
      for (let it = 0; it < iters; it++) {
        for (let k = 0; k < rope.constraints.length; k++) {
          const c = rope.constraints[k];
          const a = nodes[c.i];
          const b = nodes[c.j];
          const wSum = a.invMass + b.invMass;
          if (wSum === 0) continue;
          const dx = b.pos.x - a.pos.x;
          const dy = b.pos.y - a.pos.y;
          const dz = b.pos.z - a.pos.z;
          const dist = Math.hypot(dx, dy, dz);
          if (dist < EPS) continue;
          const diff = (dist - c.rest) / (dist * wSum);
          if (a.invMass > 0) {
            a.pos.x += dx * diff * a.invMass;
            a.pos.y += dy * diff * a.invMass;
            a.pos.z += dz * diff * a.invMass;
          }
          if (b.invMass > 0) {
            b.pos.x -= dx * diff * b.invMass;
            b.pos.y -= dy * diff * b.invMass;
            b.pos.z -= dz * diff * b.invMass;
          }
        }
        this._collideVerletNodes(nodes, dt, it === iters - 1);
      }
    }
  }

  _stepCloths(dt, g) {
    const damp = Math.pow(0.986, dt * 60);
    const dt2 = dt * dt;
    for (let cl = 0; cl < this.cloths.length; cl++) {
      const cloth = this.cloths[cl];
      const nodes = cloth.nodes;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.pinned) continue;
        if (this._grab && this._grab.kind === 'node' && this._grab.node === n) {
          n.prev.x = n.pos.x;
          n.prev.y = n.pos.y;
          n.prev.z = n.pos.z;
          n.pos.x = this._grab.target.x;
          n.pos.y = Math.max(this.floorY + n.radius, this._grab.target.y);
          n.pos.z = this._grab.target.z;
          continue;
        }
        const vx = (n.pos.x - n.prev.x) * damp;
        const vy = (n.pos.y - n.prev.y) * damp;
        const vz = (n.pos.z - n.prev.z) * damp;
        n.prev.x = n.pos.x;
        n.prev.y = n.pos.y;
        n.prev.z = n.pos.z;

        let wx = 0, wz = 0;
        if (this.wind > 0) {
          const wave = Math.sin(this._time * 3.1 + n.pos.x * 0.9 + n.pos.y * 0.7);
          wz = (this.wind * (1.8 + 0.9 * wave));
          wx = this.wind * 0.35 * Math.cos(this._time * 2.2 + n.pos.y);
        }
        n.pos.x += vx + wx * dt2;
        n.pos.y += vy + g * dt2;
        n.pos.z += vz + wz * dt2;
      }

      const iters = 6;
      for (let it = 0; it < iters; it++) {
        for (let k = 0; k < cloth.constraints.length; k++) {
          const c = cloth.constraints[k];
          if (c.dead) continue;
          const a = nodes[c.i];
          const b = nodes[c.j];
          const wSum = a.invMass + b.invMass;
          if (wSum === 0) continue;
          const dx = b.pos.x - a.pos.x;
          const dy = b.pos.y - a.pos.y;
          const dz = b.pos.z - a.pos.z;
          const dist = Math.hypot(dx, dy, dz);
          if (dist < EPS) continue;
          // Tear only under sustained, extreme stretch (a hard pull) — never from brief impacts.
          if (it === 0 && c.kind === 's') {
            if (dist > c.rest * this.tearFactor) {
              c.over = (c.over | 0) + 1;
              if (c.over > 20) { c.dead = true; cloth.alive.delete(c.key); cloth._torn = true; continue; }
            } else c.over = 0;
          }
          const diff = ((dist - c.rest) / (dist * wSum)) * c.stiffness;
          if (a.invMass > 0) {
            a.pos.x += dx * diff * a.invMass;
            a.pos.y += dy * diff * a.invMass;
            a.pos.z += dz * diff * a.invMass;
          }
          if (b.invMass > 0) {
            b.pos.x -= dx * diff * b.invMass;
            b.pos.y -= dy * diff * b.invMass;
            b.pos.z -= dz * diff * b.invMass;
          }
        }
        this._collideVerletNodes(nodes, dt, it === iters - 1);
      }
      if (cloth._torn) this._pruneCloth(cloth);
      if (cloth.selfCollide && ((this._sc = (this._sc | 0) + 1) % 2 === 0)) this._selfCollide(cloth);
    }
  }

  _pruneCloth(cloth) {
    cloth._torn = false;
    cloth.constraints = cloth.constraints.filter(c => !c.dead && (!c.dep || c.dep.every(k => cloth.alive.has(k))));
    cloth.version++;
  }

  // Cloth self-collision via spatial hash (skips nodes within 2 grid steps).
  _selfCollide(cloth) {
    const nodes = cloth.nodes, cols = cloth.cols, th = 0.17, cell = 0.2;
    const grid = new Map();
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i], p = n.pos;
      const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell), cz = Math.floor(p.z / cell);
      const ri = (i / cols) | 0, ci = i % cols;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const arr = grid.get(((cx + dx + 512) * 1024 + (cy + dy + 512)) * 1024 + (cz + dz + 512));
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const j = arr[k], m = nodes[j];
          if (Math.abs(ri - ((j / cols) | 0)) <= 2 && Math.abs(ci - (j % cols)) <= 2) continue;
          const ex = p.x - m.pos.x, ey = p.y - m.pos.y, ez = p.z - m.pos.z;
          const dSq = ex * ex + ey * ey + ez * ez;
          if (dSq >= th * th || dSq < 1e-10) continue;
          const d = Math.sqrt(dSq), push = (th - d) / d;
          const w = n.invMass + m.invMass;
          if (w === 0) continue;
          const fi = n.invMass / w, fj = m.invMass / w;
          n.pos.x += ex * push * fi; n.pos.y += ey * push * fi; n.pos.z += ez * push * fi;
          m.pos.x -= ex * push * fj; m.pos.y -= ey * push * fj; m.pos.z -= ez * push * fj;
        }
      }
      const key = ((cx + 512) * 1024 + (cy + 512)) * 1024 + (cz + 512);
      const bucket = grid.get(key);
      if (bucket) bucket.push(i); else grid.set(key, [i]);
    }
  }

  _collideVerletNodes(nodes, dt, transferMomentum) {
    const bx = this.bounds.x;
    const bz = this.bounds.z;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.pinned) continue;
      const r = n.radius;
      if (n.pos.y < this.floorY + r) {
        n.pos.y = this.floorY + r;
        // Floor friction
        n.prev.x += (n.pos.x - n.prev.x) * 0.25;
        n.prev.z += (n.pos.z - n.prev.z) * 0.25;
      }
      if (this.arenaWalls) {
        if (n.pos.x < -bx + r) n.pos.x = -bx + r;
        else if (n.pos.x > bx - r) n.pos.x = bx - r;
        if (n.pos.z < -bz + r) n.pos.z = -bz + r;
        else if (n.pos.z > bz - r) n.pos.z = bz - r;
      }

      // Collide against rigid spheres and boxes
      for (let j = 0; j < this.bodies.length; j++) {
        const b = this.bodies[j];
        if (b.type === 'sphere') {
          const dx = n.pos.x - b.pos.x;
          const dy = n.pos.y - b.pos.y;
          const dz = n.pos.z - b.pos.z;
          const minR = b.radius + r;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq < minR * minR) {
            const d = Math.sqrt(dSq);
            const nx = d > EPS ? dx / d : 0;
            const ny = d > EPS ? dy / d : 1;
            const nz = d > EPS ? dz / d : 0;
            const push = minR - d;
            n.pos.x += nx * push;
            n.pos.y += ny * push;
            n.pos.z += nz * push;
            if (transferMomentum && b.invMass > 0 && n.invMass > 0) {
              const nvx = (n.pos.x - n.prev.x) / Math.max(dt, 1e-4);
              const nvy = (n.pos.y - n.prev.y) / Math.max(dt, 1e-4);
              const nvz = (n.pos.z - n.prev.z) / Math.max(dt, 1e-4);
              const relVn = (nvx - b.vel.x) * nx + (nvy - b.vel.y) * ny + (nvz - b.vel.z) * nz;
              if (relVn < 0) {
                if (relVn < -0.3) this.wake(b);
                const k = 0.35 * b.invMass / (b.invMass + n.invMass);
                b.vel.x += nx * relVn * k;
                b.vel.y += ny * relVn * k;
                b.vel.z += nz * relVn * k;
              }
            }
          }
        } else if (b.type === 'box') {
          const rel = { x: n.pos.x - b.pos.x, y: n.pos.y - b.pos.y, z: n.pos.z - b.pos.z };
          const [ax, ay, az] = b._axes;
          const lx = dot(rel, ax);
          const ly = dot(rel, ay);
          const lz = dot(rel, az);
          const h = b.half;
          const cx = clamp(lx, -h.x, h.x);
          const cy = clamp(ly, -h.y, h.y);
          const cz = clamp(lz, -h.z, h.z);
          const dx = lx - cx, dy = ly - cy, dz = lz - cz;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq < r * r) {
            let nlx, nly, nlz, push;
            if (dSq > 1e-8) {
              const d = Math.sqrt(dSq);
              nlx = dx / d; nly = dy / d; nlz = dz / d;
              push = r - d;
            } else {
              const px = h.x - Math.abs(lx);
              const py = h.y - Math.abs(ly);
              const pz = h.z - Math.abs(lz);
              if (px <= py && px <= pz) { nlx = lx >= 0 ? 1 : -1; nly = 0; nlz = 0; push = r + px; }
              else if (py <= pz) { nlx = 0; nly = ly >= 0 ? 1 : -1; nlz = 0; push = r + py; }
              else { nlx = 0; nly = 0; nlz = lz >= 0 ? 1 : -1; push = r + pz; }
            }
            const wx = ax.x * nlx + ay.x * nly + az.x * nlz;
            const wy = ax.y * nlx + ay.y * nly + az.y * nlz;
            const wz = ax.z * nlx + ay.z * nly + az.z * nlz;
            n.pos.x += wx * push;
            n.pos.y += wy * push;
            n.pos.z += wz * push;
            if (transferMomentum && b.invMass > 0 && n.invMass > 0) {
              const nvx = (n.pos.x - n.prev.x) / Math.max(dt, 1e-4);
              const nvy = (n.pos.y - n.prev.y) / Math.max(dt, 1e-4);
              const nvz = (n.pos.z - n.prev.z) / Math.max(dt, 1e-4);
              const relVn = (nvx - b.vel.x) * wx + (nvy - b.vel.y) * wy + (nvz - b.vel.z) * wz;
              if (relVn < 0) {
                if (relVn < -0.3) this.wake(b);
                const k = 0.35 * b.invMass / (b.invMass + n.invMass);
                b.vel.x += wx * relVn * k;
                b.vel.y += wy * relVn * k;
                b.vel.z += wz * relVn * k;
              }
            }
          }
        }
      }
    }
  }
}
