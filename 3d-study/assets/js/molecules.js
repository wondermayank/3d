/* Module 1: Molecule viewer */
(function () {
  var S = 1.5; // coordinate scale (angstrom -> scene units)
  var EL = {
    H: { n: 1, name: 'Hydrogen', mass: 1.008, color: 0xe6eaf5, r: 0.32, vdw: 1.2 },
    C: { n: 6, name: 'Carbon', mass: 12.011, color: 0x2f3547, r: 0.5, vdw: 1.7 },
    N: { n: 7, name: 'Nitrogen', mass: 14.007, color: 0x3d6df2, r: 0.48, vdw: 1.55 },
    O: { n: 8, name: 'Oxygen', mass: 15.999, color: 0xf0504d, r: 0.46, vdw: 1.52 }
  };

  function benzene() {
    var atoms = [], bonds = [], i;
    for (i = 0; i < 6; i++) {
      var a = i * Math.PI / 3;
      atoms.push(['C', 1.4 * Math.cos(a), 0, 1.4 * Math.sin(a)]);
    }
    for (i = 0; i < 6; i++) {
      var b = i * Math.PI / 3;
      atoms.push(['H', 2.48 * Math.cos(b), 0, 2.48 * Math.sin(b)]);
    }
    for (i = 0; i < 6; i++) bonds.push([i, (i + 1) % 6, i % 2 ? 1 : 2]);
    for (i = 0; i < 6; i++) bonds.push([i, 6 + i, 1]);
    return { atoms: atoms, bonds: bonds };
  }
  var bz = benzene();

  var MOLS = [
    { id: 'h2o', name: 'Water', f: 'H<sub>2</sub>O', shape: 'Bent', angle: '104.5 deg', polar: 'Polar',
      desc: 'Two hydrogens bond to one oxygen. The bent shape makes water polar, which is why it dissolves so many substances.',
      atoms: [['O', 0, 0, 0], ['H', 0.76, 0.59, 0], ['H', -0.76, 0.59, 0]], bonds: [[0, 1, 1], [0, 2, 1]] },
    { id: 'co2', name: 'Carbon dioxide', f: 'CO<sub>2</sub>', shape: 'Linear', angle: '180 deg', polar: 'Nonpolar',
      desc: 'Two C=O double bonds point in opposite directions, so their polarity cancels. Plants take it in during photosynthesis.',
      atoms: [['C', 0, 0, 0], ['O', 1.16, 0, 0], ['O', -1.16, 0, 0]], bonds: [[0, 1, 2], [0, 2, 2]] },
    { id: 'ch4', name: 'Methane', f: 'CH<sub>4</sub>', shape: 'Tetrahedral', angle: '109.5 deg', polar: 'Nonpolar',
      desc: 'The simplest hydrocarbon. Four hydrogens spread out evenly around carbon to stay as far apart as possible.',
      atoms: [['C', 0, 0, 0], ['H', 0.63, 0.63, 0.63], ['H', -0.63, -0.63, 0.63], ['H', -0.63, 0.63, -0.63], ['H', 0.63, -0.63, -0.63]],
      bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]] },
    { id: 'nh3', name: 'Ammonia', f: 'NH<sub>3</sub>', shape: 'Trigonal pyramidal', angle: '~107 deg', polar: 'Polar',
      desc: 'Nitrogen carries a lone pair of electrons that pushes the three hydrogens into a pyramid shape.',
      atoms: [['N', 0, 0.38, 0], ['H', 0.94, -0.13, 0], ['H', -0.47, -0.13, 0.81], ['H', -0.47, -0.13, -0.81]],
      bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1]] },
    { id: 'c2h4', name: 'Ethene', f: 'C<sub>2</sub>H<sub>4</sub>', shape: 'Planar', angle: '~120 deg', polar: 'Nonpolar',
      desc: 'Two carbons joined by a double bond. All six atoms lie in one flat plane. It is the starting material for polyethylene.',
      atoms: [['C', -0.67, 0, 0], ['C', 0.67, 0, 0], ['H', -1.24, 0.93, 0], ['H', -1.24, -0.93, 0], ['H', 1.24, 0.93, 0], ['H', 1.24, -0.93, 0]],
      bonds: [[0, 1, 2], [0, 2, 1], [0, 3, 1], [1, 4, 1], [1, 5, 1]] },
    { id: 'c6h6', name: 'Benzene', f: 'C<sub>6</sub>H<sub>6</sub>', shape: 'Planar hexagon', angle: '120 deg', polar: 'Nonpolar',
      desc: 'A ring of six carbons. Its electrons are shared around the whole ring (resonance); the alternating bonds drawn here are one way to picture it.',
      atoms: bz.atoms, bonds: bz.bonds },
    { id: 'o2', name: 'Oxygen gas', f: 'O<sub>2</sub>', shape: 'Linear (diatomic)', angle: '180 deg', polar: 'Nonpolar',
      desc: 'Two oxygen atoms share a double bond. This is the gas we breathe, making up about 21 percent of air.',
      atoms: [['O', -0.6, 0, 0], ['O', 0.6, 0, 0]], bonds: [[0, 1, 2]] },
    { id: 'hcn', name: 'Hydrogen cyanide', f: 'HCN', shape: 'Linear', angle: '180 deg', polar: 'Polar',
      desc: 'A good example of a triple bond: carbon and nitrogen share three pairs of electrons.',
      atoms: [['H', -1.06, 0, 0], ['C', 0, 0, 0], ['N', 1.16, 0, 0]], bonds: [[0, 1, 1], [1, 2, 3]] }
  ];

  var V, group, atomMeshes = [], ready = false;
  var st = { mol: MOLS[0], style: 'ball', labels: false, sel: -1 };
  var $ = function (id) { return document.getElementById(id); };

  function label(text) {
    var c = document.createElement('canvas'); c.width = 128; c.height = 64;
    var x = c.getContext('2d');
    x.font = '700 40px Sora, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 8; x.strokeStyle = 'rgba(255,255,255,.95)'; x.strokeText(text, 64, 34);
    x.fillStyle = '#283049'; x.fillText(text, 64, 34);
    var tex = new THREE.CanvasTexture(c);
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    s.scale.set(0.95, 0.475, 1); s.renderOrder = 10;
    return s;
  }

  function bondMesh(a, b, radius, color) {
    var dir = new THREE.Vector3().subVectors(b, a);
    var len = dir.length();
    var m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 16),
      new THREE.MeshStandardMaterial({ color: color, roughness: 0.4, metalness: 0.1 }));
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.scale.y = len;
    return m;
  }

  function build() {
    if (group) { V.scene.remove(group); V.disposeObject(group); }
    group = new THREE.Group(); atomMeshes = [];
    var m = st.mol, style = st.style, pos = [], R = 1;

    m.atoms.forEach(function (a, i) {
      var el = EL[a[0]];
      var p = new THREE.Vector3(a[1] * S, a[2] * S, a[3] * S);
      pos.push(p);
      var rad = style === 'ball' ? el.r : style === 'space' ? el.vdw * S * 0.62 : 0.1;
      var mesh = new THREE.Mesh(new THREE.SphereGeometry(rad, 40, 28),
        new THREE.MeshStandardMaterial({ color: el.color, roughness: 0.35, metalness: 0.1, emissive: 0x000000 }));
      mesh.position.copy(p);
      mesh.userData.atom = i;
      group.add(mesh); atomMeshes.push(mesh);
      R = Math.max(R, p.length() + rad);
      if (st.labels) {
        var l = label(a[0]); l.position.copy(p).add(new THREE.Vector3(0, rad + 0.4, 0)); group.add(l);
      }
    });

    if (style !== 'space') {
      m.bonds.forEach(function (b) {
        var A = pos[b[0]], B = pos[b[1]], n = b[2];
        var dir = new THREE.Vector3().subVectors(B, A).normalize();
        var perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
        if (perp.length() < 0.01) perp.set(0, 0, 1);
        perp.normalize();
        var offs = n === 1 ? [0] : n === 2 ? [-0.14, 0.14] : [-0.22, 0, 0.22];
        var rad = style === 'wire' ? 0.035 : (n === 1 ? 0.09 : 0.06);
        offs.forEach(function (o) {
          var a2 = A.clone().addScaledVector(perp, o), b2 = B.clone().addScaledVector(perp, o);
          group.add(bondMesh(a2, b2, rad, style === 'wire' ? 0x7d87a3 : 0xaab2c7));
        });
      });
    }

    // centre on centroid
    var c = new THREE.Vector3(); pos.forEach(function (p) { c.add(p); }); c.divideScalar(pos.length);
    group.position.copy(c).multiplyScalar(-1);
    V.scene.add(group);
    var dist = Math.max(7.5, R * 3.1);
    V.setHome(new THREE.Vector3(0, dist * 0.25, dist), new THREE.Vector3(0, 0, 0));
    st.sel = -1; renderAtom();
  }

  function mass(m) { return m.atoms.reduce(function (s, a) { return s + EL[a[0]].mass; }, 0); }

  function renderInfo() {
    var m = st.mol;
    $('molInfo').innerHTML =
      '<div class="title-row"><h3>' + m.name + '</h3><span class="formula">' + m.f + '</span></div>' +
      '<span class="tag" style="--c:var(--ind)">' + m.polar + ' molecule</span>' +
      '<p>' + m.desc + '</p>' +
      '<dl class="kv"><dt>Shape</dt><dd>' + m.shape + '</dd><dt>Bond angle</dt><dd>' + m.angle +
      '</dd><dt>Atoms</dt><dd>' + m.atoms.length + '</dd><dt>Bonds</dt><dd>' + m.bonds.length +
      '</dd><dt>Molar mass</dt><dd>' + mass(m).toFixed(2) + ' g/mol</dd></dl>';
  }

  function renderAtom() {
    atomMeshes.forEach(function (a, i) {
      a.material.emissive.setHex(i === st.sel ? 0x5a4fe0 : 0x000000);
      a.material.emissiveIntensity = 0.55;
    });
    var box = $('atomInfo');
    if (st.sel < 0) {
      box.innerHTML = '<h2>Atom details</h2><p>Tap any atom in the 3D view to see its element, mass and neighbours.</p>';
      return;
    }
    var m = st.mol, sym = m.atoms[st.sel][0], el = EL[sym];
    var nb = [];
    m.bonds.forEach(function (b) {
      if (b[0] === st.sel) nb.push(m.atoms[b[1]][0] + ' (' + (b[2] === 1 ? 'single' : b[2] === 2 ? 'double' : 'triple') + ')');
      if (b[1] === st.sel) nb.push(m.atoms[b[0]][0] + ' (' + (b[2] === 1 ? 'single' : b[2] === 2 ? 'double' : 'triple') + ')');
    });
    box.innerHTML = '<div class="title-row"><h3>' + el.name + '</h3><span class="formula">' + sym + '</span></div>' +
      '<dl class="kv"><dt>Atomic number</dt><dd>' + el.n + '</dd><dt>Atomic mass</dt><dd>' + el.mass +
      '</dd><dt>Bonded to</dt><dd>' + nb.join(', ') + '</dd></dl>';
  }

  function renderList() {
    var box = $('molList'); box.innerHTML = '';
    MOLS.forEach(function (m) {
      var b = document.createElement('button');
      b.className = 'item' + (m === st.mol ? ' active' : '');
      b.innerHTML = m.name + '<small>' + m.f.replace(/<[^>]+>/g, '') + '</small>';
      b.addEventListener('click', function () { st.mol = m; renderList(); renderInfo(); build(); });
      box.appendChild(b);
    });
  }

  function init() {
    if (ready) return; ready = true;
    V = new Viewer($('vp-molecules'));
    V.controls.autoRotate = $('molRotate').checked;
    renderList(); renderInfo(); build();

    V.onTap(function (e) {
      var hit = V.pick(e, atomMeshes);
      st.sel = hit ? hit.object.userData.atom : -1;
      renderAtom();
    });
    V.onHover(function (e) { V.renderer.domElement.style.cursor = V.pick(e, atomMeshes) ? 'pointer' : ''; });

    document.querySelectorAll('#molStyle button').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('#molStyle button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active'); st.style = b.dataset.style; build();
      });
    });
    $('molLabels').addEventListener('change', function (e) { st.labels = e.target.checked; build(); });
    $('molRotate').addEventListener('change', function (e) { V.controls.autoRotate = e.target.checked; });
    $('molReset').addEventListener('click', function () { V.resetView(); });
    $('molShot').addEventListener('click', function () { V.screenshot('molecule-' + st.mol.id); });
  }

  window.Modules = window.Modules || {};
  window.Modules.molecules = {
    init: init,
    show: function () { init(); V.start(); },
    hide: function () { if (V) V.stop(); }
  };
})();
