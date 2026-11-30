import { LabPhysics } from './physics.js';
import { LabScene, ZONE_DEFS } from './scene.js';
import { LabControls } from './controls.js';
import { GravityController } from './gravity.js';
import { ChemistryLab } from './chemistry.js';
import { PeriodicExplorer } from './periodic.js';
import { ComponentAlmari } from './almari.js';
import { ScienceBook } from './book.js';
import { LabNotebook } from './notebook.js';
import { LabZones } from './zones.js';
import { LabExtras, registerFutureHooks } from './extras.js';
import { LabUI } from './ui.js';

async function loadJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url} (${res.status})`);
  return res.json();
}

async function boot() {
  const loadingEl = document.getElementById('loading-screen');
  const statusEl = document.getElementById('loading-status');

  try {
    statusEl.textContent = 'Loading scientific datasets…';
    const [elements, compounds, reactions, chemRef, chapters, equipment] = await Promise.all([
      loadJSON('./data/elements.json'),
      loadJSON('./data/compounds.json'),
      loadJSON('./data/reactions.json'),
      loadJSON('./data/chemistry_ref.json'),
      loadJSON('./data/book.json'),
      loadJSON('./data/equipment.json'),
    ]);

    statusEl.textContent = 'Starting Rapier 3D physics engine…';
    const physics = new LabPhysics();
    await physics.init();

    statusEl.textContent = 'Building 3D science laboratory…';
    const canvas = document.getElementById('lab-canvas');
    const sceneMgr = new LabScene(canvas, physics);
    sceneMgr.build(elements);

    let ui = null;

    const gravityCtrl = new GravityController(physics, sceneMgr, (ctrl) => {
      ui?.updateGravityHUD(ctrl);
      ui?.showToast(ctrl.antiGravity ? 'Anti-Gravity Enabled (Zero-G)' : `Gravity: ${ctrl.getPresetLabel()}`);
    });

    const chemLab = new ChemistryLab(
      elements, compounds, reactions, chemRef, sceneMgr,
      (entry) => {
        ui?.showToast(`Reaction: ${entry.type.toUpperCase()}`);
      },
      (reason, panelContainer) => {
        ui?.triggerBlackout(reason, () => {
          chemLab.slots = [];
          chemLab.lastResult = null;
          sceneMgr.setChemistryColor('#3B82F6', false);
          if (panelContainer && ui?.activeZone === 'chemistry') {
            chemLab.renderPanel(panelContainer);
          }
          ui?.showToast('Lab power restored & bench cleared');
        });
      }
    );

    const periodic = new PeriodicExplorer(elements, (symbol) => {
      chemLab.addIngredient(symbol, 5, 'g');
      ui.openPanel('chemistry');
    });

    const almari = new ComponentAlmari(equipment, elements, sceneMgr, (chemId) => {
      chemLab.addIngredient(chemId, 15);
      ui.openPanel('chemistry');
    });

    const book = new ScienceBook(chapters, (zoneId, preset) => {
      if (zoneId === 'gravity') {
        if (preset === 'zero' && !gravityCtrl.antiGravity) gravityCtrl.toggleAntiGravity();
        ui.openPanel('gravity');
        return;
      }
      if (zoneId === 'chemistry' && preset) {
        chemLab.loadPreset(preset);
      } else if (zoneId === 'periodic' && preset) {
        const el = elements.find(e => e.symbol === preset);
        if (el) periodic.selectElement(el.number);
      }
      const z = ZONE_DEFS.find(x => x.id === zoneId);
      if (z) controls.teleportTo(z.viewPos, { x: z.pos.x, y: 1.2, z: z.pos.z });
      ui.openZone(zoneId);
    });

    const notebook = new LabNotebook((savedExp) => {
      if (savedExp.slots) chemLab.slots = JSON.parse(JSON.stringify(savedExp.slots));
      if (savedExp.tempC !== undefined) chemLab.temperatureC = savedExp.tempC;
      if (savedExp.pressureAtm !== undefined) chemLab.pressureAtm = savedExp.pressureAtm;
      if (savedExp.catalyst !== undefined) chemLab.catalyst = savedExp.catalyst;
      ui.openPanel('chemistry');
      chemLab.runExperiment(document.getElementById('panel-body'), false);
    });

    const zones = new LabZones({
      sceneMgr, physics, gravityCtrl, elements, compounds, reactions, chemRef, chapters,
    });

    const controls = new LabControls(sceneMgr.camera, canvas, sceneMgr, physics, {
      isUIOpen: () => ui?.isOpen() ?? false,
      onEscape: () => ui?.closeAll(),
      onOpenZone: (zoneId) => ui?.openZone(zoneId),
      onSelectElement: (num) => {
        periodic.selectElement(num);
        const el = elements.find(x => x.number === num);
        if (el) ui?.showToast(`Explored ${el.name} (${el.symbol})`);
        ui?.openModal('periodic');
      },
      onToggleGravity: () => gravityCtrl.toggleAntiGravity(),
      onToggleMinimap: () => ui?.toggleMinimap(),
      onToggleTablet: () => ui?.toggleTablet(),
      onToolAction: (action) => {
        const msg = chemLab.handleToolAction(action);
        if (msg) ui?.showToast(msg);
        ui?.refreshLiveMonitor();
        if (ui?.activeZone === 'chemistry') {
          chemLab.renderPanel(document.getElementById('panel-body'));
        }
      },
      onPourBottle: (chemId, bottleMesh) => {
        chemLab.addIngredient(chemId, 25, 'mL');
        sceneMgr.triggerChemAction('pour');
        const res = chemLab.evaluateReaction();
        if (res.ok) {
          chemLab.lastResult = res;
          sceneMgr.setChemistryColor(res.rxn.observations.colorAfter, chemLab.temperatureC >= 180);
          sceneMgr.triggerParticleBurst(res.rxn.observations.colorAfter || '#573AFC', { x: 0, y: 1.4, z: 0.5 });
          ui?.showToast(`Poured ${chemId} → ${res.rxn.type.toUpperCase()}!`);
        } else if (res.blast) {
          chemLab.lastResult = res;
          ui?.triggerBlackout(res.reason, () => {
            chemLab.slots = [];
            chemLab.lastResult = null;
            sceneMgr.setChemistryColor('#3B82F6', false);
          });
        } else {
          ui?.showToast(`Poured ${chemId} into beaker`);
        }
        if (bottleMesh) {
          bottleMesh.rotation.z = 0.6;
          setTimeout(() => { bottleMesh.rotation.z = 0; }, 350);
        }
      },
      onModeChange: (m) => ui?.updateModeHUD(m),
      onFirstAction: () => ui?.fadeHintBar(),
    });

    const extras = new LabExtras({ sceneMgr, physics, chemLab, controls });
    registerFutureHooks(sceneMgr);

    ui = new LabUI({
      sceneMgr, controls, gravityCtrl, chemLab, periodic, almari, book, notebook, zones, extras,
    });
    ui.updateGravityHUD(gravityCtrl);
    ui.updateModeHUD(controls.mode);
    chemLab.syncAll3DVessels();
    ui.startTour(false);

    window.addEventListener('resize', () => sceneMgr.resize());

    // Render loop targeting 60fps
    let lastTime = performance.now();
    let simTimer = 0;

    function animate(now) {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const holdPos = physics.grabbedItem ? controls.getHoldPosition() : null;
      physics.step(dt, holdPos);
      controls.update(dt);

      const localPhysG = Math.abs(physics.effectiveGravityAt(-7.5, -2.5));
      sceneMgr.animate(now * 0.001, physics.timeScale, localPhysG);
      chemLab.stepKinetics(dt, () => ui?.refreshLiveMonitor());
      ui.renderMinimap(controls.playerPos, controls.yaw);

      simTimer += dt;
      if (simTimer >= 0.032) {
        zones.stepWorker(simTimer * physics.timeScale);
        simTimer = 0;
      }

      sceneMgr.render();
    }

    loadingEl.classList.add('hidden');
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    requestAnimationFrame(animate);
  } catch (err) {
    console.error('Boot error:', err);
    statusEl.textContent = `Startup error: ${err.message}`;
  }
}

boot();
