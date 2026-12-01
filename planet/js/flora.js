/* Planet Generator — 30 procedural tree species + 20 plant species (low-poly, vertex-coloured) */
import * as THREE from '../vendor/three.bundle.js';
import { mulberry32 } from './util.js';

const PI = Math.PI;

class Builder {
  constructor() { this.parts = []; }

  add(geo, color, o = {}) {
    const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0], s = o.s || [1, 1, 1];
    const g = geo.index ? geo.toNonIndexed() : geo;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(p[0], p[1], p[2]),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], o.o || 'XYZ')),
      new THREE.Vector3(s[0], s[1], s[2])
    );
    g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    this.parts.push({ pos: g.attributes.position.array, nor: g.attributes.normal.array, col });
    return this;
  }

  cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 6, rx = 0, rz = 0) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1);
    g.translate(0, h / 2, 0);
    return this.add(g, color, { p: [x, y, z], r: [rx, 0, rz] });
  }

  cone(r, h, color, x = 0, y = 0, z = 0, seg = 7, rx = 0, rz = 0) {
    const g = new THREE.ConeGeometry(r, h, seg, 1);
    g.translate(0, h / 2, 0);
    return this.add(g, color, { p: [x, y, z], r: [rx, 0, rz] });
  }

  ball(r, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, detail = 1) {
    return this.add(new THREE.IcosahedronGeometry(r, detail), color, { p: [x, y, z], s: [sx, sy, sz] });
  }

  box(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(0, h / 2, 0);
    return this.add(g, color, { p: [x, y, z], r: [0, ry, 0] });
  }

  /** Flat pointed leaf / petal. tilt = angle from vertical, yaw = direction. */
  leaf(len, wid, color, x = 0, y = 0, z = 0, yaw = 0, tilt = 0.8) {
    const g = new THREE.ConeGeometry(wid, len, 4, 1);
    g.translate(0, len / 2, 0);
    return this.add(g, color, { p: [x, y, z], r: [0, yaw, tilt], s: [1, 1, 0.25], o: 'YZX' });
  }

  crystal(len, wid, color, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
    const g = new THREE.OctahedronGeometry(1, 0);
    g.translate(0, 1, 0);
    return this.add(g, color, { p: [x, y, z], r: [rx, 0, rz], s: [wid, len / 2, wid] });
  }

  heart(size, color, x = 0, y = 0, z = 0, ry = 0) {
    const s = new THREE.Shape();
    s.moveTo(0, -0.5);
    s.bezierCurveTo(-0.1, -0.35, -0.5, -0.15, -0.5, 0.15);
    s.bezierCurveTo(-0.5, 0.45, -0.15, 0.55, 0, 0.3);
    s.bezierCurveTo(0.15, 0.55, 0.5, 0.45, 0.5, 0.15);
    s.bezierCurveTo(0.5, -0.15, 0.1, -0.35, 0, -0.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 1, curveSegments: 4 });
    g.translate(0, 0, -0.11);
    return this.add(g, color, { p: [x, y, z], r: [0, ry, 0], s: [size, size, size] });
  }

  dome(r, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    const g = new THREE.SphereGeometry(r, 9, 4, 0, PI * 2, 0, PI / 2);
    return this.add(g, color, { p: [x, y, z], s: [sx, sy, sz] });
  }

  build() {
    let total = 0;
    for (const p of this.parts) total += p.pos.length;
    const pos = new Float32Array(total), nor = new Float32Array(total), col = new Float32Array(total);
    let o = 0;
    for (const p of this.parts) { pos.set(p.pos, o); nor.set(p.nor, o); col.set(p.col, o); o += p.pos.length; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }
}

const around = (n, fn, start = 0) => { for (let i = 0; i < n; i++) fn((i / n) * PI * 2 + start, i); };

const tree = (id, name, t, m, w, size, build, tags = []) => ({ id, name, kind: 'tree', t, m, w, size, build, tags });
const plant = (id, name, t, m, w, size, build, tags = []) => ({ id, name, kind: 'plant', t, m, w, size, build, tags });

/* ------------------------------------------------------------------ TREES (30) */
export const TREES = [
  tree('oak', 'Oak', [0.4, 0.8], [0.4, 0.9], 1.6, [0.05, 0.075], (b) => {
    b.cyl(0.06, 0.09, 0.5, 0x6b4a2f);
    b.ball(0.3, 0x3f8f3a, 0, 0.68, 0, 1, 0.85, 1);
    b.ball(0.2, 0x4aa043, 0.22, 0.52, 0.06);
    b.ball(0.2, 0x377f34, -0.2, 0.54, -0.1);
    b.ball(0.18, 0x4fae48, 0.02, 0.92, 0.05);
  }),
  tree('pine', 'Pine', [0.2, 0.6], [0.3, 0.8], 1.5, [0.05, 0.08], (b) => {
    b.cyl(0.04, 0.06, 0.3, 0x5c3d26);
    b.cone(0.34, 0.38, 0x1f6a3a, 0, 0.2, 0, 8);
    b.cone(0.28, 0.36, 0x25783f, 0, 0.42, 0, 8);
    b.cone(0.2, 0.34, 0x1f6a3a, 0, 0.64, 0, 8);
    b.cone(0.11, 0.3, 0x2a8346, 0, 0.84, 0, 8);
  }),
  tree('spruce', 'Spruce', [0.1, 0.45], [0.3, 0.9], 1.5, [0.05, 0.085], (b) => {
    b.cyl(0.035, 0.05, 0.25, 0x4d3422);
    [[0.26, 0.3, 0.12], [0.22, 0.3, 0.3], [0.18, 0.28, 0.48], [0.14, 0.26, 0.64], [0.1, 0.24, 0.8]].forEach(([r, h, y], i) => b.cone(r, h, i % 2 ? 0x2e6b55 : 0x25594a, 0, y, 0, 7));
  }),
  tree('birch', 'Birch', [0.25, 0.65], [0.4, 0.8], 1.1, [0.045, 0.07], (b) => {
    b.cyl(0.035, 0.05, 0.75, 0xeae6da);
    [[0.04, 0.2], [-0.04, 0.4], [0.04, 0.58]].forEach(([x, y]) => b.box(0.04, 0.025, 0.04, 0x2b2b2b, x * 0.7, y, 0.03 * Math.sign(x)));
    b.ball(0.22, 0x8cc05a, 0, 0.82, 0, 1, 1.15, 1);
    b.ball(0.15, 0x9ccf6a, 0.14, 0.62, 0.04);
    b.ball(0.14, 0x7db04c, -0.13, 0.66, -0.05);
  }),
  tree('willow', 'Weeping Willow', [0.4, 0.8], [0.7, 1], 0.9, [0.05, 0.075], (b) => {
    b.cyl(0.06, 0.09, 0.45, 0x5d4632);
    b.ball(0.34, 0x7fb069, 0, 0.62, 0, 1, 0.7, 1);
    around(11, (a) => b.cyl(0.014, 0.008, 0.4, 0x9fc27a, Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3, 3));
    around(6, (a) => b.cyl(0.012, 0.008, 0.28, 0xa9cf86, Math.cos(a + 0.3) * 0.17, 0.4, Math.sin(a + 0.3) * 0.17, 3));
  }),
  tree('palm', 'Palm', [0.65, 1], [0.3, 0.8], 1.3, [0.05, 0.08], (b) => {
    for (let k = 0; k < 6; k++) b.cyl(0.04 - 0.003 * k, 0.046 - 0.003 * k, 0.19, 0x9a7a4e, 0.008 * k * k, k * 0.17, 0, 6, 0, -Math.atan((0.016 * k) / 0.17));
    const tx = 0.288, ty = 1.02;
    around(8, (a, i) => b.leaf(0.55, 0.07, i % 2 ? 0x3f9a3f : 0x4daa48, tx, ty, 0, a, 1.1 + (i % 2) * 0.25));
    b.ball(0.05, 0x5a3d1e, tx + 0.03, ty - 0.03, 0.03, 1, 1, 1, 0);
    b.ball(0.05, 0x6a4a26, tx - 0.03, ty - 0.04, -0.03, 1, 1, 1, 0);
  }),
  tree('baobab', 'Baobab', [0.7, 1], [0.15, 0.5], 0.9, [0.045, 0.07], (b) => {
    b.cyl(0.15, 0.2, 0.6, 0x8a6f52, 0, 0, 0, 8);
    b.cyl(0.04, 0.06, 0.3, 0x8a6f52, 0.07, 0.55, 0, 5, 0, -0.7);
    b.cyl(0.04, 0.06, 0.3, 0x8a6f52, -0.07, 0.55, 0, 5, 0, 0.7);
    b.cyl(0.04, 0.06, 0.25, 0x8a6f52, 0, 0.58, 0.06, 5, 0.6, 0);
    b.ball(0.2, 0x5f9b3a, 0.28, 0.95, 0, 1, 0.55, 1);
    b.ball(0.2, 0x6aa842, -0.28, 0.95, 0, 1, 0.55, 1);
    b.ball(0.18, 0x5f9b3a, 0, 0.9, 0.22, 1, 0.55, 1);
  }),
  tree('acacia', 'Acacia', [0.65, 1], [0.15, 0.5], 1.3, [0.05, 0.075], (b) => {
    b.cyl(0.035, 0.06, 0.55, 0x7a5a3a, 0, 0, 0, 6, 0, -0.12);
    b.cyl(0.025, 0.035, 0.3, 0x7a5a3a, -0.07, 0.5, 0, 5, 0, 0.8);
    b.ball(0.5, 0x7fa63a, 0, 0.82, 0, 1, 0.2, 1);
    b.ball(0.3, 0x8db846, 0.18, 0.88, 0.1, 1, 0.22, 1);
  }),
  tree('cherry', 'Cherry Blossom', [0.4, 0.75], [0.45, 0.85], 1.3, [0.05, 0.075], (b) => {
    b.cyl(0.05, 0.08, 0.4, 0x5a3a2a);
    b.cyl(0.03, 0.04, 0.3, 0x5a3a2a, 0.04, 0.35, 0, 5, 0, -0.7);
    b.cyl(0.03, 0.04, 0.3, 0x5a3a2a, -0.04, 0.35, 0, 5, 0, 0.7);
    b.ball(0.3, 0xffb7c9, 0, 0.7, 0, 1, 0.85, 1);
    b.ball(0.22, 0xffa3bd, 0.27, 0.56, 0.05);
    b.ball(0.22, 0xffc9d6, -0.25, 0.6, -0.08);
    b.ball(0.18, 0xff9fba, 0, 0.98, 0.04);
    b.ball(0.12, 0xffd6e2, 0.1, 0.84, 0.25);
    around(8, (a) => b.ball(0.035, 0xffc2d4, Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34, 1, 0.25, 1, 0));
  }, ['sakura']),
  tree('love', 'Love Tree', [0.3, 0.9], [0.3, 0.9], 0.9, [0.05, 0.075], (b) => {
    b.cyl(0.05, 0.08, 0.5, 0x6b3f2e);
    b.cyl(0.025, 0.035, 0.22, 0x6b3f2e, 0.05, 0.4, 0, 5, 0, -0.5);
    b.cyl(0.025, 0.035, 0.22, 0x6b3f2e, -0.05, 0.4, 0, 5, 0, 0.5);
    b.heart(0.85, 0xff4d79, 0, 1.0, 0, 0);
    b.heart(0.85, 0xff6f95, 0, 1.0, 0, PI / 3);
    b.heart(0.85, 0xff3d6e, 0, 1.0, 0, -PI / 3);
    b.heart(0.2, 0xff9bb5, 0.3, 0.45, 0.12, 0.6);
    b.heart(0.16, 0xffb3c6, -0.3, 0.5, -0.1, -0.5);
    b.heart(0.14, 0xff8aa8, 0.1, 0.35, -0.3, 2);
  }, ['sakura', 'love']),
  tree('maple', 'Autumn Maple', [0.3, 0.65], [0.45, 0.85], 1.1, [0.05, 0.075], (b) => {
    b.cyl(0.055, 0.085, 0.45, 0x5b4030);
    b.ball(0.3, 0xd9531e, 0, 0.68, 0, 1, 0.9, 1);
    b.ball(0.2, 0xe8782a, 0.22, 0.52, 0.06);
    b.ball(0.2, 0xc23b1f, -0.2, 0.55, -0.1);
    b.ball(0.17, 0xf09a32, 0.02, 0.93, 0.05);
  }),
  tree('ginkgo', 'Golden Ginkgo', [0.4, 0.7], [0.35, 0.7], 0.9, [0.05, 0.075], (b) => {
    b.cyl(0.045, 0.065, 0.5, 0x6d5a45);
    b.ball(0.26, 0xf2c230, 0, 0.78, 0, 1, 1.35, 1);
    b.ball(0.16, 0xe6b422, 0.15, 0.55, 0.05);
    b.ball(0.15, 0xf7d052, -0.14, 0.6, -0.05);
  }),
  tree('cypress', 'Cypress', [0.5, 0.85], [0.2, 0.6], 1.0, [0.05, 0.08], (b) => {
    b.cyl(0.03, 0.04, 0.2, 0x5a4632);
    b.ball(0.16, 0x2f5d3a, 0, 0.58, 0, 1, 3.0, 1);
    b.ball(0.1, 0x3a6e46, 0.04, 0.9, 0, 1, 1.5, 1);
  }),
  tree('redwood', 'Giant Redwood', [0.35, 0.65], [0.65, 1], 0.7, [0.07, 0.11], (b) => {
    b.cyl(0.05, 0.1, 1.05, 0x7a4a35, 0, 0, 0, 7);
    b.cone(0.2, 0.3, 0x2f6b3a, 0, 0.6, 0, 7);
    b.cone(0.15, 0.28, 0x2a6234, 0, 0.8, 0, 7);
    b.cone(0.09, 0.26, 0x347540, 0, 0.98, 0, 7);
  }),
  tree('banyan', 'Banyan', [0.7, 1], [0.5, 0.9], 0.8, [0.05, 0.075], (b) => {
    b.cyl(0.07, 0.1, 0.55, 0x6a4f3a, 0, 0, 0, 7);
    b.ball(0.42, 0x2f7a35, 0, 0.72, 0, 1.4, 0.65, 1.4);
    b.ball(0.26, 0x3b8a40, 0.3, 0.66, 0.1, 1, 0.7, 1);
    around(5, (a) => b.cyl(0.018, 0.022, 0.55, 0x6a4f3a, Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4, 4));
  }),
  tree('mangrove', 'Mangrove', [0.6, 1], [0.75, 1], 0.8, [0.045, 0.065], (b) => {
    around(7, (a) => b.cyl(0.012, 0.02, 0.4, 0x5a4630, Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, 4, Math.sin(a) * 0.4, -Math.cos(a) * 0.4));
    b.cyl(0.05, 0.06, 0.3, 0x5a4630, 0, 0.3, 0);
    b.ball(0.28, 0x3d8a4a, 0, 0.78, 0, 1, 0.8, 1);
    b.ball(0.16, 0x4a9a58, 0.2, 0.68, 0.06);
  }),
  tree('saguaro', 'Saguaro Cactus', [0.7, 1], [0, 0.25], 1.2, [0.045, 0.07], (b) => {
    b.cyl(0.09, 0.09, 0.9, 0x4f8a4e, 0, 0, 0, 7);
    b.ball(0.09, 0x4f8a4e, 0, 0.9, 0, 1, 1, 1, 1);
    b.cyl(0.055, 0.055, 0.2, 0x4f8a4e, 0.07, 0.42, 0, 6, 0, -PI / 2);
    b.cyl(0.055, 0.055, 0.32, 0x4f8a4e, 0.27, 0.42, 0, 6);
    b.ball(0.055, 0x4f8a4e, 0.27, 0.74, 0, 1, 1, 1, 1);
    b.cyl(0.05, 0.05, 0.16, 0x4f8a4e, -0.07, 0.55, 0, 6, 0, PI / 2);
    b.cyl(0.05, 0.05, 0.24, 0x4f8a4e, -0.23, 0.55, 0, 6);
    b.ball(0.05, 0x4f8a4e, -0.23, 0.79, 0, 1, 1, 1, 1);
  }),
  tree('joshua', 'Joshua Tree', [0.55, 0.9], [0, 0.28], 1.0, [0.045, 0.07], (b) => {
    b.cyl(0.05, 0.07, 0.4, 0x8a7a56);
    const tuft = (x, y) => { around(6, (a) => b.leaf(0.2, 0.025, 0x7a9a45, x, y, 0, a, 1.0)); b.ball(0.05, 0x6e8b3d, x, y, 0, 1, 1, 1, 0); };
    b.cyl(0.035, 0.045, 0.4, 0x8a7a56, 0.03, 0.36, 0, 5, 0, -0.7); tuft(0.3, 0.7);
    b.cyl(0.035, 0.045, 0.4, 0x8a7a56, -0.03, 0.34, 0, 5, 0, 0.8); tuft(-0.3, 0.66);
    b.cyl(0.03, 0.04, 0.3, 0x8a7a56, 0, 0.38, 0.03, 5, 0.5, 0); tuft(0, 0.62 + 0.0);
  }),
  tree('dead', 'Dead Tree', [0, 1], [0, 0.3], 0.9, [0.045, 0.07], (b) => {
    const c = 0x6e6258;
    b.cyl(0.035, 0.07, 0.6, c, 0, 0, 0, 5);
    b.cyl(0.02, 0.035, 0.4, c, 0.02, 0.4, 0, 4, 0, -0.9);
    b.cyl(0.02, 0.03, 0.35, c, -0.02, 0.45, 0, 4, 0, 0.8);
    b.cyl(0.015, 0.025, 0.28, c, 0, 0.5, 0.02, 4, 0.8, 0);
    b.cyl(0.012, 0.018, 0.2, c, 0.26, 0.64, 0, 3, 0, 0.4);
    b.cyl(0.012, 0.018, 0.2, c, -0.22, 0.68, 0, 3, 0, -0.5);
    b.cyl(0.012, 0.018, 0.2, c, 0, 0.55, 0.22, 3, 0.5, 0);
  }),
  tree('snowpine', 'Snow Pine', [0, 0.28], [0.25, 1], 1.8, [0.05, 0.08], (b) => {
    b.cyl(0.04, 0.06, 0.3, 0x5c3d26);
    [[0.34, 0.38, 0.2], [0.28, 0.36, 0.42], [0.2, 0.34, 0.64], [0.11, 0.3, 0.84]].forEach(([r, h, y]) => {
      b.cone(r, h, 0x1d5d44, 0, y, 0, 8);
      b.cone(r * 0.82, h * 0.62, 0xf5fbff, 0, y + h * 0.38, 0, 8);
    });
  }),
  tree('crystal', 'Crystal Tree', [0.1, 1], [0.1, 1], 1.0, [0.045, 0.07], (b) => {
    b.cyl(0.04, 0.07, 0.35, 0x6a4a9a, 0, 0, 0, 5);
    b.crystal(0.55, 0.1, 0x6ae6ff, 0, 0.3, 0, 0, 0);
    b.crystal(0.45, 0.08, 0xa58bff, 0.05, 0.3, 0, 0, -0.7);
    b.crystal(0.45, 0.08, 0x8be6d8, -0.05, 0.3, 0, 0, 0.7);
    b.crystal(0.35, 0.07, 0xff9bf0, 0, 0.3, 0.05, 0.7, 0);
    b.crystal(0.35, 0.07, 0x6ae6ff, 0, 0.3, -0.05, -0.7, 0);
  }, ['alien']),
  tree('mushroom', 'Giant Mushroom', [0.3, 0.8], [0.7, 1], 1.0, [0.045, 0.075], (b) => {
    b.cyl(0.07, 0.1, 0.55, 0xf2e6d0, 0, 0, 0, 7);
    b.dome(0.42, 0xd8392f, 0, 0.5, 0, 1, 0.8, 1);
    b.cyl(0.4, 0.4, 0.03, 0xe9d9b8, 0, 0.5, 0, 9);
    [[0.15, 0.82, 0.12], [-0.18, 0.78, -0.05], [0.02, 0.9, -0.15], [0.25, 0.7, -0.14], [-0.06, 0.74, 0.28]].forEach(([x, y, z]) => b.ball(0.055, 0xffffff, x, y, z, 1, 0.6, 1, 0));
  }, ['alien']),
  tree('bamboo', 'Bamboo Grove', [0.55, 0.9], [0.55, 1], 1.0, [0.05, 0.08], (b) => {
    [[0, 0, 1], [0.12, 0.08, 0.85], [-0.1, 0.1, 0.95], [0.05, -0.12, 0.8], [-0.08, -0.08, 0.7]].forEach(([x, z, h], i) => {
      const c = i % 2 ? 0x7bb33a : 0x8cc346;
      b.cyl(0.018, 0.022, h, c, x, 0, z, 5);
      b.cyl(0.027, 0.027, 0.02, 0x4f7a22, x, h * 0.33, z, 5);
      b.cyl(0.027, 0.027, 0.02, 0x4f7a22, x, h * 0.66, z, 5);
      b.leaf(0.22, 0.03, 0x5fa032, x, h * 0.9, z, i, 1.0);
      b.leaf(0.2, 0.03, 0x6fb03a, x, h * 0.95, z, i + 2, 1.1);
    });
  }),
  tree('eucalyptus', 'Eucalyptus', [0.5, 0.85], [0.25, 0.6], 1.0, [0.05, 0.08], (b) => {
    b.cyl(0.03, 0.05, 0.85, 0xcdbfa8, 0, 0, 0, 5, 0, -0.05);
    b.ball(0.16, 0x6f9a86, -0.03, 0.9, 0, 1, 0.9, 1);
    b.ball(0.13, 0x7aa896, 0.13, 0.72, 0.03);
    b.ball(0.12, 0x648f7b, -0.13, 0.66, -0.04);
    b.ball(0.1, 0x7aa896, 0.02, 1.02, 0.05);
  }),
  tree('jacaranda', 'Jacaranda', [0.5, 0.85], [0.35, 0.7], 1.0, [0.05, 0.075], (b) => {
    b.cyl(0.05, 0.08, 0.45, 0x6b5340);
    b.ball(0.3, 0x9b6fd6, 0, 0.68, 0, 1, 0.85, 1);
    b.ball(0.2, 0xb48be8, 0.22, 0.52, 0.06);
    b.ball(0.2, 0x8a5cc8, -0.2, 0.55, -0.1);
    b.ball(0.17, 0xc3a0f0, 0.02, 0.93, 0.05);
  }),
  tree('rainforest', 'Rainforest Giant', [0.75, 1], [0.65, 1], 1.1, [0.06, 0.1], (b) => {
    b.cyl(0.05, 0.09, 0.85, 0x6d5238, 0, 0, 0, 6);
    around(3, (a) => b.box(0.015, 0.3, 0.14, 0x6d5238, Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08, -a));
    b.ball(0.5, 0x1f6f38, 0, 0.98, 0, 1.2, 0.34, 1.2);
    b.ball(0.3, 0x2a8044, 0.28, 0.92, 0.1, 1, 0.4, 1);
    b.ball(0.25, 0x18602f, -0.3, 0.9, -0.1, 1, 0.4, 1);
  }),
  tree('candy', 'Candy Tree', [0.2, 1], [0.2, 1], 1.0, [0.045, 0.07], (b) => {
    for (let i = 0; i < 4; i++) b.cyl(0.04, 0.04, 0.12, i % 2 ? 0xffffff : 0xff7ac8, 0, i * 0.12, 0, 6);
    b.ball(0.3, 0xff7ac8, 0, 0.8, 0, 1, 0.95, 1);
    b.ball(0.2, 0xffffff, 0.1, 0.98, 0.14, 1, 1, 1, 0);
    b.ball(0.16, 0x7affd0, -0.2, 0.75, 0.1, 1, 1, 1, 0);
    b.ball(0.14, 0xffe27a, 0.12, 0.68, -0.22, 1, 1, 1, 0);
  }, ['alien']),
  tree('ember', 'Ember Tree', [0.5, 1], [0, 0.5], 1.0, [0.045, 0.07], (b) => {
    b.cyl(0.04, 0.07, 0.5, 0x2a2020, 0, 0, 0, 5);
    b.cyl(0.025, 0.035, 0.3, 0x2a2020, 0.05, 0.38, 0, 4, 0, -0.7);
    b.cyl(0.025, 0.035, 0.3, 0x2a2020, -0.05, 0.38, 0, 4, 0, 0.7);
    b.ball(0.26, 0xff5a1f, 0, 0.78, 0, 1, 1.1, 1);
    b.ball(0.17, 0xffa31f, 0.22, 0.62, 0.04);
    b.ball(0.16, 0xd8321a, -0.2, 0.66, -0.04);
    b.cone(0.1, 0.25, 0xffd24a, 0, 0.98, 0, 5);
  }, ['alien']),
  tree('glow', 'Glow Tree', [0.1, 1], [0.3, 1], 1.0, [0.045, 0.07], (b) => {
    b.cyl(0.04, 0.07, 0.5, 0x1f3a4a, 0, 0, 0, 5);
    b.ball(0.28, 0x35e0ff, 0, 0.72, 0, 1, 0.9, 1);
    b.ball(0.18, 0x4a7bff, 0.22, 0.55, 0.05);
    b.ball(0.17, 0x7affc8, -0.2, 0.6, -0.06);
    around(6, (a, i) => b.ball(0.035, 0xe8ffff, Math.cos(a) * 0.3, 0.55 + (i % 3) * 0.18, Math.sin(a) * 0.3, 1, 1, 1, 0));
  }, ['alien']),
  tree('apple', 'Apple Tree', [0.4, 0.7], [0.45, 0.8], 1.0, [0.045, 0.07], (b) => {
    b.cyl(0.055, 0.085, 0.42, 0x6b4a2f);
    b.ball(0.3, 0x4f9a3a, 0, 0.64, 0, 1, 0.85, 1);
    b.ball(0.2, 0x5aa844, 0.2, 0.5, 0.06);
    b.ball(0.2, 0x448a33, -0.2, 0.52, -0.1);
    const R = mulberry32(7);
    for (let i = 0; i < 9; i++) {
      const a = R() * PI * 2, y = 0.45 + R() * 0.35;
      b.ball(0.04, 0xe33b3b, Math.cos(a) * 0.28, y, Math.sin(a) * 0.28, 1, 1, 1, 0);
    }
  }),
];

/* ------------------------------------------------------------------ PLANTS (20) */
export const PLANTS = [
  plant('grass', 'Grass Tuft', [0.2, 0.85], [0.25, 0.8], 3, [0.012, 0.022], (b) => {
    around(7, (a, i) => b.cone(0.035, 0.7 + (i % 3) * 0.12, i % 2 ? 0x5fb04a : 0x4a9a3a, Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06, 3, Math.sin(a) * 0.35, -Math.cos(a) * 0.35));
  }),
  plant('tallgrass', 'Tall Grass', [0.4, 1], [0.2, 0.6], 2, [0.014, 0.026], (b) => {
    around(9, (a, i) => {
      b.cone(0.025, 1 + (i % 3) * 0.12, i % 2 ? 0xb3b24a : 0x9ea03c, Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07, 3, Math.sin(a) * 0.3, -Math.cos(a) * 0.3);
    });
  }),
  plant('fern', 'Fern', [0.3, 0.8], [0.55, 1], 1.5, [0.014, 0.024], (b) => {
    around(9, (a, i) => b.leaf(0.8, 0.09, i % 2 ? 0x2f8a3c : 0x3d9a48, 0, 0, 0, a, 0.7 + (i % 3) * 0.12));
  }),
  plant('daisy', 'Daisy', [0.35, 0.75], [0.35, 0.75], 1.2, [0.014, 0.022], (b) => {
    b.cyl(0.012, 0.014, 0.6, 0x4a9a3a, 0, 0, 0, 4);
    b.leaf(0.25, 0.05, 0x4a9a3a, 0, 0.12, 0, 0.5, 0.9);
    around(9, (a) => b.leaf(0.18, 0.04, 0xffffff, 0, 0.62, 0, a, 1.45));
    b.ball(0.06, 0xffd23a, 0, 0.63, 0, 1, 0.6, 1, 0);
  }),
  plant('tulip', 'Tulip', [0.3, 0.65], [0.4, 0.8], 1.0, [0.014, 0.022], (b) => {
    b.cyl(0.014, 0.016, 0.55, 0x4a9a3a, 0, 0, 0, 4);
    b.leaf(0.45, 0.07, 0x3f8a35, 0.0, 0.02, 0, 0.3, 0.35);
    b.leaf(0.4, 0.07, 0x3f8a35, 0.0, 0.02, 0, 3.4, 0.35);
    b.ball(0.1, 0xe83a5a, 0, 0.66, 0, 0.8, 1.25, 0.8, 1);
    b.cone(0.05, 0.12, 0xf0607a, 0, 0.72, 0, 4);
  }),
  plant('sunflower', 'Sunflower', [0.5, 0.85], [0.3, 0.65], 0.9, [0.018, 0.03], (b) => {
    b.cyl(0.02, 0.025, 0.95, 0x4a8a35, 0, 0, 0, 5, 0, -0.06);
    b.leaf(0.35, 0.09, 0x3f8a35, 0, 0.3, 0, 1, 0.9);
    b.leaf(0.3, 0.08, 0x3f8a35, 0, 0.5, 0, 4, 0.9);
    around(12, (a) => b.leaf(0.28, 0.055, 0xffc928, -0.06, 0.98, 0, a, 1.3));
    b.cyl(0.14, 0.14, 0.05, 0x5a3a1c, -0.06, 0.98, 0, 9);
  }),
  plant('loveflower', 'Love Blossom', [0.3, 0.9], [0.3, 0.9], 0.8, [0.016, 0.026], (b) => {
    b.cyl(0.014, 0.016, 0.55, 0x3f8a35, 0, 0, 0, 4);
    b.leaf(0.3, 0.06, 0x3f8a35, 0, 0.08, 0, 0.4, 0.8);
    b.leaf(0.3, 0.06, 0x3f8a35, 0, 0.14, 0, 3.6, 0.8);
    b.heart(0.45, 0xff3d6e, 0, 0.82, 0, 0);
    b.heart(0.45, 0xff6f95, 0, 0.82, 0, PI / 2);
  }, ['sakura', 'love']),
  plant('lavender', 'Lavender', [0.45, 0.8], [0.15, 0.5], 1.2, [0.014, 0.024], (b) => {
    around(6, (a, i) => {
      const x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09;
      b.cyl(0.01, 0.012, 0.5, 0x6a9a4a, x, 0, z, 3, Math.sin(a) * 0.2, -Math.cos(a) * 0.2);
      b.cone(0.04, 0.3, i % 2 ? 0x8a63d2 : 0x9d78e0, x * 1.5, 0.5, z * 1.5, 5, Math.sin(a) * 0.2, -Math.cos(a) * 0.2);
    });
  }),
  plant('poppy', 'Poppy', [0.35, 0.75], [0.25, 0.6], 1.0, [0.014, 0.022], (b) => {
    b.cyl(0.012, 0.014, 0.6, 0x4a8a38, 0, 0, 0, 4);
    around(4, (a) => b.ball(0.09, 0xe0262e, Math.cos(a) * 0.07, 0.64, Math.sin(a) * 0.07, 1, 0.5, 1, 0));
    b.ball(0.04, 0x2a1a1a, 0, 0.66, 0, 1, 0.7, 1, 0);
  }),
  plant('bluebell', 'Bluebell', [0.25, 0.6], [0.5, 0.9], 1.0, [0.014, 0.022], (b) => {
    b.cyl(0.01, 0.014, 0.55, 0x4a8a38, 0, 0, 0, 4, 0, -0.15);
    [[0.12, 0.42, 0.06], [0.09, 0.52, -0.05], [0.05, 0.6, 0.04]].forEach(([x, y, z]) => {
      b.cone(0.06, 0.12, 0x5a7cf0, x, y, z, 5, PI, 0);
    });
    b.leaf(0.4, 0.05, 0x3f8a35, 0, 0, 0, 1, 0.6);
  }),
  plant('orchid', 'Orchid', [0.65, 1], [0.65, 1], 0.8, [0.014, 0.022], (b) => {
    b.leaf(0.35, 0.09, 0x2f7a40, 0, 0, 0, 0.5, 0.9);
    b.leaf(0.35, 0.09, 0x2f7a40, 0, 0, 0, 2.7, 0.9);
    b.cyl(0.01, 0.012, 0.6, 0x4a8a50, 0, 0, 0, 4, 0, -0.1);
    around(5, (a) => b.leaf(0.2, 0.055, 0xf7e6f3, 0.03, 0.62, 0, a, 1.1));
    b.ball(0.05, 0xc23b9a, 0.03, 0.66, 0, 1, 0.8, 1, 0);
  }),
  plant('mushroompatch', 'Mushroom Patch', [0.2, 0.7], [0.7, 1], 1.0, [0.012, 0.02], (b) => {
    [[0, 0, 0.5, 0xd8392f], [0.18, 0.1, 0.35, 0xe65a4a], [-0.14, 0.14, 0.28, 0xb87a4a]].forEach(([x, z, h, c]) => {
      b.cyl(0.04, 0.05, h, 0xf2e6d0, x, 0, z, 5);
      b.dome(0.14 * (h / 0.35 + 0.4), c, x, h, z, 1, 0.8, 1);
    });
  }, ['fungi']),
  plant('barrelcactus', 'Barrel Cactus', [0.65, 1], [0, 0.3], 1.0, [0.014, 0.024], (b) => {
    b.ball(0.3, 0x4f9a5a, 0, 0.3, 0, 1, 1.1, 1);
    b.ball(0.07, 0xff6aa0, 0, 0.64, 0, 1, 0.6, 1, 0);
    around(6, (a) => b.cone(0.012, 0.1, 0xf3e9b8, Math.cos(a) * 0.27, 0.3, Math.sin(a) * 0.27, 3, Math.sin(a) * 1.0, -Math.cos(a) * 1.0));
  }),
  plant('agave', 'Agave', [0.6, 1], [0.05, 0.35], 1.0, [0.016, 0.028], (b) => {
    around(10, (a, i) => b.leaf(0.75, 0.1, i % 2 ? 0x6aa38a : 0x5d9a80, 0, 0, 0, a, 0.5 + (i % 3) * 0.2));
    b.cyl(0.015, 0.02, 0.5, 0x8a9a5a, 0, 0.1, 0, 4);
  }),
  plant('berrybush', 'Berry Bush', [0.3, 0.7], [0.45, 0.85], 1.0, [0.016, 0.026], (b) => {
    b.ball(0.35, 0x2f7a3a, 0, 0.3, 0, 1, 0.8, 1);
    b.ball(0.22, 0x3b8a46, 0.2, 0.25, 0.08, 1, 0.8, 1);
    const R = mulberry32(11);
    for (let i = 0; i < 12; i++) {
      const a = R() * PI * 2, y = 0.18 + R() * 0.28;
      b.ball(0.04, i % 3 ? 0xc0243c : 0x4a4aa8, Math.cos(a) * 0.33, y, Math.sin(a) * 0.33, 1, 1, 1, 0);
    }
  }),
  plant('shrub', 'Shrub', [0.2, 0.8], [0.25, 0.7], 2, [0.016, 0.028], (b) => {
    b.ball(0.3, 0x3f8f3a, 0, 0.25, 0, 1, 0.8, 1);
    b.ball(0.2, 0x4aa043, 0.22, 0.2, 0.05, 1, 0.8, 1);
    b.ball(0.2, 0x377f34, -0.2, 0.2, -0.08, 1, 0.8, 1);
  }),
  plant('sakurashrub', 'Sakura Shrub', [0.4, 0.75], [0.45, 0.85], 1.0, [0.016, 0.028], (b) => {
    b.cyl(0.03, 0.04, 0.2, 0x5a3a2a);
    b.ball(0.28, 0xffb7c9, 0, 0.35, 0, 1, 0.85, 1);
    b.ball(0.18, 0xffa3bd, 0.2, 0.28, 0.05);
    b.ball(0.17, 0xffd1dc, -0.18, 0.3, -0.06);
  }, ['sakura']),
  plant('reed', 'Cattail Reeds', [0.3, 0.9], [0.75, 1], 1.0, [0.016, 0.026], (b) => {
    [[0, 0, 1], [0.08, 0.05, 0.85], [-0.07, 0.06, 0.9], [0.03, -0.09, 0.75]].forEach(([x, z, h]) => {
      b.cyl(0.01, 0.014, h, 0x7a9a4a, x, 0, z, 3);
      b.cyl(0.035, 0.035, 0.18, 0x6b4423, x, h * 0.78, z, 5);
      b.cone(0.01, 0.12, 0x7a9a4a, x, h * 0.78 + 0.18, z, 3);
    });
  }),
  plant('wheat', 'Wheat', [0.4, 0.8], [0.2, 0.5], 1.2, [0.014, 0.024], (b) => {
    around(8, (a, i) => {
      const x = Math.cos(a) * 0.07, z = Math.sin(a) * 0.07, h = 0.8 + (i % 3) * 0.1;
      b.cyl(0.008, 0.01, h, 0xd9b84a, x, 0, z, 3, Math.sin(a) * 0.15, -Math.cos(a) * 0.15);
      b.cone(0.03, 0.2, 0xeacb5a, x * 1.9, h - 0.05, z * 1.9, 4, Math.sin(a) * 0.15, -Math.cos(a) * 0.15);
    });
  }),
  plant('glowbloom', 'Glow Bloom', [0.1, 1], [0.3, 1], 1.0, [0.014, 0.024], (b) => {
    b.cyl(0.012, 0.016, 0.55, 0x2fa3a8, 0, 0, 0, 4);
    around(6, (a) => b.leaf(0.28, 0.07, 0xb06aff, 0, 0.5, 0, a, 0.9));
    b.ball(0.12, 0x7affff, 0, 0.62, 0, 1, 1, 1, 1);
    b.ball(0.04, 0xffffff, 0.04, 0.7, 0.03, 1, 1, 1, 0);
  }, ['alien']),
];

export const ALL_SPECIES = [...TREES, ...PLANTS];

const geoCache = new Map();
/** Returns (and caches) the merged geometry for a species. */
export function getSpeciesGeometry(sp) {
  let g = geoCache.get(sp.id);
  if (!g) {
    const b = new Builder();
    sp.build(b);
    g = b.build();
    g.computeBoundingSphere();
    geoCache.set(sp.id, g);
  }
  return g;
}
