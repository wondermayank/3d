/* Module 3: Body School organ explorer (stylised model for learning) */
(function () {
  var SYS = { Nervous: '#e8932a', Circulatory: '#ff6b57', Respiratory: '#0f9f8e', Digestive: '#8a6bd8', Urinary: '#3d8bfd' };
  var ORGANS = [
    { id: 'brain', name: 'Brain', sys: 'Nervous',
      desc: 'The control centre of the body. It processes senses, stores memories, and directs movement and thought.',
      facts: ['Weighs about 1.3 to 1.4 kg in adults.', 'Holds roughly 86 billion neurons.', 'Uses about 20 percent of the body\'s energy.'] },
    { id: 'heart', name: 'Heart', sys: 'Circulatory',
      desc: 'A muscular pump with four chambers that pushes blood to the lungs and around the whole body.',
      facts: ['About the size of your fist.', 'Beats around 100,000 times a day.', 'Pumps roughly 5 litres of blood per minute at rest.'] },
    { id: 'lungs', name: 'Lungs', sys: 'Respiratory',
      desc: 'Bring oxygen into the blood and remove carbon dioxide through millions of tiny air sacs called alveoli.',
      facts: ['The right lung has 3 lobes, the left has 2.', 'The left lung is smaller to leave room for the heart.', 'The trachea (windpipe) splits into two bronchi.'] },
    { id: 'liver', name: 'Liver', sys: 'Digestive',
      desc: 'The body\'s chemical factory. It makes bile, stores energy, filters blood and breaks down toxins.',
      facts: ['The largest internal organ, about 1.4 to 1.6 kg.', 'Sits on the right side, under the ribs.', 'Can regrow part of itself after damage.'] },
    { id: 'stomach', name: 'Stomach', sys: 'Digestive',
      desc: 'A stretchy muscular bag that mixes food with acid and enzymes to start breaking it down.',
      facts: ['Can hold about 1 to 1.5 litres.', 'Stomach acid is very strong, around pH 1.5 to 3.5.', 'A mucus layer protects its own wall.'] },
    { id: 'kidneys', name: 'Kidneys', sys: 'Urinary',
      desc: 'Two bean-shaped filters at the back that clean the blood, balance water and salts, and make urine.',
      facts: ['Each holds about 1 million filtering units (nephrons).', 'Filter around 180 litres of fluid a day.', 'Only about 1 to 2 litres leave as urine.'] },
    { id: 'intestines', name: 'Intestines', sys: 'Digestive',
      desc: 'The small intestine absorbs nutrients. The large intestine absorbs water and forms waste.',
      facts: ['The small intestine is about 6 metres long.', 'The large intestine is about 1.5 metres long.', 'Most nutrient absorption happens in the small intestine.'] }
  ];

  var V, ready = false, organs = {}, shell, hoverId = null;
  var st = { sel: null, sys: 'All' };
  var quiz = { on: false, target: null, score: 0, miss: 0, last: null };
  var $ = function (id) { return document.getElementById(id); };

  function mat(c) { return new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.05 }); }
  function ell(rx, ry, rz, c) { var m = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 28), mat(c)); m.scale.set(rx, ry, rz); return m; }
  function cyl(r, h, c, seg) { return new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg || 20), mat(c)); }

  function brain() {
    var g = new THREE.Group();
    var geo = new THREE.SphereGeometry(1, 56, 40), p = geo.attributes.position, v = new THREE.Vector3();
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      var n = Math.sin(v.x * 7) * Math.sin(v.y * 8) * Math.sin(v.z * 7) * 0.07;
      v.multiplyScalar(1 + n); p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    var cer = new THREE.Mesh(geo, mat(0xe8a3b8)); cer.scale.set(0.78, 0.62, 0.9); g.add(cer);
    var cb = ell(0.34, 0.24, 0.3, 0xd68ba3); cb.position.set(0, -0.45, -0.55); g.add(cb);
    var stem = cyl(0.12, 0.5, 0xd68ba3); stem.position.set(0, -0.7, -0.15); g.add(stem);
    g.position.set(0, 3.8, 0);
    return g;
  }
  function heart() {
    var g = new THREE.Group();
    var m = ell(0.42, 0.5, 0.38, 0xd63a4a); m.rotation.z = -0.45; g.add(m);
    var a = ell(0.28, 0.3, 0.28, 0xe5505f); a.position.set(-0.2, 0.2, 0.05); g.add(a);
    var ao = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 14, 24, Math.PI), mat(0xf0626f)); ao.position.set(0, 0.5, 0); g.add(ao);
    var vc = cyl(0.06, 0.55, 0x4a6fe0); vc.position.set(-0.3, 0.5, 0); g.add(vc);
    g.position.set(0.3, 1.45, 0.4);
    return g;
  }
  function lungs() {
    var g = new THREE.Group();
    var l = ell(0.5, 0.85, 0.45, 0xf2a0a8); l.position.set(0.82, 1.85, -0.05); g.add(l);
    var r = ell(0.52, 0.88, 0.46, 0xf2a0a8); r.position.set(-0.82, 1.85, -0.05); g.add(r);
    var t = cyl(0.1, 1.0, 0xcfd6e8); t.position.set(0, 2.75, 0); g.add(t);
    var b1 = cyl(0.07, 0.8, 0xcfd6e8); b1.position.set(0.32, 2.15, 0); b1.rotation.z = -0.8; g.add(b1);
    var b2 = cyl(0.07, 0.8, 0xcfd6e8); b2.position.set(-0.32, 2.15, 0); b2.rotation.z = 0.8; g.add(b2);
    return g;
  }
  function liver() {
    var g = new THREE.Group();
    var m = ell(0.82, 0.4, 0.5, 0x8b3a2f); m.rotation.z = 0.15; m.position.set(-0.5, 0.78, 0.3); g.add(m);
    var gb = ell(0.12, 0.2, 0.12, 0x5a8a3a); gb.position.set(-0.3, 0.5, 0.5); g.add(gb);
    return g;
  }
  function stomach() {
    var g = new THREE.Group();
    var m = ell(0.4, 0.52, 0.32, 0xe8a06a); m.rotation.z = -0.9; m.position.set(0.5, 0.75, 0.38); g.add(m);
    return g;
  }
  function kidneys() {
    var g = new THREE.Group();
    [-1, 1].forEach(function (s) { var k = ell(0.18, 0.3, 0.16, 0xb2453f); k.position.set(s * 0.62, 0.3, -0.45); g.add(k); });
    return g;
  }
  function intestines() {
    var g = new THREE.Group(), pts = [], r, y;
    var big = new THREE.CatmullRomCurve3([
      [-0.85, -0.95, 0.3], [-0.9, -0.4, 0.3], [-0.85, 0.15, 0.3], [-0.3, 0.27, 0.3],
      [0.3, 0.27, 0.3], [0.85, 0.15, 0.3], [0.9, -0.4, 0.3], [0.85, -0.95, 0.3]
    ].map(function (a) { return new THREE.Vector3(a[0], a[1], a[2]); }));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(big, 80, 0.13, 14, false), mat(0xd98c6c)));
    for (r = 0; r < 6; r++) {
      y = -0.02 - r * 0.15;
      var xs = r % 2 ? [0.5, -0.5] : [-0.5, 0.5];
      pts.push(new THREE.Vector3(xs[0], y, 0.3), new THREE.Vector3(xs[1], y, 0.3));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3), 160, 0.07, 10, false), mat(0xf0b9a0)));
    return g;
  }

  function buildShell() {
    var m = new THREE.MeshStandardMaterial({ color: 0x9fb0d6, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, roughness: 0.2 });
    var g = new THREE.Group();
    var torso = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.15, 4.4, 48), m); torso.scale.z = 0.62; torso.position.y = 0.9; g.add(torso);
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.98, 40, 28), m); head.scale.set(0.85, 1.05, 0.95); head.position.y = 3.8; g.add(head);
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.7, 24), m); neck.position.y = 3.0; g.add(neck);
    [-1, 1].forEach(function (s) {
      var sh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), m); sh.position.set(s * 1.5, 2.85, 0); g.add(sh);
      var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 3.2, 24), m); arm.position.set(s * 1.85, 1.3, 0); arm.rotation.z = s * 0.1; g.add(arm);
    });
    return g;
  }

  function mats(o) { var a = []; o.group.traverse(function (c) { if (c.isMesh) a.push(c.material); }); return a; }

  function refresh() {
    var iso = $('bodyIsolate').checked && st.sel && !quiz.on;
    Object.keys(organs).forEach(function (id) {
      var o = organs[id], info = o.info;
      o.group.visible = st.sys === 'All' || info.sys === st.sys;
      var glow = (id === st.sel && !quiz.on) ? 0.5 : (id === hoverId ? 0.22 : 0);
      var dim = iso && id !== st.sel;
      o.mats.forEach(function (m) {
        m.emissive.copy(m.color).multiplyScalar(glow);
        m.transparent = dim; m.opacity = dim ? 0.15 : 1; m.depthWrite = !dim;
      });
    });
  }

  function pickables() {
    var a = [];
    Object.keys(organs).forEach(function (id) { var o = organs[id]; if (o.group.visible) a = a.concat(o.meshes); });
    return a;
  }
  function visibleOrgans() { return ORGANS.filter(function (o) { return st.sys === 'All' || o.sys === st.sys; }); }

  function renderInfo() {
    var box = $('organInfo');
    if (quiz.on) { box.innerHTML = '<h2>Details hidden</h2><p>Details are hidden while the quiz is running.</p>'; return; }
    if (!st.sel) { box.innerHTML = '<h2>Organ details</h2><p>Tap an organ in the 3D body, or pick one from the list.</p>'; return; }
    var o = ORGANS.filter(function (x) { return x.id === st.sel; })[0];
    box.innerHTML = '<div class="title-row"><h3>' + o.name + '</h3></div>' +
      '<span class="tag" style="--c:' + SYS[o.sys] + '">' + o.sys + ' system</span><p>' + o.desc + '</p>' +
      '<ul class="facts">' + o.facts.map(function (f) { return '<li>' + f + '</li>'; }).join('') + '</ul>';
  }

  function renderList() {
    var box = $('organList'); box.innerHTML = '';
    visibleOrgans().forEach(function (o) {
      var b = document.createElement('button');
      b.className = 'item' + (o.id === st.sel && !quiz.on ? ' active' : '');
      b.disabled = quiz.on;
      b.innerHTML = o.name + '<small>' + o.sys + '</small>';
      b.addEventListener('click', function () { select(o.id); });
      box.appendChild(b);
    });
  }
  function renderChips() {
    var box = $('bodyChips'); box.innerHTML = '';
    ['All'].concat(Object.keys(SYS)).forEach(function (s) {
      var b = document.createElement('button');
      b.className = 'chip' + (st.sys === s ? ' active' : '');
      b.style.setProperty('--c', SYS[s] || 'var(--ind)');
      b.innerHTML = '<i></i>' + s;
      b.addEventListener('click', function () {
        st.sys = s;
        if (st.sel && s !== 'All' && organs[st.sel].info.sys !== s) st.sel = null;
        if (quiz.on) nextQuestion();
        renderChips(); renderList(); renderInfo(); renderQuiz(); refresh();
      });
      box.appendChild(b);
    });
  }

  function select(id) { st.sel = id; renderList(); renderInfo(); refresh(); }

  /* quiz */
  function nextQuestion() {
    var pool = visibleOrgans().filter(function (o) { return o.id !== quiz.last; });
    if (!pool.length) pool = visibleOrgans();
    quiz.target = pool[Math.floor(Math.random() * pool.length)];
    quiz.last = quiz.target.id;
  }
  function renderQuiz() {
    var box = $('quizCard');
    if (!quiz.on) {
      box.innerHTML = '<h2>Test yourself</h2><p>Can you find each organ? Start the quiz and tap the right one in the body.</p>' +
        '<div class="row"><button class="btn pill" id="quizStart">Start quiz</button></div>';
      $('quizStart').addEventListener('click', function () {
        quiz.on = true; quiz.score = 0; quiz.miss = 0; st.sel = null; nextQuestion();
        renderList(); renderInfo(); renderQuiz(); refresh();
        Toast.info('Quiz started. Tap the organ named in the question.');
      });
      return;
    }
    box.innerHTML = '<h2>Quiz</h2><div class="quiz-q">Find the <b>' + quiz.target.name + '</b></div>' +
      '<div class="score"><span>Correct ' + quiz.score + '</span><span>Misses ' + quiz.miss + '</span></div>' +
      '<div class="row"><button class="btn pill" id="quizHint">Hint</button><button class="btn pill" id="quizStop">Stop</button></div>';
    $('quizHint').addEventListener('click', function () {
      Toast.info('It belongs to the ' + quiz.target.sys.toLowerCase() + ' system.', { title: 'Hint' });
      hoverId = quiz.target.id; refresh();
      setTimeout(function () { hoverId = null; refresh(); }, 1200);
    });
    $('quizStop').addEventListener('click', function () {
      var s = quiz.score, m = quiz.miss;
      quiz.on = false; renderList(); renderInfo(); renderQuiz(); refresh();
      Toast.success('Quiz finished: ' + s + ' correct, ' + m + ' misses.', { title: 'Well done' });
    });
  }
  function answer(id) {
    if (id === quiz.target.id) {
      quiz.score++;
      Toast.success('Correct, that is the ' + quiz.target.name + '.');
      nextQuestion();
    } else {
      quiz.miss++;
      var got = ORGANS.filter(function (o) { return o.id === id; })[0];
      Toast.error('That is the ' + got.name + ', not the ' + quiz.target.name + '. Try again.', { title: 'Not quite' });
    }
    renderQuiz();
  }

  function init() {
    if (ready) return; ready = true;
    V = new Viewer($('vp-body'));
    V.setHome(new THREE.Vector3(0, 1.6, 10.5), new THREE.Vector3(0, 1.5, 0));
    V.controls.minDistance = 4;

    shell = buildShell(); V.scene.add(shell);
    var builders = { brain: brain, heart: heart, lungs: lungs, liver: liver, stomach: stomach, kidneys: kidneys, intestines: intestines };
    ORGANS.forEach(function (info) {
      var g = builders[info.id]();
      var meshes = [];
      g.traverse(function (c) { if (c.isMesh) { c.userData.organ = info.id; meshes.push(c); } });
      V.scene.add(g);
      organs[info.id] = { group: g, info: info, meshes: meshes, mats: [] };
      organs[info.id].mats = mats(organs[info.id]);
    });

    renderChips(); renderList(); renderInfo(); renderQuiz(); refresh();

    V.onTap(function (e) {
      var hit = V.pick(e, pickables());
      if (!hit) return;
      var id = hit.object.userData.organ;
      if (quiz.on) answer(id); else select(id);
    });
    V.onHover(function (e) {
      var hit = V.pick(e, pickables()), id = hit ? hit.object.userData.organ : null;
      V.renderer.domElement.style.cursor = id ? 'pointer' : '';
      if (id !== hoverId) { hoverId = id; refresh(); }
    });

    $('bodyShell').addEventListener('change', function (e) { shell.visible = e.target.checked; });
    $('bodyIsolate').addEventListener('change', function () {
      if ($('bodyIsolate').checked && !st.sel && !quiz.on) Toast.info('Select an organ first, then the others will fade.');
      refresh();
    });
    $('bodyRotate').addEventListener('change', function (e) { V.controls.autoRotate = e.target.checked; });
    $('bodyReset').addEventListener('click', function () { V.resetView(); });
    $('bodyShot').addEventListener('click', function () { V.screenshot('body'); });
  }

  window.Modules = window.Modules || {};
  window.Modules.body = {
    init: init,
    show: function () { init(); V.start(); },
    hide: function () { if (V) V.stop(); }
  };
})();
