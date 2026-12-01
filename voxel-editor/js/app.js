/* Voxel Editor UI, tools, history, file I/O, tour and PWA glue. By WonderMayank - https://wondermayank.in */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var LS = {
    get: function (k) { try { return localStorage.getItem('voxel-editor:' + k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem('voxel-editor:' + k, v); return true; } catch (e) { return false; } }
  };

  /* ---------- toasts ---------- */
  var ICONS = { success: 'i-ok', error: 'i-err', warn: 'i-warn', info: 'i-info' };
  function toast(type, title, msg, opt) {
    opt = opt || {};
    var host = $('#toasts'), el = document.createElement('div'), ms = opt.ms || (type === 'error' ? 7000 : 3800);
    el.className = 'toast ' + type; el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = '<div class="ic"><svg class="i"><use href="#' + ICONS[type] + '"/></svg></div><div class="tt"><b></b><p></p></div>' +
      '<button class="x" aria-label="Dismiss"><svg class="i" style="width:16px;height:16px"><use href="#i-x"/></svg></button><div class="bar" style="animation-duration:' + ms + 'ms"></div>';
    $('b', el).textContent = title; $('p', el).textContent = msg || '';
    if (!msg) $('p', el).remove();
    if (opt.action) {
      var a = document.createElement('button'); a.className = 'act'; a.textContent = opt.label || 'Undo';
      a.onclick = function () { opt.action(); close(); }; $('.tt', el).appendChild(a);
    }
    var timer = setTimeout(close, ms);
    function close() { clearTimeout(timer); if (!el.parentNode) return; el.classList.add('out'); setTimeout(function () { el.remove(); }, 220); }
    $('.x', el).onclick = close;
    el.onmouseenter = function () { clearTimeout(timer); $('.bar', el).style.animationPlayState = 'paused'; };
    el.onmouseleave = function () { timer = setTimeout(close, 1500); $('.bar', el).style.animationPlayState = 'running'; };
    while (host.children.length > 3) host.firstChild.remove();
    host.appendChild(el);
  }
  window.addEventListener('error', function (e) {
    if (/ResizeObserver/.test(e.message || '')) return;
    var t = Date.now(); if (t - (window.__lastErr || 0) < 4000) return; window.__lastErr = t;
    toast('error', 'Something went wrong', (e.message || 'Unexpected error') + '. Your work is autosaved.');
  });
  window.addEventListener('unhandledrejection', function (e) { toast('error', 'Unexpected error', String((e.reason && e.reason.message) || e.reason || 'Promise rejected')); });

  /* ---------- engine guard ---------- */
  var loader = $('#loader');
  if (!window.THREE || !window.Engine) {
    loader.innerHTML = '<div style="text-align:center;padding:20px;max-width:340px;line-height:1.6">Could not load the 3D engine.<br><span style="font:600 12px var(--fb);color:var(--mut)">Check your internet connection and reload. After the first successful load the editor works offline.</span></div>';
    toast('error', '3D engine failed to load', 'Three.js could not be downloaded. Check your connection and reload.', { ms: 10000 });
    return;
  }
  var E = window.Engine, EL = window.VoxelElements;
  if (!E.init($('#viewport'))) {
    loader.innerHTML = '<div style="text-align:center;padding:20px;max-width:340px;line-height:1.6">WebGL is not available.<br><span style="font:600 12px var(--fb);color:var(--mut)">Enable hardware acceleration or try another browser.</span></div>';
    toast('error', 'WebGL unavailable', 'This browser or device cannot run the 3D canvas.', { ms: 10000 });
    return;
  }
  E.on('error', function (m) { toast('error', '3D error', m); });
  setTimeout(function () { loader.classList.add('gone'); }, 250);

  /* ---------- state ---------- */
  var S = { tool: 'add', sel: EL.list[0], mx: false, mz: false, cat: 'All', q: '', boxStart: null, recent: [], undo: [], redo: [], hover: null };
  var HINTS = {
    add: ['ADD', 'Tap to place a block. Drag to orbit, right-drag to pan.'],
    erase: ['ERASE', 'Tap a block to remove it.'],
    paint: ['PAINT', 'Tap a block to recolour it with the selected block.'],
    pick: ['PICK', 'Tap a block to copy its type.'],
    box: ['BOX', 'Tap two corners to fill a box. Shift+tap = erase. Tap blocks to set height.']
  };
  var GHOST = { add: null, erase: '#e5484d', paint: null, pick: '#3b82f6', box: null };

  /* ---------- helpers ---------- */
  function swCss(e) {
    var h = e.hex, k = e.kind;
    if (k === 'glow') return 'background:' + h + ';box-shadow:0 0 12px ' + h + ',2px 2px 5px var(--sd)';
    if (k === 'glass') return 'background:linear-gradient(135deg,' + h + 'dd,' + h + '66)';
    if (k === 'metal') return 'background:linear-gradient(135deg,#ffffffaa 0%,' + h + ' 38%,' + h + ' 62%,#00000055 100%)';
    if (k === 'candy') return 'background:radial-gradient(circle at 30% 28%,#fffffff0 0 12%,' + h + ' 46%)';
    if (k === 'noise') return 'background-color:' + h + ';background-image:radial-gradient(#0003 1px,transparent 1.3px);background-size:5px 5px';
    if (k === 'pat_brick') return 'background-color:' + h + ';background-image:linear-gradient(#0004 1px,transparent 1px),linear-gradient(90deg,#0004 1px,transparent 1px);background-size:100% 33%,50% 66%';
    if (k === 'pat_checker') return 'background-color:' + h + ';background-image:conic-gradient(#0003 25%,transparent 0 50%,#0003 0 75%,transparent 0);background-size:50% 50%';
    if (k === 'pat_stripe') return 'background-color:' + h + ';background-image:repeating-linear-gradient(90deg,#0003 0 3px,transparent 3px 7px)';
    if (k === 'pat_dots') return 'background-color:' + h + ';background-image:radial-gradient(#0005 2px,transparent 2.4px);background-size:11px 11px';
    if (k === 'pat_grid') return 'background-color:' + h + ';background-image:linear-gradient(#0003 2px,transparent 2px),linear-gradient(90deg,#0003 2px,transparent 2px);background-size:50% 50%';
    if (k === 'pat_weave') return 'background-color:' + h + ';background-image:repeating-linear-gradient(45deg,#0003 0 2px,transparent 2px 6px),repeating-linear-gradient(-45deg,#0003 0 2px,transparent 2px 6px)';
    return 'background:' + h;
  }
  function find(name) { for (var i = 0; i < EL.list.length; i++) if (EL.list[i].name === name) return EL.list[i].id; return 0; }

  /* ---------- library UI ---------- */
  function renderChips() {
    var cats = ['All'].concat(EL.cats); if (EL.custom.length) cats.push('Custom');
    $('#chips').innerHTML = cats.map(function (c) {
      var n = c === 'All' ? EL.count() : c === 'Custom' ? EL.custom.length : EL.list.filter(function (e) { return e.cat === c; }).length;
      return '<button class="chip' + (S.cat === c ? ' on' : '') + '" data-cat="' + c + '">' + c + '<em>' + n + '</em></button>';
    }).join('');
  }
  function renderGrid() {
    var q = S.q.trim().toLowerCase(), words = q ? q.split(/\s+/) : [];
    var all = EL.list.concat(EL.custom).filter(function (e) {
      if (S.cat !== 'All' && e.cat !== S.cat) return false;
      var n = (e.name + ' ' + e.cat).toLowerCase(); return words.every(function (w) { return n.indexOf(w) >= 0; });
    });
    $('#grid').innerHTML = all.length ? all.map(function (e) {
      return '<button class="sw' + (e.id === S.sel.id ? ' on' : '') + '" role="option" aria-selected="' + (e.id === S.sel.id) + '" data-id="' + e.id + '" title="' + e.name + '" aria-label="' + e.name + '" style="' + swCss(e) + '"></button>';
    }).join('') : '<div class="empty">No blocks match "' + q.replace(/[<>&"]/g, '') + '"</div>';
  }
  function renderRecent() {
    $('#recent').innerHTML = S.recent.length ? '<small>Recent</small>' + S.recent.map(function (id) {
      var e = EL.byId(id); return e ? '<button class="sw mini" data-id="' + id + '" title="' + e.name + '" aria-label="' + e.name + '" style="' + swCss(e) + '"></button>' : '';
    }).join('') : '<small>Pick a block, then tap the canvas</small>';
  }
  function select(id, noRecent) {
    var e = EL.byId(id); if (!e) return; S.sel = e;
    $('#cur-sw').setAttribute('style', swCss(e)); $('#cur-name').textContent = e.name; $('#cur-meta').textContent = e.cat + ' / ' + e.hex.toUpperCase();
    $('#color').value = e.hex;
    $$('#grid .sw').forEach(function (b) { var on = +b.dataset.id === e.id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    if (!noRecent) { S.recent = [id].concat(S.recent.filter(function (x) { return x !== id; })).slice(0, 12); renderRecent(); LS.set('recent', JSON.stringify(S.recent.filter(function (x) { return x < 10000; }))); }
    refreshGhost();
  }
  $('#chips').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; S.cat = b.dataset.cat; renderChips(); renderGrid(); $('#grid').scrollTop = 0; });
  $('#q').addEventListener('input', function (e) { S.q = e.target.value; renderGrid(); });
  $('#panel').addEventListener('click', function (e) { var b = e.target.closest('.sw'); if (b) select(+b.dataset.id); });
  $('#color').addEventListener('change', function (e) {
    var el = EL.addCustom(e.target.value); renderChips(); renderGrid(); select(el.id);
    toast('success', 'Custom colour added', el.name + ' is ready to use.');
  });

  /* ---------- tools ---------- */
  function setTool(t) {
    S.tool = t; S.boxStart = null;
    $$('[data-tool]').forEach(function (b) { b.classList.toggle('on', b.dataset.tool === t); b.setAttribute('aria-pressed', b.dataset.tool === t); });
    $('#hint').innerHTML = '<b>' + HINTS[t][0] + '</b><span>' + HINTS[t][1] + '</span>';
    E.setGhost(null); S.hover = null;
  }
  $('#tools').addEventListener('click', function (e) { var b = e.target.closest('[data-tool]'); if (b) setTool(b.dataset.tool); });
  function mirrorLabel() { $('#s-mir').textContent = (S.mx || S.mz) ? ((S.mx ? 'X' : '') + (S.mx && S.mz ? '+' : '') + (S.mz ? 'Z' : '')) : 'off'; }
  function toggleMirror(axis) {
    S[axis] = !S[axis]; $(axis === 'mx' ? '#b-mx' : '#b-mz').classList.toggle('on', S[axis]); mirrorLabel();
    toast('info', 'Mirror ' + (axis === 'mx' ? 'X' : 'Z') + (S[axis] ? ' on' : ' off'), S[axis] ? 'Edits are reflected across the centre line.' : '', { ms: 1800 });
  }
  $('#b-mx').onclick = function () { toggleMirror('mx'); };
  $('#b-mz').onclick = function () { toggleMirror('mz'); };
  var gridOn = true;
  $('#b-grid').onclick = function () { gridOn = !gridOn; this.classList.toggle('on', gridOn); E.setGridVisible(gridOn); };
  $('#sizes').addEventListener('click', function (e) {
    var b = e.target.closest('[data-size]'); if (!b) return; setGridSize(+b.dataset.size, true);
  });
  function setGridSize(n, warn) {
    var cur = E.size(), removed = [];
    if (n < cur) { var h = n / 2; E.store.forEach(function (id, k) { var p = E.unkey(k); if (p[0] < -h || p[0] >= h || p[2] < -h || p[2] >= h || p[1] >= n) removed.push([k, null]); }); }
    if (removed.length) commit(removed, 'resize');
    E.setGrid(n); $$('#sizes button').forEach(function (x) { x.classList.toggle('on', +x.dataset.size === n); });
    $('#s-grid').textContent = n; E.markDirty();
    if (warn) toast(removed.length ? 'warn' : 'info', 'Grid ' + n + ' x ' + n, removed.length ? removed.length + ' blocks outside the new grid were removed. Undo brings them back.' : 'Build area resized.', removed.length ? { action: undo, label: 'Undo' } : {});
  }

  /* ---------- history ---------- */
  function updateCount() { $('#s-count').textContent = E.store.size.toLocaleString(); $('#b-undo').disabled = !S.undo.length; $('#b-redo').disabled = !S.redo.length; }
  function applyList(list) { list.forEach(function (c) { if (c[1] === null) E.store.delete(c[0]); else E.store.set(c[0], c[1]); }); E.markDirty(); updateCount(); scheduleSave(); }
  function commit(changes, label) {
    var batch = [], seen = {};
    changes.forEach(function (c) {
      if (seen[c[0]]) return; seen[c[0]] = 1;
      var old = E.store.has(c[0]) ? E.store.get(c[0]) : null; if (old !== c[1]) batch.push([c[0], old, c[1]]);
    });
    if (!batch.length) return 0;
    applyList(batch.map(function (b) { return [b[0], b[2]]; }));
    S.undo.push(batch); if (S.undo.length > 150) S.undo.shift(); S.redo = []; updateCount(); return batch.length;
  }
  function undo() { var b = S.undo.pop(); if (!b) return toast('info', 'Nothing to undo', '', { ms: 1500 }); S.redo.push(b); applyList(b.map(function (x) { return [x[0], x[1]]; })); }
  function redo() { var b = S.redo.pop(); if (!b) return toast('info', 'Nothing to redo', '', { ms: 1500 }); S.undo.push(b); applyList(b.map(function (x) { return [x[0], x[2]]; })); }
  $('#b-undo').onclick = undo; $('#b-redo').onclick = redo;

  /* ---------- editing ---------- */
  function mirrors(c) {
    var out = [c], push = function (p) { if (!out.some(function (q) { return q[0] === p[0] && q[1] === p[1] && q[2] === p[2]; })) out.push(p); };
    if (S.mx) out.slice().forEach(function (p) { push([-1 - p[0], p[1], p[2]]); });
    if (S.mz) out.slice().forEach(function (p) { push([p[0], p[1], -1 - p[2]]); });
    return out;
  }
  function mirrorBoxes(b) {
    var out = [b], push = function (n) { out.push(n); };
    if (S.mx) out.slice().forEach(function (q) { push({ min: [-1 - q.max[0], q.min[1], q.min[2]], max: [-1 - q.min[0], q.max[1], q.max[2]] }); });
    if (S.mz) out.slice().forEach(function (q) { push({ min: [q.min[0], q.min[1], -1 - q.max[2]], max: [q.max[0], q.max[1], -1 - q.min[2]] }); });
    return out.slice(0, 4);
  }
  function targetFor(res, tool) {
    if (tool === 'add' || tool === 'box') {
      if (res.solid) { var c = res.solid.cell, n = res.solid.normal, t = [c[0] + n[0], c[1] + n[1], c[2] + n[2]]; return E.inBounds(t[0], t[1], t[2]) ? t : null; }
      return res.ground;
    }
    return res.solid ? res.solid.cell : null;
  }
  function boxFrom(a, b) { return { min: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])], max: [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])] }; }
  function refreshGhost() {
    var t = S.hover; if (!t) return E.setGhost(null);
    var col = GHOST[S.tool] || S.sel.hex;
    if (S.tool === 'box' && S.boxStart) return E.setGhost(mirrorBoxes(boxFrom(S.boxStart, t)), col);
    E.setGhost(mirrors(t).map(function (c) { return { min: c, max: c }; }), col);
  }
  function hover(x, y) {
    var t = targetFor(E.pick(x, y), S.tool); S.hover = t;
    $('#s-pos').textContent = t ? (t[0] + E.size() / 2) + ', ' + t[1] + ', ' + (t[2] + E.size() / 2) : '-';
    refreshGhost();
  }
  E.on('hover', hover);
  E.on('leave', function () { S.hover = null; E.setGhost(null); $('#s-pos').textContent = '-'; });
  E.on('drag', function () { if (S.hover) { S.hover = null; E.setGhost(null); } });
  E.on('tap', function (x, y, ev) {
    var res = E.pick(x, y), t = targetFor(res, S.tool), n, key = E.key;
    if (!t) { if (S.tool !== 'add') toast('info', S.tool === 'box' ? 'Tap the grid or a block' : 'No block there', '', { ms: 1500 }); return; }
    if (S.tool === 'add') { n = commit(mirrors(t).map(function (c) { return [key(c[0], c[1], c[2]), S.sel.id]; })); if (!n) toast('warn', 'Already filled', 'That spot already holds this block.', { ms: 1500 }); }
    else if (S.tool === 'erase') commit(mirrors(t).map(function (c) { return [key(c[0], c[1], c[2]), null]; }));
    else if (S.tool === 'paint') commit(mirrors(t).map(function (c) { return E.store.has(key(c[0], c[1], c[2])) ? [key(c[0], c[1], c[2]), S.sel.id] : null; }).filter(Boolean));
    else if (S.tool === 'pick') { var id = E.store.get(key(t[0], t[1], t[2])); select(id); setTool('add'); toast('success', 'Picked ' + EL.byId(id).name, '', { ms: 1500 }); }
    else if (S.tool === 'box') {
      if (!S.boxStart) { S.boxStart = t; S.hover = t; refreshGhost(); toast('info', 'First corner set', 'Tap the opposite corner. Esc cancels.', { ms: 2200 }); return; }
      var b = boxFrom(S.boxStart, t), vol = (b.max[0] - b.min[0] + 1) * (b.max[1] - b.min[1] + 1) * (b.max[2] - b.min[2] + 1);
      if (vol > 60000) { toast('error', 'Box too large', vol.toLocaleString() + ' blocks. The limit per box is 60,000.'); S.boxStart = null; E.setGhost(null); return; }
      var list = [], val = ev && ev.shiftKey ? null : S.sel.id;
      mirrorBoxes(b).forEach(function (q) { for (var x = q.min[0]; x <= q.max[0]; x++) for (var yy = q.min[1]; yy <= q.max[1]; yy++) for (var z = q.min[2]; z <= q.max[2]; z++) list.push([key(x, yy, z), val]); });
      n = commit(list); S.boxStart = null; E.setGhost(null);
      if (n) toast('success', (val === null ? 'Removed ' : 'Filled ') + n.toLocaleString() + ' blocks', '', { ms: 1800, action: undo, label: 'Undo' });
    }
  });

  /* ---------- view buttons ---------- */
  $('#v-home').onclick = E.resetView; $('#v-top').onclick = E.topView;
  $('#v-in').onclick = function () { E.zoom(0.8); }; $('#v-out').onclick = function () { E.zoom(1.25); };

  /* ---------- clear / demo ---------- */
  $('#b-clear').onclick = function () {
    if (!E.store.size) return toast('info', 'Canvas is already empty', '', { ms: 1800 });
    var n = commit(Array.from(E.store.keys()).map(function (k) { return [k, null]; }));
    toast('warn', 'Cleared ' + n.toLocaleString() + ' blocks', 'Changed your mind?', { action: undo, label: 'Undo', ms: 6000 });
  };
  function demo() {
    if (E.size() < 32) setGridSize(32, false);
    var L = [], K = E.key, id = {
      grass: find('Grass'), meadow: find('Meadow'), wall: find('Pale Amber'), roof: find('Brick Ruby'), door: find('Plank Dark'), win: find('Glass Sky'),
      bark: find('Bark'), leaf: find('Leaf'), leaf2: find('Moss'), sand: find('Sand'), water: find('Water'), iron: find('Iron'), lamp: find('Neon Yellow'),
      f1: find('Candy Pink'), f2: find('Candy Red'), f3: find('Candy Yellow'), stone: find('Cobble')
    };
    var put = function (x, y, z, v) { L.push([K(x, y, z), v]); }, i, j, k, r = 11;
    for (i = -12; i < 12; i++) for (j = -12; j < 12; j++) put(i, 0, j, ((i + j) & 7) === 0 ? id.meadow : id.grass);
    for (i = -5; i <= -4; i++) for (j = 2; j < 12; j++) put(i, 0, j, id.sand);
    for (i = 1; i <= 6; i++) for (j = 3; j <= 8; j++) put(i, 0, j, id.water);
    for (i = -8; i <= -1; i++) for (j = -6; j <= 1; j++) for (k = 1; k <= 4; k++) if (i === -8 || i === -1 || j === -6 || j === 1) put(i, k, j, id.wall);
    for (k = 1; k <= 2; k++) { put(-5, k, 1, id.door); put(-4, k, 1, id.door); }
    [-7, -6, -3, -2].forEach(function (x) { put(x, 3, 1, id.win); put(x, 2, 1, id.win); });
    [-6, -2].forEach(function (z) { put(-8, 3, z + 3 > 1 ? -3 : z + 3, id.win); });
    for (k = 0; k <= 4; k++) for (i = -9; i <= 0; i++) for (j = -7 + k; j <= 2 - k; j++) put(i, 5 + k, j, id.roof);
    for (k = 1; k <= 4; k++) put(-1, 5 + k - 1 + 1, -2, id.stone);
    var tree = function (cx, cz, h, rad) {
      for (k = 1; k <= h; k++) put(cx, k, cz, id.bark);
      for (i = -rad; i <= rad; i++) for (j = -rad; j <= rad; j++) for (k = -rad; k <= rad; k++) if (i * i + j * j + k * k <= rad * rad + 1 && !(i === 0 && j === 0 && k < 0)) put(cx + i, h + 1 + k, cz + j, (i + j + k) & 1 ? id.leaf : id.leaf2);
    };
    tree(6, -5, 4, 3); tree(9, 1, 3, 2); tree(-10, -8, 3, 2);
    for (k = 1; k <= 3; k++) put(-10, k, 5, id.iron); put(-10, 4, 5, id.lamp);
    var seed = 5, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (i = 0; i < 26; i++) { var fx = Math.floor(rnd() * 22) - 11, fz = Math.floor(rnd() * 22) - 11; if (!(fx > -10 && fx < 1 && fz > -8 && fz < 3) && !(fx >= 1 && fx <= 6 && fz >= 3 && fz <= 8) && !(fx >= -5 && fx <= -4 && fz >= 2)) put(fx, 1, fz, [id.f1, id.f2, id.f3][i % 3]); }
    var old = Array.from(E.store.keys()).filter(function (kk) { return !L.some(function (c) { return c[0] === kk; }); }).map(function (kk) { return [kk, null]; });
    var n = commit(old.concat(L));
    E.resetView(); toast('success', 'Demo scene loaded', n.toLocaleString() + ' blocks changed. Press Undo to go back.', { action: undo, label: 'Undo' });
  }
  $('#b-demo').onclick = demo;

  /* ---------- file I/O ---------- */
  function download(name, blob) {
    var a = document.createElement('a'); a.href = typeof blob === 'string' ? blob : URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); if (typeof blob !== 'string') setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function serialize() {
    var vox = {}; E.store.forEach(function (idv, k) { var p = E.unkey(k); (vox[idv] = vox[idv] || []).push(p[0], p[1], p[2]); });
    return JSON.stringify({ app: 'voxel-editor', v: 1, grid: E.size(), custom: EL.custom.map(function (c) { return c.hex; }), voxels: vox });
  }
  function stamp() { var d = new Date(); return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '-' + ('0' + d.getHours()).slice(-2) + ('0' + d.getMinutes()).slice(-2); }
  function save() {
    if (!E.store.size) return toast('warn', 'Nothing to save yet', 'Place a few blocks first.');
    download('voxel-' + stamp() + '.voxel.json', new Blob([serialize()], { type: 'application/json' }));
    toast('success', 'Project saved', 'Downloaded as a .voxel.json file.');
  }
  function load(text) {
    var d; try { d = JSON.parse(text); } catch (e) { return toast('error', 'Could not open file', 'This is not valid JSON.'); }
    if (!d || d.app !== 'voxel-editor' || typeof d.voxels !== 'object') return toast('error', 'Unsupported file', 'Choose a .voxel.json file saved from Voxel Editor.');
    var map = {}; (d.custom || []).forEach(function (hex, i) { if (/^#[0-9a-f]{6}$/i.test(hex)) map[10000 + i] = EL.addCustom(hex).id; });
    var g = [16, 32, 64].indexOf(d.grid) >= 0 ? d.grid : 32; if (g !== E.size()) setGridSize(g, false);
    var L = [], bad = 0;
    Object.keys(d.voxels).forEach(function (idk) {
      var idv = map[idk] !== undefined ? map[idk] : +idk, arr = d.voxels[idk];
      if (!EL.byId(idv) || !Array.isArray(arr)) { bad++; return; }
      for (var i = 0; i + 2 < arr.length; i += 3) { var x = arr[i] | 0, y = arr[i + 1] | 0, z = arr[i + 2] | 0; if (E.inBounds(x, y, z)) L.push([E.key(x, y, z), idv]); else bad++; }
    });
    var keep = {}; L.forEach(function (c) { keep[c[0]] = 1; });
    var wipe = Array.from(E.store.keys()).filter(function (k) { return !keep[k]; }).map(function (k) { return [k, null]; });
    commit(wipe.concat(L)); renderChips(); renderGrid(); E.resetView();
    toast(bad ? 'warn' : 'success', 'Project opened', L.length.toLocaleString() + ' blocks loaded' + (bad ? ', ' + bad + ' skipped' : '') + '.', { action: undo, label: 'Undo' });
  }
  $('#b-save').onclick = save;
  $('#b-open').onclick = function () { $('#file').click(); };
  $('#file').addEventListener('change', function (e) {
    var f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (f.size > 30e6) return toast('error', 'File too large', 'Maximum supported size is 30 MB.');
    var r = new FileReader(); r.onload = function () { load(String(r.result)); }; r.onerror = function () { toast('error', 'Could not read file', 'The file may be corrupted or unreadable.'); }; r.readAsText(f);
  });
  $('#b-png').onclick = function () {
    try {
      var bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#e6ebf2';
      download('voxel-' + stamp() + '.png', E.screenshot(bg)); toast('success', 'Image exported', 'PNG saved at the current camera angle.');
    } catch (e) { toast('error', 'Export failed', e.message); }
  };
  $('#b-obj').onclick = function () {
    if (!E.store.size) return toast('warn', 'Nothing to export', 'Place a few blocks first.');
    var out = ['# Voxel Editor OBJ export - WonderMayank - https://3d.wondermayank.in/voxel-editor', 'o voxel_model'], vi = 1, faces = [];
    var D = [[1, 0, 0, [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [-1, 0, 0, [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]], [0, 1, 0, [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]]],
      [0, -1, 0, [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]]], [0, 0, 1, [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]]], [0, 0, -1, [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]]];
    E.store.forEach(function (idv, k) {
      var p = E.unkey(k), hex = EL.byId(idv).hex, rr = parseInt(hex.substr(1, 2), 16) / 255, gg = parseInt(hex.substr(3, 2), 16) / 255, bb = parseInt(hex.substr(5, 2), 16) / 255;
      D.forEach(function (d) {
        if (E.store.has(E.key(p[0] + d[0], p[1] + d[1], p[2] + d[2]))) return;
        d[3].forEach(function (v) { out.push('v ' + (p[0] + v[0]) + ' ' + (p[1] + v[1]) + ' ' + (p[2] + v[2]) + ' ' + rr.toFixed(3) + ' ' + gg.toFixed(3) + ' ' + bb.toFixed(3)); });
        faces.push('f ' + vi + ' ' + (vi + 1) + ' ' + (vi + 2) + ' ' + (vi + 3)); vi += 4;
      });
    });
    download('voxel-' + stamp() + '.obj', new Blob([out.concat(faces).join('\n')], { type: 'text/plain' }));
    toast('success', 'OBJ exported', (vi - 1) / 4 + ' faces with vertex colours.');
  };

  /* ---------- autosave ---------- */
  var saveTimer, warned = false;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      if (!LS.set('autosave', serialize()) && !warned) { warned = true; toast('warn', 'Autosave unavailable', 'Browser storage is full or blocked. Use Save to keep your work.'); }
    }, 900);
  }

  /* ---------- theme ---------- */
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t); E.setTheme(t === 'dark');
    $('#u-theme').setAttribute('href', t === 'dark' ? '#i-sun' : '#i-moon');
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#242831' : '#e6ebf2';
    LS.set('theme', t);
  }
  $('#b-theme').onclick = function () { setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); };

  /* ---------- modal, panel, tour ---------- */
  function modal(show) { $('#m-keys').classList.toggle('show', show); }
  $('#b-keys').onclick = function () { modal(true); };
  $('#m-keys').addEventListener('click', function (e) { if (e.target === this || e.target.closest('[data-close]')) modal(false); });
  var panel = $('#panel'), mobile = function () { return window.innerWidth <= 900; };
  $('#fab').onclick = function () { panel.classList.toggle('open'); };
  function tour() {
    if (typeof window.introJs !== 'function') return toast('error', 'Tour unavailable', 'Intro.js could not be loaded. Check your connection.');
    var steps = [
      { title: 'Welcome to Voxel Editor', intro: 'Build 3D block art right in your browser. This 40-second tour shows the essentials.' },
      { element: '#tools', title: 'Tools', intro: 'Add, Erase, Paint, Pick and Box fill. Press B, E, P, I or F to switch quickly.', position: 'right' },
      { element: '#b-mx', title: 'Mirror and grid', intro: 'Turn on Mirror X or Z to build symmetrical models. Use the grid size to pick a 16, 32 or 64 build area.', position: 'right' },
      { element: '#viewport', title: 'The canvas', intro: 'Tap or click to act. Drag to orbit, right-drag or two fingers to pan, wheel or pinch to zoom.', position: 'left' },
      { element: '#panel', title: 'Block library', intro: 'Over 600 blocks: solids, neon, glass, metal, candy, patterns and natural materials. Search by name or add your own colour.', position: 'left' },
      { element: '#views', title: 'Camera', intro: 'Reset the view, jump to a top-down view, or zoom with the buttons.', position: 'left' },
      { element: '#g-hist', title: 'History', intro: 'Undo, redo, clear or load a ready-made demo scene to see what is possible.', position: 'bottom' },
      { element: '#g-file', title: 'Save and export', intro: 'Save your project, open it later, or export a PNG picture or an OBJ model for other 3D tools. Your work also autosaves.', position: 'bottom' },
      { element: '#credit', title: 'Made by WonderMayank', intro: 'Find more tools at wondermayank.in. Press the question mark button any time to replay this tour.', position: 'top' }
    ];
    var tr = introJs().setOptions({ steps: steps, showProgress: true, showBullets: false, exitOnOverlayClick: false, nextLabel: 'Next', prevLabel: 'Back', doneLabel: 'Start building', scrollToElement: false, disableInteraction: true });
    tr.onbeforechange(function (el) { if (mobile()) panel.classList.toggle('open', !!(el && el.id === 'panel')); });
    var done = function () { LS.set('toured', '1'); panel.classList.remove('open'); };
    tr.oncomplete(done); tr.onexit(done); tr.start();
  }
  $('#b-help').onclick = tour;

  /* ---------- keyboard ---------- */
  window.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase(); if (tag === 'input' && e.target.type !== 'color') { if (e.key === 'Escape') e.target.blur(); return; }
    var k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (mod && k === 'y') { e.preventDefault(); redo(); }
    else if (mod && k === 's') { e.preventDefault(); save(); }
    else if (mod || e.altKey) return;
    else if (k === 'escape') { S.boxStart = null; E.setGhost(null); modal(false); }
    else if (k === 'b') setTool('add'); else if (k === 'e') setTool('erase'); else if (k === 'p') setTool('paint');
    else if (k === 'i') setTool('pick'); else if (k === 'f') setTool('box');
    else if (k === 'g') $('#b-grid').click(); else if (k === 'x') toggleMirror('mx'); else if (k === 'z') toggleMirror('mz');
    else if (k === '?' || k === '/') { e.preventDefault(); modal(true); }
    else if (k === '[' || k === ']') {
      var vis = $$('#grid .sw'); if (!vis.length) return;
      var i = vis.findIndex(function (b) { return +b.dataset.id === S.sel.id; }); i = (i + (k === ']' ? 1 : -1) + vis.length) % vis.length;
      select(+vis[i].dataset.id); vis[i].scrollIntoView({ block: 'nearest' });
    }
  });

  /* ---------- connectivity + PWA ---------- */
  window.addEventListener('offline', function () { toast('warn', 'You are offline', 'Editing keeps working. Your work is saved on this device.'); });
  window.addEventListener('online', function () { toast('success', 'Back online', '', { ms: 1800 }); });
  var deferred;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e;
    toast('info', 'Install Voxel Editor', 'Add it to your device and use it offline.', { ms: 9000, label: 'Install', action: function () { deferred.prompt(); deferred.userChoice.finally(function () { deferred = null; }); } });
  });
  window.addEventListener('appinstalled', function () { toast('success', 'Installed', 'Voxel Editor is now on your device.'); });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* offline mode unavailable */ }); });
  }

  /* ---------- boot ---------- */
  var saved = LS.get('theme') || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  setTheme(saved);
  try { S.recent = JSON.parse(LS.get('recent') || '[]').filter(function (x) { return EL.byId(x); }); } catch (e) { S.recent = []; }
  $('#s-lib').textContent = EL.count();
  renderChips(); renderGrid(); renderRecent(); select(find('Bright Violet'), true); setTool('add'); updateCount();
  var auto = LS.get('autosave');
  if (auto) { try { var ad = JSON.parse(auto); if (ad && ad.voxels && Object.keys(ad.voxels).length) { load(auto); S.undo = []; S.redo = []; updateCount(); } } catch (e) { toast('warn', 'Could not restore last session', 'The autosave was unreadable.'); } }
  if (!LS.get('toured')) setTimeout(tour, 900);
  window.VoxelApp = { state: S, commit: commit, undo: undo, redo: redo, serialize: serialize, load: load, toast: toast };
})();
