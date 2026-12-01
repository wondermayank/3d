/* Voxel Editor engine: storage, rendering (Three.js InstancedMesh), orbit camera, voxel ray traversal. */
(function (global) {
  'use strict';
  var E = global.Engine = {};
  var THREE = global.THREE;
  var OFF = 32;
  var G = 32;
  var store = new Map();
  E.store = store;
  E.key = function (x, y, z) { return (x + OFF) + 64 * (y + 64 * (z + OFF)); };
  E.unkey = function (k) { var a = k % 64, r = (k - a) / 64, y = r % 64; return [a - OFF, y, (r - y) / 64 - OFF]; };
  E.size = function () { return G; };
  E.inBounds = function (x, y, z) { var h = G / 2; return x >= -h && x < h && z >= -h && z < h && y >= 0 && y < G; };

  var renderer, scene, camera, canvas, host, gridGroup, ground, ghosts = [];
  var meshes = {}, mats = {}, texCache = {}, colCache = {};
  var cam = { theta: 0.78, phi: 1.0, dist: 52, target: new THREE.Vector3(0, 6, 0) };
  var needRender = true, dirtyStore = true, dark = false;
  var cb = {};
  E.on = function (name, fn) { cb[name] = fn; };
  E.invalidate = function () { needRender = true; };
  E.markDirty = function () { dirtyStore = true; needRender = true; };

  /* ---------- textures & materials ---------- */
  function makeTex(pattern) {
    if (texCache[pattern]) return texCache[pattern];
    var S = 16, c = document.createElement('canvas'); c.width = c.height = S;
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, S, S);
    var rect = function (i, j, w, h, a) { x.fillStyle = 'rgba(0,0,0,' + a + ')'; x.fillRect(i, j, w, h); };
    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var i, j;
    if (pattern === 'noise') { for (i = 0; i < S; i++) for (j = 0; j < S; j++) rect(i, j, 1, 1, rnd() * 0.24); }
    else if (pattern === 'pat_brick') { rect(0, 0, S, 1, .3); rect(0, 8, S, 1, .3); rect(8, 1, 1, 7, .3); rect(0, 9, 1, 7, .3); }
    else if (pattern === 'pat_checker') { for (i = 0; i < S; i += 4) for (j = 0; j < S; j += 4) if (((i + j) / 4) % 2 === 0) rect(i, j, 4, 4, .17); }
    else if (pattern === 'pat_stripe') { for (i = 0; i < S; i += 4) rect(i, 0, 2, S, .17); }
    else if (pattern === 'pat_dots') { [[3, 3], [11, 3], [3, 11], [11, 11]].forEach(function (p) { rect(p[0], p[1], 2, 2, .32); }); }
    else if (pattern === 'pat_grid') { rect(7, 0, 2, S, .16); rect(0, 7, S, 2, .16); }
    else if (pattern === 'pat_weave') { for (i = 0; i < S; i++) for (j = 0; j < S; j++) { if ((((i >> 2) + (j >> 2)) & 1) === 0) { if (i % 2 === 0) rect(i, j, 1, 1, .22); } else if (j % 2 === 0) rect(i, j, 1, 1, .22); } }
    rect(0, 0, S, 1, .08); rect(0, 0, 1, S, .08); rect(0, S - 1, S, 1, .18); rect(S - 1, 0, 1, S, .18);
    var t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    texCache[pattern] = t; return t;
  }
  function material(kind) {
    if (mats[kind]) return mats[kind];
    var m, tex;
    if (kind.indexOf('pat_') === 0) m = new THREE.MeshLambertMaterial({ map: makeTex(kind) });
    else if (kind === 'noise') m = new THREE.MeshLambertMaterial({ map: makeTex('noise') });
    else if (kind === 'glow') m = new THREE.MeshBasicMaterial({ map: makeTex('plain') });
    else if (kind === 'glass') m = new THREE.MeshPhongMaterial({ map: makeTex('plain'), transparent: true, opacity: .55, shininess: 90, specular: 0xffffff, depthWrite: false });
    else if (kind === 'metal') m = new THREE.MeshPhongMaterial({ map: makeTex('plain'), shininess: 130, specular: 0xd0d4dc });
    else if (kind === 'candy') m = new THREE.MeshPhongMaterial({ map: makeTex('plain'), shininess: 70, specular: 0x888888 });
    else if (kind === 'matte') m = new THREE.MeshLambertMaterial({ map: makeTex('noise') });
    else m = new THREE.MeshLambertMaterial({ map: makeTex('plain') });
    mats[kind] = m; return m;
  }
  var boxGeo;
  function colorOf(hex) { return colCache[hex] || (colCache[hex] = new THREE.Color(hex)); }

  /* ---------- scene build ---------- */
  function rebuildGrid() {
    if (gridGroup) { scene.remove(gridGroup); gridGroup.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }
    gridGroup = new THREE.Group();
    var h = G / 2, minor = [], major = [], i;
    for (i = -h; i <= h; i++) {
      var arr = (i % 8 === 0) ? major : minor;
      arr.push(i, 0, -h, i, 0, h, -h, 0, i, h, 0, i);
    }
    var mk = function (a, color, op) {
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
      var l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: op })); l.position.y = 0.003; return l;
    };
    gridGroup.userData.minor = mk(minor, 0xaab3c6, .55); gridGroup.userData.major = mk(major, 0x8f9ab2, .9);
    ground = new THREE.Mesh(new THREE.PlaneGeometry(G, G), new THREE.MeshBasicMaterial({ color: 0xd8deea, transparent: true, opacity: .75 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.004;
    gridGroup.add(gridGroup.userData.minor, gridGroup.userData.major, ground);
    scene.add(gridGroup); E.setTheme(dark);
  }
  E.setTheme = function (isDark) {
    dark = !!isDark; if (!gridGroup) return;
    gridGroup.userData.minor.material.color.set(dark ? 0x434a5a : 0xb2bacb);
    gridGroup.userData.major.material.color.set(dark ? 0x5e687e : 0x8f9ab2);
    ground.material.color.set(dark ? 0x1b1e25 : 0xd8deea);
    needRender = true;
  };
  E.setGrid = function (n) {
    G = n; rebuildGrid(); needRender = true;
    cam.dist = Math.min(cam.dist, G * 4); E.resetView();
  };
  E.setGridVisible = function (v) { if (gridGroup) gridGroup.visible = v; needRender = true; };

  function initGhosts() {
    var edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    for (var i = 0; i < 4; i++) {
      var line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x6a5cff }));
      var fill = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x6a5cff, transparent: true, opacity: .28, depthWrite: false }));
      line.visible = fill.visible = false; scene.add(line, fill); ghosts.push({ line: line, fill: fill });
    }
  }
  /* boxes: [{min:[x,y,z], max:[x,y,z]}] (inclusive cells) */
  E.setGhost = function (boxes, hex) {
    for (var i = 0; i < ghosts.length; i++) {
      var g = ghosts[i], b = boxes && boxes[i];
      if (!b) { g.line.visible = g.fill.visible = false; continue; }
      var sx = b.max[0] - b.min[0] + 1, sy = b.max[1] - b.min[1] + 1, sz = b.max[2] - b.min[2] + 1;
      var cx = b.min[0] + sx / 2, cy = b.min[1] + sy / 2, cz = b.min[2] + sz / 2;
      [g.line, g.fill].forEach(function (o) { o.position.set(cx, cy, cz); o.scale.set(sx + .02, sy + .02, sz + .02); o.visible = true; });
      g.line.material.color.set(hex); g.fill.material.color.set(hex);
    }
    needRender = true;
  };

  /* ---------- instanced rebuild ---------- */
  function rebuildMeshes() {
    var groups = {}, el = global.VoxelElements;
    store.forEach(function (id, k) {
      var e = el.byId(id); if (!e) return;
      (groups[e.kind] = groups[e.kind] || []).push(k, e.hex);
    });
    Object.keys(meshes).forEach(function (kind) { if (!groups[kind]) meshes[kind].mesh.count = 0; });
    Object.keys(groups).forEach(function (kind) {
      var arr = groups[kind], n = arr.length / 2, m = meshes[kind];
      if (!m || m.cap < n) {
        if (m) { scene.remove(m.mesh); m.mesh.dispose && m.mesh.dispose(); }
        var cap = Math.max(1024, Math.ceil(n * 1.5));
        var mesh = new THREE.InstancedMesh(boxGeo, material(kind), cap);
        mesh.frustumCulled = false; mesh.setColorAt(0, colorOf('#ffffff'));
        if (kind === 'glass') mesh.renderOrder = 2;
        scene.add(mesh); m = meshes[kind] = { mesh: mesh, cap: cap };
      }
      var ma = m.mesh.instanceMatrix.array, ca = m.mesh.instanceColor.array;
      for (var i = 0; i < n; i++) {
        var p = E.unkey(arr[i * 2]), c = colorOf(arr[i * 2 + 1]), o = i * 16;
        ma[o] = 1; ma[o + 1] = 0; ma[o + 2] = 0; ma[o + 3] = 0; ma[o + 4] = 0; ma[o + 5] = 1; ma[o + 6] = 0; ma[o + 7] = 0;
        ma[o + 8] = 0; ma[o + 9] = 0; ma[o + 10] = 1; ma[o + 11] = 0; ma[o + 12] = p[0] + .5; ma[o + 13] = p[1] + .5; ma[o + 14] = p[2] + .5; ma[o + 15] = 1;
        ca[i * 3] = c.r; ca[i * 3 + 1] = c.g; ca[i * 3 + 2] = c.b;
      }
      m.mesh.count = n; m.mesh.instanceMatrix.needsUpdate = true; m.mesh.instanceColor.needsUpdate = true;
    });
  }

  /* ---------- camera ---------- */
  function updateCam() {
    var sp = Math.sin(cam.phi);
    camera.position.set(cam.target.x + cam.dist * sp * Math.sin(cam.theta), cam.target.y + cam.dist * Math.cos(cam.phi), cam.target.z + cam.dist * sp * Math.cos(cam.theta));
    camera.lookAt(cam.target); camera.updateMatrixWorld(); needRender = true;
  }
  E.resetView = function () { cam.theta = 0.78; cam.phi = 1.0; cam.dist = G * 1.6; cam.target.set(0, G * 0.18, 0); updateCam(); };
  E.topView = function () { cam.phi = 0.02; cam.dist = G * 1.5; cam.target.set(0, 0, 0); updateCam(); };
  E.zoom = function (f) { cam.dist = Math.max(4, Math.min(G * 5, cam.dist * f)); updateCam(); };

  /* ---------- voxel ray traversal ---------- */
  E.pick = function (cx, cy) {
    var r = canvas.getBoundingClientRect();
    var ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    var rc = new THREE.Raycaster(); rc.setFromCamera(ndc, camera);
    var o = rc.ray.origin, d = rc.ray.direction, oa = [o.x, o.y, o.z], da = [d.x, d.y, d.z];
    var h = G / 2, mn = [-h, 0, -h], mx = [h, G, h], t0 = 0, t1 = Infinity, a, entry = null, res = { solid: null, ground: null };
    for (a = 0; a < 3; a++) {
      if (Math.abs(da[a]) < 1e-9) { if (oa[a] < mn[a] || oa[a] > mx[a]) { t1 = -1; break; } continue; }
      var ta = (mn[a] - oa[a]) / da[a], tb = (mx[a] - oa[a]) / da[a];
      if (ta > tb) { var s = ta; ta = tb; tb = s; }
      if (ta > t0) { t0 = ta; entry = a; }
      if (tb < t1) t1 = tb;
    }
    if (t1 >= t0 && t1 > 0) {
      var p = [oa[0] + da[0] * (t0 + 1e-4), oa[1] + da[1] * (t0 + 1e-4), oa[2] + da[2] * (t0 + 1e-4)];
      var c = [0, 0, 0], step = [0, 0, 0], tMax = [0, 0, 0], tD = [0, 0, 0], nrm = [0, 1, 0];
      for (a = 0; a < 3; a++) {
        c[a] = Math.max(mn[a], Math.min(mx[a] - 1, Math.floor(p[a])));
        step[a] = da[a] > 0 ? 1 : -1;
        tD[a] = Math.abs(da[a]) < 1e-9 ? Infinity : Math.abs(1 / da[a]);
        tMax[a] = Math.abs(da[a]) < 1e-9 ? Infinity : t0 + ((step[a] > 0 ? c[a] + 1 : c[a]) - p[a]) / da[a];
      }
      if (entry !== null) { nrm = [0, 0, 0]; nrm[entry] = -step[entry]; }
      for (var guard = 0; guard < 400; guard++) {
        if (store.has(E.key(c[0], c[1], c[2]))) { res.solid = { cell: c.slice(), normal: nrm }; break; }
        a = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : (tMax[1] < tMax[2] ? 1 : 2);
        if (tMax[a] > t1) break;
        c[a] += step[a]; if (c[a] < mn[a] || c[a] >= mx[a]) break;
        tMax[a] += tD[a]; nrm = [0, 0, 0]; nrm[a] = -step[a];
      }
    }
    if (!res.solid && da[1] < 0 && oa[1] > 0) {
      var tg = -oa[1] / da[1], gx = oa[0] + da[0] * tg, gz = oa[2] + da[2] * tg;
      if (Math.abs(gx) <= h && Math.abs(gz) <= h) res.ground = [Math.max(-h, Math.min(h - 1, Math.floor(gx))), 0, Math.max(-h, Math.min(h - 1, Math.floor(gz)))];
    }
    return res;
  };

  /* ---------- input ---------- */
  function bindInput() {
    var pts = new Map(), down = null, lastDist = 0, lastMid = null;
    var mid = function () { var v = Array.from(pts.values()); return { x: (v[0].x + v[1].x) / 2, y: (v[0].y + v[1].y) / 2, d: Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) }; };
    var pan = function (dx, dy) {
      var f = 2 * cam.dist * Math.tan(camera.fov * Math.PI / 360) / canvas.clientHeight, m = camera.matrixWorld.elements;
      cam.target.x += (-m[0] * dx + m[4] * dy) * f; cam.target.y += (-m[1] * dx + m[5] * dy) * f; cam.target.z += (-m[2] * dx + m[6] * dy) * f;
      var lim = G; cam.target.x = Math.max(-lim, Math.min(lim, cam.target.x)); cam.target.z = Math.max(-lim, Math.min(lim, cam.target.z)); cam.target.y = Math.max(-2, Math.min(G, cam.target.y));
    };
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('pointerdown', function (e) {
      canvas.setPointerCapture(e.pointerId); canvas.focus && canvas.focus({ preventScroll: true });
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) down = { x: e.clientX, y: e.clientY, b: e.button, moved: false, pan: e.button === 1 || e.button === 2 || e.shiftKey, touch: e.pointerType !== 'mouse' };
      else { down && (down.moved = true); var m = mid(); lastDist = m.d; lastMid = m; }
    });
    canvas.addEventListener('pointermove', function (e) {
      var prev = pts.get(e.pointerId);
      if (!prev) { cb.hover && cb.hover(e.clientX, e.clientY); return; }
      var dx = e.clientX - prev.x, dy = e.clientY - prev.y; prev.x = e.clientX; prev.y = e.clientY;
      if (pts.size >= 2) {
        var m = mid(); if (lastDist > 0) E.zoom(lastDist / m.d); lastDist = m.d;
        pan(m.x - lastMid.x, m.y - lastMid.y); lastMid = m; updateCam(); return;
      }
      if (!down) return;
      if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) down.moved = true;
      if (!down.moved) return;
      if (down.pan) pan(dx, dy); else { cam.theta -= dx * 0.008; cam.phi = Math.max(0.02, Math.min(1.62, cam.phi - dy * 0.008)); }
      cb.drag && cb.drag();
      updateCam();
    });
    var end = function (e) {
      if (!pts.has(e.pointerId)) return;
      var single = pts.size === 1; pts.delete(e.pointerId);
      if (single && down && !down.moved && down.b === 0 && e.type === 'pointerup') cb.tap && cb.tap(e.clientX, e.clientY, e);
      if (pts.size === 0) down = null; else { lastDist = 0; }
    };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', function () { cb.leave && cb.leave(); });
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); E.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  }

  /* ---------- init ---------- */
  E.init = function (container) {
    try {
      host = container;
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
    } catch (err) { return false; }
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    canvas = renderer.domElement; canvas.tabIndex = 0; canvas.setAttribute('aria-label', '3D voxel canvas'); host.appendChild(canvas);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a92a6, 0.8));
    var d1 = new THREE.DirectionalLight(0xffffff, 0.7); d1.position.set(30, 60, 20); scene.add(d1);
    var d2 = new THREE.DirectionalLight(0xffffff, 0.22); d2.position.set(-30, 25, -40); scene.add(d2);
    boxGeo = new THREE.BoxGeometry(1, 1, 1);
    initGhosts(); rebuildGrid(); bindInput();
    var resize = function () {
      var w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false); canvas.style.width = '100%'; canvas.style.height = '100%';
      camera.aspect = w / h; camera.updateProjectionMatrix(); needRender = true;
    };
    if (global.ResizeObserver) new ResizeObserver(resize).observe(host); else global.addEventListener('resize', resize);
    resize(); E.resetView();
    renderer.domElement.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cb.error && cb.error('The 3D context was lost. Reload the page to continue.'); });
    (function loop() {
      requestAnimationFrame(loop);
      if (dirtyStore) { rebuildMeshes(); dirtyStore = false; cb.rebuilt && cb.rebuilt(); }
      if (needRender) { renderer.render(scene, camera); needRender = false; }
    })();
    return true;
  };
  E.screenshot = function (bg) {
    renderer.render(scene, camera);
    var c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
    var x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0);
    return c.toDataURL('image/png');
  };
})(window);
