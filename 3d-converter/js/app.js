/*!
 * 3D Model Converter — app controller
 * Convert GLB, OBJ, STL and FBX in the browser. No upload.
 * By WonderMayank — https://wondermayank.in
 */
import { toast, toastError, toastWarn, toastInfo, toastSuccess } from './toast.js';
import { makeZip } from './exporters.js';
import {
  loadEngine, parseModel, applyOptions, exportModel, disposeObject, Viewer, UserError,
  MODEL_EXTS, COMPANION_EXTS, extOf, stripExt, baseName, formatBytes,
} from './engine.js';

const $ = (id) => document.getElementById(id);
const LS = {
  get(k, d) { try { const v = localStorage.getItem('wm3d.' + k); return v == null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('wm3d.' + k, v); } catch { /* private mode */ } },
};

const MAX_FILE = 1.5 * 1024 * 1024 * 1024;
const BIG_FILE = 200 * 1024 * 1024;

const state = {
  items: [],
  companions: new Map(),
  activeId: null,
  preview: null,          // { itemId, model, pivot }
  engine: null,
  viewer: null,
  viewerFailed: false,
  target: 'glb',
  results: [],
  converting: false,
  seq: 0,
};

/* ------------------------------------------------------------------ helpers */

const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach((c) => c != null && n.append(c));
  return n;
};
const fmtInt = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString() : '—');
const fmtDim = (n) => {
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  const a = Math.abs(n);
  return a >= 1000 ? Math.round(n).toLocaleString() : a >= 1 ? n.toFixed(2) : n.toPrecision(3);
};
const tick = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const errMsg = (e) => (e instanceof UserError ? e.message : (e && e.message) || String(e));

/* -------------------------------------------------------------------- theme */

function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  const b = $('themeBtn');
  b.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  if (state.viewer) state.viewer.setDark(t === 'dark');
}
function initTheme() {
  const saved = LS.get('theme', '');
  const t = saved || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  applyTheme(t);
  $('themeBtn').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    LS.set('theme', next);
    applyTheme(next);
  });
}

/* ------------------------------------------------------------------- engine */

async function ensureEngine() {
  if (!state.engine) {
    setViewEmpty('Loading the 3D engine…');
    try { state.engine = await loadEngine(); }
    catch (e) { setViewEmpty('Your model appears here'); throw e; }
    setViewEmpty('Your model appears here');
  }
  if (!state.viewer && !state.viewerFailed) {
    try {
      state.viewer = new Viewer(state.engine, $('viewport'));
      state.viewer.setDark(document.documentElement.dataset.theme === 'dark');
      state.viewer.setGrid($('tGrid').getAttribute('aria-pressed') === 'true');
      if (state.preview) state.viewer.setModel(state.preview.pivot);
    } catch (e) {
      state.viewerFailed = true;
      toastWarn('3D preview unavailable', 'Your browser could not start WebGL, so the live preview is off.', 'Converting still works normally.');
    }
  }
  return state.engine;
}

function preloadEngine() {
  ensureEngine().then(warmOfflineCache).catch((e) => {
    toast({
      type: 'error', id: 'engine-fail', title: '3D engine didn’t load',
      message: errMsg(e), hint: e.hint || '',
      actions: [{ label: 'Retry', onClick: preloadEngine }], timeout: 0,
    });
  });
}

function setViewEmpty(text) {
  const p = $('viewEmpty').querySelector('p');
  if (p) p.textContent = text;
}
function showBusy(text) { $('viewBusyText').textContent = text; $('viewBusy').hidden = false; }
function hideBusy() { $('viewBusy').hidden = true; }

/* ------------------------------------------------------------------ options */

const DEFAULTS = { scale: '1', axis: 'keep', origin: 'keep', stlmode: 'binary', fbxUnit: 'm', anims: true };

function readOptions() {
  return {
    scale: parseFloat($('scale').value),
    axis: $('axis').value,
    origin: $('origin').value,
    stlBinary: document.querySelector('input[name="stlmode"]:checked').value === 'binary',
    fbxUnit: $('fbxUnit').value,
    animations: $('optAnims').checked,
  };
}

function scaleValid() {
  const v = parseFloat($('scale').value);
  return Number.isFinite(v) && v > 0;
}

function saveOptions() {
  const o = readOptions();
  LS.set('opts', JSON.stringify({
    scale: $('scale').value, axis: o.axis, origin: o.origin, stlmode: o.stlBinary ? 'binary' : 'ascii',
    fbxUnit: o.fbxUnit, anims: o.animations,
  }));
  LS.set('target', state.target);
}

function writeOptions(o) {
  $('scale').value = o.scale;
  $('axis').value = o.axis;
  $('origin').value = o.origin;
  document.querySelector(`input[name="stlmode"][value="${o.stlmode}"]`).checked = true;
  $('fbxUnit').value = o.fbxUnit;
  $('optAnims').checked = !!o.anims;
  syncScaleChips();
}

function loadOptions() {
  let o = { ...DEFAULTS };
  try { o = { ...DEFAULTS, ...JSON.parse(LS.get('opts', '{}')) }; } catch { /* ignore */ }
  writeOptions(o);
  const t = LS.get('target', 'glb');
  setTarget(['glb', 'obj', 'stl', 'fbx'].includes(t) ? t : 'glb', true);
}

function syncScaleChips() {
  const v = parseFloat($('scale').value);
  document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('is-on', parseFloat(c.dataset.scale) === v));
  $('scale').setAttribute('aria-invalid', scaleValid() ? 'false' : 'true');
}

const NOTES = {
  glb: '<b>GLB</b> keeps meshes, colors, textures and animations in one compact file — perfect for the web, AR and game engines.',
  obj: '<b>OBJ</b> is saved with an <b>.mtl</b> material file and texture images, so you get a ZIP. Animations are not supported.',
  stl: '<b>STL</b> stores geometry only — colors, textures and animations are dropped. Ideal for 3D printing.',
  fbx: '<b>FBX</b> keeps meshes, colors and base-color textures (static pose). Animations are not exported.',
};

function setTarget(fmt, silent) {
  state.target = fmt;
  const radio = document.querySelector(`input[name="fmt"][value="${fmt}"]`);
  if (radio) radio.checked = true;
  $('formatNote').innerHTML = NOTES[fmt];
  $('optStl').hidden = fmt !== 'stl';
  $('optFbx').hidden = fmt !== 'fbx';
  $('optGlb').hidden = fmt !== 'glb';
  updateConvertButton();
  if (!silent) saveOptions();
}

let optTimer = 0;
function onOptionsChanged() {
  syncScaleChips();
  saveOptions();
  clearTimeout(optTimer);
  optTimer = setTimeout(() => { applyOptionsToPreview(true); }, 80);
}

function applyOptionsToPreview(reframe) {
  const p = state.preview;
  if (!p || !state.engine) return;
  if (!scaleValid()) return;
  applyOptions(state.engine, p.pivot, p.model.root, readOptions());
  showSize();
  if (state.viewer) { if (reframe) state.viewer.frame(); else state.viewer.refresh(); }
  hintScale();
}

function showSize() {
  const p = state.preview;
  if (!p || !state.engine) { $('sSize').textContent = '—'; return; }
  const box = new state.engine.THREE.Box3().setFromObject(p.pivot);
  if (box.isEmpty()) { $('sSize').textContent = '—'; return; }
  const s = box.getSize(new state.engine.THREE.Vector3());
  $('sSize').textContent = `${fmtDim(s.x)} × ${fmtDim(s.y)} × ${fmtDim(s.z)} units`;
}

function hintScale() {
  const p = state.preview;
  const item = p && state.items.find((i) => i.id === p.itemId);
  if (!item || item.hinted || parseFloat($('scale').value) !== 1) return;
  const box = new state.engine.THREE.Box3().setFromObject(p.pivot);
  if (box.isEmpty()) return;
  const s = box.getSize(new state.engine.THREE.Vector3());
  const max = Math.max(s.x, s.y, s.z);
  if (max > 2000) {
    item.hinted = true;
    toastInfo('This model is very large', `It spans about ${fmtDim(max)} units. If it was built in centimeters or millimeters, try the ×0.01 or ×0.001 scale preset.`);
  } else if (max > 0 && max < 0.01) {
    item.hinted = true;
    toastInfo('This model is very small', `It spans only about ${fmtDim(max)} units. Try the ×100 or ×1000 scale preset.`);
  }
}

/* -------------------------------------------------------------------- files */

function classify(file) {
  const ext = extOf(file.name);
  if (MODEL_EXTS.includes(ext)) return 'model';
  if (COMPANION_EXTS.includes(ext)) return 'extra';
  return 'other';
}

async function addFiles(fileList) {
  const files = [...fileList].filter(Boolean);
  if (!files.length) return;

  const models = [], extras = [], other = [];
  files.forEach((f) => { const c = classify(f); (c === 'model' ? models : c === 'extra' ? extras : other).push(f); });

  if (other.length) {
    const exts = [...new Set(other.map((f) => '.' + (extOf(f.name) || '?')))];
    let hint = 'Supported: GLB, OBJ, STL, FBX — plus MTL and image files for OBJ materials.';
    if (exts.includes('.gltf')) hint = 'GLTF isn’t supported directly — export it as a single .glb file and add that.';
    else if (exts.includes('.zip')) hint = 'Unzip the archive first, then drop the model files (or the whole folder).';
    else if (exts.some((e) => ['.blend', '.max', '.ma', '.mb', '.c4d', '.dae', '.3ds', '.ply', '.usdz'].includes(e))) hint = 'Export the model as GLB, OBJ, STL or FBX from your 3D app first.';
    toastError(
      other.length === 1 ? `“${other[0].name}” can’t be converted` : `${other.length} files can’t be converted`,
      `Unsupported file type: ${exts.join(', ')}`, hint,
    );
  }

  extras.forEach((f) => state.companions.set(f.name.toLowerCase(), f));

  let added = 0, dup = 0;
  for (const f of models) {
    if (f.size === 0) { toastError(`“${f.name}” is empty`, 'The file has 0 bytes, so there is nothing to convert.'); continue; }
    if (f.size > MAX_FILE) { toastError(`“${f.name}” is too large`, `${formatBytes(f.size)} is more than a browser can safely handle (limit ≈ 1.5 GB).`); continue; }
    if (state.items.some((i) => i.file.name === f.name && i.file.size === f.size && i.file.lastModified === f.lastModified)) { dup++; continue; }
    if (f.size > BIG_FILE) toastInfo('Large file', `“${f.name}” is ${formatBytes(f.size)} — reading it may take a moment.`);
    state.items.push({ id: ++state.seq, file: f, name: f.name, ext: extOf(f.name), size: f.size, status: 'new', error: '', stats: null });
    added++;
  }
  if (dup) toastInfo('Already added', plural(dup, 'file') + ' skipped because ' + (dup === 1 ? 'it is' : 'they are') + ' already in the list.');

  if (extras.length && !models.length && !state.items.length) {
    toastInfo('Now add a model', `${plural(extras.length, 'supporting file')} saved. Add a GLB, OBJ, STL or FBX to use ${extras.length === 1 ? 'it' : 'them'}.`);
  }

  renderQueue();
  updateConvertButton();

  const active = state.items.find((i) => i.id === state.activeId);
  if (!active && state.items.length) {
    selectItem(state.items[0].id);
  } else if (extras.length && active && (active.ext === 'obj' || active.ext === 'fbx')) {
    selectItem(active.id, true); // materials / textures may have just arrived
  }
  if (added && state.items.length === added) $('queueWrap').scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
}

async function filesFromDataTransfer(dt) {
  const entries = [];
  const items = dt.items ? [...dt.items] : [];
  for (const it of items) {
    if (it.kind !== 'file') continue;
    const entry = it.webkitGetAsEntry ? it.webkitGetAsEntry() : null;
    if (entry) entries.push(entry); else { const f = it.getAsFile(); if (f) entries.push(f); }
  }
  if (!entries.length) return [...dt.files];
  const out = [];
  const walk = async (entry) => {
    if (entry instanceof File) { out.push(entry); return; }
    if (entry.isFile) {
      await new Promise((res) => entry.file((f) => { out.push(f); res(); }, () => res()));
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      for (;;) {
        const batch = await new Promise((res) => reader.readEntries(res, () => res([])));
        if (!batch.length) break;
        for (const e of batch) await walk(e);
      }
    }
  };
  for (const e of entries) await walk(e);
  return out;
}

function removeItem(id) {
  const idx = state.items.findIndex((i) => i.id === id);
  if (idx < 0) return;
  state.items.splice(idx, 1);
  if (state.activeId === id) {
    state.activeId = null;
    clearPreview();
    if (state.items.length) selectItem(state.items[Math.min(idx, state.items.length - 1)].id);
  }
  renderQueue();
  updateConvertButton();
}

function clearAll() {
  state.items = [];
  state.companions.clear();
  state.activeId = null;
  clearPreview();
  clearResults();
  renderQueue();
  updateConvertButton();
}

function renderQueue() {
  const wrap = $('queueWrap');
  const list = $('queue');
  list.replaceChildren();
  wrap.hidden = !state.items.length && !state.companions.size;
  state.items.forEach((it) => {
    let meta;
    if (it.status === 'loading') meta = el('span', { text: 'Reading…' });
    else if (it.status === 'error') meta = el('span', { class: 'err', text: it.error || 'Could not be read' });
    else if (it.status === 'ready') meta = el('span', { class: 'ok', text: 'Ready' });
    else meta = el('span', { text: it.ext.toUpperCase() });
    const row = el('li', {
      class: 'queue-item' + (it.id === state.activeId ? ' is-active' : '') + (it.status === 'error' ? ' is-error' : ''),
      tabindex: '0', role: 'button', 'aria-label': `Preview ${it.name}`,
      onclick: () => selectItem(it.id),
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectItem(it.id); } },
    },
    el('span', { class: 'q-badge', text: it.ext.toUpperCase() }),
    el('span', { class: 'q-main' },
      el('span', { class: 'q-name', title: it.name, text: it.name }),
      el('span', { class: 'q-meta' }, el('span', { text: formatBytes(it.size) }), meta)),
    el('button', {
      class: 'q-remove', type: 'button', 'aria-label': `Remove ${it.name}`, title: 'Remove',
      onclick: (e) => { e.stopPropagation(); removeItem(it.id); },
    }, svgX()));
    list.append(row);
  });
  const nExtra = state.companions.size;
  const nModels = state.items.length;
  $('queueCount').textContent = nModels
    ? `${plural(nModels, 'model')}${nExtra ? ` + ${plural(nExtra, 'supporting file')}` : ''}`
    : (nExtra ? plural(nExtra, 'supporting file') + ' (add a model)' : '');
}

function svgX() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '16'); s.setAttribute('height', '16'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', 'M6 6l12 12M18 6L6 18'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '2.2'); p.setAttribute('stroke-linecap', 'round');
  s.append(p);
  return s;
}

/* ------------------------------------------------------------------ preview */

let loadToken = 0;

function clearPreview() {
  loadToken++;
  const p = state.preview;
  state.preview = null;
  if (state.viewer) state.viewer.setModel(null);
  if (p) { p.pivot.remove(p.model.root); disposeObject(p.model.root); }
  $('viewEmpty').hidden = false;
  ['sVerts', 'sTris', 'sMeshes', 'sMats', 'sAnims', 'sSize'].forEach((id) => { $(id).textContent = '—'; });
  hideBusy();
}

async function selectItem(id, force) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  state.activeId = id;
  renderQueue();
  if (!force && state.preview && state.preview.itemId === id) return;
  await loadPreview(item);
}

async function loadPreview(item) {
  const token = ++loadToken;
  item.status = 'loading'; item.error = '';
  renderQueue();
  showBusy(`Reading ${item.name}…`);
  try {
    const E = await ensureEngine();
    await tick();
    const model = await parseModel(E, item, state.companions);
    if (token !== loadToken) { disposeObject(model.root); return; }

    const old = state.preview;
    state.preview = null;
    if (old) { old.pivot.remove(old.model.root); disposeObject(old.model.root); }

    const pivot = new E.THREE.Group();
    pivot.name = 'converter-pivot';
    state.preview = { itemId: item.id, model, pivot };
    if (scaleValid()) applyOptions(E, pivot, model.root, readOptions()); else pivot.add(model.root);
    if (state.viewer) state.viewer.setModel(pivot);

    item.status = 'ready';
    item.stats = model.stats;
    const s = model.stats;
    $('sVerts').textContent = fmtInt(s.vertices);
    $('sTris').textContent = fmtInt(s.triangles);
    $('sMeshes').textContent = fmtInt(s.meshes);
    $('sMats').textContent = fmtInt(s.materials);
    $('sAnims').textContent = fmtInt(model.animations.length);
    showSize();
    $('viewEmpty').hidden = true;
    model.warnings.forEach((w) => toastWarn(item.name, w));
    if (s.ignored) toastInfo('Some parts are skipped', `${item.name} contains ${plural(s.ignored, 'line/point object')} that cannot be converted. Only meshes are kept.`);
    hintScale();
  } catch (e) {
    if (token !== loadToken) return;
    const isEngine = e instanceof UserError && /3D (engine|loaders)/.test(e.message);
    item.status = isEngine ? 'new' : 'error';
    item.error = isEngine ? '' : errMsg(e);
    if (!isEngine) {
      toastError(`Couldn’t open “${item.name}”`, errMsg(e), (e && e.hint) || 'Check that the file is a valid ' + item.ext.toUpperCase() + ' export, then try again.');
      if (state.preview && state.preview.itemId !== item.id) { /* keep previous preview */ } else clearPreview();
    } else {
      toast({ type: 'error', id: 'engine-fail', title: '3D engine didn’t load', message: e.message, hint: e.hint, actions: [{ label: 'Retry', onClick: () => selectItem(item.id, true) }], timeout: 0 });
    }
  } finally {
    if (token === loadToken) hideBusy();
    renderQueue();
    updateConvertButton();
  }
}

/* ------------------------------------------------------------------ convert */

function updateConvertButton() {
  const btn = $('convertBtn');
  const usable = state.items.filter((i) => i.status !== 'error').length;
  btn.disabled = state.converting || usable === 0;
  const fmt = state.target.toUpperCase();
  $('convertLabel').textContent = state.converting
    ? 'Converting…'
    : usable === 0 ? (state.items.length ? 'Fix or remove the failed files' : 'Add a file to start')
      : `Convert ${plural(usable, 'file')} to ${fmt}`;
  btn.querySelector('.btn-spin').hidden = !state.converting;
}

function setProgress(frac, text) {
  const p = $('progress');
  p.hidden = false;
  const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
  $('progressBar').style.width = pct + '%';
  p.querySelector('[role="progressbar"]').setAttribute('aria-valuenow', String(pct));
  $('progressText').textContent = text || '';
}

function clearResults() {
  state.results.forEach((r) => { r.urls && r.urls.forEach((u) => URL.revokeObjectURL(u)); });
  state.results = [];
  $('results').hidden = true;
  $('resultList').replaceChildren();
  $('downloadAll').hidden = true;
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function uniqueBase(item, used) {
  const base = stripExt(item.name).replace(/[^\w.\-]+/g, '_').replace(/^_+|_+$/g, '') || 'model';
  let name = base, n = 2;
  while (used.has(name.toLowerCase())) name = `${base}-${n++}`;
  used.add(name.toLowerCase());
  return name;
}

async function convertAll() {
  if (state.converting) return;
  const todo = state.items.filter((i) => i.status !== 'error');
  if (!todo.length) { toastError('Nothing to convert', 'Add a GLB, OBJ, STL or FBX file first.'); return; }
  if (!scaleValid()) {
    toastError('Invalid scale', 'Enter a number greater than 0 (for example 1, 0.01 or 100).');
    $('scale').focus();
    return;
  }

  const opts = readOptions();
  const target = state.target;
  state.converting = true;
  updateConvertButton();
  clearResults();
  setProgress(0, 'Starting…');

  let E;
  try { E = await ensureEngine(); }
  catch (e) {
    state.converting = false;
    updateConvertButton();
    $('progress').hidden = true;
    toast({ type: 'error', id: 'engine-fail', title: '3D engine didn’t load', message: errMsg(e), hint: e.hint || '', actions: [{ label: 'Retry', onClick: convertAll }], timeout: 0 });
    return;
  }

  const used = new Set();
  const results = [];
  for (let i = 0; i < todo.length; i++) {
    const item = todo[i];
    const label = `File ${i + 1} of ${todo.length}: ${item.name}`;
    let temp = null;
    try {
      setProgress(i / todo.length, `${label} — reading…`);
      await tick();
      let model, pivot;
      if (state.preview && state.preview.itemId === item.id) {
        model = state.preview.model; pivot = state.preview.pivot;
        applyOptions(E, pivot, model.root, opts);
      } else {
        model = await parseModel(E, item, state.companions);
        pivot = new E.THREE.Group();
        applyOptions(E, pivot, model.root, opts);
        temp = model.root;
        model.warnings.forEach((w) => toastWarn(item.name, w));
      }
      if (target !== 'glb' && model.animations.length) {
        toastInfo(`${item.name}: animations skipped`, `${target.toUpperCase()} output contains the static model only. Choose GLB to keep animations.`);
      }
      if (target === 'stl' && model.stats.textures) {
        toastInfo(`${item.name}: geometry only`, 'STL cannot store colors or textures, so they were left out.');
      }
      setProgress((i + 0.4) / todo.length, `${label} — exporting ${target.toUpperCase()}…`);
      await tick();
      const base = uniqueBase(item, used);
      const out = await exportModel(E, target, pivot, base, opts, model.animations);
      out.warnings.forEach((w) => toastWarn(item.name, w));
      const files = out.files.map((f) => ({ name: f.name, blob: new Blob(f.parts, { type: f.mime }) }));
      const bytes = files.reduce((a, f) => a + f.blob.size, 0);
      results.push({ ok: true, item, base, files, bytes });
      item.status = 'ready';
    } catch (e) {
      console.error(e);
      results.push({ ok: false, item, error: errMsg(e) });
      toastError(`Couldn’t convert “${item.name}”`, errMsg(e), (e && e.hint) || 'Try a different file or other options, or remove it and convert the rest.');
    } finally {
      if (temp) { disposeObject(temp); }
      if (state.preview && state.preview.itemId === item.id && state.viewer) state.viewer.request();
    }
    setProgress((i + 1) / todo.length, `${label} — done`);
  }

  state.results = results;
  state.converting = false;
  updateConvertButton();
  renderQueue();
  renderResults(target);
  $('progress').hidden = true;

  const ok = results.filter((r) => r.ok).length;
  if (ok && ok === results.length) {
    toastSuccess(`Converted ${plural(ok, 'file')} to ${target.toUpperCase()}`, 'Your download is ready below. Nothing was uploaded.');
  } else if (ok) {
    toastWarn(`${ok} of ${results.length} converted`, 'Some files could not be converted — see the list for details.');
  }
  if (ok) $('results').scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
}

function renderResults(target) {
  const list = $('resultList');
  list.replaceChildren();
  const rs = state.results;
  $('results').hidden = !rs.length;
  rs.forEach((r) => {
    if (!r.ok) {
      list.append(el('li', { class: 'result-item is-error' },
        el('span', { class: 'r-badge', text: '!' }),
        el('span', { class: 'r-main' },
          el('span', { class: 'r-name', title: r.item.name, text: r.item.name }),
          el('span', { class: 'r-meta' }, el('span', { class: 'err', text: r.error }))),
        el('span')));
      return;
    }
    const multi = r.files.length > 1;
    const meta = `${formatBytes(r.bytes)} · from ${formatBytes(r.item.size)}${multi ? ` · ${r.files.length} files → ZIP` : ''}`;
    list.append(el('li', { class: 'result-item' },
      el('span', { class: 'r-badge', text: target.toUpperCase() }),
      el('span', { class: 'r-main' },
        el('span', { class: 'r-name', title: multi ? r.base + '.zip' : r.files[0].name, text: multi ? `${r.base}.zip` : r.files[0].name }),
        el('span', { class: 'r-meta', text: meta })),
      el('button', { class: 'dl-btn', type: 'button', onclick: () => downloadResult(r, target) }, dlIcon(), 'Download')));
  });
  const okCount = rs.filter((r) => r.ok).length;
  $('downloadAll').hidden = okCount < 2;
}

function dlIcon() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '18'); s.setAttribute('height', '18'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', 'M12 4v11m0 0l-4-4m4 4l4-4M5 19h14'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
  s.append(p);
  return s;
}

async function downloadResult(r, target) {
  try {
    if (r.files.length === 1) { downloadBlob(r.files[0].blob, r.files[0].name); return; }
    if (!r.zip) r.zip = await makeZip(r.files);
    downloadBlob(r.zip, `${r.base}-${target}.zip`);
  } catch (e) {
    toastError('Could not prepare the download', errMsg(e));
  }
}

async function downloadAll() {
  const ok = state.results.filter((r) => r.ok);
  if (!ok.length) return;
  const btn = $('downloadAll');
  btn.disabled = true;
  try {
    const entries = [];
    ok.forEach((r) => r.files.forEach((f) => entries.push({ name: r.files.length > 1 ? `${r.base}/${f.name}` : f.name, blob: f.blob })));
    const zip = await makeZip(entries);
    downloadBlob(zip, `3d-converter-${state.target}-${new Date().toISOString().slice(0, 10)}.zip`);
    toastSuccess('ZIP ready', `${plural(entries.length, 'file')} packed into one archive.`);
  } catch (e) {
    toastError('Could not create the ZIP', errMsg(e));
  } finally { btn.disabled = false; }
}

/* --------------------------------------------------------------------- tour */

function startTour() {
  if (typeof window.introJs !== 'function') {
    toastWarn('Guided tour unavailable', 'The tour library could not be loaded (are you offline?). Try again once you are connected.');
    return;
  }
  const steps = [
    { title: 'Welcome 👋', intro: 'Convert <b>GLB, OBJ, STL and FBX</b> files into each other — right here in your browser. Your files are <b>never uploaded</b>. Here’s a 30-second tour.' },
    { element: '#dropzone', title: '1 · Add files', intro: 'Drop one or many models here, or click to browse. You can even drop a whole folder. For OBJ, include its <b>.mtl</b> and texture images to keep materials.' },
    { element: '#viewerCard', title: 'Live preview', intro: 'See your model instantly. Drag to rotate, scroll to zoom, right-drag to pan. Use the toolbar for wireframe, grid and fullscreen.' },
    { element: '#formatPicker', title: '2 · Pick the output', intro: 'Choose what you want: <b>GLB</b> for web/AR, <b>OBJ</b> for universal use, <b>STL</b> for 3D printing or <b>FBX</b> for game engines.' },
    { element: '#optionsCard', title: '3 · Fine-tune (optional)', intro: 'Model too big or lying on its side? Change the <b>scale</b>, <b>orientation</b> or <b>position</b>. The preview updates live.' },
    { element: '#convertBtn', title: '4 · Convert', intro: 'Press the button (or <b>Ctrl/⌘ + Enter</b>). Several files are converted as a batch.' },
    { element: '#actionCard', title: 'Download', intro: 'Your converted files appear here. Grab them one by one, or all together as a <b>ZIP</b>.' },
    { element: '#themeBtn', title: 'Light or dark', intro: 'Switch the soft-UI theme to match your eyes (and your room).' },
    { element: '#helpBtn', title: 'That’s it!', intro: 'Open this tour again any time with this button — or press <b>?</b>. Happy converting! ✨' },
  ];
  const tour = typeof window.introJs.tour === 'function' ? window.introJs.tour() : window.introJs();
  tour.setOptions({
    steps, tooltipClass: 'neu-tour', showProgress: true, showBullets: false, exitOnOverlayClick: false,
    nextLabel: 'Next →', prevLabel: '← Back', doneLabel: 'Got it!', skipLabel: '×', hidePrev: true,
    scrollToElement: true, scrollPadding: 70, disableInteraction: true, helperElementPadding: 8,
  });
  const done = () => LS.set('tour', '1');
  if (typeof tour.oncomplete === 'function') tour.oncomplete(done);
  if (typeof tour.onexit === 'function') tour.onexit(done);
  tour.start();
}

/* ---------------------------------------------------------------------- PWA */

let deferredInstall = null;

function initPWA() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
    $('installBtn').hidden = false;
  });
  $('installBtn').addEventListener('click', async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    try { await deferredInstall.userChoice; } catch { /* dismissed */ }
    deferredInstall = null;
    $('installBtn').hidden = true;
  });
  window.addEventListener('appinstalled', () => {
    $('installBtn').hidden = true;
    toastSuccess('Installed', '3D Model Converter is now on your device and works offline.');
  });

  if ('launchQueue' in window && window.launchQueue) {
    window.launchQueue.setConsumer(async (params) => {
      if (!params.files || !params.files.length) return;
      const files = [];
      for (const h of params.files) { try { files.push(await h.getFile()); } catch { /* ignore */ } }
      addFiles(files);
    });
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js', { scope: './' }).then((reg) => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            toast({
              type: 'info', id: 'sw-update', title: 'Update available',
              message: 'A newer version of the converter is ready.',
              actions: [{ label: 'Reload', onClick: () => location.reload() }], timeout: 0,
            });
          }
        });
      });
    }).catch(() => { /* offline mode is optional */ });
  }
}

/** Ask the service worker to keep a copy of every CDN file that was loaded, for offline use. */
function warmOfflineCache() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.ready.then((reg) => {
    const urls = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith('https://cdn.jsdelivr.net/'));
    const draco = 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/';
    ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js'].forEach((f) => urls.push(draco + f));
    if (reg.active) reg.active.postMessage({ type: 'CACHE_URLS', urls: [...new Set(urls)] });
  }).catch(() => {});
}

/* ----------------------------------------------------------------- wiring UI */

function initDragDrop() {
  const dz = $('dropzone');
  const input = $('fileInput');
  const overlay = $('dropOverlay');

  dz.addEventListener('click', () => input.click());
  dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { const f = [...input.files]; input.value = ''; addFiles(f); });

  let depth = 0;
  const hasFiles = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth++; overlay.classList.add('show'); dz.classList.add('is-over'); });
  window.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  window.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) { overlay.classList.remove('show'); dz.classList.remove('is-over'); } });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0; overlay.classList.remove('show'); dz.classList.remove('is-over');
    filesFromDataTransfer(e.dataTransfer).then(addFiles).catch((err) => toastError('Could not read the dropped items', errMsg(err)));
  });
}

function initUI() {
  document.querySelectorAll('input[name="fmt"]').forEach((r) => r.addEventListener('change', () => setTarget(r.value)));
  document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => { $('scale').value = c.dataset.scale; onOptionsChanged(); }));
  ['scale', 'axis', 'origin', 'fbxUnit', 'optAnims'].forEach((id) => $(id).addEventListener(id === 'scale' ? 'input' : 'change', onOptionsChanged));
  document.querySelectorAll('input[name="stlmode"]').forEach((r) => r.addEventListener('change', onOptionsChanged));
  $('resetOpts').addEventListener('click', () => { writeOptions(DEFAULTS); onOptionsChanged(); toastInfo('Options reset', 'Scale ×1, original orientation and position.'); });

  $('convertBtn').addEventListener('click', convertAll);
  $('downloadAll').addEventListener('click', downloadAll);
  $('clearBtn').addEventListener('click', clearAll);
  $('helpBtn').addEventListener('click', startTour);

  $('tReset').addEventListener('click', () => state.viewer && state.viewer.frame());
  $('tWire').addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on)); e.currentTarget.classList.toggle('is-on', on);
    state.viewer && state.viewer.setWireframe(on);
  });
  $('tGrid').addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on)); e.currentTarget.classList.toggle('is-on', on);
    state.viewer && state.viewer.setGrid(on);
  });
  $('tFull').addEventListener('click', () => {
    const v = $('viewport');
    if (document.fullscreenElement) document.exitFullscreen();
    else if (v.requestFullscreen) v.requestFullscreen().catch(() => toastWarn('Fullscreen blocked', 'Your browser did not allow fullscreen for the preview.'));
    else toastWarn('Fullscreen not supported', 'This browser cannot show the preview in fullscreen.');
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); convertAll(); return; }
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if (e.key === '?' && !typing && !e.ctrlKey && !e.metaKey) startTour();
  });

  window.addEventListener('error', (e) => {
    const msg = e && e.message;
    if (!msg || /ResizeObserver loop/i.test(msg) || /Script error/i.test(msg)) return;
    toastError('Something went wrong', msg, 'If this keeps happening, reload the page and try again.');
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e && e.reason;
    const msg = r && (r.message || String(r));
    if (!msg || /AbortError|ResizeObserver/i.test(msg)) return;
    toastError('Something went wrong', msg, 'If this keeps happening, reload the page and try again.');
  });
  window.addEventListener('offline', () => toastInfo('You are offline', 'Converting keeps working once the 3D engine has loaded at least once.'));
}

function boot() {
  initTheme();
  initUI();
  initDragDrop();
  loadOptions();
  initPWA();
  renderQueue();
  updateConvertButton();
  preloadEngine();

  const params = new URLSearchParams(location.search);
  if (!LS.get('tour', '') && !params.has('notour')) {
    setTimeout(() => { if (!state.items.length && !document.querySelector('.introjs-tooltip')) startTour(); }, 1200);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
