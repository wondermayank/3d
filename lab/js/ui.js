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

    this.applyTheme(this.theme);
    this.applySound(this.soundOn);
    this.bindButtons();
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
    document.getElementById('btn-inventory').onclick = () => this.openPanel('almari');
    document.getElementById('btn-periodic').onclick = () => this.openModal('periodic');
    document.getElementById('btn-book').onclick = () => this.openModal('book');
    document.getElementById('btn-notebook').onclick = () => this.openPanel('notebook');
    document.getElementById('btn-zones').onclick = () => this.openPanel('zones');

    document.getElementById('btn-exit-photo').onclick = () => this.setPhotoMode(false);
  }

  setPhotoMode(on) {
    this.photoMode = on;
    if (on) this.closeAll();
    const hideIds = ['hud-top-left', 'hud-top-right', 'hud-left-rail', 'crosshair', 'hint-bar', 'target-prompt'];
    for (const id of hideIds) {
      document.getElementById(id)?.classList.toggle('hidden', on);
    }
    document.getElementById('btn-exit-photo').classList.toggle('hidden', !on);
    if (on) {
      this.sceneMgr.render();
      const dataUrl = this.sceneMgr.canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `antigravity-lab-${Date.now()}.png`;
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
    else if (id === 'settings') this.extras.renderSettingsAndExtras(this.panelBody, () => this.setPhotoMode(true));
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
