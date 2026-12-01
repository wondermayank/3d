/*!
 * 3D Model Converter — engine
 * Loads three.js (via the import map in index.html), reads GLB / OBJ / STL / FBX,
 * drives the live preview and turns a scene into export files.
 * Everything runs locally in the browser — files are never uploaded.
 * By WonderMayank — https://wondermayank.in
 */
import { exportOBJ, exportSTL, exportFBX } from './exporters.js';

/* ------------------------------------------------------------------ errors */

/** An error whose message is already friendly enough to show to the user. */
export class UserError extends Error {
  constructor(message, hint) { super(message); this.name = 'UserError'; this.hint = hint || ''; }
}

export const MODEL_EXTS = ['glb', 'obj', 'stl', 'fbx'];
export const COMPANION_EXTS = ['mtl', 'png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tga'];

export const extOf = (name) => { const m = /\.([a-z0-9]+)$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; };
export const stripExt = (name) => String(name || 'model').replace(/\.[^.\\/]+$/, '');
export const baseName = (p) => {
  let s = String(p || '');
  try { s = decodeURIComponent(s); } catch { /* keep raw */ }
  return s.split(/[?#]/)[0].split(/[\\/]/).pop();
};

export function formatBytes(n) {
  if (!Number.isFinite(n)) return '—';
  if (n < 1024) return n + ' B';
  const u = ['KB', 'MB', 'GB'];
  let i = -1;
  do { n /= 1024; i++; } while (n >= 1024 && i < u.length - 1);
  return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)) + ' ' + u[i];
}

/* ------------------------------------------------------------ engine loader */

let ENGINE = null;
let ENGINE_PROMISE = null;
const DRACO_PATH = 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/';
const TEX_KEYS = ['map', 'normalMap', 'bumpMap', 'specularMap', 'alphaMap', 'emissiveMap', 'aoMap',
  'roughnessMap', 'metalnessMap', 'lightMap', 'displacementMap', 'envMap'];
// 1×1 opaque white PNG — stands in for textures that were not provided (no network request is made)
const PLACEHOLDER = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export function loadEngine() {
  if (ENGINE) return Promise.resolve(ENGINE);
  if (!ENGINE_PROMISE) {
    ENGINE_PROMISE = (async () => {
      let THREE;
      try { THREE = await import('three'); }
      catch (e) {
        throw new UserError('Could not load the 3D engine.',
          'Check your internet connection and reload. After the first successful load the app also works offline.');
      }
      const opt = (p) => import(p).catch(() => null);
      const [gltf, obj, mtl, stl, fbx, gexp, orbit, draco, meshopt, room, tga] = await Promise.all([
        import('three/addons/loaders/GLTFLoader.js'),
        import('three/addons/loaders/OBJLoader.js'),
        import('three/addons/loaders/MTLLoader.js'),
        import('three/addons/loaders/STLLoader.js'),
        import('three/addons/loaders/FBXLoader.js'),
        import('three/addons/exporters/GLTFExporter.js'),
        import('three/addons/controls/OrbitControls.js'),
        opt('three/addons/loaders/DRACOLoader.js'),
        opt('three/addons/libs/meshopt_decoder.module.js'),
        opt('three/addons/environments/RoomEnvironment.js'),
        opt('three/addons/loaders/TGALoader.js'),
      ]).catch(() => {
        throw new UserError('Could not load the 3D loaders.',
          'Check your internet connection and reload. After the first successful load the app also works offline.');
      });
      ENGINE = {
        THREE,
        GLTFLoader: gltf.GLTFLoader, OBJLoader: obj.OBJLoader, MTLLoader: mtl.MTLLoader,
        STLLoader: stl.STLLoader, FBXLoader: fbx.FBXLoader, GLTFExporter: gexp.GLTFExporter,
        OrbitControls: orbit.OrbitControls,
        DRACOLoader: draco && draco.DRACOLoader,
        MeshoptDecoder: meshopt && meshopt.MeshoptDecoder,
        RoomEnvironment: room && room.RoomEnvironment,
        TGALoader: tga && tga.TGALoader,
      };
      return ENGINE;
    })().catch((e) => { ENGINE_PROMISE = null; throw e; });
  }
  return ENGINE_PROMISE;
}

/* ----------------------------------------------------------- format sniffing */

/** Looks at the first bytes of a file and checks they match its extension. */
export function sniff(ext, buf) {
  const u8 = new Uint8Array(buf, 0, Math.min(buf.byteLength, 4096));
  const head = (n) => String.fromCharCode(...u8.subarray(0, n));
  if (ext === 'glb') {
    if (head(4) !== 'glTF') {
      if (/^\s*[{[]/.test(new TextDecoder().decode(u8.subarray(0, 64)))) {
        throw new UserError('This looks like a .gltf (JSON) file renamed to .glb.', 'Export it as a binary .glb first, then add it here.');
      }
      throw new UserError('This is not a valid GLB file (the "glTF" header is missing).');
    }
  } else if (ext === 'fbx') {
    const txt = new TextDecoder().decode(u8.subarray(0, 64));
    if (!head(20).startsWith('Kaydara FBX Binary') && !/FBX/i.test(txt)) {
      throw new UserError('This is not a valid FBX file (the FBX header is missing).');
    }
  } else if (ext === 'stl') {
    if (buf.byteLength < 84 && !/^\s*solid/i.test(head(16))) {
      throw new UserError('This STL file is too small to be valid.');
    }
  } else if (ext === 'obj') {
    const sample = new TextDecoder().decode(u8);
    if (sample.includes('\u0000')) throw new UserError('This does not look like a text OBJ file (it contains binary data).');
  }
}

/* ------------------------------------------------------------------ parsing */

function makeManager(E, companions) {
  const { THREE } = E;
  const manager = new THREE.LoadingManager();
  const blobUrls = new Map();
  const missing = new Set();
  let loading = false;
  let waiters = [];

  manager.setURLModifier((url) => {
    if (/^(blob:|data:)/i.test(url)) return url;
    const base = baseName(url).toLowerCase();
    const file = companions && companions.get(base);
    if (file) {
      if (!blobUrls.has(base)) blobUrls.set(base, URL.createObjectURL(file));
      return blobUrls.get(base);
    }
    missing.add(baseName(url));
    return PLACEHOLDER; // never touch the network
  });
  manager.onStart = () => { loading = true; };
  manager.onLoad = () => { loading = false; const w = waiters; waiters = []; w.forEach((r) => r()); };
  if (E.TGALoader) manager.addHandler(/\.tga$/i, new E.TGALoader(manager));

  return {
    manager, missing,
    settled: () => (loading ? new Promise((resolve) => { waiters.push(resolve); setTimeout(resolve, 30000); }) : Promise.resolve()),
    revoke: () => blobUrls.forEach((u) => URL.revokeObjectURL(u)),
  };
}

function eachMaterial(root, fn) {
  root.traverse((o) => {
    if (!o.material) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m && fn(m, o));
  });
}

function stripPlaceholders(root) {
  eachMaterial(root, (m) => {
    for (const k of TEX_KEYS) {
      const t = m[k];
      if (t && t.image && t.image.src === PLACEHOLDER) { m[k] = null; m.needsUpdate = true; }
    }
  });
}

export function disposeObject(root) {
  if (!root) return;
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
        if (!m) return;
        for (const k of TEX_KEYS) if (m[k] && m[k].dispose) m[k].dispose();
        m.dispose();
      });
    }
  });
}

export function computeStats(E, root) {
  const { THREE } = E;
  let vertices = 0, triangles = 0, meshes = 0, lines = 0;
  const mats = new Set(), texs = new Set();
  root.traverse((o) => {
    if (o.isLine || o.isPoints) lines++;
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    meshes++;
    const g = o.geometry, pos = g.attributes.position;
    vertices += pos.count;
    triangles += (g.index ? g.index.count : pos.count) / 3;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      if (!m) return;
      mats.add(m);
      for (const k of TEX_KEYS) if (m[k] && m[k].image) texs.add(m[k]);
    });
  });
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.isEmpty() ? null : box.getSize(new THREE.Vector3());
  return { vertices, triangles: Math.floor(triangles), meshes, materials: mats.size, textures: texs.size, ignored: lines, size };
}

/**
 * Reads a File and returns { root, animations, stats, missing }.
 * `companions` is a Map(lowercase file name -> File) holding MTL files and textures.
 */
export async function parseModel(E, item, companions) {
  const { THREE } = E;
  const file = item.file;
  const ext = item.ext;
  const buf = await file.arrayBuffer();
  if (!buf.byteLength) throw new UserError('This file is empty (0 bytes).');
  sniff(ext, buf);

  const tracker = makeManager(E, companions);
  const warnings = [];
  let root = null;
  let animations = [];

  try {
    if (ext === 'glb') {
      const loader = new E.GLTFLoader(tracker.manager);
      let draco = null;
      if (E.DRACOLoader) { draco = new E.DRACOLoader(); draco.setDecoderPath(DRACO_PATH); loader.setDRACOLoader(draco); }
      if (E.MeshoptDecoder) loader.setMeshoptDecoder(E.MeshoptDecoder);
      try {
        const gltf = await loader.parseAsync(buf, '');
        root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
        animations = gltf.animations || [];
      } catch (e) {
        if (/KTX2|basisu/i.test(String(e && e.message))) {
          throw new UserError('This GLB uses KTX2 compressed textures, which this converter cannot read yet.');
        }
        throw e;
      } finally { if (draco) draco.dispose(); }
    } else if (ext === 'obj') {
      const text = new TextDecoder().decode(buf);
      const objLoader = new E.OBJLoader(tracker.manager);
      const m = /^\s*mtllib\s+(.+?)\s*$/m.exec(text);
      if (m) {
        const wanted = baseName(m[1]);
        const mtlFile = companions && companions.get(wanted.toLowerCase());
        if (mtlFile) {
          const mtlLoader = new E.MTLLoader(tracker.manager);
          const creator = mtlLoader.parse(await mtlFile.text(), '');
          creator.preload();
          objLoader.setMaterials(creator);
        } else {
          warnings.push(`Material file "${wanted}" was not provided, so colors and textures are missing. Drop it together with the OBJ.`);
        }
      }
      root = objLoader.parse(text);
    } else if (ext === 'stl') {
      const geometry = new E.STLLoader().parse(buf);
      const hasColors = !!geometry.hasColors;
      const material = new THREE.MeshStandardMaterial({
        color: hasColors ? 0xffffff : 0xb9c3dc, metalness: 0.1, roughness: 0.55, vertexColors: hasColors,
        name: 'STL material',
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = stripExt(file.name);
      root = new THREE.Group();
      root.add(mesh);
    } else if (ext === 'fbx') {
      root = new E.FBXLoader(tracker.manager).parse(buf, '');
      animations = root.animations || [];
    } else {
      throw new UserError(`".${ext}" files are not supported.`);
    }

    await tracker.settled();
  } catch (e) {
    tracker.revoke();
    if (e instanceof UserError) throw e;
    throw new UserError(`Could not read "${file.name}": ${(e && e.message) || e}`);
  }

  if (!root) { tracker.revoke(); throw new UserError('Nothing could be read from this file.'); }
  stripPlaceholders(root);
  root.traverse((o) => {
    if (o.isMesh && o.geometry && o.geometry.attributes.position && !o.geometry.attributes.normal) {
      o.geometry.computeVertexNormals();
    }
  });
  root.updateMatrixWorld(true);

  const stats = computeStats(E, root);
  if (!stats.meshes) { tracker.revoke(); disposeObject(root); throw new UserError('No 3D mesh geometry was found in this file.'); }
  if (tracker.missing.size) {
    warnings.push(`Missing texture${tracker.missing.size > 1 ? 's' : ''}: ${[...tracker.missing].slice(0, 4).join(', ')}${tracker.missing.size > 4 ? '…' : ''}. Drop image files together with the model.`);
  }
  // blob URLs are only needed while textures decode; keep them alive a little longer for safety
  setTimeout(() => tracker.revoke(), 60000);

  return { root, animations, stats, warnings };
}

/* ------------------------------------------------------- transform options */

/**
 * Puts `model` inside `pivot` and applies scale / orientation / origin options.
 * opts: { scale:number, axis:'keep'|'z2y'|'y2z', origin:'keep'|'center'|'ground' }
 */
export function applyOptions(E, pivot, model, opts) {
  const { THREE } = E;
  pivot.position.set(0, 0, 0);
  pivot.rotation.set(0, 0, 0);
  pivot.scale.set(1, 1, 1);
  if (model.parent !== pivot) pivot.add(model);
  const s = Number.isFinite(opts.scale) && opts.scale > 0 ? opts.scale : 1;
  pivot.scale.setScalar(s);
  if (opts.axis === 'z2y') pivot.rotation.x = -Math.PI / 2;
  else if (opts.axis === 'y2z') pivot.rotation.x = Math.PI / 2;
  pivot.updateMatrixWorld(true);
  if (opts.origin === 'center' || opts.origin === 'ground') {
    const box = new THREE.Box3().setFromObject(pivot);
    if (!box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3());
      const zUp = opts.axis === 'y2z';
      pivot.position.set(
        -c.x,
        opts.origin === 'ground' && !zUp ? -box.min.y : -c.y,
        opts.origin === 'ground' && zUp ? -box.min.z : -c.z,
      );
      pivot.updateMatrixWorld(true);
    }
  }
}

/* --------------------------------------------------- scene -> neutral mesh IR */

async function textureToImage(tex) {
  const img = tex && tex.image;
  if (!img) return null;
  const w = img.naturalWidth || img.videoWidth || img.width;
  const h = img.naturalHeight || img.videoHeight || img.height;
  if (!w || !h) return null;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  let alpha = false;
  const strip = Math.max(1, Math.floor(4e6 / (w * 4)));
  for (let y = 0; y < h && !alpha; y += strip) {
    const d = ctx.getImageData(0, y, w, Math.min(strip, h - y)).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { alpha = true; break; }
  }
  const type = alpha ? 'image/png' : 'image/jpeg';
  const blob = await new Promise((r) => canvas.toBlob(r, type, 0.95));
  if (!blob) return null;
  return { bytes: new Uint8Array(await blob.arrayBuffer()), ext: alpha ? 'png' : 'jpg' };
}

export async function buildIR(E, pivot) {
  const { THREE } = E;
  pivot.updateMatrixWorld(true);
  const list = [];
  pivot.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    for (let p = o; p; p = p.parent) if (p.visible === false) return;
    list.push(o);
  });

  const matCache = new Map();
  const imgCache = new Map();
  const toIR = async (m) => {
    if (!m) return null;
    if (matCache.has(m)) return matCache.get(m);
    const c = { r: 0.8, g: 0.8, b: 0.8 };
    if (m.color) m.color.getRGB(c, THREE.SRGBColorSpace);
    const ir = {
      name: m.name || 'material',
      color: [c.r, c.g, c.b],
      opacity: m.opacity != null && (m.transparent || m.opacity < 1) ? m.opacity : 1,
    };
    if (m.map) {
      if (!imgCache.has(m.map)) imgCache.set(m.map, await textureToImage(m.map).catch(() => null));
      const img = imgCache.get(m.map);
      if (img) ir.image = img;
    }
    matCache.set(m, ir);
    return ir;
  };

  const meshes = [];
  const v = new THREE.Vector3();
  for (const o of list) {
    const g = o.geometry;
    const pos = g.attributes.position;
    const n = pos.count;
    const mw = o.matrixWorld;
    const mats = Array.isArray(o.material) ? o.material : [o.material];

    if (o.isSkinnedMesh && o.skeleton) o.skeleton.update();
    const positions = new Float32Array(n * 3);
    const skinned = o.isSkinnedMesh && typeof o.applyBoneTransform === 'function';
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i);
      if (skinned) o.applyBoneTransform(i, v);
      v.applyMatrix4(mw);
      positions[i * 3] = v.x; positions[i * 3 + 1] = v.y; positions[i * 3 + 2] = v.z;
    }

    let normals = null;
    const nrm = g.attributes.normal;
    if (nrm) {
      const nm = new THREE.Matrix3().getNormalMatrix(mw);
      normals = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(nrm, i).applyNormalMatrix(nm).normalize();
        normals[i * 3] = v.x; normals[i * 3 + 1] = v.y; normals[i * 3 + 2] = v.z;
      }
    }

    let uvs = null;
    const uv = g.attributes.uv;
    if (uv) {
      // glTF textures use flipY=false (v points down); OBJ / FBX use v-up. Normalise to v-up.
      const withMap = mats.find((m) => m && m.map);
      const flip = !!(withMap && withMap.map.flipY === false);
      uvs = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        uvs[i * 2] = uv.getX(i);
        uvs[i * 2 + 1] = flip ? 1 - uv.getY(i) : uv.getY(i);
      }
    }

    const index = g.index;
    const total = index ? index.count : n;
    const groups = Array.isArray(o.material) && g.groups.length
      ? g.groups : [{ start: 0, count: total, materialIndex: 0 }];
    const mirrored = mw.determinant() < 0;
    const prims = [];
    for (const grp of groups) {
      const start = grp.start || 0;
      const count = Math.min(grp.count, total - start);
      const tri = Math.floor(count / 3);
      if (tri <= 0) continue;
      const arr = new Uint32Array(tri * 3);
      for (let t = 0; t < tri; t++) {
        const k = start + t * 3;
        const a = index ? index.getX(k) : k;
        const b = index ? index.getX(k + 1) : k + 1;
        const c = index ? index.getX(k + 2) : k + 2;
        arr[t * 3] = a; arr[t * 3 + 1] = mirrored ? c : b; arr[t * 3 + 2] = mirrored ? b : c;
      }
      prims.push({ material: await toIR(Array.isArray(o.material) ? mats[grp.materialIndex] : mats[0]), indices: arr });
    }
    if (prims.length) meshes.push({ name: o.name || 'mesh', positions, normals, uvs, prims });
  }
  return { meshes };
}

/* ---------------------------------------------------------------- exporting */

/**
 * Converts the (already transformed) pivot into one or more output files.
 * format: 'glb' | 'obj' | 'stl' | 'fbx'
 * opts:   { stlBinary, fbxUnit, animations }
 * Returns { files, warnings }
 */
export async function exportModel(E, format, pivot, baseNameNoExt, opts, animations) {
  const warnings = [];
  pivot.updateMatrixWorld(true);

  if (format === 'glb') {
    const exporter = new E.GLTFExporter();
    const run = (anims) => new Promise((resolve, reject) => {
      exporter.parse(pivot, resolve, reject, {
        binary: true, onlyVisible: true, maxTextureSize: 8192,
        animations: anims && anims.length ? anims : [],
      });
    });
    let result;
    const wantAnims = opts.animations && animations && animations.length;
    try { result = await run(wantAnims ? animations : []); }
    catch (e) {
      if (!wantAnims) throw e;
      warnings.push('Animations could not be included, so the GLB contains the static model only.');
      result = await run([]);
    }
    const bytes = result instanceof ArrayBuffer ? new Uint8Array(result) : new TextEncoder().encode(JSON.stringify(result));
    return { files: [{ name: baseNameNoExt + '.glb', mime: 'model/gltf-binary', parts: [bytes] }], warnings };
  }

  const ir = await buildIR(E, pivot);
  if (!ir.meshes.length) throw new UserError('There is no visible mesh to export.');
  if (format === 'obj') return { files: exportOBJ(ir, { name: baseNameNoExt }), warnings };
  if (format === 'stl') return { files: exportSTL(ir, { name: baseNameNoExt, binary: opts.stlBinary !== false }), warnings };
  if (format === 'fbx') return { files: exportFBX(ir, { name: baseNameNoExt, unit: opts.fbxUnit || 'm' }), warnings };
  throw new UserError('Unknown output format: ' + format);
}

/* ------------------------------------------------------------------- viewer */

export class Viewer {
  constructor(E, container) {
    const { THREE } = E;
    this.E = E;
    this.container = container;
    this.wire = false;
    this.showGrid = true;
    this.dark = false;
    this.pivot = null;
    this.raf = 0;

    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setClearColor(0x000000, 0);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.domElement.className = 'viewport-canvas';
    r.domElement.setAttribute('aria-label', '3D preview. Drag to rotate, scroll to zoom, right-drag to pan.');
    container.appendChild(r.domElement);
    this.renderer = r;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.01, 5000);
    this.camera.position.set(3, 2.2, 3);

    this.controls = new E.OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.addEventListener('change', () => this.request());

    let envOK = false;
    if (E.RoomEnvironment) {
      try {
        const pmrem = new THREE.PMREMGenerator(r);
        this.scene.environment = pmrem.fromScene(new E.RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
        envOK = true;
      } catch { /* lights below are enough */ }
    }
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a93a8, envOK ? 0.35 : 0.9));
    const key = new THREE.DirectionalLight(0xffffff, envOK ? 1.1 : 1.6);
    key.position.set(4, 7, 5);
    const fill = new THREE.DirectionalLight(0xffffff, 0.45);
    fill.position.set(-5, 2, -4);
    this.scene.add(key, fill);

    this.grid = null;
    this.gridSize = 10;
    this.gridY = 0;
    this._buildGrid();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.animate = () => {
      this.raf = 0;
      const changed = this.controls.update();
      this.render();
      if (changed) this.request();
    };
    this.request();
  }

  _buildGrid() {
    const { THREE } = this.E;
    if (this.grid) { this.scene.remove(this.grid); this.grid.geometry.dispose(); this.grid.material.dispose(); }
    const a = this.dark ? 0x59617a : 0x9aa5bd;
    const b = this.dark ? 0x3d4357 : 0xc3cbdc;
    this.grid = new THREE.GridHelper(this.gridSize, 20, a, b);
    this.grid.position.y = this.gridY;
    this.grid.visible = this.showGrid;
    this.scene.add(this.grid);
  }

  request() { if (!this.raf) this.raf = requestAnimationFrame(this.animate); }
  render() { this.renderer.render(this.scene, this.camera); }

  resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.request();
  }

  setModel(pivot) {
    if (this.pivot) this.scene.remove(this.pivot);
    this.pivot = pivot || null;
    if (pivot) { this.scene.add(pivot); this.setWireframe(this.wire); this.frame(); }
    this.request();
  }

  /** Re-fit the grid after options changed (keeps the camera where the user put it). */
  refresh() { if (this.pivot) { this._fitGrid(); this.request(); } }

  _box() {
    const { THREE } = this.E;
    if (!this.pivot) return null;
    this.pivot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.pivot);
    return box.isEmpty() ? null : box;
  }

  _fitGrid() {
    const box = this._box();
    const { THREE } = this.E;
    if (!box) return;
    const size = box.getSize(new THREE.Vector3());
    const max = Math.max(size.x, size.y, size.z) || 1;
    this.gridSize = Math.max(1e-6, max * 2.4);
    this.gridY = box.min.y;
    this._buildGrid();
  }

  frame() {
    const { THREE } = this.E;
    const box = this._box();
    if (!box) return;
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(size.x, size.y, size.z) * 0.5 || 1;
    const dist = (radius / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) * 1.55;
    const dir = new THREE.Vector3(1, 0.7, 1).normalize();
    this.camera.position.copy(center).addScaledVector(dir, dist);
    this.camera.near = Math.max(dist / 1000, 1e-5);
    this.camera.far = dist * 200;
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(center);
    this.controls.update();
    this._fitGrid();
    this.request();
  }

  setWireframe(on) {
    this.wire = !!on;
    if (this.pivot) eachMaterial(this.pivot, (m) => { m.wireframe = this.wire; });
    this.request();
  }

  setGrid(on) { this.showGrid = !!on; if (this.grid) this.grid.visible = this.showGrid; this.request(); }
  setDark(on) { this.dark = !!on; this._buildGrid(); this.request(); }

  dispose() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
