/* App shell: tabs, theme, guided tour (Intro.js), PWA */
(function () {
  var MODS = ['molecules', 'solids', 'body'];
  var NAMES = { molecules: 'Molecule Viewer', solids: 'Solid Geometry', body: 'Body School' };
  var current = null, engineOK = true;
  var $ = function (id) { return document.getElementById(id); };
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  /* ---------- environment checks ---------- */
  function hasWebGL() {
    try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); }
    catch (e) { return false; }
  }
  function showFallback(msg) {
    document.querySelectorAll('.viewport').forEach(function (v) {
      var d = document.createElement('div'); d.className = 'fallback';
      d.innerHTML = '<strong>3D view unavailable</strong><span></span>';
      d.lastChild.textContent = msg; v.appendChild(d);
    });
  }
  if (window.__cdnFail && window.__cdnFail.length) {
    engineOK = false;
    var core = window.__cdnFail.some(function (x) { return x === 'three' || x === 'controls'; });
    if (core) {
      Toast.error('The 3D engine could not be downloaded. Check your internet connection and reload the page.', { title: 'Failed to load 3D engine', ms: 9000 });
      showFallback('Connect to the internet once and reload. After that the app works offline.');
    } else {
      engineOK = true;
      Toast.warn('The guided tour library did not load, so the tour is disabled.');
    }
  } else if (typeof THREE === 'undefined' || !THREE.OrbitControls) {
    engineOK = false;
    Toast.error('The 3D engine is missing. Please reload the page.', { title: 'Failed to load 3D engine', ms: 9000 });
    showFallback('Please reload the page.');
  } else if (!hasWebGL()) {
    engineOK = false;
    Toast.error('Your browser or device has WebGL turned off. Enable hardware acceleration or try another browser.', { title: 'WebGL not available', ms: 9000 });
    showFallback('WebGL is required to draw the 3D scenes.');
  }

  /* ---------- tabs ---------- */
  function setTab(id, fromUser) {
    if (MODS.indexOf(id) < 0) id = 'molecules';
    if (current && window.Modules[current]) window.Modules[current].hide();
    current = id;
    document.querySelectorAll('.tab').forEach(function (t) {
      var on = t.dataset.tab === id;
      t.classList.toggle('active', on); t.setAttribute('aria-selected', on);
    });
    document.querySelectorAll('.module').forEach(function (m) { m.classList.toggle('active', m.dataset.module === id); });
    store('ds3d_tab', id);
    document.title = NAMES[id] + ' - 3D Study by WonderMayank';
    if (engineOK) {
      try { window.Modules[id].show(); }
      catch (e) { Toast.error('Could not start ' + NAMES[id] + ': ' + e.message); }
    }
    if (fromUser) { try { history.replaceState(null, '', '?m=' + id); } catch (e) { } }
  }
  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { setTab(t.dataset.tab, true); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    if (e.key >= '1' && e.key <= '3') setTab(MODS[+e.key - 1], true);
  });

  /* ---------- theme ---------- */
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    $('btnTheme').querySelector('use').setAttribute('href', t === 'dark' ? '#i-sun' : '#i-moon');
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === 'dark' ? '#1f232d' : '#e3e8f1';
  }
  var saved = store('ds3d_theme');
  applyTheme(saved || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  $('btnTheme').addEventListener('click', function () {
    var n = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(n); store('ds3d_theme', n);
  });

  /* ---------- guided tour ---------- */
  function startTour() {
    if (typeof introJs === 'undefined') { Toast.error('The guided tour could not load. Check your connection and reload.'); return; }
    var mod = current, m = $('mod-' + mod);
    var tips = {
      molecules: ['Choose a molecule here. Each one has its own shape, bond angle and molar mass.', 'Switch between ball and stick, space-filling and wireframe views, show labels, or save a snapshot.'],
      solids: ['Pick any of 12 solids. Use the sliders to change its size and watch volume and surface area update live.', 'Turn on wireframe, edges or the cross-section slider to look inside the shape.'],
      body: ['Filter by body system or pick an organ. Use the quiz to test what you learned.', 'Hide the body shell, isolate one organ so the others fade, or save a snapshot.']
    };
    var steps = [
      { title: 'Welcome to 3D Study', intro: 'Three interactive labs in one place: molecules, solid geometry and the human body. This short tour shows the essentials.' },
      { element: $('tabs'), title: 'Switch modules', intro: 'Move between the labs here, or press 1, 2 and 3 on your keyboard.' },
      { element: m.querySelector('.viewport'), title: 'The 3D stage', intro: 'Drag to rotate, scroll or pinch to zoom, right-drag to pan. Tap objects to learn more.' },
      { element: m.querySelector('.side .card'), title: 'Choose what to explore', intro: tips[mod][0] },
      { element: m.querySelector('.toolbar'), title: 'Display tools', intro: tips[mod][1] },
      { element: $('btnTheme'), title: 'Light or dark', intro: 'Switch the soft neumorphic theme to suit your room and your eyes.' },
      { element: document.querySelector('.credit'), title: 'Made by WonderMayank', intro: 'Visit wondermayank.in for more projects. Tap the help button any time to replay this tour.' }
    ];
    try {
      var t = introJs();
      t.setOptions({ steps: steps, nextLabel: 'Next', prevLabel: 'Back', doneLabel: 'Finish', skipLabel: 'Skip',
        showBullets: false, showProgress: true, exitOnOverlayClick: true, scrollToElement: true, overlayOpacity: 0.55 });
      t.oncomplete(function () { store('ds3d_tour', '1'); });
      t.onexit(function () { store('ds3d_tour', '1'); });
      t.start();
    } catch (e) { Toast.error('Could not start the tour: ' + e.message); }
  }
  $('btnTour').addEventListener('click', startTour);

  /* ---------- PWA ---------- */
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e; $('btnInstall').hidden = false;
  });
  $('btnInstall').addEventListener('click', function () {
    if (!deferred) return;
    deferred.prompt();
    deferred.userChoice.then(function (r) {
      if (r.outcome === 'accepted') Toast.success('3D Study was installed.');
      deferred = null; $('btnInstall').hidden = true;
    });
  });
  window.addEventListener('appinstalled', function () { $('btnInstall').hidden = true; });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline mode is optional */ });
    });
  }

  /* ---------- boot ---------- */
  var q = new URLSearchParams(location.search).get('m');
  setTab(q || store('ds3d_tab') || 'molecules', false);
  if (engineOK && !store('ds3d_tour')) setTimeout(startTour, 1200);
})();
