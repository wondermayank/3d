import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { SVGLoader } from 'three/addons/SVGLoader.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/GLTFExporter.js';
import { STLExporter } from 'three/addons/STLExporter.js';
import { OBJExporter } from 'three/addons/OBJExporter.js';

const SAMPLES = {
  wonder3d: `<svg viewBox="0 0 220 120" xmlns="http://www.w3.org/2000/svg">
    <path fill="#70a1fc" d="M22 24 L42 96 L60 96 L74 52 L88 96 L106 96 L126 24 L106 24 L96 68 L82 24 L66 24 L52 68 L42 24 Z"/>
    <path fill="#9a7afb" d="M134 24 H168 C192 24 206 38 206 60 C206 82 192 96 168 96 H134 Z M153 42 V78 H167 C180 78 187 71 187 60 C187 49 180 42 167 42 Z"/>
  </svg>`,
  bolt: `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg">
    <path fill="#f5b041" d="M58 6 L16 66 H48 L38 114 L86 52 H52 Z"/>
  </svg>`,
  star: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <path fill="#ff6b81" d="M60 8 L75 41 L111 45 L84 70 L91 106 L60 88 L29 106 L36 70 L9 45 L45 41 Z"/>
  </svg>`,
  hex: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <path fill="#2ed573" d="M60 8 L106 34 V86 L60 112 L14 86 V34 Z M60 32 L34 47 V73 L60 88 L86 73 V47 Z"/>
  </svg>`,
  shield: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <path fill="#1e90ff" d="M60 8 L104 24 V58 C104 86 84 104 60 114 C36 104 16 86 16 58 V24 Z M60 28 L34 38 V58 C34 76 45 89 60 96 C75 89 86 76 86 58 V38 Z"/>
  </svg>`,
  infinity: `<svg viewBox="0 0 160 90" xmlns="http://www.w3.org/2000/svg">
    <path fill="#9a7afb" d="M44 16 C22 16 8 29 8 45 C8 61 22 74 44 74 C60 74 71 64 80 54 C89 64 100 74 116 74 C138 74 152 61 152 45 C152 29 138 16 116 16 C100 16 89 26 80 36 C71 26 60 16 44 16 Z M44 31 C54 31 62 37 69 45 C62 53 54 59 44 59 C31 59 23 53 23 45 C23 37 31 31 44 31 Z M116 31 C129 31 137 37 137 45 C137 53 129 59 116 59 C106 59 98 53 91 45 C98 37 106 31 116 31 Z"/>
  </svg>`
};

const MATERIAL_PRESETS = {
  glossy:   { metalness: 0.25, roughness: 0.16, clearcoat: 0.85, transmission: 0.0, emissive: 0.0 },
  metallic: { metalness: 0.85, roughness: 0.24, clearcoat: 0.35, transmission: 0.0, emissive: 0.0 },
  chrome:   { metalness: 1.0,  roughness: 0.06, clearcoat: 1.0,  transmission: 0.0, emissive: 0.0, color: '#e6ecf5' },
  gold:     { metalness: 1.0,  roughness: 0.18, clearcoat: 0.5,  transmission: 0.0, emissive: 0.0, color: '#f5c542' },
  glass:    { metalness: 0.05, roughness: 0.05, clearcoat: 1.0,  transmission: 0.82, emissive: 0.0 },
  neon:     { metalness: 0.15, roughness: 0.25, clearcoat: 0.6,  transmission: 0.0, emissive: 0.75 },
  matte:    { metalness: 0.0,  roughness: 0.82, clearcoat: 0.0,  transmission: 0.0, emissive: 0.0 },
  clay:     { metalness: 0.0,  roughness: 0.95, clearcoat: 0.0,  transmission: 0.0, emissive: 0.0 }
};

const LIGHT_PRESETS = {
  studio: { key: [0xffffff, 2.2, [5, 7, 6]],   fill: [0xcad8ff, 1.0, [-6, 3, 4]],  rim: [0xffffff, 1.2, [0, 4, -6]] },
  rim:    { key: [0xffffff, 1.4, [4, 5, 5]],   fill: [0x4c6ef5, 0.9, [-6, -2, 3]], rim: [0x70a1fc, 2.6, [0, 6, -6]] },
  sunset: { key: [0xffb36b, 2.4, [6, 5, 5]],   fill: [0x845ef7, 1.1, [-6, 2, 4]],  rim: [0xff6b81, 1.8, [-2, 6, -5]] },
  cyber:  { key: [0x00f5d4, 2.0, [5, 6, 5]],   fill: [0x9b5de5, 1.6, [-6, 2, 4]],  rim: [0xf15bb5, 2.2, [0, 5, -6]] }
};

const state = {
  sourceType: 'svg',
  svgText: SAMPLES.wonder3d,
  imageEl: null,
  imageTexture: null,
  depth: 0.45,
  bevel: 0.04,
  bevelSegs: 4,
  curveSegs: 16,
  threshold: 128,
  invertImg: false,
  keepImgTexture: true,
  baseShape: 'none',
  baseDepth: 0.20,
  baseColor: '#1e2436',
  keepSvgColor: true,
  mainColor: '#70a1fc',
  metalness: 0.35,
  roughness: 0.22,
  clearcoat: 0.60,
  transparency: 0.0,
  emissive: 0.0,
  envIntensity: 1.15,
  lightPreset: 'studio',
  bgMode: 'theme',
  bgColor: '#121624',
  animMode: 'spinY',
  animSpeed: 1.0,
  animReverse: false,
  autoDamp: true
};

// --- Three.js Setup ---
const canvas = document.getElementById('glCanvas');
const stage = document.getElementById('canvasStage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const roomEnv = new RoomEnvironment();
scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
scene.environmentIntensity = state.envIntensity;

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(0, 0.4, 5.4);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 1.8;
controls.maxDistance = 14;

const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
const fillLight = new THREE.DirectionalLight(0xcad8ff, 1.0);
const rimLight = new THREE.DirectionalLight(0xffffff, 1.2);
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.6);
scene.add(keyLight, fillLight, rimLight, hemiLight);

const rootGroup = new THREE.Group();
scene.add(rootGroup);

const svgLoader = new SVGLoader();

// --- Geometry Helpers ---
function flipGeometryYAndFixWinding(geom) {
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, -pos.getY(i));
  }
  if (geom.index) {
    const idx = geom.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const tmp = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = tmp;
    }
    geom.index.needsUpdate = true;
  } else {
    for (let i = 0; i < pos.count; i += 3) {
      const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1), z1 = pos.getZ(i + 1);
      pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
      pos.setXYZ(i + 2, x1, y1, z1);
    }
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
}

function makeMaterial(colorHex, mapTex = null) {
  const isTransparent = state.transparency > 0.01;
  const mat = new THREE.MeshPhysicalMaterial({
    color: mapTex ? 0xffffff : new THREE.Color(colorHex),
    map: mapTex || null,
    metalness: state.metalness,
    roughness: state.roughness,
    clearcoat: state.clearcoat,
    clearcoatRoughness: 0.12,
    transmission: state.transparency,
    transparent: isTransparent,
    opacity: isTransparent ? Math.max(0.15, 1 - state.transparency * 0.5) : 1,
    ior: 1.48,
    thickness: 0.6,
    emissive: state.emissive > 0 ? new THREE.Color(colorHex) : new THREE.Color(0x000000),
    emissiveIntensity: state.emissive
  });
  return mat;
}

function disposeGroup(group) {
  while (group.children.length) {
    const child = group.children[0];
    group.remove(child);
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
      else child.material.dispose();
    }
  }
}

function normalizeAndCenter(group, targetSize = 3.0) {
  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) return;
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxXY = Math.max(size.x, size.y, 0.0001);
  const s = targetSize / maxXY;
  group.children.forEach(mesh => {
    mesh.position.sub(center);
    mesh.position.multiplyScalar(s);
    mesh.scale.multiplyScalar(s);
  });
}

function addBackplate(group) {
  if (state.baseShape === 'none') return;
  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) return;
  const size = new THREE.Vector3();
  box.getSize(size);
  const radius = Math.max(size.x, size.y) * 0.62;
  const shape = new THREE.Shape();

  if (state.baseShape === 'circle') {
    shape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  } else if (state.baseShape === 'hex') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const x = Math.cos(a) * radius;
      const y = Math.sin(a) * radius;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
  } else if (state.baseShape === 'rounded') {
    const w = radius * 1.85;
    const h = radius * 1.85;
    const r = radius * 0.25;
    const x = -w / 2, y = -h / 2;
    shape.moveTo(x + r, y);
    shape.lineTo(x + w - r, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + r);
    shape.lineTo(x + w, y + h - r);
    shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    shape.lineTo(x + r, y + h);
    shape.quadraticCurveTo(x, y + h, x, y + h - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);
  }

  const baseGeom = new THREE.ExtrudeGeometry(shape, {
    depth: state.baseDepth,
    bevelEnabled: true,
    bevelThickness: Math.min(0.03, state.baseDepth * 0.25),
    bevelSize: Math.min(0.03, state.baseDepth * 0.25),
    bevelSegments: 3,
    curveSegments: 32
  });
  const baseMat = makeMaterial(state.baseColor);
  const baseMesh = new THREE.Mesh(baseGeom, baseMat);
  baseMesh.position.z = box.min.z - state.baseDepth - 0.02;
  group.add(baseMesh);
}

// --- SVG Builder ---
function buildFromSvg() {
  disposeGroup(rootGroup);
  const data = svgLoader.parse(state.svgText);
  const extrudeOpts = {
    depth: Math.max(0.02, state.depth * 18),
    bevelEnabled: state.bevel > 0,
    bevelThickness: state.bevel * 14,
    bevelSize: state.bevel * 14,
    bevelSegments: state.bevelSegs,
    curveSegments: state.curveSegs
  };

  // Compute raw SVG bounds to scale extrude depth proportionally
  let rawShapes = [];
  for (const path of data.paths) {
    const fill = path.userData?.style?.fill;
    if (fill === 'none') continue;
    const color = (state.keepSvgColor && fill && fill !== 'none') ? fill : state.mainColor;
    const shapes = SVGLoader.createShapes(path);
    for (const shape of shapes) {
      rawShapes.push({ shape, color });
    }
  }

  if (!rawShapes.length) return;

  // Estimate 2D bounds to scale depth properly
  const tempBox = new THREE.Box2();
  for (const item of rawShapes) {
    for (const pt of item.shape.getPoints(8)) {
      tempBox.expandByPoint(pt);
    }
  }
  const span = Math.max(tempBox.getSize(new THREE.Vector2()).x, tempBox.getSize(new THREE.Vector2()).y, 1);
  const depthScale = span / 3.0;

  const scaledOpts = {
    depth: Math.max(0.01, state.depth * depthScale),
    bevelEnabled: state.bevel > 0,
    bevelThickness: state.bevel * depthScale,
    bevelSize: state.bevel * depthScale,
    bevelSegments: state.bevelSegs,
    curveSegments: state.curveSegs
  };

  for (let i = 0; i < rawShapes.length; i++) {
    const { shape, color } = rawShapes[i];
    const geom = new THREE.ExtrudeGeometry(shape, scaledOpts);
    flipGeometryYAndFixWinding(geom);
    const mat = makeMaterial(color);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.z = i * 0.0005 * depthScale; // avoid z-fighting on overlapping paths
    rootGroup.add(mesh);
  }

  normalizeAndCenter(rootGroup, 3.0);
  addBackplate(rootGroup);
}

// --- Image Contour Tracer (Moore-Neighbor / Grid Contour) ---
function traceImageToShapes(img) {
  const maxDim = 110;
  const ratio = img.width / img.height;
  const w = ratio >= 1 ? maxDim : Math.max(16, Math.round(maxDim * ratio));
  const h = ratio >= 1 ? Math.max(16, Math.round(maxDim / ratio)) : maxDim;

  const off = document.createElement('canvas');
  off.width = w + 2;
  off.height = h + 2;
  const ctx = off.getContext('2d');
  ctx.clearRect(0, 0, off.width, off.height);
  ctx.drawImage(img, 1, 1, w, h);

  const pixels = ctx.getImageData(0, 0, off.width, off.height).data;
  const W = off.width;
  const H = off.height;

  // Detect whether image has transparency
  let hasAlpha = false;
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] < 245) { hasAlpha = true; break; }
  }

  const mask = new Uint8Array(W * H);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const idx = (y * W + x) * 4;
      const a = pixels[idx + 3];
      let solid;
      if (hasAlpha) {
        solid = a >= state.threshold;
      } else {
        const lum = 0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2];
        solid = lum < state.threshold;
      }
      if (state.invertImg) solid = !solid;
      mask[y * W + x] = solid ? 1 : 0;
    }
  }

  // Marching-squares edge extraction -> closed polylines
  const segments = [];
  const addSeg = (x1, y1, x2, y2) => segments.push([x1, y1, x2, y2]);

  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const tl = mask[y * W + x];
      const tr = mask[y * W + x + 1];
      const br = mask[(y + 1) * W + x + 1];
      const bl = mask[(y + 1) * W + x];
      const code = (tl << 3) | (tr << 2) | (br << 1) | bl;
      if (code === 0 || code === 15) continue;

      const top = [x + 0.5, y];
      const right = [x + 1, y + 0.5];
      const bottom = [x + 0.5, y + 1];
      const left = [x, y + 0.5];

      switch (code) {
        case 1:  addSeg(left[0], left[1], bottom[0], bottom[1]); break;
        case 2:  addSeg(bottom[0], bottom[1], right[0], right[1]); break;
        case 3:  addSeg(left[0], left[1], right[0], right[1]); break;
        case 4:  addSeg(right[0], right[1], top[0], top[1]); break;
        case 5:  addSeg(left[0], left[1], top[0], top[1]); addSeg(right[0], right[1], bottom[0], bottom[1]); break;
        case 6:  addSeg(bottom[0], bottom[1], top[0], top[1]); break;
        case 7:  addSeg(left[0], left[1], top[0], top[1]); break;
        case 8:  addSeg(top[0], top[1], left[0], left[1]); break;
        case 9:  addSeg(top[0], top[1], bottom[0], bottom[1]); break;
        case 10: addSeg(top[0], top[1], right[0], right[1]); addSeg(left[0], left[1], bottom[0], bottom[1]); break;
        case 11: addSeg(top[0], top[1], right[0], right[1]); break;
        case 12: addSeg(right[0], right[1], left[0], left[1]); break;
        case 13: addSeg(right[0], right[1], bottom[0], bottom[1]); break;
        case 14: addSeg(bottom[0], bottom[1], left[0], left[1]); break;
      }
    }
  }

  // Stitch segments into closed loops
  const key = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
  const adj = new Map();
  for (let i = 0; i < segments.length; i++) {
    const k = key(segments[i][0], segments[i][1]);
    if (!adj.has(k)) adj.set(k, []);
    adj.get(k).push(i);
  }

  const used = new Uint8Array(segments.length);
  const loops = [];
  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue;
    const loop = [];
    let curr = i;
    while (curr !== undefined && !used[curr]) {
      used[curr] = 1;
      const seg = segments[curr];
      loop.push(new THREE.Vector2(seg[0], seg[1]));
      const nextList = adj.get(key(seg[2], seg[3])) || [];
      curr = nextList.find(n => !used[n]);
    }
    if (loop.length >= 6) loops.push(loop);
  }

  // Separate outer shapes (CCW/positive area) and holes
  const outers = [];
  const holes = [];
  for (const pts of loops) {
    const area = THREE.ShapeUtils.area(pts);
    if (Math.abs(area) < 4) continue;
    if (area < 0) outers.push({ pts, area: Math.abs(area), holes: [] });
    else holes.push({ pts, area: Math.abs(area) });
  }

  // Point-in-polygon helper to attach holes to smallest enclosing outer
  const pointInPoly = (pt, poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, yi = poly[i].y;
      const xj = poly[j].x, yj = poly[j].y;
      const intersect = ((yi > pt.y) !== (yj > pt.y)) &&
        (pt.x < (xj - xi) * (pt.y - yi) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  };

  outers.sort((a, b) => a.area - b.area);
  for (const hItem of holes) {
    const owner = outers.find(o => pointInPoly(hItem.pts[0], o.pts));
    if (owner) owner.holes.push(new THREE.Path(hItem.pts));
  }

  const shapes = outers.map(o => {
    const s = new THREE.Shape(o.pts);
    s.holes = o.holes;
    return s;
  });

  return { shapes, width: W, height: H };
}

function buildFromImage() {
  if (!state.imageEl) return;
  disposeGroup(rootGroup);
  const { shapes, width, height } = traceImageToShapes(state.imageEl);
  if (!shapes.length) return;

  const span = Math.max(width, height, 1);
  const depthScale = span / 3.0;
  const opts = {
    depth: Math.max(0.01, state.depth * depthScale),
    bevelEnabled: state.bevel > 0,
    bevelThickness: state.bevel * depthScale,
    bevelSize: state.bevel * depthScale,
    bevelSegments: state.bevelSegs,
    curveSegments: Math.max(4, Math.min(12, state.curveSegs))
  };

  const useTex = state.keepImgTexture && state.imageTexture;
  const faceMat = useTex ? makeMaterial('#ffffff', state.imageTexture) : makeMaterial(state.mainColor);
  const sideMat = makeMaterial(state.mainColor);

  for (const shape of shapes) {
    const geom = new THREE.ExtrudeGeometry(shape, opts);
    // Map UVs to [0..1] across the traced image grid before flipping Y
    const pos = geom.attributes.position;
    const uv = geom.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) - 1) / Math.max(1, width - 2);
      const v = 1 - (pos.getY(i) - 1) / Math.max(1, height - 2);
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    flipGeometryYAndFixWinding(geom);

    const mesh = new THREE.Mesh(geom, useTex ? [faceMat, sideMat] : faceMat);
    rootGroup.add(mesh);
  }

  normalizeAndCenter(rootGroup, 3.0);
  addBackplate(rootGroup);
}

function rebuildModel() {
  if (state.sourceType === 'svg') buildFromSvg();
  else buildFromImage();
}

// --- Lighting & Backdrop ---
function applyLighting() {
  const p = LIGHT_PRESETS[state.lightPreset] || LIGHT_PRESETS.studio;
  keyLight.color.setHex(p.key[0]);
  keyLight.intensity = p.key[1];
  keyLight.position.set(...p.key[2]);

  fillLight.color.setHex(p.fill[0]);
  fillLight.intensity = p.fill[1];
  fillLight.position.set(...p.fill[2]);

  rimLight.color.setHex(p.rim[0]);
  rimLight.intensity = p.rim[1];
  rimLight.position.set(...p.rim[2]);

  scene.environmentIntensity = state.envIntensity;
}

function applyBackground() {
  stage.classList.remove('checker');
  if (state.bgMode === 'transparent') {
    scene.background = null;
    stage.classList.add('checker');
  } else if (state.bgMode === 'dark') {
    scene.background = new THREE.Color('#0d0f14');
  } else if (state.bgMode === 'light') {
    scene.background = new THREE.Color('#f7f9fc');
  } else if (state.bgMode === 'custom') {
    scene.background = new THREE.Color(state.bgColor);
  } else {
    const isDark = document.documentElement.dataset.theme === 'dark';
    scene.background = new THREE.Color(isDark ? '#2b2e35' : '#e0e5ec');
  }
}

// --- Resize & Animation Loop ---
function resize() {
  const rect = stage.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
new ResizeObserver(resize).observe(stage);

let lastTime = performance.now();
let animTime = 0;

// Recording state
let mediaRecorder = null;
let recChunks = [];
let recLoopActive = false;
let recLoopProgress = 0;

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
  recLoopActive = false;
  document.getElementById('hudRec').style.display = 'none';
  document.getElementById('btnRecToggle').textContent = '⏺ Start Manual Recording';
  document.getElementById('btnRecToggle').classList.remove('danger');
  document.getElementById('btnRec360').disabled = false;
}

function startRecording(seamlessLoop = false) {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    stopRecording();
    return;
  }
  if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
    alert('WebM video recording is not supported in this browser.');
    return;
  }
  const stream = canvas.captureStream(60);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
  recChunks = [];
  mediaRecorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  mediaRecorder.ondataavailable = e => { if (e.data.size > 0) recChunks.push(e.data); };
  mediaRecorder.onstop = () => {
    const blob = new Blob(recChunks, { type: 'video/webm' });
    downloadBlob(blob, seamlessLoop ? 'wonder3d-360-loop.webm' : 'wonder3d-recording.webm');
    document.getElementById('recStatus').textContent = 'Saved WebM video!';
  };

  if (seamlessLoop) {
    if (state.animMode === 'none') state.animMode = 'spinY';
    rootGroup.rotation.set(0, 0, 0);
    recLoopActive = true;
    recLoopProgress = 0;
    document.getElementById('btnRec360').disabled = true;
    document.getElementById('hudRecText').textContent = 'Recording 360° loop...';
  } else {
    document.getElementById('btnRecToggle').textContent = '⏹ Stop Recording';
    document.getElementById('btnRecToggle').classList.add('danger');
    document.getElementById('hudRecText').textContent = 'Recording WebM...';
  }
  document.getElementById('hudRec').style.display = 'inline-flex';
  mediaRecorder.start();
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  const dir = state.animReverse ? -1 : 1;
  const spd = state.animSpeed * dir;

  if (state.animMode !== 'none') {
    animTime += dt * state.animSpeed;
    const stepAngle = dt * 1.4 * spd;

    if (state.animMode === 'spinY') {
      rootGroup.rotation.x = 0;
      rootGroup.rotation.z = 0;
      rootGroup.rotation.y += stepAngle;
      rootGroup.position.y = 0;
      rootGroup.scale.setScalar(1);
    } else if (state.animMode === 'turntable') {
      rootGroup.rotation.y += stepAngle;
      rootGroup.rotation.x = Math.sin(animTime * 1.5) * 0.22;
      rootGroup.rotation.z = Math.cos(animTime * 1.5) * 0.08;
      rootGroup.position.y = 0;
      rootGroup.scale.setScalar(1);
    } else if (state.animMode === 'wobble') {
      rootGroup.rotation.y = Math.sin(animTime * 1.3) * 0.45 * dir;
      rootGroup.rotation.x = Math.cos(animTime * 1.1) * 0.15;
      rootGroup.position.y = Math.sin(animTime * 2.2) * 0.12;
      rootGroup.scale.setScalar(1);
    } else if (state.animMode === 'flip') {
      rootGroup.rotation.y += stepAngle * 1.1;
      rootGroup.rotation.x = Math.sin(animTime * 1.4) * 0.35;
      rootGroup.position.y = 0;
      rootGroup.scale.setScalar(1);
    } else if (state.animMode === 'pulse') {
      rootGroup.rotation.y += stepAngle;
      const s = 1 + Math.sin(animTime * 3.0) * 0.06;
      rootGroup.scale.setScalar(s);
      rootGroup.position.y = 0;
    }

    if (recLoopActive) {
      recLoopProgress += Math.abs(stepAngle);
      if (recLoopProgress >= Math.PI * 2) {
        stopRecording();
      }
    }
  }

  controls.enableDamping = state.autoDamp;
  controls.update();
  renderer.render(scene, camera);
}

// --- Downloads & Exporters ---
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.getElementById('btnExpGlb').addEventListener('click', () => {
  new GLTFExporter().parse(rootGroup, res => {
    downloadBlob(new Blob([res], { type: 'model/gltf-binary' }), 'wonder3d-model.glb');
  }, err => alert('GLB export error: ' + err), { binary: true });
});

document.getElementById('btnExpStl').addEventListener('click', () => {
  const stl = new STLExporter().parse(rootGroup, { binary: true });
  downloadBlob(new Blob([stl], { type: 'application/octet-stream' }), 'wonder3d-model.stl');
});

document.getElementById('btnExpObj').addEventListener('click', () => {
  const obj = new OBJExporter().parse(rootGroup);
  downloadBlob(new Blob([obj], { type: 'text/plain' }), 'wonder3d-model.obj');
});

document.getElementById('btnSnapPng').addEventListener('click', () => {
  renderer.render(scene, camera);
  canvas.toBlob(blob => {
    if (blob) downloadBlob(blob, 'wonder3d-snapshot.png');
  }, 'image/png');
});

document.getElementById('btnRec360').addEventListener('click', () => startRecording(true));
document.getElementById('btnRecToggle').addEventListener('click', () => startRecording(false));

// --- UI Wiring ---
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.toggle('active', b === btn);
      b.setAttribute('aria-selected', b === btn);
    });
    document.querySelectorAll('.tab-pane').forEach(p => {
      p.classList.toggle('active', p.dataset.pane === tab);
    });
  });
});

function bindSlider(id, outId, key, fmt = v => v, rebuild = true) {
  const el = document.getElementById(id);
  const out = document.getElementById(outId);
  el.addEventListener('input', () => {
    state[key] = parseFloat(el.value);
    out.textContent = fmt(state[key]);
    if (rebuild) rebuildModel();
  });
}

bindSlider('inDepth', 'outDepth', 'depth', v => v.toFixed(2));
bindSlider('inBevel', 'outBevel', 'bevel', v => v.toFixed(3));
bindSlider('inBevelSegs', 'outBevelSegs', 'bevelSegs', v => v);
bindSlider('inCurveSegs', 'outCurveSegs', 'curveSegs', v => v);
bindSlider('inThreshold', 'outThreshold', 'threshold', v => v);
bindSlider('inBaseDepth', 'outBaseDepth', 'baseDepth', v => v.toFixed(2));
bindSlider('inMetal', 'outMetal', 'metalness', v => v.toFixed(2));
bindSlider('inRough', 'outRough', 'roughness', v => v.toFixed(2));
bindSlider('inCoat', 'outCoat', 'clearcoat', v => v.toFixed(2));
bindSlider('inTrans', 'outTrans', 'transparency', v => v.toFixed(2));
bindSlider('inEnv', 'outEnv', 'envIntensity', v => v.toFixed(2), false);
document.getElementById('inEnv').addEventListener('input', applyLighting);
bindSlider('inSpeed', 'outSpeed', 'animSpeed', v => v.toFixed(1) + 'x', false);

document.getElementById('inInvertImg').addEventListener('change', e => {
  state.invertImg = e.target.checked;
  rebuildModel();
});
document.getElementById('inImgTexture').addEventListener('change', e => {
  state.keepImgTexture = e.target.checked;
  rebuildModel();
});
document.getElementById('inBaseShape').addEventListener('change', e => {
  state.baseShape = e.target.value;
  rebuildModel();
});
document.getElementById('inBaseColor').addEventListener('input', e => {
  state.baseColor = e.target.value;
  rebuildModel();
});
document.getElementById('inKeepSvgColor').addEventListener('change', e => {
  state.keepSvgColor = e.target.checked;
  rebuildModel();
});
document.getElementById('inMainColor').addEventListener('input', e => {
  state.mainColor = e.target.value;
  state.keepSvgColor = false;
  document.getElementById('inKeepSvgColor').checked = false;
  rebuildModel();
});
document.getElementById('inLightPreset').addEventListener('change', e => {
  state.lightPreset = e.target.value;
  applyLighting();
});
document.getElementById('inBgMode').addEventListener('change', e => {
  state.bgMode = e.target.value;
  document.getElementById('customBgRow').style.display = state.bgMode === 'custom' ? 'flex' : 'none';
  applyBackground();
});
document.getElementById('inBgColor').addEventListener('input', e => {
  state.bgColor = e.target.value;
  applyBackground();
});
document.getElementById('inReverse').addEventListener('change', e => { state.animReverse = e.target.checked; });
document.getElementById('inAutoDamp').addEventListener('change', e => { state.autoDamp = e.target.checked; });

// Material presets
document.querySelectorAll('.mat-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mat-btn').forEach(b => b.classList.toggle('on', b === btn));
    const p = MATERIAL_PRESETS[btn.dataset.mat];
    if (!p) return;
    state.metalness = p.metalness;
    state.roughness = p.roughness;
    state.clearcoat = p.clearcoat;
    state.transparency = p.transmission;
    state.emissive = p.emissive;

    document.getElementById('inMetal').value = p.metalness;
    document.getElementById('outMetal').textContent = p.metalness.toFixed(2);
    document.getElementById('inRough').value = p.roughness;
    document.getElementById('outRough').textContent = p.roughness.toFixed(2);
    document.getElementById('inCoat').value = p.clearcoat;
    document.getElementById('outCoat').textContent = p.clearcoat.toFixed(2);
    document.getElementById('inTrans').value = p.transmission;
    document.getElementById('outTrans').textContent = p.transmission.toFixed(2);

    if (p.color) {
      state.mainColor = p.color;
      state.keepSvgColor = false;
      document.getElementById('inKeepSvgColor').checked = false;
      document.getElementById('inMainColor').value = p.color;
    }
    rebuildModel();
  });
});

// Animation presets
document.querySelectorAll('.anim-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.anim-btn').forEach(b => b.classList.toggle('on', b === btn));
    state.animMode = btn.dataset.anim;
    if (state.animMode === 'none') {
      rootGroup.position.y = 0;
      rootGroup.scale.setScalar(1);
    }
  });
});

// Sample logos
document.querySelectorAll('.sample-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sample-btn').forEach(b => b.classList.toggle('on', b === btn));
    state.sourceType = 'svg';
    state.svgText = SAMPLES[btn.dataset.sample];
    document.getElementById('imgControls').style.display = 'none';
    rebuildModel();
  });
});

// File upload & drop
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');

function handleFile(file) {
  if (!file) return;
  document.querySelectorAll('.sample-btn').forEach(b => b.classList.remove('on'));
  if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    const reader = new FileReader();
    reader.onload = () => {
      state.sourceType = 'svg';
      state.svgText = reader.result;
      document.getElementById('imgControls').style.display = 'none';
      rebuildModel();
    };
    reader.readAsText(file);
  } else {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      state.sourceType = 'image';
      state.imageEl = img;
      if (state.imageTexture) state.imageTexture.dispose();
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      state.imageTexture = tex;
      document.getElementById('imgControls').style.display = 'flex';
      rebuildModel();
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }
}

dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') fileInput.click(); });
fileInput.addEventListener('change', e => handleFile(e.target.files[0]));
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('over'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('over'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('over');
  handleFile(e.dataTransfer.files[0]);
});

// Paste SVG Modal
const svgModal = document.getElementById('svgModal');
document.getElementById('btnPasteSvg').addEventListener('click', () => {
  document.getElementById('svgPasteInput').value = state.sourceType === 'svg' ? state.svgText : '';
  svgModal.classList.add('open');
});
document.getElementById('btnCancelSvg').addEventListener('click', () => svgModal.classList.remove('open'));
document.getElementById('btnApplySvg').addEventListener('click', () => {
  const val = document.getElementById('svgPasteInput').value.trim();
  if (val.includes('<svg')) {
    document.querySelectorAll('.sample-btn').forEach(b => b.classList.remove('on'));
    state.sourceType = 'svg';
    state.svgText = val;
    document.getElementById('imgControls').style.display = 'none';
    rebuildModel();
    svgModal.classList.remove('open');
  } else {
    alert('Please paste valid <svg>...</svg> markup.');
  }
});

// Camera Reset & Theme Toggle
document.getElementById('btnResetCam').addEventListener('click', () => {
  camera.position.set(0, 0.4, 5.4);
  controls.target.set(0, 0, 0);
  rootGroup.rotation.set(0, 0, 0);
  controls.update();
});

const btnTheme = document.getElementById('btnTheme');
function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  btnTheme.textContent = dark ? '☀️ Light' : '🌙 Dark';
  localStorage.setItem('wonder3d_theme', dark ? 'dark' : 'light');
  applyBackground();
}
btnTheme.addEventListener('click', () => setTheme(document.documentElement.dataset.theme !== 'dark'));
setTheme(localStorage.getItem('wonder3d_theme') === 'dark');

// Init
applyLighting();
applyBackground();
resize();
rebuildModel();
requestAnimationFrame(animate);
