import { labAudio } from './audio.js';

export class LabZones {
  constructor({ sceneMgr, physics, gravityCtrl, elements, compounds, reactions, chemRef, chapters }) {
    this.sceneMgr = sceneMgr;
    this.physics = physics;
    this.gravityCtrl = gravityCtrl;
    this.elements = elements;
    this.compounds = compounds;
    this.reactions = reactions;
    this.chemRef = chemRef;
    this.chapters = chapters;

    // Zone 3 Physics state
    this.physTab = 'mechanics';
    this.pendulumLen = 0.72;
    this.springK = 20;
    this.springMass = 0.5;
    this.viscFluid = 'glycerol';
    this.voltage = 9;
    this.resistance = 100;
    this.faradaySpeed = 1.2;
    this.coulombQ = 4;
    this.coulombR = 0.5;
    this.vdgKv = 120;
    this.waveFreq = 440;
    this.opticsN = 1.52;
    this.opticsInc = 40;
    this.slitSepMm = 0.25;

    // Zone 6 Simulation state
    this.simMode = 'gas'; // 'gas' | 'plasma' | 'em' | 'atomic' | 'space'
    this.simTempK = 300;
    this.simVol = 1.0;
    this.simB = 1.5;
    this.simStats = { pressureAtm: 1.0, avgSpeed: 1.2, wallHits: 0 };
    this.worker = new Worker('./js/worker.js', { type: 'module' });
    this.worker.onmessage = (e) => {
      const { positions, pressureAtm, avgSpeed, wallHits } = e.data;
      this.simStats = { pressureAtm, avgSpeed, wallHits };
      const colMap = { gas: '#573AFC', plasma: '#EC4899', em: '#0EA5E9', atomic: '#10B981', space: '#FACC15' };
      this.sceneMgr?.updateSimParticles(positions, colMap[this.simMode]);
    };

    // Zone 7 Reaction Observation state
    this.obsPreset = 'h2pop';
    this.obsIntensity = 1.5;
    this.obsShake = true;
    this.obsStats = { tempC: 850, pressureAtm: 2.8, energyKJ: 890, waveSpeed: 420 };

    // Zone 8 Biology state
    this.bioTab = 'cell';
    this.cellType = 'plant';
    this.dnaSeq = ['A', 'T', 'G', 'C', 'A', 'G'];

    // Zone 9 AI Terminal state
    this.aiLog = [
      { role: 'sys', text: 'WonderLab Knowledge Terminal ready. Ask any chemistry, physics, biology, or astronomy question.' },
    ];

    // Zone 10 Space state
    this.bhSolarMasses = 10;
    this.orbitSpeedMult = 1.0;
  }

  stepWorker(dt) {
    this.worker.postMessage({
      mode: this.simMode,
      tempK: this.simTempK,
      bField: this.simB,
      volume: this.simVol,
      dt,
    });
  }

  // --- ZONE 3: PHYSICS ZONE ---
  renderPhysics(container) {
    const gLocal = Math.max(0.1, Math.abs(this.physics.effectiveGravityAt(-7.5, -2.5)));
    const period = 2 * Math.PI * Math.sqrt(this.pendulumLen / gLocal);
    const springT = 2 * Math.PI * Math.sqrt(this.springMass / this.springK);
    const currentA = this.voltage / Math.max(1, this.resistance);
    const powerW = this.voltage * currentA;
    const wavelength = 343 / Math.max(20, this.waveFreq);
    const criticalAngle = (Math.asin(1 / Math.max(1.01, this.opticsN)) * 180) / Math.PI;

    // Update 3D bulb brightness color
    if (this.sceneMgr?.circuitBulb) {
      this.sceneMgr.circuitBulb.material.color.set(powerW > 1.5 ? '#FACC15' : powerW > 0.3 ? '#FDE68A' : '#64748B');
    }

    // Falling Ball Viscometer (Stokes' Law, Maroon experiment)
    const fluids = {
      water: { name: 'Water', eta: 0.001, rho: 1000 },
      oil: { name: 'Olive Oil', eta: 0.084, rho: 910 },
      glycerol: { name: 'Glycerol', eta: 1.49, rho: 1260 },
      honey: { name: 'Honey', eta: 6.0, rho: 1420 },
    };
    const fl = fluids[this.viscFluid];
    const rSphere = 0.015;
    const rhoSteel = 7850;
    const vTerm = (2 * rSphere * rSphere * gLocal * (rhoSteel - fl.rho)) / (9 * fl.eta);

    // Faraday's Law & Coulomb's Law & Van de Graaff (Maroon experiments)
    const faradayEmf = (0.45 * 200 * this.faradaySpeed).toFixed(1);
    const coulombF = ((8.99e9 * (this.coulombQ * 1e-6) * (this.coulombQ * 1e-6)) / (this.coulombR * this.coulombR)).toFixed(3);
    const vdgSparkCm = (this.vdgKv / 30).toFixed(1);

    // Huygens Double-Slit Interference fringe spacing (lambda = 550nm, L = 1.5m)
    const fringeMm = ((550e-9 * 1.5) / (this.slitSepMm * 1e-3)) * 1000;

    container.innerHTML = `
      <div class="tabs">
        ${[
          ['mechanics', 'Pendulum & Visc'],
          ['circuit', 'EM & Faraday'],
          ['optics', 'Prism & Huygens'],
        ].map(([id, lbl]) => `<button class="tab-btn ${this.physTab === id ? 'active' : ''}" data-ptab="${id}">${lbl}</button>`).join('')}
      </div>

      ${this.physTab === 'mechanics' ? `
        <div class="card">
          <strong>Simple Pendulum (Local g = ${gLocal.toFixed(2)} m/s²)</strong>
          <label class="label"><span>Length L</span><span>${this.pendulumLen.toFixed(2)} m</span></label>
          <input id="ph-plen" type="range" min="0.2" max="2.5" step="0.05" value="${this.pendulumLen}" />
          <div class="tag tag-accent">Period T = ${period.toFixed(2)} s · Freq = ${(1 / period).toFixed(2)} Hz</div>
        </div>
        <div class="card">
          <strong>Falling Ball Viscometer (Stokes' Law)</strong>
          <select id="ph-visc" class="select">
            ${Object.entries(fluids).map(([k, v]) => `<option value="${k}" ${this.viscFluid === k ? 'selected' : ''}>${v.name} (η = ${v.eta} Pa·s)</option>`).join('')}
          </select>
          <div class="tag">Terminal Velocity v_t = ${vTerm.toFixed(3)} m/s (Steel ball)</div>
        </div>
        <div class="card">
          <strong>Hooke's Law Spring Oscillator</strong>
          <label class="label"><span>Spring Constant k</span><span>${this.springK} N/m</span></label>
          <input id="ph-sk" type="range" min="5" max="80" step="1" value="${this.springK}" />
          <label class="label"><span>Attached Mass m</span><span>${this.springMass.toFixed(2)} kg</span></label>
          <input id="ph-sm" type="range" min="0.1" max="3.0" step="0.1" value="${this.springMass}" />
          <div class="tag">Oscillation Period T = ${springT.toFixed(2)} s</div>
          <p class="muted">Walk to the Physics Bench and press F to attract Iron Cubes with the Bar Magnet!</p>
        </div>
      ` : ''}

      ${this.physTab === 'circuit' ? `
        <div class="card">
          <strong>DC Circuit Simulator (V = IR)</strong>
          <label class="label"><span>Battery Voltage (V)</span><span>${this.voltage} V</span></label>
          <input id="ph-volt" type="range" min="1" max="24" step="0.5" value="${this.voltage}" />
          <label class="label"><span>Load Resistance (R)</span><span>${this.resistance} Ω</span></label>
          <input id="ph-res" type="range" min="5" max="500" step="5" value="${this.resistance}" />
          <div class="grid-2">
            <div class="tag tag-accent">Current I = ${(currentA * 1000).toFixed(1)} mA</div>
            <div class="tag">Power P = ${powerW.toFixed(2)} W</div>
          </div>
        </div>
        <div class="card">
          <strong>Faraday's Law Induction (Coil + Magnet)</strong>
          <label class="label"><span>Magnet Speed v</span><span>${this.faradaySpeed.toFixed(1)} m/s</span></label>
          <input id="ph-faraday" type="range" min="0" max="4" step="0.1" value="${this.faradaySpeed}" />
          <div class="tag tag-accent">Induced EMF |ε| = ${faradayEmf} V</div>
        </div>
        <div class="card">
          <strong>Coulomb's Law &amp; Van de Graaff</strong>
          <label class="label"><span>Charge q₁ = q₂</span><span>${this.coulombQ} μC</span></label>
          <input id="ph-cq" type="range" min="1" max="15" step="1" value="${this.coulombQ}" />
          <label class="label"><span>Separation r</span><span>${this.coulombR.toFixed(2)} m</span></label>
          <input id="ph-cr" type="range" min="0.1" max="2.0" step="0.05" value="${this.coulombR}" />
          <div class="tag">Electrostatic Force F = ${coulombF} N</div>
          <label class="label"><span>Van de Graaff Potential</span><span>${this.vdgKv} kV</span></label>
          <input id="ph-vdg" type="range" min="20" max="300" step="10" value="${this.vdgKv}" />
          <div class="tag">Air Breakdown Spark Gap ≈ ${vdgSparkCm} cm</div>
        </div>
      ` : ''}

      ${this.physTab === 'optics' ? `
        <div class="card">
          <strong>Prism Light Dispersion (VSL Optics)</strong>
          <label class="label"><span>Refractive Index (n)</span><span>${this.opticsN.toFixed(2)}</span></label>
          <input id="ph-opt" type="range" min="1.1" max="2.4" step="0.02" value="${this.opticsN}" />
          <label class="label"><span>Incident Angle (i)</span><span>${this.opticsInc}°</span></label>
          <input id="ph-inc" type="range" min="15" max="75" step="1" value="${this.opticsInc}" />
          <svg viewBox="0 0 240 100" width="100%" height="95" style="background:#111318;border:1px solid var(--border);border-radius:10px;">
            <polygon points="105,18 145,86 65,86" fill="#334155" stroke="#94A3B8" stroke-width="1.5"/>
            <line x1="15" y1="${80 - this.opticsInc * 0.45}" x2="86" y2="52" stroke="#FFFFFF" stroke-width="2.5"/>
            <line x1="125" y1="52" x2="225" y2="30" stroke="#EF4444" stroke-width="2"/>
            <line x1="125" y1="52" x2="225" y2="42" stroke="#F97316" stroke-width="2"/>
            <line x1="125" y1="52" x2="225" y2="54" stroke="#FACC15" stroke-width="2"/>
            <line x1="125" y1="52" x2="225" y2="66" stroke="#10B981" stroke-width="2"/>
            <line x1="125" y1="52" x2="225" y2="78" stroke="#3B82F6" stroke-width="2"/>
            <line x1="125" y1="52" x2="225" y2="90" stroke="#573AFC" stroke-width="2"/>
          </svg>
          <div class="tag tag-accent">Speed ${(3.0 / this.opticsN).toFixed(2)}×10⁸ m/s · Critical Angle ${criticalAngle.toFixed(1)}°</div>
        </div>
        <div class="card">
          <strong>Huygens Double-Slit Interference</strong>
          <label class="label"><span>Slit Separation d</span><span>${this.slitSepMm.toFixed(2)} mm</span></label>
          <input id="ph-slit" type="range" min="0.1" max="1.0" step="0.05" value="${this.slitSepMm}" />
          <div class="tag">Fringe Spacing Δy = ${fringeMm.toFixed(2)} mm (λ=550 nm)</div>
          <div style="display:flex;gap:3px;height:18px;padding:2px;background:#111318;border-radius:6px;">
            ${[0,1,2,3,4,5,6,7,8].map(i => `<div style="flex:1;background:${i % 2 === 0 ? '#573AFC' : '#111318'};border-radius:2px;"></div>`).join('')}
          </div>
        </div>
        <div class="card">
          <strong>Sound &amp; Waves (v = 343 m/s)</strong>
          <label class="label"><span>Frequency f</span><span>${this.waveFreq} Hz</span></label>
          <input id="ph-freq" type="range" min="50" max="2000" step="10" value="${this.waveFreq}" />
          <div class="tag">Wavelength λ = ${wavelength.toFixed(2)} m</div>
          <button id="ph-play-tone" class="btn btn-sm btn-primary">Play Wave Tone</button>
        </div>
      ` : ''}
    `;

    container.querySelectorAll('[data-ptab]').forEach(b => {
      b.onclick = () => { this.physTab = b.dataset.ptab; this.renderPhysics(container); };
    });

    const viscSel = container.querySelector('#ph-visc');
    if (viscSel) viscSel.onchange = (e) => { this.viscFluid = e.target.value; this.renderPhysics(container); };

    const bind = (sel, key, fn) => {
      const el = container.querySelector(sel);
      if (el) el.onchange = (e) => { this[key] = parseFloat(e.target.value); fn?.(); this.renderPhysics(container); };
    };
    bind('#ph-plen', 'pendulumLen');
    bind('#ph-sk', 'springK');
    bind('#ph-sm', 'springMass');
    bind('#ph-volt', 'voltage');
    bind('#ph-res', 'resistance');
    bind('#ph-faraday', 'faradaySpeed');
    bind('#ph-cq', 'coulombQ');
    bind('#ph-cr', 'coulombR');
    bind('#ph-vdg', 'vdgKv');
    bind('#ph-opt', 'opticsN');
    bind('#ph-inc', 'opticsInc');
    bind('#ph-slit', 'slitSepMm');
    bind('#ph-freq', 'waveFreq');
    const playBtn = container.querySelector('#ph-play-tone');
    if (playBtn) playBtn.onclick = () => labAudio.playTone(this.waveFreq, 0.25, 'sine', 0.06);
  }

  // --- ZONE 6: ADVANCED SIMULATION CHAMBER ---
  renderSimulation(container) {
    const modes = [
      ['gas', 'Ideal Gas'],
      ['plasma', 'Plasma'],
      ['em', 'EM Fields'],
      ['atomic', 'Atomic'],
      ['space', 'N-Body'],
    ];
    container.innerHTML = `
      <div class="tabs">
        ${modes.map(([id, lbl]) => `<button class="tab-btn ${this.simMode === id ? 'active' : ''}" data-smode="${id}">${lbl}</button>`).join('')}
      </div>
      <div class="card">
        <strong>Chamber Controls (Web Worker)</strong>
        <label class="label"><span>Temperature (K)</span><span id="sim-tval">${this.simTempK} K</span></label>
        <input id="sim-temp" type="range" min="80" max="3000" step="20" value="${this.simTempK}" />
        <label class="label"><span>Chamber Volume</span><span id="sim-vval">${this.simVol.toFixed(2)} L</span></label>
        <input id="sim-vol" type="range" min="0.4" max="1.6" step="0.05" value="${this.simVol}" />
        <label class="label"><span>Magnetic Field B</span><span id="sim-bval">${this.simB.toFixed(1)} T</span></label>
        <input id="sim-b" type="range" min="0" max="5" step="0.2" value="${this.simB}" />
      </div>
      <div class="card">
        <strong>Live Worker Telemetry</strong>
        <div class="grid-2">
          <div class="tag tag-accent">P ≈ ${this.simStats.pressureAtm} atm</div>
          <div class="tag">v_rms ≈ ${this.simStats.avgSpeed} rel</div>
        </div>
        <p class="muted">Look at the glass Simulation Chamber in 3D to watch all 90 particles react in real time.</p>
      </div>
    `;

    container.querySelectorAll('[data-smode]').forEach(b => {
      b.onclick = () => { this.simMode = b.dataset.smode; labAudio.click(); this.renderSimulation(container); };
    });
    container.querySelector('#sim-temp').oninput = (e) => {
      this.simTempK = Number(e.target.value);
      container.querySelector('#sim-tval').textContent = `${this.simTempK} K`;
    };
    container.querySelector('#sim-vol').oninput = (e) => {
      this.simVol = Number(e.target.value);
      container.querySelector('#sim-vval').textContent = `${this.simVol.toFixed(2)} L`;
    };
    container.querySelector('#sim-b').oninput = (e) => {
      this.simB = Number(e.target.value);
      container.querySelector('#sim-bval').textContent = `${this.simB.toFixed(1)} T`;
    };
  }

  // --- ZONE 7: REACTION OBSERVATION CHAMBER (Safe Visual-Only Blast & Shockwave) ---
  renderReactionChamber(container) {
    const presets = {
      h2pop: { name: 'H₂ + O₂ Squeaky-Pop', color: '#3B82F6', tempC: 1150, pres: 3.8, energy: 572, wave: 485, note: 'Safe micro-scale hydrogen ignition pop inside sealed glass.' },
      foam: { name: 'Elephant Toothpaste Surge', color: '#10B981', tempC: 72, pres: 2.9, energy: 196, wave: 345, note: 'Rapid KI-catalyzed O₂ gas expansion from dilute H₂O₂.' },
      co2burst: { name: 'Compressed CO₂ Burst', color: '#573AFC', tempC: 18, pres: 5.4, energy: 42, wave: 340, note: 'Non-combustible physical pressure-wave release.' },
      naflash: { name: 'Sodium + Water Flash', color: '#FACC15', tempC: 920, pres: 3.2, energy: 368, wave: 440, note: 'Tiny rice-grain alkali metal rapid hydrogen flash behind safety shield.' },
      precipitate: { name: 'Golden Rain Pulse', color: '#F59E0B', tempC: 25, pres: 1.0, energy: 46, wave: 335, note: 'Instant color & PbI₂ crystal nucleation wave.' },
      plasma: { name: 'Argon Plasma Discharge', color: '#EC4899', tempC: 1450, pres: 0.5, energy: 420, wave: 540, note: 'Low-pressure electrical discharge shockwave ring.' },
    };
    const cur = presets[this.obsPreset] || presets.h2pop;
    const peakPres = (cur.pres * this.obsIntensity).toFixed(1);
    const overpressureKpa = Math.max(0, Math.round((cur.pres * this.obsIntensity - 1) * 101.3));
    const decibels = Math.min(145, Math.round(92 + 14 * Math.log10(Math.max(1, overpressureKpa))));

    // Blast Radius / Overpressure Decay SVG Graph (0.5m to 5.0m)
    let wavePts = '';
    for (let i = 0; i <= 10; i++) {
      const r = 0.5 + i * 0.45;
      const x = 20 + i * 21;
      const pDecay = overpressureKpa / (r * r);
      const y = 85 - Math.min(72, pDecay * 0.35);
      wavePts += `${x},${y.toFixed(1)} `;
    }

    // Flat discrete 5x5 thermal heat-map grid (ZERO gradients)
    const heatCells = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const d = Math.hypot(r - 2, c - 2);
        const col = d < 0.8 ? '#EF4444' : d < 1.6 ? '#FACC15' : d < 2.3 ? '#10B981' : '#3B82F6';
        heatCells.push(`<div style="height:22px;background:${col};border-radius:4px;"></div>`);
      }
    }

    container.innerHTML = `
      <div class="card">
        <span class="tag tag-success">Safe Visual-Only Sealed Chamber</span>
        <strong>Select Rapid Reaction / Blast Scenario</strong>
        <div class="grid-2">
          ${Object.entries(presets).map(([k, v]) => `
            <button class="btn btn-sm ${this.obsPreset === k ? 'btn-primary' : ''}" data-obs="${k}">${v.name}</button>
          `).join('')}
        </div>
        <label class="label"><span>Simulated Pulse Intensity</span><span>${this.obsIntensity.toFixed(1)}x</span></label>
        <input id="obs-int" type="range" min="0.8" max="3.0" step="0.2" value="${this.obsIntensity}" />
        <label class="row" style="font-size:12px;cursor:pointer;">
          <input id="obs-shake" type="checkbox" ${this.obsShake ? 'checked' : ''} />
          <span>Camera Shockwave Shake &amp; Chain-Reaction Push</span>
        </label>
        <div class="grid-2">
          <button id="obs-trigger" class="btn btn-primary">Trigger Blast</button>
          <button id="obs-slowmo" class="btn">0.1x Slow-Mo Blast</button>
        </div>
      </div>
      <div class="card">
        <strong>Chamber Sensors &amp; Shockwave Decay</strong>
        <div class="grid-2">
          <div class="tag">Peak Temp: ${Math.round(cur.tempC * (0.7 + this.obsIntensity * 0.25))} °C</div>
          <div class="tag">Peak: ${peakPres} atm (${overpressureKpa} kPa)</div>
          <div class="tag">Acoustic Peak: ~${decibels} dB</div>
          <div class="tag">Wave Speed: ${cur.wave} m/s</div>
        </div>
        <svg viewBox="0 0 250 100" width="100%" height="95" style="background:var(--surface);border:1px solid var(--border);border-radius:10px;">
          <line x1="20" y1="85" x2="235" y2="85" stroke="var(--border-strong)" stroke-width="1.5"/>
          <line x1="20" y1="10" x2="20" y2="85" stroke="var(--border-strong)" stroke-width="1.5"/>
          <polyline fill="none" stroke="#EF4444" stroke-width="2.5" points="${wavePts.trim()}"/>
          <text x="24" y="18" font-size="9" fill="var(--text-muted)">Overpressure (kPa)</text>
          <text x="155" y="96" font-size="9" fill="var(--text-muted)">Distance (0.5–5 m)</text>
        </svg>
        <p class="muted">${cur.note}</p>
      </div>
      <div class="card">
        <strong>Discrete Thermal Heat-Map</strong>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;">${heatCells.join('')}</div>
      </div>
    `;

    container.querySelectorAll('[data-obs]').forEach(btn => {
      btn.onclick = () => {
        this.obsPreset = btn.dataset.obs;
        this.renderReactionChamber(container);
      };
    });
    container.querySelector('#obs-int').oninput = (e) => {
      this.obsIntensity = Number(e.target.value);
      this.renderReactionChamber(container);
    };
    container.querySelector('#obs-shake').onchange = (e) => {
      this.obsShake = e.target.checked;
    };
    container.querySelector('#obs-trigger').onclick = () => {
      this.sceneMgr?.triggerChamberBlast(cur.color, this.obsIntensity, this.obsShake, false);
      labAudio.blast(this.obsIntensity);
    };
    container.querySelector('#obs-slowmo').onclick = () => {
      this.sceneMgr?.triggerChamberBlast(cur.color, this.obsIntensity, this.obsShake, true);
      labAudio.blast(this.obsIntensity);
    };
  }

  // --- ZONE 8: BIOLOGY CORNER ---
  renderBiology(container) {
    const compMap = { A: 'T', T: 'A', C: 'G', G: 'C' };
    const compSeq = this.dnaSeq.map(b => compMap[b]);

    container.innerHTML = `
      <div class="tabs">
        ${[
          ['cell', 'Cells'],
          ['dna', 'DNA Helix'],
          ['microscope', 'Microscope'],
          ['anatomy', 'Human Body'],
        ].map(([id, lbl]) => `<button class="tab-btn ${this.bioTab === id ? 'active' : ''}" data-btab="${id}">${lbl}</button>`).join('')}
      </div>

      ${this.bioTab === 'cell' ? `
        <div class="card">
          <div class="row between">
            <strong>Eukaryotic Cell Explorer</strong>
            <button id="bio-toggle-cell" class="btn btn-sm btn-primary">${this.cellType === 'plant' ? 'Switch to Animal' : 'Switch to Plant'}</button>
          </div>
          <svg viewBox="0 0 240 130" width="100%" height="130" style="background:var(--surface);border:1px solid var(--border);border-radius:10px;">
            ${this.cellType === 'plant'
              ? `<rect x="30" y="15" width="180" height="100" rx="16" fill="#DCFCE7" stroke="#15803D" stroke-width="4"/><rect x="85" y="48" width="55" height="45" rx="10" fill="#93C5FD"/>`
              : `<ellipse cx="120" cy="65" rx="88" ry="50" fill="#FEE2E2" stroke="#DC2626" stroke-width="3"/>`}
            <circle cx="155" cy="52" r="18" fill="#573AFC"/>
            <ellipse cx="70" cy="45" rx="14" ry="8" fill="#D97706"/>
            ${this.cellType === 'plant' ? `<ellipse cx="170" cy="90" rx="14" ry="8" fill="#16A34A"/>` : ''}
          </svg>
          <p class="muted">
            ${this.cellType === 'plant'
              ? 'Plant Cell: Rigid cellulose Cell Wall, large Central Vacuole, Chloroplasts for photosynthesis, Nucleus, and Mitochondria.'
              : 'Animal Cell: Flexible plasma membrane (no cell wall or chloroplasts), Nucleus, Mitochondria, and Lysosomes.'}
          </p>
        </div>
      ` : ''}

      ${this.bioTab === 'dna' ? `
        <div class="card">
          <strong>DNA Base-Pair Sequencer (A–T, C–G)</strong>
          <div class="row">
            ${['A', 'T', 'C', 'G'].map(b => `<button class="btn btn-sm" data-dna-add="${b}">+ ${b}</button>`).join('')}
            <button id="dna-clear" class="btn btn-sm">Reset</button>
          </div>
          <div style="padding:10px;background:var(--surface);border:1px solid var(--border);border-radius:10px;font-family:monospace;font-size:13px;">
            <div>5' — ${this.dnaSeq.join(' · ')} — 3'</div>
            <div style="color:var(--accent);">3' — ${compSeq.join(' · ')} — 5'</div>
          </div>
          <p class="muted">Hydrogen bonds: A=T (2 bonds), C≡G (3 bonds).</p>
        </div>
      ` : ''}

      ${this.bioTab === 'microscope' ? `
        <div class="card">
          <strong>400x Optical Microscope View</strong>
          <svg viewBox="0 0 220 130" width="100%" height="130" style="background:#111318;border-radius:10px;">
            <circle cx="110" cy="65" r="56" fill="#DCFCE7" stroke="#573AFC" stroke-width="3"/>
            <rect x="65" y="30" width="90" height="34" fill="none" stroke="#15803D" stroke-width="2"/>
            <rect x="65" y="66" width="90" height="34" fill="none" stroke="#15803D" stroke-width="2"/>
            <circle cx="95" cy="47" r="6" fill="#573AFC"/>
            <circle cx="128" cy="83" r="6" fill="#573AFC"/>
          </svg>
          <p class="muted">Prepared Onion Epidermis Slide (400x): Rectangular plant cell walls and stained nuclei visible.</p>
        </div>
      ` : ''}

      ${this.bioTab === 'anatomy' ? `
        <div class="card">
          <strong>Human Body Systems</strong>
          <div class="muted">• <strong>Circulatory:</strong> Heart pumps ~70 mL/beat (~5 L/min) through arteries &amp; veins.</div>
          <div class="muted">• <strong>Respiratory:</strong> ~300 million alveoli exchange O₂ and CO₂ via diffusion.</div>
          <div class="muted">• <strong>Nervous:</strong> ~86 billion neurons transmit action potentials at up to 120 m/s.</div>
          <div class="muted">• <strong>Skeletal:</strong> 206 adult bones store calcium and protect vital organs.</div>
        </div>
      ` : ''}
    `;

    container.querySelectorAll('[data-btab]').forEach(b => {
      b.onclick = () => { this.bioTab = b.dataset.btab; this.renderBiology(container); };
    });
    const togCell = container.querySelector('#bio-toggle-cell');
    if (togCell) togCell.onclick = () => { this.cellType = this.cellType === 'plant' ? 'animal' : 'plant'; this.renderBiology(container); };
    container.querySelectorAll('[data-dna-add]').forEach(b => {
      b.onclick = () => { if (this.dnaSeq.length < 14) this.dnaSeq.push(b.dataset.dnaAdd); this.renderBiology(container); };
    });
    const dnaClr = container.querySelector('#dna-clear');
    if (dnaClr) dnaClr.onclick = () => { this.dnaSeq = ['A', 'T', 'G', 'C']; this.renderBiology(container); };
  }

  // --- ZONE 9: AI RESEARCH COMPUTER ---
  answerQuestion(query) {
    const q = query.trim().toLowerCase();
    if (!q) return 'Enter a question about elements, reactions, gravity, physics, or biology.';

    // Search Elements
    const elMatch = this.elements.find(e =>
      e.name.toLowerCase() === q || e.symbol.toLowerCase() === q ||
      q.includes(e.name.toLowerCase()) || new RegExp(`\\b${e.symbol.toLowerCase()}\\b`).test(q)
    );
    if (elMatch) {
      return `Element #${elMatch.number} ${elMatch.name} (${elMatch.symbol}): Mass ${elMatch.mass} u, Group ${elMatch.group}, Period ${elMatch.period}, ${elMatch.category}, State: ${elMatch.state}. Config: ${elMatch.config}. Uses: ${elMatch.uses}. Fact: ${elMatch.fact}`;
    }

    // Search Compounds
    const compMatch = this.compounds.find(c => q.includes(c.name.toLowerCase()) || q.includes(c.formula.toLowerCase()));
    if (compMatch) {
      return `Compound ${compMatch.name} (${compMatch.formula}): Molar mass ${compMatch.molarMass} g/mol, State: ${compMatch.state}, pH ~${compMatch.pH}. Uses: ${compMatch.uses}. Safety: ${compMatch.safety}`;
    }

    // Search Reactions
    const rxnMatch = this.reactions.find(r =>
      r.reactants.every(x => q.includes(x.id.toLowerCase())) ||
      q.includes(r.id.replace('_', ' ')) ||
      q.includes(r.type)
    );
    if (rxnMatch) {
      return `Reaction [${rxnMatch.type}]: ${rxnMatch.equation}. ${rxnMatch.observations.summary} (${rxnMatch.explanation})`;
    }

    // Search Reference DB (pKa, Electrode Potentials, Organic Groups)
    if (this.chemRef) {
      const pkaMatch = this.chemRef.pkaTable?.find(p => q.includes(p.formula.toLowerCase()) || q.includes(p.name.toLowerCase()));
      if (pkaMatch && q.includes('pka')) {
        return `${pkaMatch.name} (${pkaMatch.formula}): pKa = ${pkaMatch.pka} (${pkaMatch.strength}), conjugate base ${pkaMatch.conjugate}.`;
      }
      const potMatch = this.chemRef.electrodePotentials?.find(p => q.includes('e0') || q.includes('potential') || q.includes('voltage') ? q.includes(p.id.toLowerCase()) : false);
      if (potMatch) {
        return `Standard Electrode Potential: ${potMatch.half}, E° = ${potMatch.e0 >= 0 ? '+' : ''}${potMatch.e0} V.`;
      }
      const orgMatch = this.chemRef.organicGroups?.find(o => q.includes(o.name.toLowerCase()));
      if (orgMatch) {
        return `${orgMatch.name} (${orgMatch.suffix}): Functional group ${orgMatch.group}. Example: ${orgMatch.example}. ${orgMatch.note}`;
      }
    }

    // Search Book Chapters
    const chapMatch = this.chapters.find(c =>
      q.includes(c.title.toLowerCase()) || c.summary.toLowerCase().split(' ').some(w => w.length > 5 && q.includes(w))
    );
    if (chapMatch) {
      return `Chapter ${chapMatch.number} (${chapMatch.title}): ${chapMatch.sections[0]} Formula: ${chapMatch.formulas[0]}`;
    }

    return `Local Database searched 118 elements, ${this.compounds.length} compounds, ${this.reactions.length} reactions, reference tables, and 18 chapters. Try asking about an element (e.g. "Gold", "Sodium"), compound ("CuSO4", "HCl"), reaction ("precipitation"), or topic ("gravity", "ohm", "dna").`;
  }

  renderAIComputer(container) {
    const quickQs = ['Gold', 'CuSO4', 'Gravity', 'DNA', 'Acetic Acid'];
    container.innerHTML = `
      <div class="terminal-log" id="ai-term-log">
        ${this.aiLog.map(m => `<div><strong style="color:${m.role === 'user' ? '#60A5FA' : '#22C55E'};">${m.role === 'user' ? '>' : 'LAB_DB:'}</strong> ${m.text}</div>`).join('')}
      </div>
      <div class="row">
        <input id="ai-input" class="input" style="flex:1;" placeholder="Ask from local lab database…" aria-label="Ask science question" />
        <button id="ai-send" class="btn btn-primary btn-sm">Ask</button>
      </div>
      <div class="row">
        ${quickQs.map(q => `<button class="btn btn-sm" data-ai-q="${q}">${q}</button>`).join('')}
      </div>
      <p class="muted">100% offline local knowledge base: 118 elements, ${this.compounds.length} compounds, ${this.reactions.length} reactions, and 18 encyclopedia chapters. No external keys or endpoints.</p>
    `;

    const logEl = container.querySelector('#ai-term-log');
    logEl.scrollTop = logEl.scrollHeight;

    const send = (overrideQ = null) => {
      const inp = container.querySelector('#ai-input');
      const q = (overrideQ ?? inp.value).trim();
      if (!q) return;
      this.aiLog.push({ role: 'user', text: q });
      const ans = this.answerQuestion(q);
      this.aiLog.push({ role: 'sys', text: ans });
      labAudio.click();
      this.renderAIComputer(container);
    };

    container.querySelector('#ai-send').onclick = () => send();
    container.querySelector('#ai-input').onkeydown = (e) => { if (e.key === 'Enter') send(); };
    container.querySelectorAll('[data-ai-q]').forEach(b => {
      b.onclick = () => send(b.dataset.aiQ);
    });
  }

  // --- ZONE 10: SPACE & ASTRONOMY ZONE ---
  renderSpace(container) {
    // Schwarzschild radius Rs = 2.95 km * (M / M_sun)
    const rsKm = (2.95 * this.bhSolarMasses).toFixed(2);
    container.innerHTML = `
      <div class="card">
        <strong>Solar System &amp; Kepler Orbits</strong>
        <label class="label"><span>Orbital Time Rate</span><span>${this.orbitSpeedMult.toFixed(1)}x</span></label>
        <input id="sp-speed" type="range" min="0" max="4" step="0.2" value="${this.orbitSpeedMult}" />
        <p class="muted">Inner planets orbit faster per Kepler's Third Law: T² ∝ a³.</p>
      </div>
      <div class="card">
        <strong>Black Hole Event Horizon (Schwarzschild Radius)</strong>
        <label class="label"><span>Black Hole Mass</span><span>${this.bhSolarMasses} Solar Masses</span></label>
        <input id="sp-bh" type="range" min="1" max="100" step="1" value="${this.bhSolarMasses}" />
        <div class="tag tag-accent">R_s = 2GM/c² = ${rsKm} km</div>
        <p class="muted">Stellar-mass black holes compress multiple suns into a sphere only tens of kilometers wide.</p>
      </div>
      <div class="card">
        <strong>Stellar Lifecycle</strong>
        <p class="muted">Nebula → Main Sequence Star → Red Giant → White Dwarf (Sun-like) or Supernova → Neutron Star / Black Hole (Massive stars).</p>
      </div>
    `;

    container.querySelector('#sp-speed').oninput = (e) => {
      this.orbitSpeedMult = Number(e.target.value);
      this.gravityCtrl.setTimeScale(this.orbitSpeedMult);
      this.renderSpace(container);
    };
    container.querySelector('#sp-bh').oninput = (e) => {
      this.bhSolarMasses = Number(e.target.value);
      this.renderSpace(container);
    };
  }
}
