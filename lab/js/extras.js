import { labAudio } from './audio.js';
import { storage } from './storage.js';

export class LabExtras {
  constructor({ sceneMgr, physics, chemLab, controls }) {
    this.sceneMgr = sceneMgr;
    this.physics = physics;
    this.chemLab = chemLab;
    this.controls = controls;

    this.activeTab = 'tools';
    this.quality = storage.getPref('quality', 'medium');
    this.xray = false;
    this.zoomLevel = 0; // 0: Object, 1: Molecule, 2: Atom, 3: Nucleus
    this.molBuilderAtoms = { C: 1, H: 4, O: 0, N: 0, Cl: 0 };
    this.selectedMaterial = 'Iron';
    this.graphType = 'boyle';
    this.weatherTemp = 22;
    this.weatherHum = 55;
    this.weatherPres = 101.3;
  }

  renderSettingsAndExtras(container, onCloseForPhoto, onReplayTour) {
    if (onCloseForPhoto) this._onCloseForPhoto = onCloseForPhoto;
    if (onReplayTour) this._onReplayTour = onReplayTour;
    onCloseForPhoto = this._onCloseForPhoto;
    onReplayTour = this._onReplayTour;
    container.innerHTML = `
      <div class="tabs">
        ${[
          ['tools', 'Settings & Modes'],
          ['calc', 'Calculator & Graphs'],
          ['builder', 'Atom & Mol Lab'],
          ['materials', 'Materials & Earth'],
          ['layout', 'Layout & Hooks'],
        ].map(([id, lbl]) => `<button class="tab-btn ${this.activeTab === id ? 'active' : ''}" data-ext-tab="${id}">${lbl}</button>`).join('')}
      </div>

      ${this.activeTab === 'tools' ? `
        <div class="card">
          <strong>Graphics Quality (60 fps target)</strong>
          <div class="row">
            ${['low', 'medium', 'high'].map(q => `
              <button class="btn btn-sm ${this.quality === q ? 'btn-primary' : ''}" data-qual="${q}">${q.toUpperCase()}</button>
            `).join('')}
          </div>
        </div>
        <div class="card">
          <strong>Vision &amp; Lab Modes</strong>
          <div class="row">
            <button id="ext-xray" class="btn btn-sm ${this.xray ? 'btn-primary' : ''}">X-Ray Vision: ${this.xray ? 'ON' : 'OFF'}</button>
            <button id="ext-photo" class="btn btn-sm">Photo Mode &amp; Screenshot</button>
            <button id="ext-tour" class="btn btn-sm">Replay Guided Tour</button>
            <button id="ext-reset" class="btn btn-sm btn-danger">Reset All Objects</button>
          </div>
        </div>
        <div class="card">
          <strong>Guided Lab Challenges</strong>
          <p class="muted">1. Neutralize HCl + NaOH at 25 °C (or run Titration Lab).</p>
          <p class="muted">2. Produce Golden Rain (Pb(NO3)2 + KI).</p>
          <p class="muted">3. Activate Anti-Gravity (G) and attract Iron with the Bar Magnet.</p>
          <p class="muted">4. Decompose CaCO3 above 825 °C.</p>
        </div>
        <div class="card">
          <strong>Lab Rules &amp; Safety Standards</strong>
          <p class="muted">• Always add acid to water, never water to concentrated acid.</p>
          <p class="muted">• Use the Fume Hood for volatile gases (Cl₂, NH₃, H₂S, SO₂).</p>
          <p class="muted">• Keep reactive alkali metals (Na, K) away from open water outside shields.</p>
          <p class="muted">• Educational &amp; textbook-validated reactions only.</p>
        </div>
      ` : ''}

      ${this.activeTab === 'calc' ? this.renderCalcTab() : ''}
      ${this.activeTab === 'builder' ? this.renderBuilderTab() : ''}
      ${this.activeTab === 'materials' ? this.renderMaterialsTab() : ''}
      ${this.activeTab === 'layout' ? this.renderLayoutTab() : ''}
    `;

    container.querySelectorAll('[data-ext-tab]').forEach(b => {
      b.onclick = () => { this.activeTab = b.dataset.extTab; labAudio.click(); this.renderSettingsAndExtras(container, onCloseForPhoto); };
    });

    container.querySelectorAll('[data-qual]').forEach(b => {
      b.onclick = () => {
        this.quality = b.dataset.qual;
        storage.setPref('quality', this.quality);
        this.sceneMgr.setQuality(this.quality);
        this.renderSettingsAndExtras(container, onCloseForPhoto);
      };
    });

    const xrayBtn = container.querySelector('#ext-xray');
    if (xrayBtn) {
      xrayBtn.onclick = () => {
        this.xray = !this.xray;
        this.sceneMgr.setXRay(this.xray);
        this.renderSettingsAndExtras(container, onCloseForPhoto);
      };
    }

    const photoBtn = container.querySelector('#ext-photo');
    if (photoBtn) {
      photoBtn.onclick = () => onCloseForPhoto?.();
    }

    const tourBtn = container.querySelector('#ext-tour');
    if (tourBtn) {
      tourBtn.onclick = () => onReplayTour?.();
    }

    const resetBtn = container.querySelector('#ext-reset');
    if (resetBtn) {
      resetBtn.onclick = () => {
        this.physics.resetAllObjects();
        this.sceneMgr.resetLayout();
        labAudio.click();
      };
    }

    this.wireDynamicTabEvents(container, onCloseForPhoto);
  }

  renderCalcTab() {
    // Flat SVG Graph Generator
    let pts = '';
    for (let i = 0; i <= 10; i++) {
      const x = 20 + i * 21;
      let y = 85;
      if (this.graphType === 'boyle') {
        const v = 0.5 + i * 0.3;
        y = 90 - Math.min(75, (25 / v));
      } else if (this.graphType === 'pendulum') {
        const L = 0.2 + i * 0.25;
        y = 90 - Math.sqrt(L) * 42;
      } else {
        y = 90 - 72 * Math.pow(0.5, i / 2.5);
      }
      pts += `${x},${y.toFixed(1)} `;
    }

    return `
      <div class="card">
        <strong>Formula Calculator (Moles &amp; Ideal Gas)</strong>
        <div class="grid-2">
          <div>
            <label class="label"><span>Mass (g)</span></label>
            <input id="calc-mass" type="number" class="input" value="18" />
          </div>
          <div>
            <label class="label"><span>Molar Mass (g/mol)</span></label>
            <input id="calc-mm" type="number" class="input" value="18.015" />
          </div>
        </div>
        <div id="calc-res" class="tag tag-accent">n = 1.000 mol</div>
        <strong style="margin-top:6px;">Solution Dilution (M₁V₁ = M₂V₂)</strong>
        <div class="grid-3">
          <div><label class="label"><span>M₁ (mol/L)</span></label><input id="dil-m1" type="number" class="input" value="1.0" step="0.1" /></div>
          <div><label class="label"><span>V₁ (mL)</span></label><input id="dil-v1" type="number" class="input" value="25" /></div>
          <div><label class="label"><span>V₂ (mL)</span></label><input id="dil-v2" type="number" class="input" value="100" /></div>
        </div>
        <div id="dil-res" class="tag">M₂ = 0.250 mol/L</div>
      </div>
      <div class="card">
        <div class="row between">
          <strong>Graph Generator</strong>
          <select id="graph-sel" class="select" style="width:150px;">
            <option value="boyle" ${this.graphType === 'boyle' ? 'selected' : ''}>Boyle's Law (P vs V)</option>
            <option value="pendulum" ${this.graphType === 'pendulum' ? 'selected' : ''}>Pendulum (T vs L)</option>
            <option value="decay" ${this.graphType === 'decay' ? 'selected' : ''}>Half-Life Decay</option>
          </select>
        </div>
        <svg viewBox="0 0 250 105" width="100%" height="105" style="background:var(--surface);border:1px solid var(--border);border-radius:10px;">
          <line x1="20" y1="90" x2="235" y2="90" stroke="var(--border-strong)" stroke-width="1.5"/>
          <line x1="20" y1="10" x2="20" y2="90" stroke="var(--border-strong)" stroke-width="1.5"/>
          <polyline fill="none" stroke="#573AFC" stroke-width="2.5" points="${pts.trim()}" />
        </svg>
      </div>
    `;
  }

  renderBuilderTab() {
    const scales = [
      { title: 'Macroscopic Object (~10⁻¹ m)', desc: 'Glass beaker of water containing ~10²⁴ H₂O molecules.' },
      { title: 'Molecular Scale (~10⁻⁹ m)', desc: 'Bent H–O–H geometry (104.5° bond angle, polar covalent).' },
      { title: 'Atomic Scale (~10⁻¹⁰ m)', desc: 'Oxygen atom: 8 electrons in 2 shells (2, 6) orbiting nucleus.' },
      { title: 'Subatomic Nucleus (~10⁻¹⁵ m)', desc: '8 protons + 8 neutrons bound by the strong nuclear force.' },
    ];
    const z = scales[this.zoomLevel];

    // Molecule valence check: total valence bonds = 4*C + 1*H + 2*O + 3*N + 1*Cl (even & >= 2*(atoms-1))
    const a = this.molBuilderAtoms;
    const totalAtoms = a.C + a.H + a.O + a.N + a.Cl;
    const totalValence = 4 * a.C + a.H + 2 * a.O + 3 * a.N + a.Cl;
    const valid = totalAtoms >= 2 && totalValence % 2 === 0 && totalValence >= 2 * (totalAtoms - 1);
    const formula = ['C', 'H', 'N', 'O', 'Cl']
      .filter(k => a[k] > 0)
      .map(k => `${k}${a[k] > 1 ? a[k] : ''}`)
      .join('');

    return `
      <div class="card">
        <strong>Atomic Zoom Explorer</strong>
        <input id="ext-zoom" type="range" min="0" max="3" step="1" value="${this.zoomLevel}" />
        <div class="tag tag-accent">${z.title}</div>
        <p class="muted">${z.desc}</p>
      </div>
      <div class="card">
        <strong>Molecule Valence Builder</strong>
        <div class="row">
          ${['C', 'H', 'O', 'N', 'Cl'].map(el => `
            <div class="row" style="gap:4px;">
              <button class="btn btn-sm" data-mb-dec="${el}">-</button>
              <span class="tag">${el}:${a[el]}</span>
              <button class="btn btn-sm" data-mb-inc="${el}">+</button>
            </div>
          `).join('')}
        </div>
        <div class="tag ${valid ? 'tag-success' : 'tag-warn'}">
          ${formula || 'Empty'} — ${valid ? 'Valid closed-shell valence!' : 'Incomplete valence / open bonds'}
        </div>
      </div>
    `;
  }

  renderMaterialsTab() {
    const mats = {
      Iron: { density: '7.87 g/cm³', cond: 'High (1.0×10⁷ S/m)', mag: 'Ferromagnetic', melt: '1538 °C' },
      Copper: { density: '8.96 g/cm³', cond: 'Very High (5.9×10⁷ S/m)', mag: 'Diamagnetic', melt: '1085 °C' },
      Magnesium: { density: '1.74 g/cm³', cond: 'High (2.2×10⁷ S/m)', mag: 'Paramagnetic', melt: '650 °C' },
      Quartz: { density: '2.65 g/cm³', cond: 'Insulator', mag: 'Non-magnetic', melt: '1670 °C' },
      Polyethylene: { density: '0.94 g/cm³', cond: 'Insulator', mag: 'Non-magnetic', melt: '130 °C' },
    };
    const m = mats[this.selectedMaterial];
    const dewPoint = (this.weatherTemp - (100 - this.weatherHum) / 5).toFixed(1);

    return `
      <div class="card">
        <strong>Material Testing Machine</strong>
        <select id="mat-sel" class="select">
          ${Object.keys(mats).map(k => `<option value="${k}" ${this.selectedMaterial === k ? 'selected' : ''}>${k}</option>`).join('')}
        </select>
        <div class="grid-2" style="font-size:12px;">
          <div><strong>Density:</strong> ${m.density}</div>
          <div><strong>Conductivity:</strong> ${m.cond}</div>
          <div><strong>Magnetism:</strong> ${m.mag}</div>
          <div><strong>Melting Pt:</strong> ${m.melt}</div>
        </div>
      </div>
      <div class="card">
        <strong>Weather &amp; Earth Science Lab</strong>
        <label class="label"><span>Air Temp</span><span>${this.weatherTemp} °C</span></label>
        <input id="w-temp" type="range" min="-20" max="45" value="${this.weatherTemp}" />
        <label class="label"><span>Humidity</span><span>${this.weatherHum}%</span></label>
        <input id="w-hum" type="range" min="10" max="100" value="${this.weatherHum}" />
        <div class="tag">Dew Point ≈ ${dewPoint} °C · Pressure ${this.weatherPres} kPa</div>
        <p class="muted">Rock Cycle: Igneous (cooled magma) → Sedimentary (compacted layers) → Metamorphic (heat &amp; pressure).</p>
      </div>
    `;
  }

  renderLayoutTab() {
    return `
      <div class="card">
        <strong>Build-Your-Own-Lab Layout Editor</strong>
        <p class="muted">Nudge main Chemistry Table or reset all stations to default coordinates.</p>
        <div class="row">
          <button class="btn btn-sm" data-move-st="chemistry:-0.5:0">← Left</button>
          <button class="btn btn-sm" data-move-st="chemistry:0.5:0">Right →</button>
          <button class="btn btn-sm" data-move-st="chemistry:0:-0.5">↑ Forward</button>
          <button class="btn btn-sm" data-move-st="chemistry:0:0.5">↓ Back</button>
        </div>
        <button id="ext-reset-layout" class="btn btn-sm">Restore Default Layout</button>
      </div>
      <div class="card">
        <strong>Future Protocol Hooks</strong>
        <p class="muted">• Multiplayer Sync Hook: <code>window.LabHooks.connectMultiplayer(roomId)</code> (stubbed cleanly for WebRTC/WebSocket).</p>
        <p class="muted">• WebXR / VR Hook: <code>window.LabHooks.enterVR()</code> (stubbed cleanly for Three.js XRSession).</p>
      </div>
    `;
  }

  wireDynamicTabEvents(container, onCloseForPhoto) {
    const cm = container.querySelector('#calc-mass');
    const cmm = container.querySelector('#calc-mm');
    if (cm && cmm) {
      const upd = () => {
        const moles = (parseFloat(cm.value) || 0) / Math.max(0.01, parseFloat(cmm.value) || 1);
        container.querySelector('#calc-res').textContent = `n = ${moles.toFixed(3)} mol`;
      };
      cm.oninput = upd;
      cmm.oninput = upd;
    }

    const dm1 = container.querySelector('#dil-m1');
    const dv1 = container.querySelector('#dil-v1');
    const dv2 = container.querySelector('#dil-v2');
    if (dm1 && dv1 && dv2) {
      const updDil = () => {
        const m2 = ((parseFloat(dm1.value) || 0) * (parseFloat(dv1.value) || 0)) / Math.max(0.1, parseFloat(dv2.value) || 1);
        container.querySelector('#dil-res').textContent = `M₂ = ${m2.toFixed(3)} mol/L`;
      };
      dm1.oninput = updDil; dv1.oninput = updDil; dv2.oninput = updDil;
    }

    const gsel = container.querySelector('#graph-sel');
    if (gsel) {
      gsel.onchange = (e) => { this.graphType = e.target.value; this.renderSettingsAndExtras(container, onCloseForPhoto); };
    }

    const zm = container.querySelector('#ext-zoom');
    if (zm) {
      zm.oninput = (e) => { this.zoomLevel = Number(e.target.value); this.renderSettingsAndExtras(container, onCloseForPhoto); };
    }

    container.querySelectorAll('[data-mb-inc]').forEach(b => {
      b.onclick = () => { this.molBuilderAtoms[b.dataset.mbInc]++; this.renderSettingsAndExtras(container, onCloseForPhoto); };
    });
    container.querySelectorAll('[data-mb-dec]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.mbDec;
        this.molBuilderAtoms[k] = Math.max(0, this.molBuilderAtoms[k] - 1);
        this.renderSettingsAndExtras(container, onCloseForPhoto);
      };
    });

    const ms = container.querySelector('#mat-sel');
    if (ms) ms.onchange = (e) => { this.selectedMaterial = e.target.value; this.renderSettingsAndExtras(container, onCloseForPhoto); };

    const wt = container.querySelector('#w-temp');
    if (wt) wt.oninput = (e) => { this.weatherTemp = Number(e.target.value); this.renderSettingsAndExtras(container, onCloseForPhoto); };
    const wh = container.querySelector('#w-hum');
    if (wh) wh.oninput = (e) => { this.weatherHum = Number(e.target.value); this.renderSettingsAndExtras(container, onCloseForPhoto); };

    container.querySelectorAll('[data-move-st]').forEach(b => {
      b.onclick = () => {
        const [id, dx, dz] = b.dataset.moveSt.split(':');
        this.sceneMgr.updateStationPos(id, parseFloat(dx), parseFloat(dz));
      };
    });
    const rl = container.querySelector('#ext-reset-layout');
    if (rl) rl.onclick = () => this.sceneMgr.resetLayout();
  }
}

// Clearly marked future hooks for Multiplayer & VR
export function registerFutureHooks(sceneMgr) {
  window.LabHooks = {
    connectMultiplayer(roomId) {
      console.info('[Future Hook] Multiplayer WebRTC/WebSocket room requested:', roomId);
      return { connected: false, note: 'Multiplayer transport hook ready for signaling server.' };
    },
    async enterVR() {
      if (!navigator.xr) {
        console.info('[Future Hook] WebXR not supported in this browser.');
        return false;
      }
      sceneMgr.renderer.xr.enabled = true;
      console.info('[Future Hook] Three.js WebXR enabled; attach XR button when deploying VR headset mode.');
      return true;
    },
  };
}
