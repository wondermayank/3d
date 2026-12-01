/*!
 * 3D Model Converter — exporters
 * Pure JavaScript (no DOM, no three.js): turns a neutral mesh description ("IR")
 * into OBJ(+MTL), STL, binary FBX 7.4 and ZIP files.
 *
 * IR shape:
 *   {
 *     meshes: [{
 *       name: string,
 *       positions: Float32Array,        // xyz, already in world space
 *       normals:   Float32Array | null, // xyz, world space, per vertex
 *       uvs:       Float32Array | null, // uv, "v-up" convention (OBJ/FBX)
 *       prims: [{ material: IRMaterial | null, indices: Uint32Array }]
 *     }]
 *   }
 *   IRMaterial = { name, color:[r,g,b] (sRGB 0..1), opacity, image?: { bytes: Uint8Array, ext: 'png'|'jpg' } }
 *
 * Every exporter returns [{ name, mime, parts: (string|Uint8Array)[] }].
 * Build a Blob with: new Blob(file.parts, { type: file.mime })
 * By WonderMayank — https://wondermayank.in
 */

const enc = new TextEncoder();
const CREATOR = '3D Model Converter by WonderMayank (3d.wondermayank.in)';

/* ------------------------------------------------------------------ helpers */

export function sanitizeName(name, fallback = 'model') {
  const s = String(name == null ? '' : name)
    .trim()
    .replace(/[^\w.\-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return s || fallback;
}

function num(n) {
  if (!Number.isFinite(n)) return '0';
  const v = +n.toPrecision(8);
  return Object.is(v, -0) ? '0' : String(v);
}

function triangleCount(ir) {
  let t = 0;
  for (const m of ir.meshes) for (const p of m.prims) t += (p.indices.length / 3) | 0;
  return t;
}

class Chunker {
  constructor(size = 20000) { this.size = size; this.lines = []; this.parts = []; }
  push(line) {
    this.lines.push(line);
    if (this.lines.length >= this.size) this.flush();
  }
  flush() {
    if (this.lines.length) { this.parts.push(this.lines.join('\n') + '\n'); this.lines = []; }
  }
  done() { this.flush(); return this.parts; }
}

/* ---------------------------------------------------------------------- STL */

export function exportSTL(ir, { binary = true, name = 'model' } = {}) {
  const tris = triangleCount(ir);
  if (tris === 0) throw new Error('There are no triangles to export.');
  const base = sanitizeName(name);

  const normalOf = (P, a, b, c) => {
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len > 0) { nx /= len; ny /= len; nz /= len; }
    return [nx, ny, nz];
  };

  if (binary) {
    const buf = new ArrayBuffer(84 + tris * 50);
    const dv = new DataView(buf);
    new Uint8Array(buf).set(enc.encode('Binary STL - 3D Model Converter by WonderMayank').slice(0, 79), 0);
    dv.setUint32(80, tris, true);
    let o = 84;
    for (const m of ir.meshes) {
      const P = m.positions;
      for (const p of m.prims) {
        const I = p.indices;
        for (let i = 0; i + 2 < I.length; i += 3) {
          const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
          const n = normalOf(P, a, b, c);
          dv.setFloat32(o, n[0], true); dv.setFloat32(o + 4, n[1], true); dv.setFloat32(o + 8, n[2], true);
          dv.setFloat32(o + 12, P[a], true); dv.setFloat32(o + 16, P[a + 1], true); dv.setFloat32(o + 20, P[a + 2], true);
          dv.setFloat32(o + 24, P[b], true); dv.setFloat32(o + 28, P[b + 1], true); dv.setFloat32(o + 32, P[b + 2], true);
          dv.setFloat32(o + 36, P[c], true); dv.setFloat32(o + 40, P[c + 1], true); dv.setFloat32(o + 44, P[c + 2], true);
          dv.setUint16(o + 48, 0, true);
          o += 50;
        }
      }
    }
    return [{ name: base + '.stl', mime: 'model/stl', parts: [new Uint8Array(buf)] }];
  }

  const out = new Chunker();
  out.push('solid ' + base);
  for (const m of ir.meshes) {
    const P = m.positions;
    for (const p of m.prims) {
      const I = p.indices;
      for (let i = 0; i + 2 < I.length; i += 3) {
        const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
        const n = normalOf(P, a, b, c);
        out.push(`  facet normal ${num(n[0])} ${num(n[1])} ${num(n[2])}`);
        out.push('    outer loop');
        out.push(`      vertex ${num(P[a])} ${num(P[a + 1])} ${num(P[a + 2])}`);
        out.push(`      vertex ${num(P[b])} ${num(P[b + 1])} ${num(P[b + 2])}`);
        out.push(`      vertex ${num(P[c])} ${num(P[c + 1])} ${num(P[c + 2])}`);
        out.push('    endloop');
        out.push('  endfacet');
      }
    }
  }
  out.push('endsolid ' + base);
  return [{ name: base + '.stl', mime: 'model/stl', parts: out.done() }];
}

/* ---------------------------------------------------------------------- OBJ */

const DEFAULT_MATERIAL = Object.freeze({ name: 'default', color: [0.8, 0.8, 0.8], opacity: 1 });

export function exportOBJ(ir, { name = 'model' } = {}) {
  if (triangleCount(ir) === 0) throw new Error('There are no triangles to export.');
  const base = sanitizeName(name);

  // unique material names + texture files
  const matNames = new Map();
  const usedNames = new Set();
  const imageFiles = new Map(); // image -> filename
  const mat = (m) => m || DEFAULT_MATERIAL;
  for (const m of ir.meshes) {
    for (const p of m.prims) {
      const mm = mat(p.material);
      if (!matNames.has(mm)) {
        let n = sanitizeName(mm.name, 'material'); let k = 1; const root = n;
        while (usedNames.has(n)) n = root + '_' + (k++);
        usedNames.add(n); matNames.set(mm, n);
        if (mm.image && !imageFiles.has(mm.image)) {
          imageFiles.set(mm.image, `${base}_tex${imageFiles.size + 1}.${mm.image.ext || 'png'}`);
        }
      }
    }
  }

  const out = new Chunker();
  out.push('# Exported by 3D Model Converter — https://3d.wondermayank.in/3d-converter/');
  out.push(`mtllib ${base}.mtl`);
  let off = 1;
  ir.meshes.forEach((m, mi) => {
    const n = (m.positions.length / 3) | 0;
    out.push('o ' + sanitizeName(m.name, 'mesh' + mi));
    const P = m.positions;
    for (let i = 0; i < n; i++) out.push(`v ${num(P[i * 3])} ${num(P[i * 3 + 1])} ${num(P[i * 3 + 2])}`);
    if (m.uvs) for (let i = 0; i < n; i++) out.push(`vt ${num(m.uvs[i * 2])} ${num(m.uvs[i * 2 + 1])}`);
    if (m.normals) for (let i = 0; i < n; i++) out.push(`vn ${num(m.normals[i * 3])} ${num(m.normals[i * 3 + 1])} ${num(m.normals[i * 3 + 2])}`);
    const fmt = m.uvs && m.normals ? (v) => `${v}/${v}/${v}`
      : m.uvs ? (v) => `${v}/${v}`
      : m.normals ? (v) => `${v}//${v}`
      : (v) => `${v}`;
    for (const p of m.prims) {
      out.push('usemtl ' + matNames.get(mat(p.material)));
      const I = p.indices;
      for (let i = 0; i + 2 < I.length; i += 3) {
        out.push(`f ${fmt(I[i] + off)} ${fmt(I[i + 1] + off)} ${fmt(I[i + 2] + off)}`);
      }
    }
    off += n;
  });

  const mtl = new Chunker();
  mtl.push('# Materials — 3D Model Converter by WonderMayank');
  for (const [mm, n] of matNames) {
    mtl.push('');
    mtl.push('newmtl ' + n);
    mtl.push('Ka 0 0 0');
    mtl.push(`Kd ${num(mm.color[0])} ${num(mm.color[1])} ${num(mm.color[2])}`);
    mtl.push('Ks 0.2 0.2 0.2');
    mtl.push('Ns 32');
    if (mm.opacity != null && mm.opacity < 1) mtl.push('d ' + num(mm.opacity));
    mtl.push('illum 2');
    if (mm.image) mtl.push('map_Kd ' + imageFiles.get(mm.image));
  }

  const files = [
    { name: base + '.obj', mime: 'model/obj', parts: out.done() },
    { name: base + '.mtl', mime: 'text/plain', parts: mtl.done() },
  ];
  for (const [img, fname] of imageFiles) {
    files.push({ name: fname, mime: img.ext === 'jpg' ? 'image/jpeg' : 'image/png', parts: [img.bytes] });
  }
  return files;
}

/* ---------------------------------------------------------------------- FBX */

const NULL13 = new Uint8Array(13);
const FOOT_ID = Uint8Array.from([0xfa, 0xbc, 0xab, 0x09, 0xd0, 0xc8, 0xd4, 0x66, 0xb1, 0x76, 0xfb, 0x83, 0x1c, 0xf7, 0x26, 0x7e]);
const FOOT_MAGIC = Uint8Array.from([0xf8, 0x5a, 0x8c, 0x6a, 0xde, 0xf5, 0xd9, 0x7e, 0xec, 0xe9, 0x0c, 0xe3, 0x75, 0x8f, 0x29, 0x0b]);
const FILE_ID = Uint8Array.from([0x28, 0xb3, 0x2a, 0xeb, 0xb6, 0x24, 0xcc, 0xc2, 0xbf, 0xc8, 0xb0, 0x2a, 0xa9, 0x2b, 0xfc, 0xf1]);

class BinWriter {
  constructor(cap = 1 << 20) { this.buf = new Uint8Array(cap); this.dv = new DataView(this.buf.buffer); this.pos = 0; }
  ensure(n) {
    if (this.pos + n <= this.buf.length) return;
    let cap = this.buf.length * 2;
    while (cap < this.pos + n) cap *= 2;
    const nb = new Uint8Array(cap);
    nb.set(this.buf.subarray(0, this.pos));
    this.buf = nb; this.dv = new DataView(nb.buffer);
  }
  u8(v) { this.ensure(1); this.buf[this.pos++] = v; }
  u32(v) { this.ensure(4); this.dv.setUint32(this.pos, v >>> 0, true); this.pos += 4; }
  bytes(a) { this.ensure(a.length); this.buf.set(a, this.pos); this.pos += a.length; }
}

const ARRAY_TYPES = { d: Float64Array, f: Float32Array, i: Int32Array, l: BigInt64Array, b: Uint8Array };

function writeProp(w, type, v) {
  w.u8(type.charCodeAt(0));
  switch (type) {
    case 'C': w.u8(v ? 1 : 0); break;
    case 'Y': w.ensure(2); w.dv.setInt16(w.pos, v, true); w.pos += 2; break;
    case 'I': w.ensure(4); w.dv.setInt32(w.pos, v, true); w.pos += 4; break;
    case 'F': w.ensure(4); w.dv.setFloat32(w.pos, v, true); w.pos += 4; break;
    case 'D': w.ensure(8); w.dv.setFloat64(w.pos, v, true); w.pos += 8; break;
    case 'L': w.ensure(8); w.dv.setBigInt64(w.pos, BigInt(v), true); w.pos += 8; break;
    case 'S': { const b = enc.encode(v); w.u32(b.length); w.bytes(b); break; }
    case 'R': w.u32(v.length); w.bytes(v); break;
    case 'd': case 'f': case 'i': case 'l': case 'b': {
      const arr = v instanceof ARRAY_TYPES[type] ? v : ARRAY_TYPES[type].from(v);
      const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
      w.u32(arr.length); w.u32(0); w.u32(bytes.length); w.bytes(bytes);
      break;
    }
    default: throw new Error('Unknown FBX property type ' + type);
  }
}

function writeNode(w, node) {
  const start = w.pos;
  w.u32(0);                       // end offset (patched below)
  w.u32(node.props.length);
  w.u32(0);                       // property list length (patched below)
  const nameBytes = enc.encode(node.name);
  w.u8(nameBytes.length); w.bytes(nameBytes);
  const propStart = w.pos;
  for (const [t, v] of node.props) writeProp(w, t, v);
  w.dv.setUint32(start + 8, w.pos - propStart, true);
  if (node.children.length) {
    for (const c of node.children) writeNode(w, c);
    w.bytes(NULL13);
  }
  w.dv.setUint32(start, w.pos, true);
}

function serializeFBX(topNodes, version = 7400) {
  const w = new BinWriter(1 << 20);
  w.bytes(enc.encode('Kaydara FBX Binary  ')); w.u8(0); w.u8(0x1a); w.u8(0);
  w.u32(version);
  for (const n of topNodes) writeNode(w, n);
  w.bytes(NULL13);
  w.bytes(FOOT_ID); w.bytes(new Uint8Array(4));
  const ofs = w.pos;
  let pad = ((ofs + 15) & ~15) - ofs;
  if (pad === 0) pad = 16;
  w.bytes(new Uint8Array(pad));
  w.u32(version);
  w.bytes(new Uint8Array(120));
  w.bytes(FOOT_MAGIC);
  return w.buf.slice(0, w.pos);
}

const N = (name, props = [], children = []) => ({ name, props, children });
const S = (v) => ['S', String(v)];
const I = (v) => ['I', v | 0];
const D = (v) => ['D', +v];
const L = (v) => ['L', BigInt(v)];
const P = (name, type, label, flags, ...vals) => N('P', [S(name), S(type), S(label), S(flags), ...vals]);
const objName = (n, cls) => S(`${n}\u0000\u0001${cls}`);

export const FBX_UNITS = { m: 100, cm: 1, mm: 0.1, in: 2.54 };

export function exportFBX(ir, { name = 'model', unit = 'm' } = {}) {
  if (triangleCount(ir) === 0) throw new Error('There are no triangles to export.');
  const base = sanitizeName(name);
  let idCounter = 2000000000;
  const nextId = () => ++idCounter;

  const DEFAULT = DEFAULT_MATERIAL;
  const matReg = new Map();   // material -> { id, name }
  const imgReg = new Map();   // image    -> { texId, videoId, file }
  const objects = [];
  const connections = [];
  const conn = (type, a, b, prop) => {
    const props = [S(type), L(a), L(b)];
    if (prop) props.push(S(prop));
    connections.push(N('C', props));
  };

  let nModels = 0, nGeoms = 0;

  ir.meshes.forEach((m, mi) => {
    const verts = (m.positions.length / 3) | 0;
    if (!verts) return;
    let tris = 0;
    for (const p of m.prims) tris += (p.indices.length / 3) | 0;
    if (!tris) return;

    // local material list (order = connection order = index in Materials layer)
    const locals = [];
    for (const p of m.prims) {
      const mm = p.material || DEFAULT;
      if (!locals.includes(mm)) locals.push(mm);
    }

    const corner = new Int32Array(tris * 3);
    const poly = new Int32Array(tris * 3);
    const matIdx = new Int32Array(tris);
    let t = 0;
    for (const p of m.prims) {
      const li = locals.indexOf(p.material || DEFAULT);
      const idx = p.indices;
      for (let i = 0; i + 2 < idx.length; i += 3) {
        corner[t * 3] = idx[i]; corner[t * 3 + 1] = idx[i + 1]; corner[t * 3 + 2] = idx[i + 2];
        poly[t * 3] = idx[i]; poly[t * 3 + 1] = idx[i + 1]; poly[t * 3 + 2] = -idx[i + 2] - 1;
        matIdx[t] = li; t++;
      }
    }

    const geoId = nextId(), modelId = nextId();
    const meshName = sanitizeName(m.name, 'mesh' + mi);

    const geoChildren = [
      N('Properties70'),
      N('GeometryVersion', [I(124)]),
      N('Vertices', [['d', Float64Array.from(m.positions)]]),
      N('PolygonVertexIndex', [['i', poly]]),
    ];
    const layer = [N('Version', [I(100)])];
    if (m.normals) {
      geoChildren.push(N('LayerElementNormal', [I(0)], [
        N('Version', [I(101)]), N('Name', [S('')]),
        N('MappingInformationType', [S('ByPolygonVertex')]),
        N('ReferenceInformationType', [S('IndexToDirect')]),
        N('Normals', [['d', Float64Array.from(m.normals)]]),
        N('NormalsIndex', [['i', corner]]),
      ]));
      layer.push(N('LayerElement', [], [N('Type', [S('LayerElementNormal')]), N('TypedIndex', [I(0)])]));
    }
    if (m.uvs) {
      geoChildren.push(N('LayerElementUV', [I(0)], [
        N('Version', [I(101)]), N('Name', [S('UVMap')]),
        N('MappingInformationType', [S('ByPolygonVertex')]),
        N('ReferenceInformationType', [S('IndexToDirect')]),
        N('UV', [['d', Float64Array.from(m.uvs)]]),
        N('UVIndex', [['i', corner]]),
      ]));
      layer.push(N('LayerElement', [], [N('Type', [S('LayerElementUV')]), N('TypedIndex', [I(0)])]));
    }
    const single = locals.length === 1;
    geoChildren.push(N('LayerElementMaterial', [I(0)], [
      N('Version', [I(101)]), N('Name', [S('')]),
      N('MappingInformationType', [S(single ? 'AllSame' : 'ByPolygon')]),
      N('ReferenceInformationType', [S('IndexToDirect')]),
      N('Materials', [['i', single ? Int32Array.of(0) : matIdx]]),
    ]));
    layer.push(N('LayerElement', [], [N('Type', [S('LayerElementMaterial')]), N('TypedIndex', [I(0)])]));
    geoChildren.push(N('Layer', [I(0)], layer));

    objects.push(N('Geometry', [L(geoId), objName(meshName, 'Geometry'), S('Mesh')], geoChildren));
    objects.push(N('Model', [L(modelId), objName(meshName, 'Model'), S('Mesh')], [
      N('Version', [I(232)]),
      N('Properties70', [], [
        P('InheritType', 'enum', '', '', I(1)),
        P('DefaultAttributeIndex', 'int', 'Integer', '', I(0)),
      ]),
      N('MultiLayer', [I(0)]),
      N('MultiTakeMode', [I(0)]),
      N('Shading', [['C', 1]]),
      N('Culling', [S('CullingOff')]),
    ]));
    nGeoms++; nModels++;
    conn('OO', modelId, 0);
    conn('OO', geoId, modelId);

    for (const mm of locals) {
      let reg = matReg.get(mm);
      if (!reg) {
        reg = { id: nextId(), name: sanitizeName(mm.name, 'material') };
        matReg.set(mm, reg);
        const c = mm.color || [0.8, 0.8, 0.8];
        objects.push(N('Material', [L(reg.id), objName(reg.name, 'Material'), S('')], [
          N('Version', [I(102)]),
          N('ShadingModel', [S('phong')]),
          N('MultiLayer', [I(0)]),
          N('Properties70', [], [
            P('AmbientColor', 'Color', '', 'A', D(0), D(0), D(0)),
            P('DiffuseColor', 'Color', '', 'A', D(c[0]), D(c[1]), D(c[2])),
            P('SpecularColor', 'Color', '', 'A', D(0.2), D(0.2), D(0.2)),
            P('Shininess', 'Number', '', 'A', D(32)),
            P('Opacity', 'Number', '', 'A', D(mm.opacity == null ? 1 : mm.opacity)),
          ]),
        ]));
        if (mm.image) {
          let img = imgReg.get(mm.image);
          if (!img) {
            img = {
              texId: nextId(), videoId: nextId(),
              file: `${base}_tex${imgReg.size + 1}.${mm.image.ext || 'png'}`,
            };
            imgReg.set(mm.image, img);
            objects.push(N('Texture', [L(img.texId), objName(img.file, 'Texture'), S('')], [
              N('Type', [S('TextureVideoClip')]),
              N('Version', [I(202)]),
              N('TextureName', [S(`${img.file}\u0000\u0001Texture`)]),
              N('Media', [S(`${img.file}\u0000\u0001Video`)]),
              N('FileName', [S(img.file)]),
              N('RelativeFilename', [S(img.file)]),
              N('ModelUVTranslation', [D(0), D(0)]),
              N('ModelUVScaling', [D(1), D(1)]),
              N('Texture_Alpha_Source', [S('None')]),
              N('Cropping', [I(0), I(0), I(0), I(0)]),
            ]));
            objects.push(N('Video', [L(img.videoId), objName(img.file, 'Video'), S('Clip')], [
              N('Type', [S('Clip')]),
              N('Properties70', [], [P('Path', 'KString', 'XRefUrl', '', S(img.file))]),
              N('UseMipMap', [I(0)]),
              N('Filename', [S(img.file)]),
              N('RelativeFilename', [S(img.file)]),
              N('Content', [['R', mm.image.bytes]]),
            ]));
            conn('OO', img.videoId, img.texId);
          }
          conn('OP', img.texId, reg.id, 'DiffuseColor');
        }
      }
      conn('OO', reg.id, modelId);
    }
  });

  if (!nModels) throw new Error('There are no triangles to export.');

  const nMat = matReg.size, nTex = imgReg.size;
  const defs = [
    N('Version', [I(100)]),
    N('Count', [I(1 + nModels + nGeoms + nMat + nTex * 2)]),
    N('ObjectType', [S('GlobalSettings')], [N('Count', [I(1)])]),
    N('ObjectType', [S('Model')], [N('Count', [I(nModels)])]),
    N('ObjectType', [S('Geometry')], [N('Count', [I(nGeoms)])]),
    N('ObjectType', [S('Material')], [N('Count', [I(nMat)])]),
  ];
  if (nTex) {
    defs.push(N('ObjectType', [S('Texture')], [N('Count', [I(nTex)])]));
    defs.push(N('ObjectType', [S('Video')], [N('Count', [I(nTex)])]));
  }

  const unitFactor = FBX_UNITS[unit] || 100;
  const now = new Date();
  const top = [
    N('FBXHeaderExtension', [], [
      N('FBXHeaderVersion', [I(1003)]),
      N('FBXVersion', [I(7400)]),
      N('EncryptionType', [I(0)]),
      N('CreationTimeStamp', [], [
        N('Version', [I(1000)]),
        N('Year', [I(now.getUTCFullYear())]), N('Month', [I(now.getUTCMonth() + 1)]), N('Day', [I(now.getUTCDate())]),
        N('Hour', [I(now.getUTCHours())]), N('Minute', [I(now.getUTCMinutes())]),
        N('Second', [I(now.getUTCSeconds())]), N('Millisecond', [I(0)]),
      ]),
      N('Creator', [S(CREATOR)]),
      N('SceneInfo', [S('GlobalInfo\u0000\u0001SceneInfo'), S('UserData')], [
        N('Type', [S('UserData')]),
        N('Version', [I(100)]),
        N('MetaData', [], [
          N('Version', [I(100)]), N('Title', [S(base)]), N('Subject', [S('')]),
          N('Author', [S('WonderMayank')]), N('Keywords', [S('')]), N('Revision', [S('')]),
          N('Comment', [S('Converted in the browser with 3d.wondermayank.in/3d-converter')]),
        ]),
        N('Properties70', [], [
          P('Original', 'Compound', '', ''),
          P('Original|ApplicationVendor', 'KString', '', '', S('WonderMayank')),
          P('Original|ApplicationName', 'KString', '', '', S('3D Model Converter')),
          P('Original|ApplicationVersion', 'KString', '', '', S('1.0')),
        ]),
      ]),
    ]),
    N('FileId', [['R', FILE_ID]]),
    N('CreationTime', [S('1970-01-01 10:00:00:000')]),
    N('Creator', [S(CREATOR)]),
    N('GlobalSettings', [], [
      N('Version', [I(1000)]),
      N('Properties70', [], [
        P('UpAxis', 'int', 'Integer', '', I(1)),
        P('UpAxisSign', 'int', 'Integer', '', I(1)),
        P('FrontAxis', 'int', 'Integer', '', I(2)),
        P('FrontAxisSign', 'int', 'Integer', '', I(1)),
        P('CoordAxis', 'int', 'Integer', '', I(0)),
        P('CoordAxisSign', 'int', 'Integer', '', I(1)),
        P('OriginalUpAxis', 'int', 'Integer', '', I(1)),
        P('OriginalUpAxisSign', 'int', 'Integer', '', I(1)),
        P('UnitScaleFactor', 'double', 'Number', '', D(unitFactor)),
        P('OriginalUnitScaleFactor', 'double', 'Number', '', D(unitFactor)),
        P('AmbientColor', 'ColorRGB', 'Color', '', D(0), D(0), D(0)),
      ]),
    ]),
    N('Documents', [], [
      N('Count', [I(1)]),
      N('Document', [L(1000000001), S(''), S('Scene')], [
        N('Properties70', [], [
          P('SourceObject', 'object', '', ''),
          P('ActiveAnimStackName', 'KString', '', '', S('')),
        ]),
        N('RootNode', [L(0)]),
      ]),
    ]),
    N('References'),
    N('Definitions', [], defs),
    N('Objects', [], objects),
    N('Connections', [], connections),
    N('Takes', [], [N('Current', [S('')])]),
  ];

  const bytes = serializeFBX(top, 7400);
  return [{ name: base + '.fbx', mime: 'application/octet-stream', parts: [bytes] }];
}

/* ---------------------------------------------------------------------- ZIP */

let CRC_TABLE = null;
function crc32(bytes) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Build a store-only (no compression) ZIP.
 * entries: [{ name: string, blob: Blob }]  ->  Blob
 */
export async function makeZip(entries) {
  const parts = [];
  const central = [];
  let offset = 0;
  const d = new Date();
  const dosTime = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff;
  const dosDate = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;

  for (const e of entries) {
    const data = new Uint8Array(await e.blob.arrayBuffer());
    const nameBytes = enc.encode(e.name);
    const crc = crc32(data);
    if (data.length > 0xfffffffe) throw new Error('A file is too large to put into a ZIP (4 GB limit).');

    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
    lh.setUint16(26, nameBytes.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), nameBytes, data);

    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, dosTime, true);
    ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true);
    ch.setUint32(24, data.length, true); ch.setUint16(28, nameBytes.length, true);
    ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true);
    ch.setUint16(36, 0, true); ch.setUint32(38, 0, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), nameBytes);

    offset += 30 + nameBytes.length + data.length;
  }

  let cdSize = 0;
  for (const c of central) cdSize += c.length;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(4, 0, true); end.setUint16(6, 0, true);
  end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true); end.setUint16(20, 0, true);

  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}
