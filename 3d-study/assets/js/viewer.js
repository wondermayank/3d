/* Shared Three.js viewer wrapper */
(function () {
  function Viewer(el) {
    var self = this;
    this.el = el;
    var r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.localClippingEnabled = true;
    r.domElement.className = 'gl';
    el.insertBefore(r.domElement, el.firstChild);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
    this.camera.position.set(0, 2, 10);

    var c = this.controls = new THREE.OrbitControls(this.camera, r.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.minDistance = 3;
    c.maxDistance = 30;
    c.autoRotateSpeed = 1.6;

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a93b5, 0.85));
    var k = new THREE.DirectionalLight(0xffffff, 0.9); k.position.set(5, 8, 7); this.scene.add(k);
    var f = new THREE.DirectionalLight(0xbac6ff, 0.35); f.position.set(-6, -2, -5); this.scene.add(f);

    this.home = { pos: this.camera.position.clone(), target: c.target.clone() };
    this.tick = [];
    this._run = false;
    this.raycaster = new THREE.Raycaster();
    this._loop = function () {
      if (!self._run) return;
      requestAnimationFrame(self._loop);
      self.controls.update();
      for (var i = 0; i < self.tick.length; i++) self.tick[i]();
      self.renderer.render(self.scene, self.camera);
    };
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(function () { self.resize(); });
      this._ro.observe(el);
    }
    window.addEventListener('resize', function () { self.resize(); });
  }

  Viewer.prototype.setHome = function (pos, target) {
    this.home.pos.copy(pos);
    this.home.target.copy(target);
    this.resetView();
  };
  Viewer.prototype.resetView = function () {
    this.camera.position.copy(this.home.pos);
    this.controls.target.copy(this.home.target);
    this.controls.update();
  };
  Viewer.prototype.resize = function () {
    var w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };
  Viewer.prototype.start = function () {
    if (this._run) return;
    this._run = true;
    this.resize();
    requestAnimationFrame(this._loop);
  };
  Viewer.prototype.stop = function () { this._run = false; };

  Viewer.prototype.pick = function (ev, objs) {
    var rect = this.renderer.domElement.getBoundingClientRect();
    var ndc = new THREE.Vector2(
      ((ev.clientX - rect.left) / rect.width) * 2 - 1,
      -((ev.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster.intersectObjects(objs, false)[0] || null;
  };

  // distinguishes a tap from a drag
  Viewer.prototype.onTap = function (fn) {
    var d = this.renderer.domElement, sx = 0, sy = 0;
    d.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; });
    d.addEventListener('pointerup', function (e) {
      if (Math.hypot(e.clientX - sx, e.clientY - sy) < 5) fn(e);
    });
  };
  Viewer.prototype.onHover = function (fn) {
    this.renderer.domElement.addEventListener('pointermove', function (e) {
      if (e.buttons) return;
      fn(e);
    });
  };

  Viewer.prototype.screenshot = function (name) {
    try {
      var self = this;
      this.renderer.render(this.scene, this.camera);
      this.renderer.domElement.toBlob(function (b) {
        if (!b) { Toast.error('Could not capture the snapshot.'); return; }
        var a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = '3d-study-' + name + '.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
        Toast.success('Snapshot saved as ' + a.download);
      }, 'image/png');
    } catch (e) {
      Toast.error('Snapshot failed: ' + e.message);
    }
  };

  Viewer.prototype.disposeObject = function (obj) {
    obj.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        var ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
      }
    });
  };

  window.Viewer = Viewer;
})();
