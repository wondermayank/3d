/* Planet Generator — core engine (terrain, ocean, atmosphere, clouds, flora) */
import * as THREE from '../vendor/three.bundle.js';
import { OrbitControls } from '../vendor/three.bundle.js';
import { Noise3, hashString, mulberry32, clamp, lerp, smoothstep } from './util.js';
import { TREES, PLANTS, ALL_SPECIES, getSpeciesGeometry } from './flora.js';

/* ------------------------------------------------------------------ styles */
export const STYLES = {
  earth: {
    name: 'Earth',
    pal: { deep: 0x0b3a6b, shallow: 0x2f8fc4, water: 0x1f6fb8, sand: 0xe3d3a1, dry: 0xb9a35a, grass: 0x5fae45, forest: 0x2d7a3a, rock: 0x7d756c, snow: 0xf4f8ff, atmo: 0x6fb6ff, sky: 0x8fc7ff },
    bias: { t: 0, m: 0 }, base: 1, tagW: { alien: 0.12 },
  },
  sakura: {
    name: 'Sakura',
    pal: { deep: 0x3b2a7a, shallow: 0x8aa4ff, water: 0x6f8eff, sand: 0xf7e0d4, dry: 0xf0c7d2, grass: 0xb5df9a, forest: 0x86c07a, rock: 0x8f7a8a, snow: 0xfff6fa, atmo: 0xffa8d8, sky: 0xffc9e3 },
    bias: { t: 0.05, m: 0.1 }, base: 0.7, tagW: { sakura: 4, love: 2.2, alien: 0.05 },
  },
  desert: {
    name: 'Desert',
    pal: { deep: 0x0e4c68, shallow: 0x4ab8c4, water: 0x2a8aa8, sand: 0xf0d9a0, dry: 0xd69a4a, grass: 0xb8a055, forest: 0x7d8a3a, rock: 0x9a6a4a, snow: 0xfff1de, atmo: 0xffc27a, sky: 0xf6c88f },
    bias: { t: 0.25, m: -0.32 }, base: 1, tagW: { alien: 0.1 },
  },
  arctic: {
    name: 'Arctic',
    pal: { deep: 0x0a2a55, shallow: 0x4a86c8, water: 0x2c64b0, sand: 0xdfe8ef, dry: 0xb9c9d4, grass: 0x9fc2b0, forest: 0x5f8f86, rock: 0x7f8c99, snow: 0xffffff, atmo: 0x9fd8ff, sky: 0xc4e4ff },
    bias: { t: -0.3, m: 0.05 }, base: 1, tagW: { alien: 0.1 },
  },
  alien: {
    name: 'Alien',
    pal: { deep: 0x2a0f5e, shallow: 0x35e0c0, water: 0x1fb6d4, sand: 0xd9b8ff, dry: 0x8a4ed8, grass: 0x33d6a0, forest: 0x16907a, rock: 0x5a4a7a, snow: 0xf2e6ff, atmo: 0x8a6bff, sky: 0x6a4ac8 },
    bias: { t: 0.05, m: 0.1 }, base: 0.25, tagW: { alien: 6 },
  },
};

export const DEFAULTS = {
  seed: 'Aurora-Terra-2026',
  style: 'earth',
  sea: 60, // 0..100
  mountains: 100, // 0..200 (%)
  hue: 0, // -180..180
  atmosphere: 60, // 0..100
  clouds: 38, // 0..100
  trees: 50, // 0..100
  plants: 50, // 0..100
  speed: 20, // 0..100 auto-rotation
  species: 'all',
};

export const LIMITS = {
  sea: [0, 100], mountains: [0, 200], hue: [-180, 180], atmosphere: [0, 100], clouds: [0, 100], trees: [0, 100], plants: [0, 100], speed: [0, 100],
};

/* ------------------------------------------------------------------ palette */
function makePalette(styleId, hueDeg) {
  const st = STYLES[styleId] || STYLES.earth;
  const out = { colors: {}, arr: {} };
  for (const k in st.pal) {
    const c = new THREE.Color(st.pal[k]);
    if (hueDeg) c.offsetHSL(hueDeg / 360, 0, 0);
    out.colors[k] = c;
    out.arr[k] = [c.r, c.g, c.b];
  }
  return out;
}

/* ------------------------------------------------------------------ icosphere (indexed, shared vertices) */
function icosphere(n) {
  const t = (1 + Math.sqrt(5)) / 2;
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => {
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  });
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const map = new Map();
  const pos = [];
  const index = [];
  const grid = [];
  for (const f of F) {
    const [a, b, c] = f;
    for (let i = 0; i <= n; i++) {
      grid[i] = grid[i] || [];
      for (let j = 0; j <= n - i; j++) {
        const wa = n - i - j, wb = i, wc = j;
        const parts = [];
        if (wa) parts.push([a, wa]);
        if (wb) parts.push([b, wb]);
        if (wc) parts.push([c, wc]);
        parts.sort((p, q) => p[0] - q[0]);
        const key = parts.map((p) => p[0] + ':' + p[1]).join(',');
        let idx = map.get(key);
        if (idx === undefined) {
          const x = V[a][0] * wa + V[b][0] * wb + V[c][0] * wc;
          const y = V[a][1] * wa + V[b][1] * wb + V[c][1] * wc;
          const z = V[a][2] * wa + V[b][2] * wb + V[c][2] * wc;
          const l = Math.hypot(x, y, z);
          idx = pos.length / 3;
          pos.push(x / l, y / l, z / l);
          map.set(key, idx);
        }
        grid[i][j] = idx;
      }
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n - i; j++) {
        index.push(grid[i][j], grid[i + 1][j], grid[i][j + 1]);
        if (i + j < n - 1) index.push(grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]);
      }
    }
  }
  return { dirs: new Float32Array(pos), index: new Uint32Array(index) };
}

/* ------------------------------------------------------------------ terrain field */
export class TerrainField {
  constructor(seed) {
    this.n1 = new Noise3(seed);
    this.n2 = new Noise3((seed ^ 0x9e3779b9) >>> 0);
    this.n3 = new Noise3((seed ^ 0x85ebca6b) >>> 0);
    this.n4 = new Noise3((seed ^ 0xc2b2ae35) >>> 0);
  }

  /** raw noise values for a unit direction */
  sample(x, y, z, o) {
    const w = this.n4.noise(x * 1.3 + 11.7, y * 1.3, z * 1.3) * 0.22;
    o.c = this.n1.fbm(x * 1.15 + w, y * 1.15 + w * 0.6, z * 1.15 - w, 5, 2, 0.5) * 1.35;
    let r = 0, amp = 1, f = 2.4, sum = 0;
    for (let i = 0; i < 3; i++) {
      let v = 1 - Math.abs(this.n2.noise(x * f + 3.1, y * f, z * f));
      v *= v;
      r += v * amp;
      sum += amp;
      f *= 2.1;
      amp *= 0.5;
    }
    o.r = r / sum;
    o.m = clamp(this.n3.fbm(x * 1.6, y * 1.6, z * 1.6, 4, 2, 0.5) * 0.7 + 0.5, 0, 1);
    o.j = this.n4.fbm(x * 7 + 5, y * 7, z * 7, 2, 2, 0.5);
    return o;
  }
}

/** radial displacement from raw noise */
export function heightFrom(c, r, thr, mt) {
  const land = c - thr;
  if (land <= 0) return land * 0.06;
  const rm = Math.max(0, r - 0.32) / 0.68;
  const mask = smoothstep(0.03, 0.28, land);
  return land * 0.045 + Math.pow(rm, 1.25) * mt * 0.11 * mask;
}

const ALT_SCALE = 0.075;

function climate(y, d, m, land, j, bias, out) {
  out.temp = clamp(1 - Math.pow(Math.abs(y), 1.7) * 1.1 - Math.max(0, d) * 2.6 + j * 0.06 + bias.t, 0, 1);
  out.moist = clamp(m + (land < 0.12 ? 0.12 * (1 - land / 0.12) : 0) + bias.m, 0, 1);
}

const fitWin = (v, [a, b], margin = 0.15) => {
  if (v >= a && v <= b) return 1;
  const d = v < a ? a - v : v - b;
  return d >= margin ? 0 : 1 - d / margin;
};

/* ------------------------------------------------------------------ shaders */
const ATMO_VERT = `
varying vec3 vWorld;
void main(){
  vec4 w = modelMatrix * vec4(position,1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const ATMO_FRAG = `
uniform vec3 uColor;
uniform float uIntensity;
uniform vec3 uSun;
uniform float uInner;
uniform float uOuter;
varying vec3 vWorld;
void main(){
  vec3 ro = cameraPosition;
  vec3 rd = normalize(vWorld - ro);
  float t = dot(-ro, rd);
  vec3 closest = ro + rd * t;
  float dmin = length(closest);
  float g = 1.0 - smoothstep(uInner, uOuter, dmin);
  g = pow(g, 2.4);
  float lit = 0.3 + 0.7 * smoothstep(-0.35, 0.6, dot(normalize(closest + 1e-5), uSun));
  float a = g * uIntensity * lit;
  gl_FragColor = vec4(uColor * a, a);
}`;

/* ------------------------------------------------------------------ world */
export class World {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.low = !!opts.low;
    this.params = { ...DEFAULTS };
    this.frameCbs = [];
    this.dirty = { terrain: true, flora: true, clouds: true, look: true };
    this.walking = false;
    this._tmp = { c: 0, r: 0, m: 0, j: 0 };
    this._cl = { temp: 0, moist: 0 };

    let gl;
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.low, alpha: false, powerPreference: 'high-performance' });
    } catch (e) {
      const err = new Error('WebGL is not available');
      err.code = 'NO_WEBGL';
      throw err;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.low ? 1.5 : 2));
    this.renderer.setClearColor(0x05070f, 1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.02, 200);
    this.camera.position.set(0.4, 0.6, 3.6);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 7;
    this.controls.rotateSpeed = 0.7;
    this.controls.zoomSpeed = 0.8;
    this.controls.autoRotate = true;

    // lights
    this.sunDir = new THREE.Vector3(4, 2, 3).normalize();
    this.sun = new THREE.DirectionalLight(0xfff3df, 2.6);
    this.sun.position.copy(this.sunDir).multiplyScalar(10);
    this.scene.add(this.sun);
    this.ambient = new THREE.HemisphereLight(0xbfd8ff, 0x1a2036, 0.9);
    this.scene.add(this.ambient);

    this.planet = new THREE.Group();
    this.scene.add(this.planet);

    this._buildStars();
    this._buildStatic();

    this.reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.clock = new THREE.Clock();
    this._loop = this._loop.bind(this);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.contextLost = true; this.onContextLost && this.onContextLost(); });
    canvas.addEventListener('webglcontextrestored', () => { this.contextLost = false; this.onContextRestored && this.onContextRestored(); });
  }

  /* ---------- scene pieces */
  _buildStars() {
    const R = mulberry32(99);
    const n = 1600;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = R() * 2 - 1, a = R() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = 40 + R() * 40;
      p[i * 3] = Math.cos(a) * s * r; p[i * 3 + 1] = u * r; p[i * 3 + 2] = Math.sin(a) * s * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.75, fog: false, depthWrite: false }));
    this.scene.add(this.stars);
  }

  _buildStatic() {
    const n = this.low ? 48 : 80;
    const ico = icosphere(n);
    this.dirs = ico.dirs;
    this.vertCount = ico.dirs.length / 3;
    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(this.vertCount * 3), 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(new Float32Array(this.vertCount * 3), 3);
    this.colAttr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.posAttr);
    g.setAttribute('color', this.colAttr);
    g.setIndex(new THREE.BufferAttribute(ico.index, 1));
    this.terrainGeo = g;
    this.terrain = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
    this.terrain.frustumCulled = false;
    this.planet.add(this.terrain);

    this.baseC = new Float32Array(this.vertCount);
    this.baseR = new Float32Array(this.vertCount);
    this.baseM = new Float32Array(this.vertCount);
    this.baseJ = new Float32Array(this.vertCount);

    // ocean
    this.water = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, this.low ? 22 : 36),
      new THREE.MeshPhongMaterial({ color: 0x1f6fb8, transparent: true, opacity: 0.84, shininess: 90, specular: 0x6f8fb8, depthWrite: true })
    );
    this.planet.add(this.water);

    // atmosphere glow
    this.atmoMat = new THREE.ShaderMaterial({
      vertexShader: ATMO_VERT,
      fragmentShader: ATMO_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(0x6fb6ff) },
        uIntensity: { value: 1 },
        uSun: { value: this.sunDir.clone() },
        uInner: { value: 0.98 },
        uOuter: { value: 1.32 },
      },
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.atmo = new THREE.Mesh(new THREE.SphereGeometry(1.34, 56, 36), this.atmoMat);
    this.scene.add(this.atmo);

    // clouds
    this.cloudW = this.low ? 512 : 1024;
    this.cloudH = this.cloudW / 2;
    this.cloudData = new Uint8Array(this.cloudW * this.cloudH * 4);
    this.cloudNoise = new Float32Array(this.cloudW * this.cloudH);
    this.cloudTex = new THREE.DataTexture(this.cloudData, this.cloudW, this.cloudH, THREE.RGBAFormat);
    this.cloudTex.wrapS = THREE.RepeatWrapping;
    this.cloudTex.magFilter = THREE.LinearFilter;
    this.cloudTex.minFilter = THREE.LinearFilter;
    this.cloudTex.flipY = false;
    this.clouds = new THREE.Mesh(
      new THREE.SphereGeometry(1.13, 64, 40),
      new THREE.MeshStandardMaterial({ map: this.cloudTex, transparent: true, depthWrite: false, roughness: 1, metalness: 0, color: 0xffffff })
    );
    this.clouds.frustumCulled = false;
    this.scene.add(this.clouds);

    // flora materials
    const mat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: true });
    this.treeMat = mat();
    this.plantMat = mat();
    this.floraGroup = new THREE.Group();
    this.planet.add(this.floraGroup);
    this.meshes = new Map();
  }

  /* ---------- seed */
  setSeed(seedStr) {
    const seed = hashString(String(seedStr));
    this.seedHash = seed;
    this.field = new TerrainField(seed);
    const o = this._tmp, d = this.dirs;
    for (let i = 0; i < this.vertCount; i++) {
      this.field.sample(d[i * 3], d[i * 3 + 1], d[i * 3 + 2], o);
      this.baseC[i] = o.c; this.baseR[i] = o.r; this.baseM[i] = o.m; this.baseJ[i] = o.j;
    }
    // cloud noise (equirectangular)
    const W = this.cloudW, H = this.cloudH, cn = new Noise3((seed ^ 0x27d4eb2f) >>> 0);
    for (let py = 0; py < H; py++) {
      const lat = Math.PI * (0.5 - (py + 0.5) / H), cl = Math.cos(lat), sl = Math.sin(lat);
      for (let px = 0; px < W; px++) {
        const lon = ((px + 0.5) / W) * Math.PI * 2;
        const x = Math.cos(lon) * cl, z = Math.sin(lon) * cl, y = sl;
        const w = cn.noise(x * 1.6, y * 1.6, z * 1.6) * 0.35;
        this.cloudNoise[py * W + px] = cn.fbm(x * 2.2 + w, y * 2.6 + w, z * 2.2 - w, 4, 2.1, 0.52);
      }
    }
    // flora candidates
    this._makeCandidates(seed);
    this.dirty = { terrain: true, flora: true, clouds: true, look: true };
    this.refresh();
  }

  _makeCandidates(seed) {
    const mk = (N, salt) => {
      const R = mulberry32((seed ^ salt) >>> 0);
      const c = { N, dir: new Float32Array(N * 3), c: new Float32Array(N), r: new Float32Array(N), m: new Float32Array(N), j: new Float32Array(N), u: new Float32Array(N * 4) };
      const o = {};
      for (let i = 0; i < N; i++) {
        const u = R() * 2 - 1, a = R() * Math.PI * 2, s = Math.sqrt(1 - u * u);
        const x = Math.cos(a) * s, y = u, z = Math.sin(a) * s;
        c.dir[i * 3] = x; c.dir[i * 3 + 1] = y; c.dir[i * 3 + 2] = z;
        this.field.sample(x, y, z, o);
        c.c[i] = o.c; c.r[i] = o.r; c.m[i] = o.m; c.j[i] = o.j;
        c.u[i * 4] = R(); c.u[i * 4 + 1] = R(); c.u[i * 4 + 2] = R(); c.u[i * 4 + 3] = R();
      }
      return c;
    };
    this.treeCand = mk(this.low ? 5000 : 9000, 0x1234abcd);
    this.plantCand = mk(this.low ? 9000 : 16000, 0x7654fedc);
  }

  /* ---------- params */
  set(partial) {
    for (const k in partial) {
      if (!(k in this.params)) continue;
      let v = partial[k];
      if (LIMITS[k]) v = clamp(Number(v), LIMITS[k][0], LIMITS[k][1]);
      if (this.params[k] === v) continue;
      this.params[k] = v;
      if (k === 'sea' || k === 'mountains') { this.dirty.terrain = true; this.dirty.flora = true; }
      else if (k === 'hue' || k === 'style') { this.dirty.terrain = true; this.dirty.look = true; this.dirty.flora = true; }
      else if (k === 'clouds') this.dirty.clouds = true;
      else if (k === 'atmosphere') this.dirty.look = true;
      else if (k === 'trees' || k === 'plants' || k === 'species') this.dirty.flora = true;
    }
    this._queued || (this._queued = requestAnimationFrame(() => { this._queued = 0; this.refresh(); }));
  }

  get thr() { return -0.3 + (this.params.sea / 100) * 0.6; }
  get mt() { return this.params.mountains / 100; }
  get style() { return STYLES[this.params.style] || STYLES.earth; }

  refresh() {
    if (!this.field) return;
    const d = this.dirty;
    if (d.terrain || d.look) { this.palette = makePalette(this.params.style, this.params.hue); }
    if (d.terrain) this._applyTerrain();
    if (d.look) this._applyLook();
    if (d.clouds) this._applyClouds();
    if (d.flora) this._applyFlora();
    this.dirty = { terrain: false, flora: false, clouds: false, look: false };
    this.onRefresh && this.onRefresh();
  }

  _applyTerrain() {
    const thr = this.thr, mt = this.mt, bias = this.style.bias, P = this.palette.arr;
    const pos = this.posAttr.array, col = this.colAttr.array, dirs = this.dirs;
    const { baseC, baseR, baseM, baseJ } = this;
    const cl = this._cl;
    let landCount = 0;
    for (let i = 0; i < this.vertCount; i++) {
      const c = baseC[i], r = baseR[i], m = baseM[i], j = baseJ[i];
      const x = dirs[i * 3], y = dirs[i * 3 + 1], z = dirs[i * 3 + 2];
      const land = c - thr;
      const d = heightFrom(c, r, thr, mt);
      const rad = 1 + d;
      pos[i * 3] = x * rad; pos[i * 3 + 1] = y * rad; pos[i * 3 + 2] = z * rad;

      let R, G, B;
      if (land <= 0) {
        const dep = smoothstep(0, 0.7, clamp(-land / 0.45, 0, 1));
        R = lerp(P.shallow[0], P.deep[0], dep); G = lerp(P.shallow[1], P.deep[1], dep); B = lerp(P.shallow[2], P.deep[2], dep);
        const sh = smoothstep(-0.04, 0, land);
        R = lerp(R, P.sand[0], sh); G = lerp(G, P.sand[1], sh); B = lerp(B, P.sand[2], sh);
      } else {
        landCount++;
        climate(y, d, m, land, j, bias, cl);
        const temp = cl.temp, moist = cl.moist, hN = d / ALT_SCALE;
        // vegetation
        const g1 = smoothstep(0.22, 0.55, moist);
        let vr = lerp(P.dry[0], P.grass[0], g1), vg = lerp(P.dry[1], P.grass[1], g1), vb = lerp(P.dry[2], P.grass[2], g1);
        const f1 = smoothstep(0.55, 0.85, moist) * smoothstep(0.25, 0.5, temp);
        vr = lerp(vr, P.forest[0], f1); vg = lerp(vg, P.forest[1], f1); vb = lerp(vb, P.forest[2], f1);
        const dz = (1 - smoothstep(0.1, 0.3, moist)) * smoothstep(0.45, 0.7, temp) * 0.75;
        vr = lerp(vr, P.sand[0], dz); vg = lerp(vg, P.sand[1], dz); vb = lerp(vb, P.sand[2], dz);
        // beach
        const shore = 1 - smoothstep(0.012, 0.045, land + j * 0.012);
        vr = lerp(vr, P.sand[0], shore); vg = lerp(vg, P.sand[1], shore); vb = lerp(vb, P.sand[2], shore);
        // rock
        const rk = smoothstep(0.38, 0.72, hN + j * 0.1);
        vr = lerp(vr, P.rock[0], rk); vg = lerp(vg, P.rock[1], rk); vb = lerp(vb, P.rock[2], rk);
        // snow
        const sn = Math.max(smoothstep(0.32, 0.16, temp), smoothstep(0.8, 1.0, hN + j * 0.06));
        vr = lerp(vr, P.snow[0], sn); vg = lerp(vg, P.snow[1], sn); vb = lerp(vb, P.snow[2], sn);
        const k = 1 + j * 0.14;
        R = vr * k; G = vg * k; B = vb * k;
      }
      col[i * 3] = R; col[i * 3 + 1] = G; col[i * 3 + 2] = B;
    }
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.terrainGeo.computeVertexNormals();
    this.landFraction = landCount / this.vertCount;
  }

  _applyLook() {
    const P = this.palette.colors;
    this.water.material.color.copy(P.water);
    this.atmoMat.uniforms.uColor.value.copy(P.atmo);
    this.atmoMat.uniforms.uIntensity.value = (this.params.atmosphere / 100) * 1.9;
    this.atmo.visible = this.params.atmosphere > 0 && !this.walking;
    this.clouds.material.color.set(0xffffff).lerp(P.atmo, 0.12);
    this.skyColor = P.sky.clone();
    this.ambient.color.copy(P.sky).lerp(new THREE.Color(0xffffff), 0.55);
    if (this.walking) this._applyWalkSky();
  }

  _applyClouds() {
    const cover = this.params.clouds / 100;
    const W = this.cloudW, H = this.cloudH, data = this.cloudData, noise = this.cloudNoise;
    const thr = lerp(0.5, -0.12, cover);
    const on = cover > 0.001;
    for (let i = 0; i < W * H; i++) {
      const a = on ? smoothstep(thr, thr + 0.28, noise[i]) : 0;
      data[i * 4] = 255; data[i * 4 + 1] = 255; data[i * 4 + 2] = 255; data[i * 4 + 3] = Math.round(a * 235);
    }
    this.cloudTex.needsUpdate = true;
    this.clouds.visible = on && !this.walking;
  }

  /* ---------- flora */
  _ensureMesh(sp, count) {
    let mesh = this.meshes.get(sp.id);
    if (mesh && mesh.instanceMatrix.count >= count) return mesh;
    if (mesh) { this.floraGroup.remove(mesh); mesh.dispose(); }
    const cap = Math.max(32, Math.ceil(count * 1.4));
    mesh = new THREE.InstancedMesh(getSpeciesGeometry(sp), sp.kind === 'tree' ? this.treeMat : this.plantMat, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.name = sp.id;
    this.floraGroup.add(mesh);
    this.meshes.set(sp.id, mesh);
    return mesh;
  }

  _applyFlora() {
    const thr = this.thr, mt = this.mt, bias = this.style.bias, style = this.style;
    const focus = this.params.species;
    const stats = { trees: 0, plants: 0, treeSpecies: 0, plantSpecies: 0, perSpecies: {} };
    const cl = this._cl;
    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    const qa = new THREE.Quaternion(), qy = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), m4 = new THREE.Matrix4(), col = new THREE.Color();

    const styleMult = (sp) => {
      let best = null;
      for (const t of sp.tags) if (style.tagW[t] !== undefined) best = best === null ? style.tagW[t] : Math.max(best, style.tagW[t]);
      return best === null ? style.base : best;
    };

    const run = (kind, cand, list, densPct) => {
      const N = cand.N;
      const dens = (densPct / 100) * 1.9;
      const focusSp = focus !== 'all' ? list.find((s) => s.id === focus) : null;
      const sel = new Int16Array(N).fill(-1);
      const dd = new Float32Array(N);
      const counts = new Int32Array(list.length);
      const w = new Float32Array(list.length);
      const mults = list.map(styleMult);
      for (let i = 0; i < N; i++) {
        const c = cand.c[i];
        const land = c - thr;
        if (land < 0.02) continue;
        const r = cand.r[i];
        const rm = Math.max(0, r - 0.32) / 0.68;
        const d = heightFrom(c, r, thr, mt);
        const hN = d / ALT_SCALE;
        if (hN > (kind === 'tree' ? 0.6 : 0.76)) continue;
        if (kind === 'tree' && rm > 0.5) continue;
        const y = cand.dir[i * 3 + 1];
        climate(y, d, cand.m[i], land, cand.j[i], bias, cl);
        const temp = cl.temp, moist = cl.moist;
        let fert = focusSp ? 1 : (kind === 'tree' ? 0.25 + 0.75 * moist : 0.35 + 0.65 * moist);
        fert *= smoothstep(0.04, 0.22, temp);
        if (cand.u[i * 4] > dens * fert) continue;
        let pick = -1;
        if (focusSp) pick = list.indexOf(focusSp);
        else {
          let total = 0;
          for (let s = 0; s < list.length; s++) {
            const sp = list[s];
            const f = fitWin(temp, sp.t) * fitWin(moist, sp.m) * sp.w * mults[s];
            w[s] = f; total += f;
          }
          if (total < 0.03) continue;
          let t = cand.u[i * 4 + 1] * total;
          for (let s = 0; s < list.length; s++) { t -= w[s]; if (t <= 0) { pick = s; break; } }
          if (pick < 0) pick = list.length - 1;
        }
        sel[i] = pick; dd[i] = d; counts[pick]++;
      }
      // write instances
      const cursor = new Int32Array(list.length);
      const meshesNow = list.map((sp, s) => (counts[s] > 0 ? this._ensureMesh(sp, counts[s]) : this.meshes.get(sp.id)));
      for (let i = 0; i < N; i++) {
        const s = sel[i];
        if (s < 0) continue;
        const sp = list[s];
        const mesh = meshesNow[s];
        const k = cursor[s]++;
        dir.set(cand.dir[i * 3], cand.dir[i * 3 + 1], cand.dir[i * 3 + 2]);
        qa.setFromUnitVectors(up, dir);
        qy.setFromAxisAngle(up, cand.u[i * 4 + 3] * Math.PI * 2);
        qa.multiply(qy);
        const size = lerp(sp.size[0], sp.size[1], cand.u[i * 4 + 2]);
        const rad = 1 + dd[i] - size * 0.05;
        pos.copy(dir).multiplyScalar(rad);
        scl.setScalar(size);
        m4.compose(pos, qa, scl);
        mesh.setMatrixAt(k, m4);
        const v = 0.82 + cand.u[i * 4 + 1] * 0.3;
        col.setRGB(v, v, v);
        mesh.setColorAt(k, col);
      }
      list.forEach((sp, s) => {
        const mesh = this.meshes.get(sp.id);
        if (!mesh) return;
        mesh.count = counts[s];
        mesh.visible = counts[s] > 0;
        if (counts[s] > 0) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor.needsUpdate = true;
          stats.perSpecies[sp.id] = counts[s];
        }
      });
      const total = counts.reduce((a, b) => a + b, 0);
      const present = counts.filter((c) => c > 0).length;
      if (kind === 'tree') { stats.trees = total; stats.treeSpecies = present; } else { stats.plants = total; stats.plantSpecies = present; }
    };

    run('tree', this.treeCand, TREES, this.params.trees);
    run('plant', this.plantCand, PLANTS, this.params.plants);
    this.floraStats = stats;
  }

  /* ---------- queries (used by walk mode) */
  heightAt(x, y, z) {
    this.field.sample(x, y, z, this._tmp);
    return heightFrom(this._tmp.c, this._tmp.r, this.thr, this.mt);
  }

  findSpawn(startDir) {
    const p = new THREE.Vector3();
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    const s = startDir.clone().normalize();
    a.set(0, 1, 0); if (Math.abs(s.y) > 0.9) a.set(1, 0, 0);
    a.cross(s).normalize(); b.crossVectors(s, a);
    for (let k = 0; k < 900; k++) {
      const ang = k * 2.399963, rad = Math.sqrt(k / 900) * Math.PI * 0.95;
      p.copy(s).multiplyScalar(Math.cos(rad)).addScaledVector(a, Math.sin(rad) * Math.cos(ang)).addScaledVector(b, Math.sin(rad) * Math.sin(ang)).normalize();
      const d = this.heightAt(p.x, p.y, p.z);
      if (d > 0.004 && d < 0.05 && Math.abs(p.y) < 0.85) return p.clone();
    }
    return null;
  }

  /* ---------- walk visuals */
  _applyWalkSky() {
    const sky = this.skyColor || new THREE.Color(0x8fc7ff);
    this.renderer.setClearColor(sky, 1);
    this.scene.fog = new THREE.FogExp2(sky.clone(), 2.7);
  }

  setWalking(on) {
    this.walking = on;
    this.stars.visible = !on;
    this.atmo.visible = !on && this.params.atmosphere > 0;
    this.clouds.visible = !on && this.params.clouds > 0;
    this.ambient.intensity = on ? 1.9 : 0.9;
    if (on) {
      this._applyWalkSky();
      this.camera.near = 0.0008;
      this.camera.far = 20;
      this.controls.enabled = false;
    } else {
      this.scene.fog = null;
      this.renderer.setClearColor(0x05070f, 1);
      this.camera.near = 0.02;
      this.camera.far = 200;
      this.controls.enabled = true;
      this.sun.position.copy(this.sunDir).multiplyScalar(10);
    }
    this.camera.updateProjectionMatrix();
  }

  /* ---------- loop */
  resize(w, h) {
    if (w < 2 || h < 2) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const a = w / h;
    this.homeDist = a >= 1 ? 3.4 : Math.min(6.6, 3.4 / Math.pow(a, 0.95));
    if (!this._framed && !this.walking) { this.camera.position.setLength(this.homeDist); this._framed = true; }
  }

  onFrame(cb) { this.frameCbs.push(cb); }

  start() {
    if (this._running) return;
    this._running = true;
    this.clock.start();
    requestAnimationFrame(this._loop);
  }

  _loop() {
    if (!this._running) return;
    requestAnimationFrame(this._loop);
    if (this.contextLost) return;
    const dt = Math.min(this.clock.getDelta(), 0.1);
    if (!this.walking) {
      this.controls.autoRotate = !this.reduceMotion && this.params.speed > 0;
      this.controls.autoRotateSpeed = (this.params.speed / 100) * 4;
      this.controls.update();
      this.clouds.rotation.y += dt * 0.012;
    }
    for (const cb of this.frameCbs) cb(dt);
    this.renderer.render(this.scene, this.camera);
  }

  renderNow() { this.renderer.render(this.scene, this.camera); }

  /** Count of species currently on the planet */
  get speciesCount() { return this.floraStats ? this.floraStats.treeSpecies + this.floraStats.plantSpecies : 0; }
}

export { TREES, PLANTS, ALL_SPECIES };
