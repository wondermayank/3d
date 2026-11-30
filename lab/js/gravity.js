import { labAudio } from './audio.js';

export const GRAVITY_PRESETS = [
  { id: 'zero', label: 'Zero', g: 0.0 },
  { id: 'moon', label: 'Moon', g: 1.62 },
  { id: 'mars', label: 'Mars', g: 3.72 },
  { id: 'earth', label: 'Earth', g: 9.81 },
  { id: 'jupiter', label: 'Jupiter', g: 20.0 }, // clamped to 0..20 slider max
];

export class GravityController {
  constructor(physics, sceneMgr, onUpdateHUD) {
    this.physics = physics;
    this.sceneMgr = sceneMgr;
    this.onUpdateHUD = onUpdateHUD;
    this.magnitude = 9.81;
    this.antiGravity = false;
    this.timeScale = 1.0;
    this.tableOverrides = {
      chemistry: null,
      physics: null,
    };
  }

  toggleAntiGravity() {
    this.antiGravity = !this.antiGravity;
    const targetY = this.antiGravity ? 0 : -this.magnitude;
    this.physics.setGlobalGravity(targetY, this.antiGravity);
    this.sceneMgr?.setAntiGravityVisuals(this.antiGravity);
    labAudio.antiGravity(this.antiGravity);
    this.notify();
  }

  setMagnitude(g) {
    this.magnitude = Math.max(0, Math.min(20, Number(g)));
    this.antiGravity = this.magnitude === 0;
    this.physics.setGlobalGravity(-this.magnitude, this.antiGravity);
    this.sceneMgr?.setAntiGravityVisuals(this.antiGravity);
    this.notify();
  }

  applyPreset(id) {
    const preset = GRAVITY_PRESETS.find(p => p.id === id);
    if (!preset) return;
    this.setMagnitude(preset.g);
    labAudio.click();
  }

  setTableGravity(tableId, valOrNull) {
    this.tableOverrides[tableId] = valOrNull;
    const zones = {
      chemistry: { center: { x: 0, z: 0.5 }, radius: 2.3 },
      physics: { center: { x: -7.5, z: -2.5 }, radius: 2.2 },
    };
    const cfg = zones[tableId];
    if (!cfg) return;
    if (valOrNull === null) {
      this.physics.clearTableGravity(tableId);
    } else {
      this.physics.setTableGravity(tableId, cfg.center, cfg.radius, -valOrNull);
    }
    this.notify();
  }

  setTimeScale(scale) {
    this.timeScale = scale;
    this.physics.setTimeScale(scale);
    this.notify();
  }

  getPresetLabel() {
    if (this.antiGravity || this.magnitude === 0) return '0.00 m/s² · Zero-G';
    const match = GRAVITY_PRESETS.find(p => Math.abs(p.g - this.magnitude) < 0.15);
    return `${this.magnitude.toFixed(2)} m/s² · ${match ? match.label : 'Custom'}`;
  }

  notify() {
    if (this.onUpdateHUD) this.onUpdateHUD(this);
  }

  renderConsole(container) {
    const presetBtns = GRAVITY_PRESETS.map(p => `
      <button class="btn btn-sm ${Math.abs(this.magnitude - p.g) < 0.15 ? 'btn-primary' : ''}" data-g-preset="${p.id}">
        ${p.label} (${p.g})
      </button>
    `).join('');

    const timeBtns = [
      { label: 'Pause', val: 0 },
      { label: 'Slow 0.35x', val: 0.35 },
      { label: 'Normal 1x', val: 1.0 },
      { label: 'Fast 2x', val: 2.0 },
    ].map(t => `
      <button class="btn btn-sm ${this.timeScale === t.val ? 'btn-primary' : ''}" data-time-scale="${t.val}">
        ${t.label}
      </button>
    `).join('');

    container.innerHTML = `
      <div class="card">
        <div class="row between">
          <strong>Global Gravity</strong>
          <button id="gc-toggle-btn" class="btn btn-sm ${this.antiGravity ? 'btn-primary' : ''}">
            ${this.antiGravity ? 'Anti-Gravity ON' : 'Enable Anti-Gravity (G)'}
          </button>
        </div>
        <label class="label">
          <span>Gravity Strength</span>
          <span id="gc-val">${this.magnitude.toFixed(2)} m/s²</span>
        </label>
        <input id="gc-slider" type="range" min="0" max="20" step="0.1" value="${this.magnitude}" />
        <div class="row">${presetBtns}</div>
        <p class="muted">Zero-G forms floating liquid droplets above the chemistry table and lets equipment drift freely.</p>
      </div>

      <div class="card">
        <strong>Per-Table Local Gravity</strong>
        <label class="label">
          <span>Chemistry Table Override</span>
          <span>${this.tableOverrides.chemistry === null ? 'Inherits Global' : this.tableOverrides.chemistry.toFixed(1) + ' m/s²'}</span>
        </label>
        <div class="row">
          <button class="btn btn-sm ${this.tableOverrides.chemistry === null ? 'btn-primary' : ''}" data-table-g="chemistry:global">Global</button>
          <button class="btn btn-sm ${this.tableOverrides.chemistry === 0 ? 'btn-primary' : ''}" data-table-g="chemistry:0">Zero-G</button>
          <button class="btn btn-sm ${this.tableOverrides.chemistry === 1.62 ? 'btn-primary' : ''}" data-table-g="chemistry:1.62">Moon</button>
          <button class="btn btn-sm ${this.tableOverrides.chemistry === 9.81 ? 'btn-primary' : ''}" data-table-g="chemistry:9.81">Earth</button>
        </div>
        <label class="label">
          <span>Physics Bench Override</span>
          <span>${this.tableOverrides.physics === null ? 'Inherits Global' : this.tableOverrides.physics.toFixed(1) + ' m/s²'}</span>
        </label>
        <div class="row">
          <button class="btn btn-sm ${this.tableOverrides.physics === null ? 'btn-primary' : ''}" data-table-g="physics:global">Global</button>
          <button class="btn btn-sm ${this.tableOverrides.physics === 0 ? 'btn-primary' : ''}" data-table-g="physics:0">Zero-G</button>
          <button class="btn btn-sm ${this.tableOverrides.physics === 3.72 ? 'btn-primary' : ''}" data-table-g="physics:3.72">Mars</button>
          <button class="btn btn-sm ${this.tableOverrides.physics === 19.6 ? 'btn-primary' : ''}" data-table-g="physics:19.6">2g</button>
        </div>
      </div>

      <div class="card">
        <strong>Simulation Time Control</strong>
        <div class="row">${timeBtns}</div>
      </div>
    `;

    container.querySelector('#gc-toggle-btn').onclick = () => {
      this.toggleAntiGravity();
      this.renderConsole(container);
    };
    const slider = container.querySelector('#gc-slider');
    slider.oninput = (e) => {
      this.setMagnitude(parseFloat(e.target.value));
      container.querySelector('#gc-val').textContent = `${this.magnitude.toFixed(2)} m/s²`;
    };
    slider.onchange = () => this.renderConsole(container);

    container.querySelectorAll('[data-g-preset]').forEach(btn => {
      btn.onclick = () => {
        this.applyPreset(btn.dataset.gPreset);
        this.renderConsole(container);
      };
    });

    container.querySelectorAll('[data-table-g]').forEach(btn => {
      btn.onclick = () => {
        const [tbl, val] = btn.dataset.tableG.split(':');
        this.setTableGravity(tbl, val === 'global' ? null : parseFloat(val));
        this.renderConsole(container);
      };
    });

    container.querySelectorAll('[data-time-scale]').forEach(btn => {
      btn.onclick = () => {
        this.setTimeScale(parseFloat(btn.dataset.timeScale));
        labAudio.click();
        this.renderConsole(container);
      };
    });
  }
}
