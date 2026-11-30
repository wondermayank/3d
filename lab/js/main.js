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
    const [elements, compounds, reactions, chapters, equipment] = await Promise.all([
      loadJSON('./data/elements.json'),
      loadJSON('./data/compounds.json'),
      loadJSON('./data/reactions.json'),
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
    });

    const chemLab = new ChemistryLab(elements, compounds, reactions, sceneMgr, () => {
      // Optional hook when reaction logs
    });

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
      sceneMgr, physics, gravityCtrl, elements, compounds, reactions, chapters,
    });

    const controls = new LabControls(sceneMgr.camera, canvas, sceneMgr, physics, {
      isUIOpen: () => ui?.isOpen() ?? false,
      onEscape: () => ui?.closeAll(),
      onOpenZone: (zoneId) => ui?.openZone(zoneId),
      onSelectElement: (num) => {
        periodic.selectElement(num);
        ui?.openModal('periodic');
      },
      onToggleGravity: () => gravityCtrl.toggleAntiGravity(),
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
