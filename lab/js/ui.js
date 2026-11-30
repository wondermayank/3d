import { ZONE_DEFS } from './scene.js';
import { labAudio } from './audio.js';
import { storage } from './storage.js';

export class LabUI {
  constructor({ sceneMgr, controls, gravityCtrl, chemLab, periodic, almari, book, notebook, zones, extras }) {
    this.sceneMgr = sceneMgr;
    this.controls = controls;
    this.gravityCtrl = gravityCtrl;
    this.chemLab = chemLab;
    this.periodic = periodic;
    this.almari = almari;
    this.book = book;
    this.notebook = notebook;
    this.zones = zones;
    this.extras = extras;

    this.panelEl = document.getElementById('context-panel');
    this.panelBadge = document.getElementById('panel-badge');
    this.panelTitle = document.getElementById('panel-title');
    this.panelBody = document.getElementById('panel-body');

    this.modalEl = document.getElementById('modal-overlay');
    this.modalBadge = document.getElementById('modal-badge');
    this.modalTitle = document.getElementById('modal-title');
    this.modalBody = document.getElementById('modal-body');

    this.activeZone = null;
    this.activeModal = null;
    this.theme = storage.getPref('theme', 'light');
    this.soundOn = storage.getPref('sound', true);
    this.photoMode = false;
    this.minimapOpen = false;
    this.toastTimer = null;
    this.tourStep = 0;

    this.applyTheme(this.theme);
    this.applySound(this.soundOn);
    this.bindButtons();
  }

  showToast(msg, duration = 2400) {
    const el = document.getElementById('toast-pill');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add('hidden'), duration);
  }

  triggerBlackout(reason, onRecover) {
    const overlay = document.getElementById('blackout-overlay');
    const reasonEl = document.getElementById('blackout-reason');
    const recBtn = document.getElementById('btn-blackout-recover');
    if (!overlay) return;
    if (document.pointerLockElement) document.exitPointerLock();
    labAudio.blast(2.2);
    this.sceneMgr?.triggerChamberBlast('#EF4444', 2.4, true, false);
    if (reasonEl) reasonEl.textContent = reason;
    overlay.classList.remove('hidden');

    const recover = () => {
      overlay.classList.add('hidden');
      labAudio.click();
      onRecover?.();
    };
    if (recBtn) recBtn.onclick = recover;
  }

  toggleMinimap() {
    this.minimapOpen = !this.minimapOpen;
    document.getElementById('minimap-box')?.classList.toggle('hidden', !this.minimapOpen);
    document.getElementById('btn-minimap')?.classList.toggle('active', this.minimapOpen);
    labAudio.click();
  }

  renderMinimap(playerPos, yaw) {
    if (!this.minimapOpen) return;
    const c = document.getElementById('minimap-canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    const isDark = this.theme === 'dark';

    ctx.fillStyle = isDark ? '#111318' : '#F4F5F7';
    ctx.fillRect(0, 0, W, H);

    // Room bounds: X [-12, 12], Z [-9, 9]
    const toX = (x) => ((x + 12) / 24) * (W - 16) + 8;
    const toY = (z) => ((z + 9) / 18) * (H - 16) + 8;

    ctx.strokeStyle = isDark ? '#2E3340' : '#CBD0DA';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    // Draw all 10 stations
    for (const z of ZONE_DEFS) {
      const grp = this.sceneMgr.stationGroups.get(z.id);
      const sx = toX(grp ? grp.position.x : z.pos.x);
      const sy = toY(grp ? grp.position.z : z.pos.z);
      ctx.fillStyle = z.id === 'chemistry' ? '#573AFC' : (isDark ? '#64748B' : '#475569');
      ctx.beginPath();
      ctx.arc(sx, sy, z.id === 'chemistry' ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw player arrow
    const px = toX(playerPos.x);
    const py = toY(playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-yaw);
    ctx.fillStyle = '#573AFC';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const posEl = document.getElementById('minimap-pos');
    if (posEl) posEl.textContent = `${playerPos.x.toFixed(0)}, ${playerPos.z.toFixed(0)}`;
  }

  startTour(force = false) {
    if (!force && storage.getPref('tour_done', false)) return;
    const steps = [
      { title: '1. Walk Around the Lab', desc: 'Click the 3D viewport to look around and move with WASD (or the touch joystick on mobile).' },
      { title: '2. Approach Chemistry Table', desc: 'Walk to the center Chemistry Table and press E (or click it) to open the Mixing Lab.' },
      { title: '3. Mix HCl + NaHCO₃ or Pour in 3D', desc: 'Grab any labeled reagent bottle with F and press E near the beaker to pour, or click Mix & React!' },
      { title: '4. Toggle Anti-Gravity (G)', desc: 'Press G anytime to toggle Zero-G and watch glassware and liquid droplets float across the room.' },
    ];
    this.tourStep = 0;
    const card = document.getElementById('tour-card');
    if (!card) return;

    const showStep = () => {
      const s = steps[this.tourStep];
      document.getElementById('tour-step-badge').textContent = `STEP ${this.tourStep + 1}/4`;
      document.getElementById('tour-title').textContent = s.title;
      document.getElementById('tour-desc').textContent = s.desc;
      document.getElementById('tour-progress').textContent = `${this.tourStep + 1} of 4`;
      document.getElementById('tour-next').textContent = this.tourStep === 3 ? 'Finish ✓' : 'Next →';
      card.classList.remove('hidden');
    };

    const finish = () => {
      card.classList.add('hidden');
      storage.setPref('tour_done', true);
    };

    document.getElementById('tour-skip').onclick = finish;
    document.getElementById('tour-next').onclick = () => {
      labAudio.click();
      if (this.tourStep < 3) {
        this.tourStep++;
        showStep();
      } else {
        finish();
        this.showToast('Tour complete! Press M anytime for the Lab Map.');
      }
    };
    showStep();
  }

  isOpen() {
    return !this.panelEl.classList.contains('hidden') || !this.modalEl.classList.contains('hidden');
  }

  applyTheme(theme) {
    this.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    storage.setPref('theme', theme);
    this.sceneMgr.setTheme(theme);
  }

  applySound(on) {
    this.soundOn = on;
    labAudio.setEnabled(on);
    storage.setPref('sound', on);
    document.getElementById('icon-sound-on').classList.toggle('hidden', !on);
    document.getElementById('icon-sound-off').classList.toggle('hidden', on);
  }

  updateGravityHUD(ctrl) {
    const pill = document.getElementById('gravity-pill');
    const txt = document.getElementById('gravity-pill-text');
    const btn = document.getElementById('btn-gravity-toggle');
    txt.textContent = ctrl.getPresetLabel();
    pill.classList.toggle('anti-g', ctrl.antiGravity);
    btn.classList.toggle('active', ctrl.antiGravity);
  }

  updateModeHUD(mode) {
    document.getElementById('mode-badge').textContent = mode === 'walk' ? 'Walk' : 'Orbit';
    document.getElementById('btn-camera-mode').classList.toggle('active', mode === 'orbit');
  }

  fadeHintBar() {
    const bar = document.getElementById('hint-bar');
    if (bar && !bar.classList.contains('faded')) {
      setTimeout(() => bar.classList.add('faded'), 3500);
    }
  }

  bindButtons() {
    document.getElementById('panel-close').onclick = () => this.closeAll();
    document.getElementById('modal-close').onclick = () => this.closeAll();
    this.modalEl.addEventListener('click', (e) => {
      if (e.target === this.modalEl) this.closeAll();
    });

    document.getElementById('btn-gravity-toggle').onclick = () => this.gravityCtrl.toggleAntiGravity();
    document.getElementById('btn-minimap').onclick = () => this.toggleMinimap();
    document.getElementById('gravity-pill').onclick = () => this.openPanel('gravity');
    document.getElementById('btn-camera-mode').onclick = () => this.controls.toggleCameraMode();
    document.getElementById('btn-sound').onclick = () => this.applySound(!this.soundOn);
    document.getElementById('btn-theme').onclick = () => this.applyTheme(this.theme === 'light' ? 'dark' : 'light');
    document.getElementById('btn-fullscreen').onclick = () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    };
    document.getElementById('btn-settings').onclick = () => this.openPanel('settings');

    document.getElementById('btn-chemistry').onclick = () => this.openPanel('chemistry');
    document.getElementById('btn-tablet').onclick = () => this.toggleTablet();
    document.getElementById('tablet-close').onclick = () => this.toggleTablet();
    document.getElementById('btn-inventory').onclick = () => this.openPanel('almari');
    document.getElementById('btn-periodic').onclick = () => this.openModal('periodic');
    document.getElementById('btn-book').onclick = () => this.openModal('book');
    document.getElementById('btn-notebook').onclick = () => this.openPanel('notebook');
    document.getElementById('btn-zones').onclick = () => this.openPanel('zones');

    document.getElementById('btn-exit-photo').onclick = () => this.setPhotoMode(false);
  }

  toggleTablet() {
    this.tabletOpen = !this.tabletOpen;
    document.getElementById('lab-tablet')?.classList.toggle('hidden', !this.tabletOpen);
    document.getElementById('btn-tablet')?.classList.toggle('active', this.tabletOpen);
    if (this.tabletOpen) this.renderTablet();
    labAudio.click();
  }

  refreshLiveMonitor() {
    if (this.tabletOpen) this.renderTablet();
  }

  renderTablet() {
    const body = document.getElementById('tablet-body');
    if (!body) return;
    const v = this.chemLab.activeVessel;
    const ph = v.lastResult?.ok ? v.lastResult.finalPH : this.chemLab.computeLivePH();
    const massG = this.chemLab.getVesselMassG(v);
    const ions = this.chemLab.getDissociatedIons();

    body.innerHTML = `
      <div class="row between">
        <strong style="font-size:12px;">${v.name}</strong>
        <span class="tag tag-accent">${Math.round(v.progress)}% rxn</span>
      </div>
      <div class="grid-3">
        <div class="card" style="padding:6px;text-align:center;">
          <span class="muted" style="font-size:10px;">pH</span>
          <strong style="font-size:14px;">${ph}</strong>
        </div>
        <div class="card" style="padding:6px;text-align:center;">
          <span class="muted" style="font-size:10px;">Temp</span>
          <strong style="font-size:14px;">${v.temperatureC.toFixed(0)}°C</strong>
        </div>
        <div class="card" style="padding:6px;text-align:center;">
          <span class="muted" style="font-size:10px;">Mass</span>
          <strong style="font-size:14px;">${massG}g</strong>
        </div>
      </div>
      <div class="row">
        <button class="btn btn-sm ${this.chemLab.burnerMode > 0 ? 'btn-primary' : ''}" data-tab-act="cycleBurner">Burner</button>
        <button class="btn btn-sm ${this.chemLab.hotPlateLevel > 0 ? 'btn-primary' : ''}" data-tab-act="cycleHotPlate">Hot Plate</button>
        <button class="btn btn-sm ${this.chemLab.stirrerOn ? 'btn-primary' : ''}" data-tab-act="toggleStirrer">Stir</button>
        <button class="btn btn-sm" data-tab-act="dropPipette">+1 Drop</button>
      </div>
      <div class="row">
        <button id="tab-mix-btn" class="btn btn-sm btn-primary" style="flex:1;">Mix &amp; React</button>
        <button id="tab-grav-btn" class="btn btn-sm">${this.gravityCtrl.antiGravity ? 'Zero-G ON' : 'Zero-G'}</button>
      </div>
      <div>
        <span class="muted" style="font-size:10px;">Drag onto 3D Beaker or Tap to Pour:</span>
        <div class="row" style="margin-top:4px;">
          ${['HCl', 'NaOH', 'CuSO4', 'NaHCO3', 'KI'].map(c => `
            <button class="btn btn-sm" draggable="true" data-tab-pour="${c}">${c}</button>
          `).join('')}
        </div>
      </div>
      ${ions.length ? `<div class="muted" style="font-size:11px;">Ions: ${ions.join(' · ')}</div>` : ''}
    `;

    body.querySelectorAll('[data-tab-act]').forEach(b => {
      b.onclick = () => {
        const msg = this.chemLab.handleToolAction(b.dataset.tabAct);
        if (msg) this.showToast(msg);
        this.renderTablet();
      };
    });
    body.querySelector('#tab-mix-btn').onclick = () => {
      this.openPanel('chemistry');
      this.chemLab.runExperiment(this.panelBody, true);
      this.renderTablet();
    };
    body.querySelector('#tab-grav-btn').onclick = () => {
      this.gravityCtrl.toggleAntiGravity();
      this.renderTablet();
    };
    body.querySelectorAll('[data-tab-pour]').forEach(b => {
      b.onclick = () => {
        this.chemLab.addIngredient(b.dataset.tabPour, 20, 'mL');
        this.sceneMgr?.triggerChemAction('pour');
        this.showToast(`Poured ${b.dataset.tabPour} into ${this.chemLab.activeVessel.name}`);
        this.renderTablet();
      };
      b.ondragstart = (e) => {
        e.dataTransfer?.setData('text/plain', b.dataset.tabPour);
      };
    });
  }

  setPhotoMode(on) {
    this.photoMode = on;
    if (on) this.closeAll();
    const hideIds = ['hud-top-left', 'hud-top-right', 'hud-left-rail', 'crosshair', 'hint-bar', 'target-prompt', 'lab-tablet', 'minimap-box'];
    for (const id of hideIds) {
      document.getElementById(id)?.classList.toggle('hidden', on);
    }
    document.getElementById('btn-exit-photo').classList.toggle('hidden', !on);
    if (on) {
      this.sceneMgr.render();
      const dataUrl = this.sceneMgr.canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `wonderlab-${Date.now()}.png`;
      a.click();
    }
  }

  closeAll() {
    if (this.activeZone === 'almari') this.sceneMgr.animateAlmari(false);
    if (this.activeModal === 'book') this.sceneMgr.animateBook(false);
    this.activeZone = null;
    this.activeModal = null;
    this.panelEl.classList.add('hidden');
    this.modalEl.classList.add('hidden');
  }

  openZone(zoneId) {
    if (zoneId === 'periodic' || zoneId === 'book') {
      this.openModal(zoneId);
    } else {
      this.openPanel(zoneId);
    }
  }

  openModal(id) {
    if (document.pointerLockElement) document.exitPointerLock();
    this.closeAll();
    this.activeModal = id;
    this.modalEl.classList.remove('hidden');

    if (id === 'periodic') {
      this.modalBadge.textContent = 'ZONE 1';
      this.modalTitle.textContent = 'Periodic Table Explorer (118 Elements)';
      this.periodic.renderModal(this.modalBody);
    } else if (id === 'book') {
      this.modalBadge.textContent = 'ZONE 5';
      this.modalTitle.textContent = 'Science Encyclopedia (18 Chapters)';
      this.sceneMgr.animateBook(true);
      this.book.renderModal(this.modalBody);
    }
  }

  openPanel(id) {
    if (document.pointerLockElement) document.exitPointerLock();
    this.closeAll();
    this.activeZone = id;
    this.panelEl.classList.remove('hidden');

    const headers = {
      chemistry: ['ZONE 2', 'Chemistry Mixing Lab'],
      physics: ['ZONE 3', 'Physics & Mechanics'],
      almari: ['ZONE 4', 'Component Almari'],
      simulation: ['ZONE 6', 'Advanced Simulation Chamber'],
      reaction: ['ZONE 7', 'Reaction Observation Chamber'],
      biology: ['ZONE 8', 'Biology Corner'],
      ai: ['ZONE 9', 'AI Research Computer'],
      space: ['ZONE 10', 'Space & Astronomy Zone'],
      gravity: ['GRAVITY', 'Anti-Gravity & Time Console'],
      notebook: ['NOTEBOOK', 'Lab Notebook & History'],
      settings: ['TOOLS', 'Settings & Lab Tools'],
      zones: ['TELEPORT', 'Jump to Lab Zone'],
    };

    const [badge, title] = headers[id] || ['LAB', id];
    this.panelBadge.textContent = badge;
    this.panelTitle.textContent = title;

    if (id === 'chemistry') this.chemLab.renderPanel(this.panelBody);
    else if (id === 'physics') this.zones.renderPhysics(this.panelBody);
    else if (id === 'almari') {
      this.sceneMgr.animateAlmari(true);
      this.almari.renderPanel(this.panelBody);
    }
    else if (id === 'simulation') this.zones.renderSimulation(this.panelBody);
    else if (id === 'reaction') this.zones.renderReactionChamber(this.panelBody);
    else if (id === 'biology') this.zones.renderBiology(this.panelBody);
    else if (id === 'ai') this.zones.renderAIComputer(this.panelBody);
    else if (id === 'space') this.zones.renderSpace(this.panelBody);
    else if (id === 'gravity') this.gravityCtrl.renderConsole(this.panelBody);
    else if (id === 'notebook') this.notebook.renderPanel(this.panelBody);
    else if (id === 'settings') this.extras.renderSettingsAndExtras(this.panelBody, () => this.setPhotoMode(true), () => { this.closeAll(); this.startTour(true); });
    else if (id === 'zones') this.renderZoneJump(this.panelBody);
  }

  renderZoneJump(container) {
    container.innerHTML = `
      <p class="muted">Click any station to walk right up to it in 3D and open its tools.</p>
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${ZONE_DEFS.map((z, idx) => `
          <button class="btn" style="justify-content:space-between;" data-jump-zone="${z.id}">
            <span>${idx + 1}. ${z.label}</span>
            <span class="tag">Go →</span>
          </button>
        `).join('')}
      </div>
    `;
    container.querySelectorAll('[data-jump-zone]').forEach(btn => {
      btn.onclick = () => {
        const z = ZONE_DEFS.find(x => x.id === btn.dataset.jumpZone);
        if (!z) return;
        this.controls.teleportTo(z.viewPos, { x: z.pos.x, y: 1.2, z: z.pos.z });
        labAudio.click();
        this.openZone(z.id);
      };
    });
  }
}
