/* Module 2: Solid geometry */
(function () {
  var PI = Math.PI, sq = Math.sqrt;
  function P(k, label, min, max, val, step) { return { k: k, label: label, min: min, max: max, val: val, step: step || 0.1 }; }

  var SHAPES = [
    { id: 'cube', name: 'Cube', p: [P('a', 'Edge a', 1, 4, 2.4)],
      geo: function (p) { return new THREE.BoxGeometry(p.a, p.a, p.a); },
      V: function (p) { return p.a * p.a * p.a; }, A: function (p) { return 6 * p.a * p.a; },
      vf: 'V = a^3', af: 'A = 6a^2', top: [6, 12, 8], eg: 'Dice, sugar cubes, storage boxes.' },
    { id: 'cuboid', name: 'Cuboid', p: [P('l', 'Length l', 1, 4, 3), P('w', 'Width w', 1, 4, 2), P('h', 'Height h', 1, 4, 1.5)],
      geo: function (p) { return new THREE.BoxGeometry(p.l, p.h, p.w); },
      V: function (p) { return p.l * p.w * p.h; }, A: function (p) { return 2 * (p.l * p.w + p.l * p.h + p.w * p.h); },
      vf: 'V = l w h', af: 'A = 2(lw + lh + wh)', top: [6, 12, 8], eg: 'Bricks, books, shipping boxes.' },
    { id: 'sphere', name: 'Sphere', p: [P('r', 'Radius r', 0.8, 3, 2)],
      geo: function (p) { return new THREE.SphereGeometry(p.r, 56, 36); }, noEdges: true,
      V: function (p) { return 4 / 3 * PI * Math.pow(p.r, 3); }, A: function (p) { return 4 * PI * p.r * p.r; },
      vf: 'V = 4/3 pi r^3', af: 'A = 4 pi r^2', topText: '1 curved surface, no edges', eg: 'Balls, bubbles, planets.' },
    { id: 'cylinder', name: 'Cylinder', p: [P('r', 'Radius r', 0.6, 2.5, 1.3), P('h', 'Height h', 1, 5, 3)],
      geo: function (p) { return new THREE.CylinderGeometry(p.r, p.r, p.h, 56); },
      V: function (p) { return PI * p.r * p.r * p.h; }, A: function (p) { return 2 * PI * p.r * (p.r + p.h); },
      vf: 'V = pi r^2 h', af: 'A = 2 pi r (r + h)', topText: '2 flat faces, 1 curved surface, 2 circular edges', eg: 'Cans, pipes, pillars.' },
    { id: 'cone', name: 'Cone', p: [P('r', 'Radius r', 0.6, 2.5, 1.6), P('h', 'Height h', 1, 5, 3.4)],
      geo: function (p) { return new THREE.ConeGeometry(p.r, p.h, 56); },
      V: function (p) { return PI * p.r * p.r * p.h / 3; }, A: function (p) { return PI * p.r * (p.r + sq(p.r * p.r + p.h * p.h)); },
      vf: 'V = 1/3 pi r^2 h', af: 'A = pi r (r + sqrt(r^2 + h^2))', topText: '1 flat face, 1 curved surface, 1 apex', eg: 'Ice cream cones, traffic cones.' },
    { id: 'pyramid', name: 'Square pyramid', p: [P('a', 'Base side a', 1, 4, 2.6), P('h', 'Height h', 1, 5, 3.2)],
      geo: function (p) { var g = new THREE.ConeGeometry(p.a / sq(2), p.h, 4); g.rotateY(PI / 4); return g; },
      V: function (p) { return p.a * p.a * p.h / 3; }, A: function (p) { return p.a * p.a + 2 * p.a * sq(p.h * p.h + p.a * p.a / 4); },
      vf: 'V = 1/3 a^2 h', af: 'A = a^2 + 2a sqrt(h^2 + a^2/4)', top: [5, 8, 5], eg: 'Egyptian pyramids, roof tops.' },
    { id: 'prism', name: 'Triangular prism', p: [P('a', 'Triangle side a', 1, 4, 2.4), P('h', 'Length h', 1, 5, 3.4)],
      geo: function (p) { return new THREE.CylinderGeometry(p.a / sq(3), p.a / sq(3), p.h, 3); },
      V: function (p) { return sq(3) / 4 * p.a * p.a * p.h; }, A: function (p) { return sq(3) / 2 * p.a * p.a + 3 * p.a * p.h; },
      vf: 'V = (sqrt3/4) a^2 h', af: 'A = (sqrt3/2) a^2 + 3ah', top: [5, 9, 6], eg: 'Glass prisms, tents.' },
    { id: 'tetra', name: 'Tetrahedron', p: [P('a', 'Edge a', 1, 4.5, 3)],
      geo: function (p) { return new THREE.TetrahedronGeometry(p.a * sq(6) / 4); }, flat: true,
      V: function (p) { return Math.pow(p.a, 3) / (6 * sq(2)); }, A: function (p) { return sq(3) * p.a * p.a; },
      vf: 'V = a^3 / (6 sqrt2)', af: 'A = sqrt3 a^2', top: [4, 6, 4], eg: 'Methane molecule shape.' },
    { id: 'octa', name: 'Octahedron', p: [P('a', 'Edge a', 1, 4, 2.6)],
      geo: function (p) { return new THREE.OctahedronGeometry(p.a / sq(2)); }, flat: true,
      V: function (p) { return sq(2) / 3 * Math.pow(p.a, 3); }, A: function (p) { return 2 * sq(3) * p.a * p.a; },
      vf: 'V = (sqrt2/3) a^3', af: 'A = 2 sqrt3 a^2', top: [8, 12, 6], eg: 'Diamond crystals, d8 dice.' },
    { id: 'dodeca', name: 'Dodecahedron', p: [P('a', 'Edge a', 0.8, 2.5, 1.6)],
      geo: function (p) { return new THREE.DodecahedronGeometry(p.a * sq(3) * (1 + sq(5)) / 4); }, flat: true,
      V: function (p) { return (15 + 7 * sq(5)) / 4 * Math.pow(p.a, 3); }, A: function (p) { return 3 * sq(25 + 10 * sq(5)) * p.a * p.a; },
      vf: 'V = (15 + 7 sqrt5)/4 a^3', af: 'A = 3 sqrt(25 + 10 sqrt5) a^2', top: [12, 30, 20], eg: 'd12 dice, decorative lamps.' },
    { id: 'icosa', name: 'Icosahedron', p: [P('a', 'Edge a', 1, 3.6, 2.2)],
      geo: function (p) { return new THREE.IcosahedronGeometry(p.a * Math.sin(2 * PI / 5)); }, flat: true,
      V: function (p) { return 5 * (3 + sq(5)) / 12 * Math.pow(p.a, 3); }, A: function (p) { return 5 * sq(3) * p.a * p.a; },
      vf: 'V = 5(3 + sqrt5)/12 a^3', af: 'A = 5 sqrt3 a^2', top: [20, 30, 12], eg: 'd20 dice, some virus shapes.' },
    { id: 'torus', name: 'Torus', p: [P('R', 'Major radius R', 1.5, 3, 2.2), P('r', 'Tube radius r', 0.3, 1.2, 0.7)],
      geo: function (p) { var g = new THREE.TorusGeometry(p.R, p.r, 36, 72); g.rotateX(PI / 2); return g; }, noEdges: true,
      V: function (p) { return 2 * PI * PI * p.R * p.r * p.r; }, A: function (p) { return 4 * PI * PI * p.R * p.r; },
      vf: 'V = 2 pi^2 R r^2', af: 'A = 4 pi^2 R r', topText: '1 curved surface with a hole', eg: 'Doughnuts, tyres, rings.' }
  ];

  var V, mesh, back, edges, ready = false;
  var cur = SHAPES[0], vals = {};
  var plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1000);
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return n.toFixed(2); };

  function resetVals() { vals = {}; cur.p.forEach(function (q) { vals[q.k] = q.val; }); }

  function build() {
    if (mesh) { V.scene.remove(mesh); V.disposeObject(mesh); }
    var g = cur.geo(vals);
    g.computeBoundingSphere();
    var front = new THREE.MeshStandardMaterial({ color: 0x5a4fe0, roughness: 0.35, metalness: 0.08, flatShading: !!cur.flat,
      side: THREE.FrontSide, clippingPlanes: [plane], wireframe: $('solWire').checked });
    var inner = new THREE.MeshStandardMaterial({ color: 0xff6b57, roughness: 0.6, side: THREE.BackSide, clippingPlanes: [plane] });
    mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(g, front));
    mesh.add(new THREE.Mesh(g, inner));
    if (!cur.noEdges) {
      var e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 20),
        new THREE.LineBasicMaterial({ color: 0x1e2236, clippingPlanes: [plane] }));
      e.visible = $('solEdges').checked; e.userData.edges = true;
      mesh.add(e);
    }
    mesh.userData.R = g.boundingSphere.radius;
    V.scene.add(mesh);
    updateSlice(); renderStats();
  }

  function updateSlice() {
    var on = $('solSliceOn').checked, v = +$('solSlice').value / 100;
    $('solSliceOut').textContent = v === 0 ? 'Middle' : (v > 0 ? '+' : '') + Math.round(v * 100) + '%';
    plane.constant = on && mesh ? v * mesh.userData.R : 1000;
  }

  function renderStats() {
    var Vv = cur.V(vals), A = cur.A(vals), t = '';
    if (cur.top) {
      var f = cur.top[0], e = cur.top[1], v = cur.top[2];
      t = '<div class="euler">Euler: V - E + F = ' + v + ' - ' + e + ' + ' + f + ' = ' + (v - e + f) + '</div>' +
        '<dl class="kv"><dt>Faces</dt><dd>' + f + '</dd><dt>Edges</dt><dd>' + e + '</dd><dt>Vertices</dt><dd>' + v + '</dd></dl>';
    } else {
      t = '<p>' + cur.topText + '</p>';
    }
    $('solidStats').innerHTML = '<div class="title-row"><h3>' + cur.name + '</h3></div>' +
      '<div class="stat-grid"><div class="stat"><span>Volume</span><b>' + fmt(Vv) + '</b><em>' + cur.vf + '</em></div>' +
      '<div class="stat"><span>Surface area</span><b>' + fmt(A) + '</b><em>' + cur.af + '</em></div></div>' + t +
      '<p>Real life: ' + cur.eg + '</p>';
  }

  function renderParams() {
    var box = $('solidParams'); box.innerHTML = '';
    cur.p.forEach(function (q) {
      var d = document.createElement('div'); d.className = 'param';
      var id = 'sp-' + q.k;
      d.innerHTML = '<div class="param-top"><label for="' + id + '">' + q.label + '</label><output>' + fmt(vals[q.k]) + '</output></div>' +
        '<input type="range" id="' + id + '" min="' + q.min + '" max="' + q.max + '" step="' + q.step + '" value="' + vals[q.k] + '">';
      var inp = d.querySelector('input'), out = d.querySelector('output');
      inp.addEventListener('input', function () { vals[q.k] = +inp.value; out.textContent = fmt(vals[q.k]); build(); });
      box.appendChild(d);
    });
  }

  function renderList() {
    var box = $('solidList'); box.innerHTML = '';
    SHAPES.forEach(function (s) {
      var b = document.createElement('button');
      b.className = 'item' + (s === cur ? ' active' : '');
      b.textContent = s.name;
      b.addEventListener('click', function () { cur = s; resetVals(); renderList(); renderParams(); build(); });
      box.appendChild(b);
    });
  }

  function init() {
    if (ready) return; ready = true;
    V = new Viewer($('vp-solids'));
    V.setHome(new THREE.Vector3(0, 2.5, 11), new THREE.Vector3(0, 0, 0));
    V.controls.autoRotate = $('solRotate').checked;
    resetVals(); renderList(); renderParams(); build();

    $('solWire').addEventListener('change', function (e) { mesh.children[0].material.wireframe = e.target.checked; });
    $('solEdges').addEventListener('change', function (e) { mesh.children.forEach(function (c) { if (c.userData.edges) c.visible = e.target.checked; }); });
    $('solRotate').addEventListener('change', function (e) { V.controls.autoRotate = e.target.checked; });
    $('solSliceOn').addEventListener('change', function (e) { $('solSlice').disabled = !e.target.checked; updateSlice(); });
    $('solSlice').addEventListener('input', updateSlice);
    $('solReset').addEventListener('click', function () { V.resetView(); });
    $('solShot').addEventListener('click', function () { V.screenshot('solid-' + cur.id); });
  }

  window.Modules = window.Modules || {};
  window.Modules.solids = {
    init: init,
    show: function () { init(); V.start(); },
    hide: function () { if (V) V.stop(); }
  };
})();
