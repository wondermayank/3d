import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import katex from 'katex';
import { labAudio } from './audio.js';
import { storage } from './storage.js';

const CPK_COLORS = {
  H: '#FFFFFF', C: '#334155', N: '#2563EB', O: '#DC2626', S: '#EAB308',
  Cl: '#16A34A', Na: '#7C3AED', K: '#9333EA', Ca: '#64748B', Mg: '#84CC16',
  Cu: '#B45309', Fe: '#9A3412', Zn: '#71717A', Ag: '#CBD5E1', Ba: '#10B981',
  Pb: '#475569', I: '#7E22CE', Mn: '#EC4899',
};

export class ChemistryLab {
  constructor(elements, compounds, reactions, chemRef, sceneMgr, onReactionLogged, onIncompatibleBlast = null) {
    this.elements = elements;
    this.compounds = compounds;
    this.reactions = reactions;
    this.chemRef = chemRef;
    this.sceneMgr = sceneMgr;
    this.onReactionLogged = onReactionLogged;
    this.onIncompatibleBlast = onIncompatibleBlast;

    const makeVessel = (id, name, maxMl, initSlots = []) => ({
      id, name, maxMl,
      slots: initSlots,
      temperatureC: 25,
      pressureAtm: 1.0,
      catalyst: 'none',
      lastResult: null,
      progress: 0,
      reacting: false,
      gasActive: false,
      precipitateColor: null,
      liquidColor: '#3B82F6',
      tempHistory: [25, 25, 25, 25, 25],
    });

    this.vessels = {
      beaker: makeVessel('beaker', 'Beaker (250 mL)', 250, [
        { id: 'HCl', qty: 50, unit: 'mL' },
        { id: 'NaHCO3', qty: 10, unit: 'g' },
      ]),
      flask: makeVessel('flask', 'Erlenmeyer Flask', 250, [{ id: 'H2O', qty: 50, unit: 'mL' }]),
      tube1: makeVessel('tube1', 'Tube 1', 30, [{ id: 'CuSO4', qty: 15, unit: 'mL' }]),
      tube2: makeVessel('tube2', 'Tube 2', 30, [{ id: 'KMnO4', qty: 10, unit: 'mL' }]),
      tube3: makeVessel('tube3', 'Tube 3', 30, [{ id: 'AgNO3', qty: 10, unit: 'mL' }]),
    };
    this.activeVesselId = 'beaker';
    this.burnerMode = 0; // 0: Off, 1: Yellow 500C, 2: Blue 1400C
    this.hotPlateLevel = 0; // 0: Off, 1: 80C, 2: 250C, 3: 350C
    this.stirrerOn = false;
    this.pipetteChemId = 'NaOH';
    this.kineticsAccum = 0;
    this.speedMult = 1.0;
    this.viewerMode = 'ball-stick'; // 'ball-stick' | 'space-filling'
    this.chemTab = 'mix'; // 'mix' | 'titration' | 'spectra' | 'ref'
    this.searchQuery = '';
    this.refSubTab = 'solubility';
    this.solCation = 'Pb2+';
    this.solAnion = 'I-';
    this.cellAnode = 'Zn';
    this.cellCathode = 'Cu';
    this.selectedMoleculeId = 'H2O';
    this.history = [];
    this.miniRenderer = null;
    this.miniAnimId = null;

    // Titration state (from VSL + Maroon TitrationExperiment)
    this.titAcid = 'HCl';
    this.titAcidVol = 25;
    this.titBaseVol = 0;
    this.titIndicator = 'Phenolphthalein';

    // Flame & Spectra state (from Chemistry3D spectra2color)
    this.flameElement = 'Na';
  }

  get activeVessel() { return this.vessels[this.activeVesselId] || this.vessels.beaker; }
  get slots() { return this.activeVessel.slots; }
  set slots(v) { this.activeVessel.slots = v; }
  get temperatureC() { return this.activeVessel.temperatureC; }
  set temperatureC(v) { this.activeVessel.temperatureC = v; }
  get pressureAtm() { return this.activeVessel.pressureAtm; }
  set pressureAtm(v) { this.activeVessel.pressureAtm = v; }
  get catalyst() { return this.activeVessel.catalyst; }
  set catalyst(v) { this.activeVessel.catalyst = v; }
  get lastResult() { return this.activeVessel.lastResult; }
  set lastResult(v) { this.activeVessel.lastResult = v; }

  getVesselMassG(v = this.activeVessel) {
    let g = 0;
    for (const s of v.slots) {
      const info = this.getSpeciesInfo(s.id);
      if (s.unit === 'g') g += s.qty;
      else if (s.unit === 'mol') g += s.qty * (info.molarMass || 40);
      else g += s.qty * 1.02; // aqueous ~1.02 g/mL
    }
    if (v.lastResult?.ok && v.lastResult.rxn?.observations?.gas) {
      // Open vessel loses evolved gas mass proportionally to reaction progress
      g = Math.max(0, g - (v.progress / 100) * Math.min(g * 0.25, 4.4));
    }
    return Number(g.toFixed(2));
  }

  getVesselFillRatio(v = this.activeVessel) {
    let vol = 0;
    for (const s of v.slots) {
      vol += s.unit === 'mL' ? s.qty : s.unit === 'g' ? s.qty * 0.6 : s.qty * 25;
    }
    return Math.max(0.06, Math.min(1.0, vol / v.maxMl));
  }

  syncAll3DVessels() {
    if (!this.sceneMgr) return;
    for (const v of Object.values(this.vessels)) {
      this.sceneMgr.updateVesselVisual(v.id, {
        color: v.liquidColor,
        fillRatio: this.getVesselFillRatio(v),
        gasActive: v.gasActive,
        steamActive: v.temperatureC >= 100,
        precipitateColor: v.precipitateColor,
      });
    }
    const cur = this.activeVessel;
    const ph = cur.lastResult?.ok ? cur.lastResult.finalPH : this.computeLivePH();
    this.sceneMgr.updateScaleLCD(this.getVesselMassG(cur));
    this.sceneMgr.updateSensorLCD(ph, cur.temperatureC);
    this.sceneMgr.updateLitmusColor(ph);
    this.sceneMgr.setBurnerVisual(this.burnerMode, this.hotPlateLevel, this.stirrerOn);
  }

  pourActiveIntoBeaker() {
    if (this.activeVesselId === 'beaker') return;
    const src = this.activeVessel;
    const dst = this.vessels.beaker;
    for (const s of src.slots) {
      const ex = dst.slots.find(x => x.id === s.id);
      if (ex) ex.qty = Number((ex.qty + s.qty).toFixed(2));
      else if (dst.slots.length < 4) dst.slots.push({ ...s });
    }
    src.slots = [];
    src.gasActive = false;
    src.precipitateColor = null;
    src.lastResult = null;
    this.activeVesselId = 'beaker';
    this.sceneMgr?.triggerChemAction('pour');
    this.syncAll3DVessels();
  }

  handleToolAction(action) {
    if (action === 'cycleBurner') {
      this.burnerMode = (this.burnerMode + 1) % 3;
      this.syncAll3DVessels();
      return ['Burner OFF', 'Burner: Yellow Safety Flame (~500 °C)', 'Burner: Blue Cone (~1400 °C)'][this.burnerMode];
    }
    if (action === 'cycleHotPlate') {
      this.hotPlateLevel = (this.hotPlateLevel + 1) % 4;
      this.syncAll3DVessels();
      return ['Hot Plate OFF', 'Hot Plate: Warm (80 °C)', 'Hot Plate: Boil (250 °C)', 'Hot Plate: High (350 °C)'][this.hotPlateLevel];
    }
    if (action === 'toggleStirrer') {
      this.stirrerOn = !this.stirrerOn;
      this.syncAll3DVessels();
      return `Magnetic Stirrer ${this.stirrerOn ? 'ON (2x kinetics)' : 'OFF'}`;
    }
    if (action === 'dropPipette') {
      this.addIngredient(this.pipetteChemId, 0.05, 'mL');
      this.sceneMgr?.triggerChemAction('pour');
      this.syncAll3DVessels();
      return `Added 1 drop (0.05 mL) of ${this.pipetteChemId}`;
    }
    if (action === 'dipLitmus') {
      const ph = this.lastResult?.ok ? this.lastResult.finalPH : this.computeLivePH();
      this.sceneMgr?.updateLitmusColor(ph);
      return `Litmus Paper Test: pH ${ph} (${ph < 6.5 ? 'Acidic' : ph > 7.5 ? 'Basic' : 'Neutral'})`;
    }
    return null;
  }

  stepKinetics(dt, onUIUpdate = null) {
    const v = this.vessels.beaker;
    // Heater targets
    const burnerTarget = this.burnerMode === 2 ? 1400 : this.burnerMode === 1 ? 500 : null;
    const hpTargets = [null, 80, 250, 350];
    const hpTarget = hpTargets[this.hotPlateLevel];
    const heatTarget = Math.max(burnerTarget ?? -999, hpTarget ?? -999);

    if (heatTarget > -900 && v.temperatureC < heatTarget) {
      v.temperatureC = Math.min(heatTarget, v.temperatureC + (heatTarget - v.temperatureC) * 0.22 * dt + 8 * dt);
    } else if (heatTarget < -900 && v.temperatureC > 25) {
      // Newton cooling back toward ambient 25 C
      v.temperatureC = Math.max(25, v.temperatureC - (v.temperatureC - 25) * 0.08 * dt);
    }

    // Auto-trigger thermal reactions when heating crosses threshold
    if (!v.reacting && v.slots.length > 0 && (this.burnerMode > 0 || this.hotPlateLevel > 0)) {
      const probe = this.evaluateReaction();
      if (probe.ok && (!v.lastResult?.ok || v.lastResult.rxn.id !== probe.rxn.id)) {
        v.lastResult = probe;
        v.reacting = true;
        v.progress = 5;
        labAudio.reaction(probe.rxn.enthalpyKJ < 0);
      }
    }

    // Advance reaction kinetics (rate depends on temperature, stirring, catalyst, speed)
    if (v.reacting && v.lastResult?.ok) {
      const rxn = v.lastResult.rxn;
      const tempFactor = 0.7 + Math.max(0, (v.temperatureC - 10) / 100);
      const stirFactor = this.stirrerOn ? 2.0 : 1.0;
      const catFactor = v.catalyst !== 'none' ? 2.2 : 1.0;
      const rate = 28 * tempFactor * stirFactor * catFactor * this.speedMult;
      v.progress = Math.min(100, v.progress + rate * dt);

      // Thermal effect during active reaction
      const deltaT = Math.max(-18, Math.min(95, -rxn.enthalpyKJ * 0.08));
      v.temperatureC = Math.max(-50, Math.min(1500, v.temperatureC + deltaT * (rate * dt / 100)));

      v.liquidColor = rxn.observations.colorAfter || v.liquidColor;
      v.gasActive = Boolean(rxn.observations.gas);
      v.precipitateColor = rxn.observations.precipitateColor || null;

      if (v.progress >= 100) {
        v.reacting = false;
      }
    }

    this.kineticsAccum += dt;
    if (this.kineticsAccum >= 0.45) {
      this.kineticsAccum = 0;
      v.tempHistory.push(Number(v.temperatureC.toFixed(1)));
      if (v.tempHistory.length > 24) v.tempHistory.shift();
      this.syncAll3DVessels();
      onUIUpdate?.();
    }
  }

  getSpeciesInfo(id) {
    const comp = this.compounds.find(c => c.id === id);
    if (comp) return comp;
    const el = this.elements.find(e => e.symbol === id);
    if (el) {
      return {
        id: el.symbol,
        formula: el.symbol,
        name: el.name,
        state: el.state,
        molarMass: el.mass,
        pH: 7.0,
        color: el.color,
        safety: el.safety,
        uses: el.uses,
        atoms: [{ el: el.symbol, pos: [0, 0, 0] }],
        bonds: [],
      };
    }
    return {
      id, formula: id, name: id, state: 'solid', molarMass: 50, pH: 7.0,
      color: '#64748B', safety: 'Follow standard laboratory safety rules.', uses: 'Reaction product.',
      atoms: [{ el: 'C', pos: [0, 0, 0] }], bonds: [],
    };
  }

  addIngredient(id, qty = 10, unit = null) {
    this.chemTab = 'mix';
    const info = this.getSpeciesInfo(id);
    const chosenUnit = unit || (info.state === 'liquid' || info.state === 'aqueous' ? 'mL' : 'g');
    const existing = this.slots.find(s => s.id === id);
    if (existing) {
      existing.qty = Number((existing.qty + qty).toFixed(2));
    } else if (this.slots.length < 4) {
      this.slots.push({ id, qty, unit: chosenUnit });
    } else {
      this.slots[this.slots.length - 1] = { id, qty, unit: chosenUnit };
    }
    this.selectedMoleculeId = id;
    this.syncAll3DVessels();
  }

  loadPreset(rxnIdOrCompoundId) {
    this.chemTab = 'mix';
    const rxn = this.reactions.find(r => r.id === rxnIdOrCompoundId);
    if (rxn) {
      this.slots = rxn.reactants.map(r => ({
        id: r.id,
        qty: r.coeff * 10,
        unit: r.state === 'aq' || r.state === 'l' ? 'mL' : 'g',
      }));
      this.temperatureC = Math.max(25, rxn.minTempC + 15);
      this.pressureAtm = Math.max(1.0, rxn.minPressureAtm);
      this.catalyst = rxn.catalyst ? rxn.catalyst : 'none';
      this.selectedMoleculeId = rxn.reactants[0]?.id || 'H2O';
      return;
    }
    const comp = this.compounds.find(c => c.id === rxnIdOrCompoundId);
    if (comp) {
      this.selectedMoleculeId = comp.id;
      this.slots = [{ id: comp.id, qty: 25, unit: 'mL' }];
    }
  }

  computeLivePH() {
    if (this.slots.length === 0) return 7.0;
    let acidScore = 0;
    let baseScore = 0;
    for (const s of this.slots) {
      const info = this.getSpeciesInfo(s.id);
      const ph = info.pH ?? 7.0;
      const weight = Math.max(0.1, s.qty / 20);
      if (ph < 6.8) acidScore += (7 - ph) * weight;
      if (ph > 7.2) baseScore += (ph - 7) * weight;
    }
    if (acidScore === 0 && baseScore === 0) return 7.0;
    const net = baseScore - acidScore;
    const ph = 7 + Math.max(-6.5, Math.min(6.8, net * 0.9));
    return Number(ph.toFixed(2));
  }

  toMoles(slot) {
    const info = this.getSpeciesInfo(slot.id);
    const mm = info.molarMass || 40;
    if (slot.unit === 'mol') return slot.qty;
    // Approximate 1M for aqueous mL -> qty * 0.001 * 2, or density ~1 g/mL for pure liquids
    if (slot.unit === 'mL') {
      return info.state === 'aqueous' ? slot.qty * 0.025 : slot.qty / mm;
    }
    return slot.qty / mm;
  }

  evaluateReaction() {
    const slotIds = this.slots.map(s => s.id).filter(Boolean);
    const uniqueIds = [...new Set(slotIds)];
    if (uniqueIds.length === 0) {
      return { ok: false, reason: 'Add at least one chemical or element to begin an experiment.' };
    }

    // Match exact reactant set (ignoring order, ignoring optional H2O if aqueous)
    const candidates = this.reactions.filter(rxn => {
      const reqIds = rxn.reactants.map(r => r.id);
      return reqIds.length === uniqueIds.length && reqIds.every(id => uniqueIds.includes(id));
    });

    if (candidates.length === 0) {
      const hasNoble = uniqueIds.some(id => {
        const el = this.elements.find(e => e.symbol === id);
        return el && el.category === 'noble-gas';
      });
      const oxidizers = new Set(['KMnO4', 'KClO3', 'HNO3', 'K2Cr2O7', 'Cl2', 'Br2', 'H2O2']);
      const reactives = new Set(['Na', 'K', 'Li', 'Rb', 'Cs', 'P', 'S', 'Na2S', 'FeS', 'C2H5OH', 'CH3OH', 'CH4', 'C3H8', 'C4H10']);
      const acids = new Set(['HCl', 'H2SO4', 'HNO3', 'CH3COOH', 'H3PO4']);
      const alkalis = new Set(['Na', 'K', 'Li', 'Rb', 'Cs']);
      const incompatibleHazard = !hasNoble && uniqueIds.length >= 2 && (
        uniqueIds.length >= 3 ||
        (uniqueIds.some(x => oxidizers.has(x)) && uniqueIds.some(x => reactives.has(x))) ||
        (uniqueIds.some(x => oxidizers.has(x)) && uniqueIds.some(x => acids.has(x))) ||
        (uniqueIds.some(x => acids.has(x)) && uniqueIds.some(x => alkalis.has(x)))
      );
      if (incompatibleHazard) {
        return {
          ok: false,
          blast: true,
          reason: `Incompatible mixture (${uniqueIds.join(' + ')}) should not be combined! Triggered virtual containment blast & lab blackout.`,
          tested: uniqueIds,
        };
      }
      const reason = hasNoble
        ? 'Noble gases have full outer valence shells and are chemically inert under standard lab conditions.'
        : `No validated textbook reaction exists for ${uniqueIds.join(' + ')} in the reaction database under safe laboratory conditions.`;
      return { ok: false, reason, tested: uniqueIds };
    }

    const rxn = candidates[0];
    // Condition checks (Temperature, Pressure, Catalyst)
    if (this.temperatureC < rxn.minTempC) {
      return {
        ok: false,
        rxn,
        reason: `Insufficient thermal energy: ${rxn.equation} requires at least ${rxn.minTempC} °C to overcome its activation energy (${rxn.activationEnergyKJ} kJ/mol). Current temperature is ${this.temperatureC} °C.`,
      };
    }
    if (this.temperatureC > rxn.maxTempC) {
      return {
        ok: false,
        rxn,
        reason: `Temperature too high (${this.temperatureC} °C > ${rxn.maxTempC} °C): reactants vaporize or decompose outside the validated window.`,
      };
    }
    if (this.pressureAtm < rxn.minPressureAtm) {
      return {
        ok: false,
        rxn,
        reason: `Pressure too low (${this.pressureAtm} atm < ${rxn.minPressureAtm} atm): gas collisions are too infrequent to sustain this reaction.`,
      };
    }
    if (rxn.catalyst && this.catalyst === 'none') {
      return {
        ok: false,
        rxn,
        reason: `Activation barrier too high without catalyst/initiator: requires "${rxn.catalyst}". Select it in the Catalyst dropdown!`,
      };
    }

    // Stoichiometric limiting reagent & mass conservation
    let minExtent = Infinity;
    let totalMassIn = 0;
    for (const req of rxn.reactants) {
      const slot = this.slots.find(s => s.id === req.id);
      const moles = this.toMoles(slot);
      const info = this.getSpeciesInfo(req.id);
      totalMassIn += moles * (info.molarMass || 40);
      minExtent = Math.min(minExtent, moles / req.coeff);
    }

    let reactedMass = 0;
    for (const req of rxn.reactants) {
      const info = this.getSpeciesInfo(req.id);
      reactedMass += minExtent * req.coeff * (info.molarMass || 40);
    }

    let productMass = 0;
    const productBreakdown = rxn.products.map(p => {
      const info = this.getSpeciesInfo(p.id);
      const molesOut = minExtent * p.coeff;
      const gramsOut = molesOut * (info.molarMass || 40);
      productMass += gramsOut;
      return { ...p, moles: molesOut, grams: gramsOut };
    });

    const excessMass = Math.max(0, totalMassIn - reactedMass);
    const totalMassOut = productMass + excessMass;

    // Determine physical state at current temperature
    let stateNote = 'Standard phases';
    if (this.temperatureC >= 1200) stateNote = 'High-energy ionized plasma regime (>1200 °C)';
    else if (this.temperatureC >= 100) stateNote = 'Water & volatiles transition to gas phase';
    else if (this.temperatureC <= 0) stateNote = 'Aqueous phases freeze toward solid state';

    return {
      ok: true,
      rxn,
      minExtent,
      totalMassIn: Number(totalMassIn.toFixed(2)),
      totalMassOut: Number(totalMassOut.toFixed(2)),
      productBreakdown,
      stateNote,
      finalPH: rxn.type === 'acid-base' ? 7.0 : this.computeLivePH(),
    };
  }

  runExperiment(container, saveToHistory = true) {
    const res = this.evaluateReaction();
    this.lastResult = res;

    if (res.ok) {
      const v = this.activeVessel;
      v.reacting = true;
      v.progress = 15;
      v.liquidColor = res.rxn.observations.colorAfter || '#3B82F6';
      v.gasActive = Boolean(res.rxn.observations.gas);
      v.precipitateColor = res.rxn.observations.precipitateColor || null;
      labAudio.reaction(res.rxn.enthalpyKJ < 0);
      this.syncAll3DVessels();
      this.sceneMgr?.triggerParticleBurst(res.rxn.observations.colorAfter || '#573AFC', { x: 0, y: 1.4, z: 0.5 });
      if (saveToHistory) {
        const entry = {
          id: `hist_${Date.now()}`,
          timestamp: Date.now(),
          equation: res.rxn.equation,
          type: res.rxn.type,
          summary: res.rxn.observations.summary,
          tempC: this.temperatureC,
          pressureAtm: this.pressureAtm,
          slots: JSON.parse(JSON.stringify(this.slots)),
          catalyst: this.catalyst,
          rxnId: res.rxn.id,
        };
        this.history.unshift(entry);
        if (this.history.length > 25) this.history.pop();
        storage.unlockDiscovery(`rxn_${res.rxn.id}`, res.rxn.equation);
        this.onReactionLogged?.(entry);
      }
    } else if (res.blast) {
      this.sceneMgr?.setChemistryColor('#EF4444', true, '#EF4444');
      this.sceneMgr?.triggerParticleBurst('#EF4444', { x: 0, y: 1.45, z: 0.5 });
      this.onIncompatibleBlast?.(res.reason, container);
    } else {
      labAudio.click();
      this.activeVessel.gasActive = false;
      this.activeVessel.precipitateColor = null;
      this.activeVessel.liquidColor = '#94A3B8';
      this.syncAll3DVessels();
    }

    this.renderPanel(container);
  }

  formatFormulaKatex(eq) {
    // Convert plain formula notation to clean KaTeX string
    const tex = eq
      .replace(/->/g, '\\rightarrow ')
      .replace(/([A-Za-z\)])(\d+)/g, '$1_{$2}')
      .replace(/\((aq|s|l|g)\)/g, '\\text{($1)}');
    try {
      return katex.renderToString(tex, { throwOnError: false });
    } catch {
      return eq;
    }
  }

  renderEnergySVG(rxn) {
    const exo = rxn.enthalpyKJ < 0;
    const yStart = exo ? 40 : 75;
    const yEnd = exo ? 78 : 38;
    const yPeak = 14;
    return `
      <svg viewBox="0 0 260 105" width="100%" height="95" style="background:var(--surface);border:1px solid var(--border);border-radius:10px;">
        <line x1="20" y1="90" x2="245" y2="90" stroke="var(--border-strong)" stroke-width="1.5"/>
        <line x1="20" y1="10" x2="20" y2="90" stroke="var(--border-strong)" stroke-width="1.5"/>
        <path d="M 28 ${yStart} L 72 ${yStart} Q 128 ${yPeak} 182 ${yEnd} L 236 ${yEnd}" fill="none" stroke="#573AFC" stroke-width="3"/>
        <line x1="72" y1="${yStart}" x2="182" y2="${yStart}" stroke="var(--text-muted)" stroke-dasharray="3,3" stroke-width="1"/>
        <text x="26" y="${yStart - 6}" font-size="10" fill="var(--text-muted)">Reactants</text>
        <text x="184" y="${yEnd - 6}" font-size="10" fill="var(--text-muted)">Products</text>
        <text x="108" y="22" font-size="10" font-weight="600" fill="#573AFC">Ea ${rxn.activationEnergyKJ} kJ</text>
        <text x="115" y="99" font-size="9" fill="var(--text-muted)">ΔH = ${rxn.enthalpyKJ} kJ/mol (${exo ? 'Exothermic' : 'Endothermic'})</text>
      </svg>
    `;
  }

  mountMoleculeViewer(boxEl) {
    if (!boxEl) return;
    if (this.miniAnimId) cancelAnimationFrame(this.miniAnimId);
    if (this.miniRenderer) {
      this.miniRenderer.dispose();
      this.miniRenderer = null;
    }

    const w = boxEl.clientWidth || 340;
    const h = 190;
    const scene = new THREE.Scene();
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    scene.background = new THREE.Color(isDark ? '#111318' : '#F4F5F7');

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 50);
    camera.position.set(0, 1.4, 4.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    boxEl.innerHTML = '';
    boxEl.appendChild(renderer.domElement);
    this.miniRenderer = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    scene.add(new THREE.HemisphereLight('#FFFFFF', '#94A3B8', 1.2));
    const dl = new THREE.DirectionalLight('#FFFFFF', 0.9);
    dl.position.set(3, 5, 4);
    scene.add(dl);

    const mol = this.getSpeciesInfo(this.selectedMoleculeId);
    const molGroup = new THREE.Group();
    const isSpace = this.viewerMode === 'space-filling';

    const atoms = mol.atoms || [{ el: 'C', pos: [0, 0, 0] }];
    atoms.forEach(a => {
      const baseR = a.el === 'H' ? 0.28 : 0.42;
      const r = isSpace ? baseR * 1.95 : baseR;
      const col = CPK_COLORS[a.el] || '#573AFC';
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(r, 18, 18),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 })
      );
      sphere.position.set(a.pos[0], a.pos[1], a.pos[2]);
      molGroup.add(sphere);
    });

    if (!isSpace && mol.bonds) {
      for (const [i, j] of mol.bonds) {
        const a1 = atoms[i], a2 = atoms[j];
        if (!a1 || !a2) continue;
        const p1 = new THREE.Vector3(...a1.pos);
        const p2 = new THREE.Vector3(...a2.pos);
        const dist = p1.distanceTo(p2);
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, dist, 10),
          new THREE.MeshStandardMaterial({ color: '#94A3B8' })
        );
        cyl.position.copy(p1).add(p2).multiplyScalar(0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
        molGroup.add(cyl);
      }
    }

    scene.add(molGroup);

    const tick = () => {
      if (!document.body.contains(renderer.domElement)) return;
      molGroup.rotation.y += 0.008;
      controls.update();
      renderer.render(scene, camera);
      this.miniAnimId = requestAnimationFrame(tick);
    };
    tick();
  }

  getDissociatedIons() {
    const ionMap = {
      HCl: ['H⁺', 'Cl⁻'], H2SO4: ['2H⁺', 'SO₄²⁻'], HNO3: ['H⁺', 'NO₃⁻'], CH3COOH: ['H⁺ (partial)', 'CH₃COO⁻'],
      NaOH: ['Na⁺', 'OH⁻'], KOH: ['K⁺', 'OH⁻'], 'Ca(OH)2': ['Ca²⁺', '2OH⁻'], NH3: ['NH₄⁺ (eq)', 'OH⁻'],
      CuSO4: ['Cu²⁺ (blue)', 'SO₄²⁻'], AgNO3: ['Ag⁺', 'NO₃⁻'], BaCl2: ['Ba²⁺', '2Cl⁻'],
      'Pb(NO3)2': ['Pb²⁺', '2NO₃⁻'], KI: ['K⁺', 'I⁻'], FeCl3: ['Fe³⁺', '3Cl⁻'], NaCl: ['Na⁺', 'Cl⁻'],
      KMnO4: ['K⁺', 'MnO₄⁻ (purple)'], Na2CO3: ['2Na⁺', 'CO₃²⁻'], NaHCO3: ['Na⁺', 'HCO₃⁻'],
    };
    const ions = [];
    for (const s of this.slots) {
      const list = ionMap[s.id];
      if (list) ions.push(...list);
    }
    return [...new Set(ions)];
  }

  renderTitrationTab(container) {
    const eqVol = this.titAcid === 'H2SO4' ? this.titAcidVol * 2 : this.titAcidVol;
    // Compute realistic titration pH curve (0.1 M acid + 0.1 M NaOH)
    const molesH = this.titAcidVol * (this.titAcid === 'H2SO4' ? 0.2 : 0.1);
    const molesOH = this.titBaseVol * 0.1;
    const totalVol = this.titAcidVol + this.titBaseVol;
    let pH = 7.0;
    if (molesH > molesOH + 1e-4) {
      const cH = (molesH - molesOH) / totalVol;
      pH = this.titAcid === 'CH3COOH' ? 2.88 + Math.log10((molesOH + 0.05) / Math.max(0.05, molesH - molesOH)) : -Math.log10(cH);
    } else if (molesOH > molesH + 1e-4) {
      const cOH = (molesOH - molesH) / totalVol;
      pH = 14 + Math.log10(cOH);
    }
    pH = Math.max(0.5, Math.min(13.5, Number(pH.toFixed(2))));

    let solColor = '#F1F5F9';
    if (this.titIndicator === 'Phenolphthalein') solColor = pH >= 8.2 ? '#EC4899' : '#F1F5F9';
    else if (this.titIndicator === 'Methyl Orange') solColor = pH < 3.1 ? '#EF4444' : pH < 4.4 ? '#F97316' : '#FACC15';
    else solColor = pH < 3 ? '#EF4444' : pH < 6 ? '#F59E0B' : pH < 8 ? '#10B981' : pH < 11 ? '#3B82F6' : '#573AFC';

    this.sceneMgr?.setChemistryColor(solColor, false);

    // Build flat SVG titration curve
    let pts = '';
    for (let v = 0; v <= 60; v += 2) {
      const x = 20 + (v / 60) * 210;
      const mOH = v * 0.1;
      const tot = this.titAcidVol + v;
      let phPt = 7;
      if (molesH > mOH + 1e-3) phPt = -Math.log10((molesH - mOH) / tot);
      else if (mOH > molesH + 1e-3) phPt = 14 + Math.log10((mOH - molesH) / tot);
      phPt = Math.max(0.5, Math.min(13.5, phPt));
      const y = 95 - (phPt / 14) * 80;
      pts += `${x.toFixed(1)},${y.toFixed(1)} `;
    }
    const curX = 20 + (Math.min(60, this.titBaseVol) / 60) * 210;
    const curY = 95 - (pH / 14) * 80;

    container.innerHTML = `
      <div class="tabs">
        <button class="tab-btn" data-chem-tab="mix">Mix &amp; React</button>
        <button class="tab-btn active" data-chem-tab="titration">Titration</button>
        <button class="tab-btn" data-chem-tab="spectra">Spectra</button>
        <button class="tab-btn" data-chem-tab="ref">Reference DB</button>
      </div>
      <div class="card">
        <div class="row between">
          <strong>Acid-Base Burette Titration</strong>
          <span class="tag" style="background:${solColor};color:${pH >= 8.2 || solColor !== '#F1F5F9' ? '#111827' : 'var(--text)'};">pH ${pH}</span>
        </div>
        <div class="grid-2">
          <div>
            <label class="label"><span>Analyte (25 mL, 0.1 M)</span></label>
            <select id="tit-acid" class="select">
              <option value="HCl" ${this.titAcid === 'HCl' ? 'selected' : ''}>HCl (Strong)</option>
              <option value="CH3COOH" ${this.titAcid === 'CH3COOH' ? 'selected' : ''}>CH₃COOH (Weak)</option>
              <option value="H2SO4" ${this.titAcid === 'H2SO4' ? 'selected' : ''}>H₂SO₄ (Diprotic)</option>
            </select>
          </div>
          <div>
            <label class="label"><span>Indicator</span></label>
            <select id="tit-ind" class="select">
              <option value="Phenolphthalein" ${this.titIndicator === 'Phenolphthalein' ? 'selected' : ''}>Phenolphthalein</option>
              <option value="Methyl Orange" ${this.titIndicator === 'Methyl Orange' ? 'selected' : ''}>Methyl Orange</option>
              <option value="Universal" ${this.titIndicator === 'Universal' ? 'selected' : ''}>Universal</option>
            </select>
          </div>
        </div>
        <div class="row between">
          <span>NaOH (0.1 M) Added: <strong>${this.titBaseVol.toFixed(1)} mL</strong></span>
          <span class="muted">Equivalence: ${eqVol} mL</span>
        </div>
        <div class="row">
          <button class="btn btn-sm btn-primary" data-tit-add="0.5">+0.5 mL</button>
          <button class="btn btn-sm btn-primary" data-tit-add="1">+1 mL</button>
          <button class="btn btn-sm btn-primary" data-tit-add="5">+5 mL</button>
          <button id="tit-reset" class="btn btn-sm">Reset Flask</button>
        </div>
        <svg viewBox="0 0 250 110" width="100%" height="110" style="background:var(--surface);border:1px solid var(--border);border-radius:10px;">
          <line x1="20" y1="95" x2="235" y2="95" stroke="var(--border-strong)" stroke-width="1.5"/>
          <line x1="20" y1="10" x2="20" y2="95" stroke="var(--border-strong)" stroke-width="1.5"/>
          <line x1="20" y1="${95 - (7 / 14) * 80}" x2="235" y2="${95 - (7 / 14) * 80}" stroke="var(--border)" stroke-dasharray="3,3"/>
          <polyline fill="none" stroke="#573AFC" stroke-width="2.5" points="${pts.trim()}"/>
          <circle cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="4.5" fill="${solColor === '#F1F5F9' ? '#573AFC' : solColor}" stroke="#111827" stroke-width="1.5"/>
          <text x="24" y="18" font-size="9" fill="var(--text-muted)">pH 14</text>
          <text x="165" y="106" font-size="9" fill="var(--text-muted)">mL NaOH</text>
        </svg>
        <p class="muted">${Math.abs(this.titBaseVol - eqVol) <= 1 ? 'Endpoint reached! Neutralization complete.' : 'Add NaOH dropwise from the burette and watch the 3D beaker color change.'}</p>
      </div>
    `;

    container.querySelectorAll('[data-chem-tab]').forEach(b => {
      b.onclick = () => { this.chemTab = b.dataset.chemTab; this.renderPanel(container); };
    });
    container.querySelector('#tit-acid').onchange = (e) => { this.titAcid = e.target.value; this.titBaseVol = 0; this.renderPanel(container); };
    container.querySelector('#tit-ind').onchange = (e) => { this.titIndicator = e.target.value; this.renderPanel(container); };
    container.querySelectorAll('[data-tit-add]').forEach(b => {
      b.onclick = () => {
        this.titBaseVol = Math.min(60, this.titBaseVol + parseFloat(b.dataset.titAdd));
        this.sceneMgr?.triggerChemAction('pour');
        labAudio.click();
        this.renderPanel(container);
      };
    });
    container.querySelector('#tit-reset').onclick = () => { this.titBaseVol = 0; this.renderPanel(container); };
  }

  renderSpectraTab(container) {
    const flames = {
      Na: { name: 'Sodium (Na)', nm: 589, color: '#FACC15', lines: [589], desc: 'Intense D-line yellow doublet (589 nm) used in sodium street lamps.' },
      K: { name: 'Potassium (K)', nm: 766, color: '#C084FC', lines: [404, 766], desc: 'Characteristic lilac-violet flame emission.' },
      Li: { name: 'Lithium (Li)', nm: 670, color: '#EF4444', lines: [610, 670], desc: 'Bright carmine-crimson emission at 670.8 nm.' },
      Cu: { name: 'Copper(II) (Cu)', nm: 515, color: '#10B981', lines: [510, 515, 521], desc: 'Vivid emerald-green / blue-green flame.' },
      Ba: { name: 'Barium (Ba)', nm: 524, color: '#84CC16', lines: [513, 524, 553], desc: 'Pale apple-green emission spectrum.' },
      Sr: { name: 'Strontium (Sr)', nm: 650, color: '#DC2626', lines: [460, 606, 650], desc: 'Deep scarlet-red emission used in signal flares.' },
      Ca: { name: 'Calcium (Ca)', nm: 622, color: '#F97316', lines: [422, 616, 622], desc: 'Brick-red / orange-red flame emission.' },
    };
    const f = flames[this.flameElement];
    this.sceneMgr?.setChemistryColor('#E2E8F0', true, f.color);

    const lineBars = f.lines.map(wl => {
      const x = 15 + ((wl - 380) / 400) * 210;
      return `<rect x="${x.toFixed(1)}" y="12" width="3.5" height="62" fill="${f.color}"/>`;
    }).join('');

    container.innerHTML = `
      <div class="tabs">
        <button class="tab-btn" data-chem-tab="mix">Mix &amp; React</button>
        <button class="tab-btn" data-chem-tab="titration">Titration</button>
        <button class="tab-btn active" data-chem-tab="spectra">Spectra</button>
        <button class="tab-btn" data-chem-tab="ref">Reference DB</button>
      </div>
      <div class="card">
        <strong>Atomic Emission Flame Test (Bunsen Burner ON)</strong>
        <div class="row">
          ${Object.entries(flames).map(([sym, obj]) => `
            <button class="btn btn-sm ${this.flameElement === sym ? 'btn-primary' : ''}" data-flame="${sym}">${sym} (${obj.nm} nm)</button>
          `).join('')}
        </div>
        <div class="row between">
          <strong>${f.name}</strong>
          <span class="tag" style="background:${f.color};color:#111827;">λ ≈ ${f.nm} nm</span>
        </div>
        <svg viewBox="0 0 240 90" width="100%" height="90" style="background:#111318;border:1px solid var(--border);border-radius:10px;">
          ${lineBars}
          <text x="15" y="84" font-size="9" fill="#9CA3AF">380 nm (Violet)</text>
          <text x="175" y="84" font-size="9" fill="#9CA3AF">780 nm (Red)</text>
        </svg>
        <p class="muted">${f.desc} Look at the 3D Bunsen Burner on the Chemistry Table to see the flame color!</p>
      </div>
    `;

    container.querySelectorAll('[data-chem-tab]').forEach(b => {
      b.onclick = () => { this.chemTab = b.dataset.chemTab; this.renderPanel(container); };
    });
    container.querySelectorAll('[data-flame]').forEach(b => {
      b.onclick = () => { this.flameElement = b.dataset.flame; labAudio.click(); this.renderPanel(container); };
    });
  }

  getCompatibleReactants() {
    const activeIds = this.slots.map(s => s.id);
    if (activeIds.length === 0) return [];
    const hints = new Set();
    for (const r of this.reactions) {
      const reqs = r.reactants.map(x => x.id);
      if (activeIds.some(id => reqs.includes(id))) {
        for (const id of reqs) {
          if (!activeIds.includes(id)) hints.add(id);
        }
      }
    }
    return [...hints].slice(0, 8);
  }

  renderReferenceTab(container) {
    const ref = this.chemRef || {};
    const sol = ref.solubility || { cations: [], anions: [], insolubleMap: {} };
    const pkas = ref.pkaTable || [];
    const pots = ref.electrodePotentials || [];
    const orgs = ref.organicGroups || [];

    const pairKey = `${this.solCation}|${this.solAnion}`;
    const precip = sol.insolubleMap?.[pairKey];
    const anionRule = sol.anions?.find(a => a.ion === this.solAnion)?.rule || '';

    const anodeObj = pots.find(p => p.id === this.cellAnode) || { id: 'Zn', half: 'Zn²⁺ + 2e⁻ → Zn', e0: -0.76 };
    const cathodeObj = pots.find(p => p.id === this.cellCathode) || { id: 'Cu', half: 'Cu²⁺ + 2e⁻ → Cu', e0: 0.34 };
    const eCell = Number((cathodeObj.e0 - anodeObj.e0).toFixed(2));

    container.innerHTML = `
      <div class="tabs">
        <button class="tab-btn" data-chem-tab="mix">Mix &amp; React</button>
        <button class="tab-btn" data-chem-tab="titration">Titration</button>
        <button class="tab-btn" data-chem-tab="spectra">Spectra</button>
        <button class="tab-btn active" data-chem-tab="ref">Reference DB</button>
      </div>

      <div class="tabs">
        ${[
          ['solubility', 'Solubility'],
          ['galvanic', 'Galvanic E°'],
          ['pka', 'pKa Table'],
          ['organic', 'Organic & Isomers'],
        ].map(([id, lbl]) => `<button class="tab-btn ${this.refSubTab === id ? 'active' : ''}" data-ref-sub="${id}">${lbl}</button>`).join('')}
      </div>

      ${this.refSubTab === 'solubility' ? `
        <div class="card">
          <strong>Solubility Rules Matrix</strong>
          <div class="grid-2">
            <div>
              <label class="label"><span>Cation (+)</span></label>
              <select id="ref-cat" class="select">
                ${sol.cations.map(c => `<option value="${c}" ${this.solCation === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="label"><span>Anion (-)</span></label>
              <select id="ref-an" class="select">
                ${sol.anions.map(a => `<option value="${a.ion}" ${this.solAnion === a.ion ? 'selected' : ''}>${a.ion}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="row between">
            <span class="tag ${precip ? 'tag-warn' : 'tag-success'}">
              ${precip ? `Insoluble Precipitate: ${precip.formula}(s)` : 'Soluble Aqueous Ions (aq)'}
            </span>
            ${precip ? `<span style="width:18px;height:18px;border-radius:4px;background:${precip.color};border:1px solid var(--border-strong);"></span>` : ''}
          </div>
          <p class="muted">${precip ? precip.note : 'No precipitate forms under standard aqueous conditions.'} (${anionRule})</p>
        </div>
      ` : ''}

      ${this.refSubTab === 'galvanic' ? `
        <div class="card">
          <strong>Galvanic Cell Battery Calculator (E°cell)</strong>
          <div class="grid-2">
            <div>
              <label class="label"><span>Anode (Oxidation)</span></label>
              <select id="ref-anode" class="select">
                ${pots.map(p => `<option value="${p.id}" ${this.cellAnode === p.id ? 'selected' : ''}>${p.id} (${p.e0 >= 0 ? '+' : ''}${p.e0} V)</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="label"><span>Cathode (Reduction)</span></label>
              <select id="ref-cathode" class="select">
                ${pots.map(p => `<option value="${p.id}" ${this.cellCathode === p.id ? 'selected' : ''}>${p.id} (${p.e0 >= 0 ? '+' : ''}${p.e0} V)</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="tag ${eCell > 0 ? 'tag-success' : 'tag-warn'}">
            E°cell = ${eCell >= 0 ? '+' : ''}${eCell} V · ${eCell > 0 ? 'Spontaneous Battery' : 'Non-spontaneous (Needs external voltage)'}
          </div>
          <p class="muted">${this.cellAnode} | ${this.cellAnode}ⁿ⁺ || ${this.cellCathode}ⁿ⁺ | ${this.cellCathode}</p>
        </div>
      ` : ''}

      ${this.refSubTab === 'pka' ? `
        <div class="card">
          <strong>Acid-Base Strength &amp; pKa Table</strong>
          ${pkas.map(p => `
            <div class="row between" style="font-size:12px;padding:4px 0;border-bottom:1px solid var(--border);">
              <span><strong>${p.formula}</strong> (${p.name})</span>
              <span class="tag">pKa ${p.pka}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}

      ${this.refSubTab === 'organic' ? `
        <div class="card">
          <strong>Organic Functional Groups &amp; Isomers</strong>
          ${orgs.map(o => `
            <div style="padding:6px 0;border-bottom:1px solid var(--border);">
              <div class="row between">
                <strong style="font-size:13px;">${o.name} (${o.suffix})</strong>
                <button class="btn btn-sm" data-org-mol="${o.molId}">View 3D</button>
              </div>
              <div class="muted">${o.group} · ${o.example}</div>
              <div class="muted">${o.note}</div>
            </div>
          `).join('')}
        </div>
      ` : ''}
    `;

    container.querySelectorAll('[data-chem-tab]').forEach(b => {
      b.onclick = () => { this.chemTab = b.dataset.chemTab; this.renderPanel(container); };
    });
    container.querySelectorAll('[data-ref-sub]').forEach(b => {
      b.onclick = () => { this.refSubTab = b.dataset.refSub; this.renderPanel(container); };
    });
    const rCat = container.querySelector('#ref-cat');
    if (rCat) rCat.onchange = (e) => { this.solCation = e.target.value; this.renderPanel(container); };
    const rAn = container.querySelector('#ref-an');
    if (rAn) rAn.onchange = (e) => { this.solAnion = e.target.value; this.renderPanel(container); };
    const rAno = container.querySelector('#ref-anode');
    if (rAno) rAno.onchange = (e) => { this.cellAnode = e.target.value; this.renderPanel(container); };
    const rCath = container.querySelector('#ref-cathode');
    if (rCath) rCath.onchange = (e) => { this.cellCathode = e.target.value; this.renderPanel(container); };
    container.querySelectorAll('[data-org-mol]').forEach(b => {
      b.onclick = () => {
        this.selectedMoleculeId = b.dataset.orgMol;
        this.chemTab = 'mix';
        this.renderPanel(container);
      };
    });
  }

  renderPanel(container) {
    if (this.chemTab === 'titration') {
      this.renderTitrationTab(container);
      return;
    }
    if (this.chemTab === 'spectra') {
      this.renderSpectraTab(container);
      return;
    }
    if (this.chemTab === 'ref') {
      this.renderReferenceTab(container);
      return;
    }
    const livePH = this.lastResult?.ok ? this.lastResult.finalPH : this.computeLivePH();
    const phColor = livePH < 6 ? '#EF4444' : livePH > 8 ? '#573AFC' : '#15803D';

    const compOpts = this.compounds.map(c => `<option value="${c.id}">${c.formula} — ${c.name}</option>`).join('');
    const elOpts = this.elements.map(e => `<option value="${e.symbol}">${e.number}. ${e.symbol} — ${e.name}</option>`).join('');

    const slotHTML = this.slots.map((s, idx) => {
      const info = this.getSpeciesInfo(s.id);
      return `
        <div class="row between" style="padding:6px 8px;background:var(--surface);border:1px solid var(--border);border-radius:10px;">
          <div style="min-width:0;flex:1;">
            <strong style="font-size:13px;">${info.formula}</strong>
            <span class="muted"> · ${info.name}</span>
          </div>
          <div class="row" style="gap:4px;">
            <input type="number" min="0.1" step="1" value="${s.qty}" data-slot-qty="${idx}" class="input" style="width:66px;padding:4px 6px;" />
            <select data-slot-unit="${idx}" class="select" style="width:64px;padding:4px;">
              <option value="mL" ${s.unit === 'mL' ? 'selected' : ''}>mL</option>
              <option value="g" ${s.unit === 'g' ? 'selected' : ''}>g</option>
              <option value="mol" ${s.unit === 'mol' ? 'selected' : ''}>mol</option>
            </select>
            <button class="icon-btn-sm" data-slot-view="${s.id}" title="View 3D Molecule">3D</button>
            <button class="icon-btn-sm" data-slot-del="${idx}" title="Remove">×</button>
          </div>
        </div>
      `;
    }).join('');

    const safetyNotes = [...new Set(this.slots.map(s => `${this.getSpeciesInfo(s.id).formula}: ${this.getSpeciesInfo(s.id).safety}`))];

    let resultHTML = `<p class="muted">Click <strong>Mix &amp; React</strong> to run the validated chemistry simulation.</p>`;
    if (this.lastResult) {
      if (this.lastResult.ok) {
        const { rxn, totalMassIn, totalMassOut, productBreakdown, stateNote } = this.lastResult;
        const eqHtml = this.formatFormulaKatex(rxn.equation);
        const prodTags = productBreakdown.map(p => `<span class="tag tag-accent">${p.id} (${p.grams.toFixed(2)} g)</span>`).join(' ');
        resultHTML = `
          <div class="row between">
            <span class="tag tag-success">${rxn.type.toUpperCase()}</span>
            <span class="tag">${rxn.observations.heat}</span>
          </div>
          <div style="padding:8px;background:var(--surface);border:1px solid var(--border);border-radius:10px;overflow-x:auto;">
            ${eqHtml}
          </div>
          <p style="font-size:13px;font-weight:500;">${rxn.observations.summary}</p>
          <div class="row">${prodTags}</div>
          <div class="muted">
            ${rxn.observations.gas ? `<div>• Gas: <strong>${rxn.observations.gas}</strong></div>` : ''}
            ${rxn.observations.precipitate ? `<div>• Precipitate: <strong>${rxn.observations.precipitate}</strong></div>` : ''}
            <div>• State regime: <strong>${stateNote}</strong></div>
            <div>• Conservation of Mass: <strong>${totalMassIn} g in → ${totalMassOut} g out</strong></div>
          </div>
          ${this.renderEnergySVG(rxn)}
          <p class="muted">${rxn.explanation}</p>
          <div class="row">
            <button id="chem-save-btn" class="btn btn-sm btn-primary">Save to Notebook</button>
            <button id="chem-replay-btn" class="btn btn-sm">Replay Pulse</button>
          </div>
        `;
      } else {
        resultHTML = `
          <div class="tag tag-warn">No reaction under these conditions</div>
          <p style="font-size:13px;line-height:1.45;"><strong>Failure Analysis:</strong> ${this.lastResult.reason}</p>
        `;
      }
    }

    const histHTML = this.history.length
      ? this.history.slice(0, 6).map((h, i) => `
          <div class="row between" style="font-size:12px;padding:4px 0;border-bottom:1px solid var(--border);">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px;">${h.equation}</span>
            <button class="btn btn-sm" data-replay-hist="${i}">Load</button>
          </div>
        `).join('')
      : `<p class="muted">No experiments run yet.</p>`;

    const quickReagents = [
      ['HCl', './assets/labels/HCl.png'],
      ['NaOH', './assets/labels/NaOH.png'],
      ['H2SO4', './assets/labels/H2SO4.png'],
      ['HNO3', './assets/labels/HNO3.png'],
      ['KOH', './assets/labels/KOH.png'],
      ['NH3', './assets/labels/NH3.png'],
      ['CH3COOH', './assets/labels/CH3CO2H.png'],
    ].map(([id, img]) => `
      <button class="btn btn-sm" data-quick-reagent="${id}" title="Add ${id}" style="padding:4px 6px;">
        <img src="${img}" alt="${id}" style="width:18px;height:18px;object-fit:contain;border-radius:3px;" />
        <span>${id}</span>
      </button>
    `).join('');

    const ions = this.getDissociatedIons();
    const compatHints = this.getCompatibleReactants();

    // Searchable combobox matches (across 118 elements + 81 compounds)
    const sq = this.searchQuery.trim().toLowerCase();
    const searchHits = sq
      ? [
          ...this.compounds.filter(c => c.formula.toLowerCase().includes(sq) || c.name.toLowerCase().includes(sq)).map(c => ({ id: c.id, label: `${c.formula} (${c.name})` })),
          ...this.elements.filter(e => e.symbol.toLowerCase().includes(sq) || e.name.toLowerCase().includes(sq)).map(e => ({ id: e.symbol, label: `${e.symbol} (${e.name})` })),
        ].slice(0, 8)
      : [];

    const famousChips = [
      ['hcl_nahco3', 'Volcano Fizz'],
      ['pbno3_ki', 'Golden Rain'],
      ['fe_cuso4', 'Cu Displacement'],
      ['h2o2_decomp', 'O₂ Foam'],
      ['h2o_electrolysis', 'Electrolysis'],
      ['caoh2_co2', 'Limewater CO₂'],
    ];

    const vesselTabs = Object.values(this.vessels).map(v => `
      <button class="tab-btn ${this.activeVesselId === v.id ? 'active' : ''}" data-vessel-sel="${v.id}">${v.id === 'beaker' ? 'Beaker' : v.id === 'flask' ? 'Flask' : v.name}</button>
    `).join('');

    const curV = this.activeVessel;
    const massG = this.getVesselMassG(curV);
    const histPts = curV.tempHistory.map((t, i) => {
      const x = 10 + (i / Math.max(1, curV.tempHistory.length - 1)) * 220;
      const y = 52 - Math.min(44, Math.max(0, ((t + 20) / 350) * 44));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');

    container.innerHTML = `
      <div class="tabs">
        <button class="tab-btn active" data-chem-tab="mix">Mix &amp; React</button>
        <button class="tab-btn" data-chem-tab="titration">Titration</button>
        <button class="tab-btn" data-chem-tab="spectra">Spectra</button>
        <button class="tab-btn" data-chem-tab="ref">Reference DB</button>
      </div>

      <div class="card">
        <div class="row between">
          <strong>Active Vessel &amp; 3D Sensors</strong>
          <span class="tag">${massG} g</span>
        </div>
        <div class="tabs">${vesselTabs}</div>
        <div class="row">
          <button id="chem-tool-burner" class="btn btn-sm ${this.burnerMode > 0 ? 'btn-primary' : ''}">Burner: ${['Off','Yellow','Blue'][this.burnerMode]}</button>
          <button id="chem-tool-hp" class="btn btn-sm ${this.hotPlateLevel > 0 ? 'btn-primary' : ''}">Hot Plate: ${['Off','80°C','250°C','350°C'][this.hotPlateLevel]}</button>
          <button id="chem-tool-stir" class="btn btn-sm ${this.stirrerOn ? 'btn-primary' : ''}">Stirrer: ${this.stirrerOn ? 'ON' : 'OFF'}</button>
        </div>
        <div class="row">
          <button id="chem-tool-drop" class="btn btn-sm">Pipette +1 Drop (${this.pipetteChemId})</button>
          <button id="chem-tool-litmus" class="btn btn-sm">Dip Litmus Strip</button>
          ${this.activeVesselId !== 'beaker' ? `<button id="chem-pour-beaker" class="btn btn-sm btn-primary">Pour → Beaker</button>` : ''}
        </div>
        <div class="row between" style="font-size:11px;">
          <span class="muted">Kinetics Progress: <strong>${Math.round(curV.progress)}%</strong></span>
          <span class="muted">Temp Curve (°C)</span>
        </div>
        <div style="height:6px;background:var(--surface);border:1px solid var(--border);border-radius:4px;overflow:hidden;">
          <div style="height:100%;width:${Math.round(curV.progress)}%;background:#573AFC;"></div>
        </div>
        <svg viewBox="0 0 240 58" width="100%" height="52" style="background:var(--surface);border:1px solid var(--border);border-radius:8px;">
          <polyline fill="none" stroke="#573AFC" stroke-width="2" points="${histPts}" />
        </svg>
      </div>

      <div class="card">
        <div class="row between">
          <strong>1-Click Famous Experiments</strong>
        </div>
        <div class="row">
          ${famousChips.map(([rid, lbl]) => `<button class="btn btn-sm" data-famous-rxn="${rid}">${lbl}</button>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="row between">
          <strong>Ingredients (max 4)</strong>
          <button id="chem-clear" class="btn btn-sm">Clear</button>
        </div>
        <div class="row">${quickReagents}</div>
        <input id="chem-search" class="input" placeholder="Search 118 elements & 81 compounds (e.g. Copper, Pb, H2O2)…" value="${this.searchQuery}" />
        ${searchHits.length ? `<div class="row">${searchHits.map(h => `<button class="btn btn-sm btn-primary" data-search-add="${h.id}">+ ${h.label}</button>`).join('')}</div>` : ''}
        <div class="grid-2">
          <select id="chem-add-compound" class="select" aria-label="Add Compound">
            <option value="">+ Add Compound…</option>
            ${compOpts}
          </select>
          <select id="chem-add-element" class="select" aria-label="Add Element">
            <option value="">+ Add Element (118)…</option>
            ${elOpts}
          </select>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${slotHTML || '<p class="muted">No ingredients selected.</p>'}
        </div>
        ${compatHints.length ? `<div class="row"><span class="muted">Pairs well with:</span>${compatHints.map(id => `<button class="btn btn-sm" data-search-add="${id}">+ ${id}</button>`).join('')}</div>` : ''}
        ${ions.length ? `<div class="muted"><strong>Active Ions:</strong> ${ions.join(' · ')}</div>` : ''}
        <div class="row">
          <button id="chem-act-pour" class="btn btn-sm">Pour</button>
          <button id="chem-act-stir" class="btn btn-sm">Magnetic Stir</button>
          <button id="chem-act-shake" class="btn btn-sm">Shake Beaker</button>
        </div>
      </div>

      <div class="card">
        <div class="row between">
          <strong>Conditions &amp; Live pH</strong>
          <span class="tag" style="border-color:${phColor};color:${phColor};">pH ${livePH}</span>
        </div>
        <label class="label"><span>Temperature</span><span id="chem-temp-val">${this.temperatureC} °C</span></label>
        <input id="chem-temp" type="range" min="-50" max="1500" step="5" value="${this.temperatureC}" />
        <label class="label"><span>Pressure</span><span id="chem-pres-val">${this.pressureAtm} atm</span></label>
        <input id="chem-pres" type="range" min="0.1" max="20" step="0.1" value="${this.pressureAtm}" />
        <div class="grid-2">
          <div>
            <label class="label"><span>Catalyst / Initiator</span></label>
            <select id="chem-catalyst" class="select">
              <option value="none" ${this.catalyst === 'none' ? 'selected' : ''}>None</option>
              <option value="MnO2 or KI" ${this.catalyst === 'MnO2 or KI' ? 'selected' : ''}>MnO2 / KI</option>
              <option value="MnO2" ${this.catalyst === 'MnO2' ? 'selected' : ''}>MnO2</option>
              <option value="spark" ${this.catalyst === 'spark' ? 'selected' : ''}>Ignition Spark</option>
              <option value="electricity" ${this.catalyst === 'electricity' ? 'selected' : ''}>9V Electrolysis</option>
              <option value="Fe catalyst" ${this.catalyst === 'Fe catalyst' ? 'selected' : ''}>Iron Catalyst</option>
              <option value="UV light" ${this.catalyst === 'UV light' ? 'selected' : ''}>UV Light</option>
              <option value="enzymes" ${this.catalyst === 'enzymes' ? 'selected' : ''}>Enzymes</option>
              <option value="moisture" ${this.catalyst === 'moisture' ? 'selected' : ''}>Moisture</option>
            </select>
          </div>
          <div>
            <label class="label"><span>Reaction Speed</span></label>
            <select id="chem-speed" class="select">
              <option value="0.25" ${this.speedMult === 0.25 ? 'selected' : ''}>0.25x Slow</option>
              <option value="1" ${this.speedMult === 1 ? 'selected' : ''}>1.0x Normal</option>
              <option value="2" ${this.speedMult === 2 ? 'selected' : ''}>2.0x Fast</option>
              <option value="4" ${this.speedMult === 4 ? 'selected' : ''}>4.0x Rapid</option>
            </select>
          </div>
        </div>
        <button id="chem-mix-btn" class="btn btn-primary" style="width:100%;">Mix &amp; React</button>
      </div>

      <div class="card">
        <strong>Reaction Result &amp; Analysis</strong>
        ${resultHTML}
      </div>

      <div class="card">
        <div class="row between">
          <strong>3D Molecule Viewer (${this.getSpeciesInfo(this.selectedMoleculeId).formula})</strong>
          <button id="chem-viewer-mode" class="btn btn-sm">${this.viewerMode === 'ball-stick' ? 'Space-Filling' : 'Ball & Stick'}</button>
        </div>
        <div id="chem-mol-box" class="mini-canvas-box"></div>
      </div>

      <div class="card">
        <strong>Safety Notes</strong>
        ${safetyNotes.map(n => `<p class="muted">• ${n}</p>`).join('') || '<p class="muted">No chemicals loaded.</p>'}
      </div>

      <div class="card">
        <strong>Experiment History</strong>
        ${histHTML}
      </div>
    `;

    // Wire events
    container.querySelectorAll('[data-chem-tab]').forEach(b => {
      b.onclick = () => { this.chemTab = b.dataset.chemTab; labAudio.click(); this.renderPanel(container); };
    });
    container.querySelectorAll('[data-vessel-sel]').forEach(b => {
      b.onclick = () => { this.activeVesselId = b.dataset.vesselSel; this.syncAll3DVessels(); labAudio.click(); this.renderPanel(container); };
    });
    container.querySelector('#chem-tool-burner').onclick = () => { this.handleToolAction('cycleBurner'); labAudio.click(); this.renderPanel(container); };
    container.querySelector('#chem-tool-hp').onclick = () => { this.handleToolAction('cycleHotPlate'); labAudio.click(); this.renderPanel(container); };
    container.querySelector('#chem-tool-stir').onclick = () => { this.handleToolAction('toggleStirrer'); labAudio.click(); this.renderPanel(container); };
    container.querySelector('#chem-tool-drop').onclick = () => { this.handleToolAction('dropPipette'); labAudio.click(); this.renderPanel(container); };
    container.querySelector('#chem-tool-litmus').onclick = () => { this.handleToolAction('dipLitmus'); labAudio.click(); this.renderPanel(container); };
    const pourB = container.querySelector('#chem-pour-beaker');
    if (pourB) pourB.onclick = () => { this.pourActiveIntoBeaker(); labAudio.click(); this.renderPanel(container); };
    container.querySelectorAll('[data-famous-rxn]').forEach(b => {
      b.onclick = () => {
        this.loadPreset(b.dataset.famousRxn);
        this.runExperiment(container, true);
      };
    });
    const searchInp = container.querySelector('#chem-search');
    if (searchInp) {
      searchInp.oninput = (e) => {
        this.searchQuery = e.target.value;
        this.renderPanel(container);
        const refocus = container.querySelector('#chem-search');
        if (refocus) { refocus.focus(); refocus.setSelectionRange(refocus.value.length, refocus.value.length); }
      };
    }
    container.querySelectorAll('[data-search-add]').forEach(b => {
      b.onclick = () => {
        this.addIngredient(b.dataset.searchAdd);
        this.searchQuery = '';
        this.sceneMgr?.triggerChemAction('pour');
        labAudio.click();
        this.renderPanel(container);
      };
    });
    container.querySelectorAll('[data-quick-reagent]').forEach(b => {
      b.onclick = () => { this.addIngredient(b.dataset.quickReagent, 25, 'mL'); this.sceneMgr?.triggerChemAction('pour'); labAudio.click(); this.renderPanel(container); };
    });
    container.querySelector('#chem-act-pour').onclick = () => { this.sceneMgr?.triggerChemAction('pour'); labAudio.click(); };
    container.querySelector('#chem-act-stir').onclick = () => { this.sceneMgr?.triggerChemAction('stir'); labAudio.click(); };
    container.querySelector('#chem-act-shake').onclick = () => { this.sceneMgr?.triggerChemAction('shake'); labAudio.grab(); };

    container.querySelector('#chem-add-compound').onchange = (e) => {
      if (!e.target.value) return;
      this.addIngredient(e.target.value);
      this.renderPanel(container);
    };
    container.querySelector('#chem-add-element').onchange = (e) => {
      if (!e.target.value) return;
      this.addIngredient(e.target.value, 5, 'g');
      this.renderPanel(container);
    };
    container.querySelector('#chem-clear').onclick = () => {
      this.slots = [];
      this.lastResult = null;
      this.activeVessel.gasActive = false;
      this.activeVessel.precipitateColor = null;
      this.activeVessel.reacting = false;
      this.activeVessel.progress = 0;
      this.activeVessel.liquidColor = '#3B82F6';
      this.syncAll3DVessels();
      this.renderPanel(container);
    };

    container.querySelectorAll('[data-slot-qty]').forEach(inp => {
      inp.onchange = () => {
        const idx = Number(inp.dataset.slotQty);
        this.slots[idx].qty = Math.max(0.1, parseFloat(inp.value) || 1);
      };
    });
    container.querySelectorAll('[data-slot-unit]').forEach(sel => {
      sel.onchange = () => {
        this.slots[Number(sel.dataset.slotUnit)].unit = sel.value;
      };
    });
    container.querySelectorAll('[data-slot-view]').forEach(btn => {
      btn.onclick = () => {
        this.selectedMoleculeId = btn.dataset.slotView;
        this.renderPanel(container);
      };
    });
    container.querySelectorAll('[data-slot-del]').forEach(btn => {
      btn.onclick = () => {
        this.slots.splice(Number(btn.dataset.slotDel), 1);
        this.renderPanel(container);
      };
    });

    const tSlider = container.querySelector('#chem-temp');
    tSlider.oninput = () => {
      this.temperatureC = Number(tSlider.value);
      container.querySelector('#chem-temp-val').textContent = `${this.temperatureC} °C`;
      this.sceneMgr?.setChemistryColor(this.lastResult?.ok ? this.lastResult.rxn.observations.colorAfter : '#3B82F6', this.temperatureC >= 180);
    };
    const pSlider = container.querySelector('#chem-pres');
    pSlider.oninput = () => {
      this.pressureAtm = Number(pSlider.value);
      container.querySelector('#chem-pres-val').textContent = `${this.pressureAtm} atm`;
    };
    container.querySelector('#chem-catalyst').onchange = (e) => { this.catalyst = e.target.value; };
    container.querySelector('#chem-speed').onchange = (e) => { this.speedMult = Number(e.target.value); };
    container.querySelector('#chem-mix-btn').onclick = () => this.runExperiment(container, true);

    container.querySelector('#chem-viewer-mode').onclick = () => {
      this.viewerMode = this.viewerMode === 'ball-stick' ? 'space-filling' : 'ball-stick';
      this.renderPanel(container);
    };

    const saveBtn = container.querySelector('#chem-save-btn');
    if (saveBtn && this.lastResult?.ok) {
      saveBtn.onclick = async () => {
        await storage.saveExperiment({
          title: this.lastResult.rxn.equation,
          rxnId: this.lastResult.rxn.id,
          type: this.lastResult.rxn.type,
          summary: this.lastResult.rxn.observations.summary,
          tempC: this.temperatureC,
          pressureAtm: this.pressureAtm,
          slots: this.slots,
          catalyst: this.catalyst,
        });
        saveBtn.textContent = 'Saved ✓';
        labAudio.click();
      };
    }

    const replayBtn = container.querySelector('#chem-replay-btn');
    if (replayBtn && this.lastResult?.ok) {
      replayBtn.onclick = () => {
        this.sceneMgr?.triggerReactionPulse(this.lastResult.rxn.observations.colorAfter, 1.5);
        labAudio.reaction(this.lastResult.rxn.enthalpyKJ < 0);
      };
    }

    container.querySelectorAll('[data-replay-hist]').forEach(btn => {
      btn.onclick = () => {
        const h = this.history[Number(btn.dataset.replayHist)];
        if (!h) return;
        this.slots = JSON.parse(JSON.stringify(h.slots));
        this.temperatureC = h.tempC;
        this.pressureAtm = h.pressureAtm;
        this.catalyst = h.catalyst;
        this.runExperiment(container, false);
      };
    });

    this.mountMoleculeViewer(container.querySelector('#chem-mol-box'));
  }
}
