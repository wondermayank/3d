import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import gsap from 'gsap';

function makeFlatTextTexture(text, bg, fg, w = 512, h = 128, font = '600 34px Inter, sans-serif', border = null) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
  }
  ctx.fillStyle = fg;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTileTexture(baseHex, lineHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 256, 256);
  ctx.beginPath();
  ctx.moveTo(128, 0); ctx.lineTo(128, 256);
  ctx.moveTo(0, 128); ctx.lineTo(256, 128);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const ZONE_DEFS = [
  { id: 'chemistry', label: 'Chemistry Table', pos: { x: 0, z: 0.5 }, viewPos: { x: 0, z: 3.1 } },
  { id: 'periodic', label: 'Periodic Table Wall', pos: { x: 0, z: -8.2 }, viewPos: { x: 0, z: -7.2 } },
  { id: 'physics', label: 'Physics Zone', pos: { x: -7.5, z: -2.5 }, viewPos: { x: -5.0, z: -1.8 } },
  { id: 'almari', label: 'Component Almari', pos: { x: -10.5, z: 3.2 }, viewPos: { x: -7.6, z: 3.2 } },
  { id: 'book', label: 'Science Encyclopedia', pos: { x: -4.5, z: 4.8 }, viewPos: { x: -4.5, z: 2.6 } },
  { id: 'simulation', label: 'Simulation Chamber', pos: { x: 7.5, z: -5.2 }, viewPos: { x: 5.0, z: -4.5 } },
  { id: 'reaction', label: 'Reaction Observation Chamber', pos: { x: 7.5, z: 0.2 }, viewPos: { x: 5.0, z: 0.2 } },
  { id: 'biology', label: 'Biology Corner', pos: { x: 7.5, z: 5.2 }, viewPos: { x: 5.2, z: 4.5 } },
  { id: 'ai', label: 'AI Research Computer', pos: { x: 2.8, z: 5.5 }, viewPos: { x: 2.8, z: 3.2 } },
  { id: 'space', label: 'Space & Astronomy Zone', pos: { x: 0, z: -5.2 }, viewPos: { x: 0, z: -2.6 } },
];

export class LabScene {
  constructor(canvas, physics) {
    this.canvas = canvas;
    this.physics = physics;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 100);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.setQuality('medium');

    this.interactables = [];
    this.stationGroups = new Map();
    this.stationDefaultPos = new Map();
    this.archMeshes = [];
    this.xrayOn = false;
    this.antiG = false;

    // Animated sub-objects
    this.droplets = [];
    this.burnerFlame = null;
    this.pendulumPivot = null;
    this.circuitBulb = null;
    this.simParticles = null;
    this.reactionMesh = null;
    this.shockwaveRing = null;
    this.heatTiles = [];
    this.dnaGroup = null;
    this.planets = [];
    this.blackHoleGroup = null;
    this.bookCover = null;
    this.almariDoors = [];
    this.almariDrawers = [];
    this.chemLiquidMesh = null;
    this.chemBeakerMesh = null;
    this.chemStirBar = null;
    this.stirrerActive = false;
    this.vesselVisuals = new Map();
    this.scaleCanvas = null;
    this.scaleTex = null;
    this.sensorCanvas = null;
    this.sensorTex = null;
    this.hotPlateTop = null;
    this.litmusStrip = null;
    this.chemBurstGroup = null;
    this.chemBubbles = [];
    this.texLoader = new THREE.TextureLoader();
    this.objLoader = new OBJLoader();
    this.gltfLoader = new GLTFLoader();

    this.roomRefs = {};
  }

  setQuality(level) {
    const dpr = window.devicePixelRatio || 1;
    if (level === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.0));
      this.renderer.shadowMap.enabled = false;
    } else if (level === 'high') {
      this.renderer.setPixelRatio(Math.min(dpr, 2.0));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.BasicShadowMap;
    }
  }

  setTheme(theme) {
    const isDark = theme === 'dark';
    this.scene.background = new THREE.Color(isDark ? '#111318' : '#E9ECF2');
    if (this.roomRefs.floor) {
      this.roomRefs.floor.material.map = makeTileTexture(
        isDark ? '#1B1F28' : '#EAECEF',
        isDark ? '#2A303D' : '#D5DAE2'
      );
      this.roomRefs.floor.material.needsUpdate = true;
    }
    if (this.roomRefs.walls) {
      for (const w of this.roomRefs.walls) {
        w.material.color.set(isDark ? '#181B22' : '#F8F9FB');
      }
    }
    if (this.roomRefs.ceiling) {
      this.roomRefs.ceiling.material.color.set(isDark ? '#14171D' : '#FFFFFF');
    }
    if (this.roomRefs.windowSky) {
      for (const s of this.roomRefs.windowSky) {
        s.material.color.set(isDark ? '#1E293B' : '#DBEAFE');
      }
    }
  }

  build(elementsData) {
    this.setupLights();
    this.buildArchitecture();
    this.buildPeriodicWall(elementsData);
    this.buildChemistryTable();
    this.buildPhysicsZone();
    this.buildAlmari();
    this.buildBookDesk();
    this.buildSimulationChamber();
    this.buildReactionChamber();
    this.buildBiologyCorner();
    this.buildAIComputer();
    this.buildSpaceZone();
    this.setTheme('light');
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight('#FFFFFF', '#CBD5E1', 1.15);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight('#FFFFFF', 1.05);
    dir.position.set(6, 10, 6);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -13;
    dir.shadow.camera.right = 13;
    dir.shadow.camera.top = 10;
    dir.shadow.camera.bottom = -10;
    this.scene.add(dir);

    const fill = new THREE.DirectionalLight('#E2E8F0', 0.45);
    fill.position.set(-7, 6, -5);
    this.scene.add(fill);
  }

  mat(color, roughness = 0.7, metalness = 0.05, opts = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...opts });
  }

  tagInteractable(obj, data) {
    obj.userData = { ...obj.userData, ...data };
    this.interactables.push(obj);
  }

  registerStation(id, group) {
    this.stationGroups.set(id, group);
    this.stationDefaultPos.set(id, { x: group.position.x, y: group.position.y, z: group.position.z });
    this.scene.add(group);
  }

  buildArchitecture() {
    // Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 18),
      new THREE.MeshStandardMaterial({ map: makeTileTexture('#EAECEF', '#D5DAE2'), roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.roomRefs.floor = floor;

    // Ceiling
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), this.mat('#FFFFFF', 0.9, 0));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 5.5;
    this.scene.add(ceiling);
    this.roomRefs.ceiling = ceiling;

    // Flat ceiling light bars
    for (const lx of [-6, 0, 6]) {
      for (const lz of [-4.5, 3.5]) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.08, 0.7),
          new THREE.MeshBasicMaterial({ color: '#FFFFFF' })
        );
        panel.position.set(lx, 5.45, lz);
        this.scene.add(panel);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.06, 0.82), this.mat('#CBD5E1'));
        frame.position.set(lx, 5.47, lz);
        this.scene.add(frame);
      }
    }

    // 4 Walls
    const wallMat = () => this.mat('#F8F9FB', 0.85, 0);
    const north = new THREE.Mesh(new THREE.BoxGeometry(24, 5.5, 0.25), wallMat());
    north.position.set(0, 2.75, -9);
    const south = new THREE.Mesh(new THREE.BoxGeometry(24, 5.5, 0.25), wallMat());
    south.position.set(0, 2.75, 9);
    const west = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.5, 18), wallMat());
    west.position.set(-12, 2.75, 0);
    const east = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.5, 18), wallMat());
    east.position.set(12, 2.75, 0);

    for (const w of [north, south, west, east]) {
      w.receiveShadow = true;
      this.scene.add(w);
      this.archMeshes.push(w);
    }
    this.roomRefs.walls = [north, south, west, east];

    // Baseboard trim
    const trimMat = this.mat('#573AFC', 0.5, 0.1);
    const trimN = new THREE.Mesh(new THREE.BoxGeometry(24, 0.12, 0.28), trimMat);
    trimN.position.set(0, 0.06, -8.98);
    const trimS = new THREE.Mesh(new THREE.BoxGeometry(24, 0.12, 0.28), trimMat);
    trimS.position.set(0, 0.06, 8.98);
    this.scene.add(trimN, trimS);

    // Flat-color windows on West & East walls
    this.roomRefs.windowSky = [];
    for (const [wx, rotY, wz] of [[-11.84, Math.PI / 2, -5.0], [11.84, -Math.PI / 2, -2.5]]) {
      const sky = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 2.0),
        new THREE.MeshBasicMaterial({ color: '#DBEAFE' })
      );
      sky.position.set(wx, 2.8, wz);
      sky.rotation.y = rotY;
      this.scene.add(sky);
      this.roomRefs.windowSky.push(sky);

      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.05, 0.06), this.mat('#94A3B8'));
      mullion.position.set(wx, 2.8, wz);
      this.scene.add(mullion);
    }

    // Lab Sink + Faucet (South-West corner)
    const sinkGroup = new THREE.Group();
    sinkGroup.position.set(-9.5, 0, -7.8);
    const sinkCab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.9), this.mat('#E2E8F0'));
    sinkCab.position.y = 0.45;
    const basin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.6), this.mat('#94A3B8', 0.3, 0.6));
    basin.position.set(0, 0.92, 0);
    const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 10), this.mat('#64748B', 0.2, 0.8));
    faucet.position.set(0, 1.12, -0.25);
    sinkGroup.add(sinkCab, basin, faucet);
    this.scene.add(sinkGroup);
    this.physics.addStaticBox(-9.5, 0.45, -7.8, 0.9, 0.45, 0.45);

    // Fume Hood (North-West wall)
    const hood = new THREE.Group();
    hood.position.set(-10.8, 0, -6.2);
    const hoodBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.95, 2.2), this.mat('#CBD5E1'));
    hoodBase.position.y = 0.475;
    const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.8, 2.2), this.mat('#E2E8F0'));
    hoodTop.position.y = 1.85;
    const hoodSash = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 1.1, 1.9),
      new THREE.MeshBasicMaterial({ color: '#93C5FD', transparent: true, opacity: 0.35 })
    );
    hoodSash.position.set(0.64, 1.5, 0);
    const hoodSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.32),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('FUME HOOD · EXHAUST ON', '#573AFC', '#FFFFFF', 512, 110) })
    );
    hoodSign.position.set(0.66, 2.55, 0);
    hoodSign.rotation.y = Math.PI / 2;
    hood.add(hoodBase, hoodTop, hoodSash, hoodSign);
    this.scene.add(hood);
    this.physics.addStaticBox(-10.8, 1.35, -6.2, 0.65, 1.35, 1.1);

    // Whiteboard + Safety Signs on South Wall
    const wb = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.9),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('PV = nRT  |  F = ma  |  E = mc²', '#FFFFFF', '#111827', 1024, 420, '700 42px Inter, sans-serif', '#573AFC') })
    );
    wb.position.set(-2.5, 2.6, 8.85);
    wb.rotation.y = Math.PI;
    this.scene.add(wb);

    const safetySign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 0.65),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('SAFETY FIRST · GOGGLES REQUIRED', '#FEF3C7', '#B45309', 512, 160, '700 24px Inter, sans-serif', '#B45309') })
    );
    safetySign.position.set(1.6, 2.8, 8.85);
    safetySign.rotation.y = Math.PI;
    this.scene.add(safetySign);

    // Wall Shelves
    for (const sy of [1.7, 2.4]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.07, 0.45), this.mat('#CBD5E1'));
      shelf.position.set(4.5, sy, 8.65);
      this.scene.add(shelf);
    }
  }

  buildPeriodicWall(elements) {
    const group = new THREE.Group();
    group.position.set(0, 0, -8.75);

    const board = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.1, 0.12), this.mat('#1E293B'));
    board.position.set(0, 2.6, 0);
    group.add(board);

    const header = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 0.42),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('PERIODIC TABLE OF ELEMENTS (118)', '#1E293B', '#FFFFFF', 768, 90, '700 28px Inter, sans-serif') })
    );
    header.position.set(0, 4.42, 0.08);
    group.add(header);

    const tileGeo = new THREE.BoxGeometry(0.45, 0.36, 0.06);
    for (const el of elements) {
      let col = el.group - 1;
      let row = el.period - 1;
      // Place lanthanides (57-71) and actinides (89-103) neatly below main grid
      if (el.number >= 57 && el.number <= 71) {
        row = 7.4;
        col = 2 + (el.number - 57);
      } else if (el.number >= 89 && el.number <= 103) {
        row = 8.4;
        col = 2 + (el.number - 89);
      }

      const tx = -4.25 + col * 0.5;
      const ty = 4.05 - row * 0.4;
      const tex = makeFlatTextTexture(`${el.symbol}`, el.color, '#FFFFFF', 96, 80, '700 34px Inter, sans-serif');
      const tile = new THREE.Mesh(tileGeo, new THREE.MeshBasicMaterial({ map: tex }));
      tile.position.set(tx, ty, 0.08);
      this.tagInteractable(tile, {
        elementNumber: el.number,
        label: `Element ${el.number}: ${el.name} (${el.symbol}) · Click / E`,
      });
      group.add(tile);
    }

    this.tagInteractable(board, { zoneId: 'periodic', label: 'Press E · Open Periodic Table (118 Elements)' });
    this.registerStation('periodic', group);
  }

  buildChemistryTable() {
    const group = new THREE.Group();
    group.position.set(0, 0, 0.5);

    // Main Lab Island Bench
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 1.8), this.mat('#CBD5E1'));
    base.position.y = 0.45;
    base.castShadow = true;
    base.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.1, 2.0), this.mat('#1E293B', 0.4, 0.1));
    top.position.y = 0.95;
    top.receiveShadow = true;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.34),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('CHEMISTRY EXPERIMENT TABLE', '#573AFC', '#FFFFFF', 512, 90, '700 24px Inter, sans-serif') })
    );
    sign.position.set(0, 0.55, 0.92);
    group.add(base, top, sign);
    this.tagInteractable(top, { zoneId: 'chemistry', label: 'Press E · Open Chemistry Mixing Panel' });
    this.tagInteractable(base, { zoneId: 'chemistry', label: 'Press E · Open Chemistry Mixing Panel' });

    this.physics.addStaticBox(0, 0.5, 0.5, 2.0, 0.5, 1.0, 'chemistry');

    // Grabbable Glassware & Instruments on top of the bench (world coordinates for physics)
    const addGlass = (geo, color, wx, wy, wz, shape, halfExtents, radius, label, opts = {}) => {
      const m = new THREE.Mesh(geo, this.mat(color, 0.25, 0.1, { transparent: true, opacity: 0.78 }));
      m.position.set(wx, wy, wz);
      m.castShadow = true;
      this.scene.add(m);
      this.tagInteractable(m, { grabbable: true, zoneId: 'chemistry', label });
      this.physics.addDynamicObject(m, { shape, halfExtents, radius, mass: 0.25, tableZone: 'chemistry', ...opts });
      return m;
    };

    // Helper to attach liquid volume, bottom precipitate crystal layer & continuous rising bubbles to any vessel
    const attachVesselInternals = (vesselId, parentMesh, rTop, rBot, hMax, baseY) => {
      const liquid = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, hMax, 14),
        new THREE.MeshBasicMaterial({ color: '#3B82F6', transparent: true, opacity: 0.85 })
      );
      liquid.position.y = baseY;
      const precip = new THREE.Mesh(
        new THREE.CylinderGeometry(rBot * 0.94, rBot * 0.92, 0.035, 14),
        new THREE.MeshBasicMaterial({ color: '#FACC15' })
      );
      precip.position.y = baseY - hMax * 0.5 + 0.018;
      precip.visible = false;
      const bubbles = [];
      for (let b = 0; b < 8; b++) {
        const bMesh = new THREE.Mesh(
          new THREE.SphereGeometry(Math.min(0.014, rBot * 0.14), 6, 6),
          new THREE.MeshBasicMaterial({ color: '#FFFFFF' })
        );
        bMesh.visible = false;
        bMesh.userData.phase = Math.random();
        bMesh.userData.rx = (Math.random() - 0.5) * rBot * 1.1;
        bMesh.userData.rz = (Math.random() - 0.5) * rBot * 1.1;
        parentMesh.add(bMesh);
        bubbles.push(bMesh);
      }
      parentMesh.add(liquid, precip);
      this.vesselVisuals.set(vesselId, {
        mesh: parentMesh, liquidMesh: liquid, precipMesh: precip, bubbles,
        baseY, hMax, gasActive: false, steamActive: false,
      });
      return liquid;
    };

    // Main Reaction Beaker (with dynamic liquid, precipitate, bubbles & magnetic stir bar inside)
    const mainBeaker = addGlass(
      new THREE.CylinderGeometry(0.16, 0.15, 0.34, 18), '#CBD5E1',
      0, 1.22, 0.5, 'cylinder', { x: 0.16, y: 0.17, z: 0.16 }, 0.16,
      'Reaction Beaker · E mix / F grab'
    );
    this.chemBeakerMesh = mainBeaker;
    this.chemLiquidMesh = attachVesselInternals('beaker', mainBeaker, 0.135, 0.13, 0.24, -0.03);
    this.chemStirBar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.015, 0.06, 4, 8),
      new THREE.MeshBasicMaterial({ color: '#FFFFFF' })
    );
    this.chemStirBar.rotation.z = Math.PI / 2;
    this.chemStirBar.position.y = -0.14;
    mainBeaker.add(this.chemStirBar);

    // Magnetic Stirrer Plate under Main Beaker (clickable E to toggle spinning!)
    const stirPlateTex = this.texLoader.load('./assets/images/Plate.png');
    stirPlateTex.colorSpace = THREE.SRGBColorSpace;
    const stirPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.24, 0.05, 18),
      [this.mat('#334155'), new THREE.MeshBasicMaterial({ map: stirPlateTex }), this.mat('#334155')]
    );
    stirPlate.position.set(0, 1.025, 0);
    this.tagInteractable(stirPlate, { zoneId: 'chemistry', toolAction: 'toggleStirrer', label: 'Magnetic Stirrer · E toggle spin' });
    group.add(stirPlate);

    // Labeled Reagent Bottles along the back of the Chemistry Table (grabbable F & pourable E)
    const labelSpecs = [
      ['HCl', './assets/labels/HCl.png', '#E2E8F0'],
      ['NaOH', './assets/labels/NaOH.png', '#CBD5E1'],
      ['H2SO4', './assets/labels/H2SO4.png', '#94A3B8'],
      ['HNO3', './assets/labels/HNO3.png', '#F1F5F9'],
      ['KOH', './assets/labels/KOH.png', '#CBD5E1'],
      ['NH3', './assets/labels/NH3.png', '#93C5FD'],
      ['CH3COOH', './assets/labels/CH3CO2H.png', '#F8FAFC'],
    ];
    labelSpecs.forEach(([chemId, url, col], idx) => {
      const tex = this.texLoader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      const btl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 0.22, 14),
        [new THREE.MeshBasicMaterial({ map: tex }), this.mat(col), this.mat(col)]
      );
      btl.position.set(-1.35 + idx * 0.44, 1.11, -0.18);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 10), this.mat('#573AFC'));
      cap.position.y = 0.13;
      btl.add(cap);
      this.scene.add(btl);
      this.tagInteractable(btl, {
        grabbable: true,
        chemId,
        zoneId: 'chemistry',
        label: `Reagent ${chemId} · F grab & pour into beaker`,
      });
      this.physics.addDynamicObject(btl, {
        shape: 'cylinder',
        halfExtents: { x: 0.065, y: 0.11, z: 0.065 },
        radius: 0.065,
        mass: 0.22,
        tableZone: 'chemistry',
      });
    });

    // Erlenmeyer Flask (active independent vessel)
    const flaskMesh = addGlass(
      new THREE.CylinderGeometry(0.06, 0.16, 0.34, 16), '#93C5FD',
      -0.85, 1.22, 0.35, 'cylinder', { x: 0.14, y: 0.17, z: 0.14 }, 0.15,
      'Erlenmeyer Flask · E mix / F grab'
    );
    attachVesselInternals('flask', flaskMesh, 0.09, 0.13, 0.2, -0.04);

    // Measuring Cylinder + Dropper Pipette (clickable E to add 1 drop!)
    addGlass(
      new THREE.CylinderGeometry(0.06, 0.06, 0.42, 14), '#E2E8F0',
      0.85, 1.26, 0.35, 'cylinder', { x: 0.06, y: 0.21, z: 0.06 }, 0.06,
      'Measuring Cylinder · F grab'
    );
    const pipetteMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.006, 0.26, 8), this.mat('#60A5FA'));
    pipetteMesh.position.set(0.26, 1.15, 0.32);
    pipetteMesh.rotation.z = Math.PI / 2.2;
    this.tagInteractable(pipetteMesh, { zoneId: 'chemistry', toolAction: 'dropPipette', label: 'Pipette · E add 1 drop (0.05 mL)' });
    group.add(pipetteMesh);

    // Test Tube Rack (static visual) + 3 Active Independent Test Tubes
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.16), this.mat('#94A3B8'));
    rack.position.set(-1.35, 1.04, 0.65);
    group.add(rack);
    for (let i = 0; i < 3; i++) {
      const tubeMesh = addGlass(
        new THREE.CylinderGeometry(0.032, 0.032, 0.28, 10), ['#0EA5E9', '#7E22CE', '#10B981'][i],
        -1.5 + i * 0.15, 1.18, 0.65, 'cylinder', { x: 0.035, y: 0.14, z: 0.035 }, 0.035,
        `Test Tube ${i + 1} · E mix / F grab`
      );
      attachVesselInternals(`tube${i + 1}`, tubeMesh, 0.025, 0.025, 0.18, -0.03);
    }

    // Interactive Bunsen Burner (clickable E to cycle Off -> Yellow -> Blue!)
    const burner = new THREE.Group();
    burner.position.set(1.35, 1.0, 0.65);
    const bBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 14), this.mat('#475569', 0.4, 0.6));
    const bTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.24, 12), this.mat('#64748B', 0.3, 0.7));
    bTube.position.y = 0.13;
    this.burnerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.04, 0.14, 12),
      new THREE.MeshBasicMaterial({ color: '#3B82F6' })
    );
    this.burnerFlame.position.y = 0.32;
    this.burnerFlame.visible = false;
    burner.add(bBase, bTube, this.burnerFlame);
    this.tagInteractable(bBase, { zoneId: 'chemistry', toolAction: 'cycleBurner', label: 'Bunsen Burner · E cycle flame' });
    this.tagInteractable(bTube, { zoneId: 'chemistry', toolAction: 'cycleBurner', label: 'Bunsen Burner · E cycle flame' });
    group.add(burner);

    // Interactive Hot Plate (clickable E to cycle heat)
    const hotPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.36), this.mat('#334155'));
    hotPlate.position.set(0.45, 1.04, 0.78);
    this.hotPlateTop = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.015, 16), new THREE.MeshBasicMaterial({ color: '#475569' }));
    this.hotPlateTop.position.set(0.45, 1.08, 0.78);
    this.tagInteractable(hotPlate, { zoneId: 'chemistry', toolAction: 'cycleHotPlate', label: 'Hot Plate · E cycle heat' });
    this.tagInteractable(this.hotPlateTop, { zoneId: 'chemistry', toolAction: 'cycleHotPlate', label: 'Hot Plate · E cycle heat' });
    group.add(hotPlate, this.hotPlateTop);

    // 3D Digital Mass Balance (Scale) with live LCD display
    const scaleBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.36), this.mat('#E2E8F0'));
    scaleBase.position.set(-1.55, 1.03, 0.05);
    const scalePad = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 16), this.mat('#94A3B8', 0.3, 0.7));
    scalePad.position.set(-1.55, 1.07, 0.05);
    this.scaleCanvas = document.createElement('canvas');
    this.scaleCanvas.width = 256; this.scaleCanvas.height = 64;
    this.scaleTex = new THREE.CanvasTexture(this.scaleCanvas);
    this.scaleTex.colorSpace = THREE.SRGBColorSpace;
    const scaleScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.06), new THREE.MeshBasicMaterial({ map: this.scaleTex }));
    scaleScreen.position.set(-1.55, 1.04, 0.235);
    group.add(scaleBase, scalePad, scaleScreen);
    this.updateScaleLCD(52.0);

    // 3D Live pH & Temperature Sensor Stand + Litmus Strip
    const sensorBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.1), this.mat('#1E293B'));
    sensorBox.position.set(0.52, 1.1, -0.35);
    this.sensorCanvas = document.createElement('canvas');
    this.sensorCanvas.width = 256; this.sensorCanvas.height = 128;
    this.sensorTex = new THREE.CanvasTexture(this.sensorCanvas);
    this.sensorTex.colorSpace = THREE.SRGBColorSpace;
    const sensorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.15), new THREE.MeshBasicMaterial({ map: this.sensorTex }));
    sensorFace.position.set(0.52, 1.11, -0.295);
    this.litmusStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.008), new THREE.MeshBasicMaterial({ color: '#10B981' }));
    this.litmusStrip.position.set(-0.26, 1.14, 0.32);
    this.tagInteractable(this.litmusStrip, { zoneId: 'chemistry', toolAction: 'dipLitmus', label: 'pH Litmus Strip · E dip test' });
    group.add(sensorBox, sensorFace, this.litmusStrip);
    this.updateSensorLCD(7.0, 25.0);

    // Floating Liquid Droplets (visible & active in Zero-G!)
    for (let i = 0; i < 5; i++) {
      const drop = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 12, 12),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#3B82F6' : '#573AFC' })
      );
      drop.position.set(-0.3 + i * 0.15, 1.35 + (i % 2) * 0.15, 0.55);
      drop.visible = false;
      this.scene.add(drop);
      this.tagInteractable(drop, { grabbable: true, label: 'Zero-G Liquid Droplet · F grab' });
      const rec = this.physics.addDynamicObject(drop, {
        shape: 'sphere', radius: 0.055, mass: 0.08, isDroplet: true, tableZone: 'chemistry'
      });
      rec.body.setEnabled(false);
      this.droplets.push({ mesh: drop, rec });
    }

    this.registerStation('chemistry', group);
  }

  buildPhysicsZone() {
    const group = new THREE.Group();
    group.position.set(-7.5, 0, -2.5);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 1.6), this.mat('#E2E8F0'));
    bench.position.y = 0.45;
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 1.8), this.mat('#334155'));
    top.position.y = 0.95;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.34),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('PHYSICS & MECHANICS ZONE', '#573AFC', '#FFFFFF', 512, 90, '700 22px Inter, sans-serif') })
    );
    sign.position.set(0, 0.55, 0.82);
    group.add(bench, top, sign);
    this.tagInteractable(top, { zoneId: 'physics', label: 'Press E · Open Physics Lab' });
    this.physics.addStaticBox(-7.5, 0.5, -2.5, 1.8, 0.5, 0.9, 'physics');

    // Pendulum Rig
    const frameL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), this.mat('#64748B'));
    frameL.position.set(-1.1, 1.55, -0.3);
    const frameBar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.04), this.mat('#64748B'));
    frameBar.position.set(-0.85, 2.08, -0.3);
    this.pendulumPivot = new THREE.Group();
    this.pendulumPivot.position.set(-0.65, 2.06, -0.3);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.72, 6), this.mat('#94A3B8'));
    cord.position.y = -0.36;
    const bob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 14), this.mat('#F59E0B', 0.3, 0.7));
    bob.position.y = -0.74;
    this.pendulumPivot.add(cord, bob);
    group.add(frameL, frameBar, this.pendulumPivot);

    // Simple DC Circuit (Battery + Resistor + Indicator Bulb)
    const bat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.12), this.mat('#1E293B'));
    bat.position.set(0.2, 1.12, 0.2);
    const res = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 10), this.mat('#D97706'));
    res.rotation.z = Math.PI / 2;
    res.position.set(0.55, 1.06, 0.2);
    this.circuitBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 14, 14),
      new THREE.MeshBasicMaterial({ color: '#FACC15' })
    );
    this.circuitBulb.position.set(0.95, 1.12, 0.2);
    group.add(bat, res, this.circuitBulb);

    // Optics Prism + Real Huygens Double-Slit Plate (.obj from Maroon)
    const prism = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.22, 3),
      this.mat('#93C5FD', 0.1, 0.1, { transparent: true, opacity: 0.75 })
    );
    prism.position.set(1.3, 1.11, -0.3);
    group.add(prism);

    this.objLoader.load('./assets/models/double_slit_plate.obj', (obj) => {
      obj.scale.setScalar(0.08);
      obj.position.set(0.65, 1.14, -0.45);
      obj.traverse(ch => { if (ch.isMesh) ch.material = this.mat('#334155'); });
      group.add(obj);
    }, undefined, () => {});

    // Grabbable Magnet + Iron Cubes + Pendulum Ball (world coords)
    const magnet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.12), this.mat('#EF4444'));
    magnet.position.set(-7.6, 1.12, -2.1);
    this.scene.add(magnet);
    this.tagInteractable(magnet, { grabbable: true, zoneId: 'physics', label: 'Bar Magnet (Attracts Iron) · F grab' });
    this.physics.addDynamicObject(magnet, {
      shape: 'box', halfExtents: { x: 0.14, y: 0.045, z: 0.06 }, mass: 0.35, isMagnet: true, tableZone: 'physics'
    });

    for (let i = 0; i < 2; i++) {
      const iron = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), this.mat('#64748B', 0.3, 0.8));
      iron.position.set(-7.0 + i * 0.35, 1.12, -2.35);
      this.scene.add(iron);
      this.tagInteractable(iron, { grabbable: true, zoneId: 'physics', label: 'Magnetic Iron Cube · F grab' });
      this.physics.addDynamicObject(iron, {
        shape: 'box', halfExtents: { x: 0.07, y: 0.07, z: 0.07 }, mass: 0.4, magnetic: true, tableZone: 'physics'
      });
    }

    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), this.mat('#573AFC'));
    ball.position.set(-8.1, 1.15, -2.0);
    this.scene.add(ball);
    this.tagInteractable(ball, { grabbable: true, zoneId: 'physics', label: 'Gravity Test Sphere · F grab' });
    this.physics.addDynamicObject(ball, { shape: 'sphere', radius: 0.12, mass: 0.5, restitution: 0.75, tableZone: 'physics' });

    this.registerStation('physics', group);
  }

  buildAlmari() {
    const group = new THREE.Group();
    group.position.set(-11.1, 0, 3.2);

    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.1, 3.0), this.mat('#E2E8F0'));
    cabinet.position.y = 1.55;
    group.add(cabinet);
    this.physics.addStaticBox(-11.1, 1.55, 3.2, 0.55, 1.55, 1.5, 'almari');

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.36),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('COMPONENT ALMARI (INVENTORY)', '#573AFC', '#FFFFFF', 512, 90, '700 22px Inter, sans-serif') })
    );
    sign.position.set(0.57, 2.85, 0);
    sign.rotation.y = Math.PI / 2;
    group.add(sign);

    // 2 Upper Animated Doors
    for (let i = 0; i < 2; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(0.56, 2.0, i === 0 ? -1.4 : 1.4);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 1.35), this.mat('#CBD5E1'));
      door.position.z = i === 0 ? 0.68 : -0.68;
      pivot.add(door);
      this.tagInteractable(door, { zoneId: 'almari', label: 'Press E / I · Open Component Almari' });
      group.add(pivot);
      this.almariDoors.push({ pivot, side: i === 0 ? -1 : 1, open: false });
    }

    // 4 Lower Animated Drawers
    for (let i = 0; i < 4; i++) {
      const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.32, 1.35), this.mat('#CBD5E1'));
      drawer.position.set(0.18, 0.35 + (i % 2) * 0.42, i < 2 ? -0.72 : 0.72);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.3), this.mat('#573AFC'));
      handle.position.set(0.45, 0, 0);
      drawer.add(handle);
      this.tagInteractable(drawer, { zoneId: 'almari', label: 'Press E / I · Open Component Almari' });
      group.add(drawer);
      this.almariDrawers.push(drawer);
    }

    this.tagInteractable(cabinet, { zoneId: 'almari', label: 'Press E / I · Open Component Almari' });
    this.registerStation('almari', group);
  }

  animateAlmari(open) {
    this.almariDoors.forEach(d => {
      gsap.to(d.pivot.rotation, { y: open ? d.side * 1.1 : 0, duration: 0.45, ease: 'power2.out' });
    });
    this.almariDrawers.forEach((dr, idx) => {
      gsap.to(dr.position, { x: open ? 0.42 + (idx % 2) * 0.12 : 0.18, duration: 0.4, ease: 'power2.out' });
    });
  }

  buildBookDesk() {
    const group = new THREE.Group();
    group.position.set(-4.5, 0, 4.8);

    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 1.1), this.mat('#E2E8F0'));
    desk.position.y = 0.425;
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 1.2), this.mat('#475569'));
    top.position.y = 0.88;
    group.add(desk, top);
    this.physics.addStaticBox(-4.5, 0.45, 4.8, 1.07, 0.45, 0.6, 'book');

    // 3D Physical Book on Desk
    const bookBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.42), this.mat('#FFFFFF'));
    bookBase.position.set(0, 0.95, 0);
    const coverPivot = new THREE.Group();
    coverPivot.position.set(-0.27, 0.98, 0);
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.42), this.mat('#573AFC'));
    cover.position.x = 0.27;
    coverPivot.add(cover);
    this.bookCover = coverPivot;

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.28),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('SCIENCE ENCYCLOPEDIA', '#573AFC', '#FFFFFF', 420, 72, '700 22px Inter, sans-serif') })
    );
    sign.position.set(0, 0.55, -0.57);
    sign.rotation.y = Math.PI;
    group.add(bookBase, coverPivot, sign);

    this.tagInteractable(bookBase, { zoneId: 'book', label: 'Press E / B · Open Science Encyclopedia' });
    this.tagInteractable(cover, { zoneId: 'book', label: 'Press E / B · Open Science Encyclopedia' });
    this.registerStation('book', group);
  }

  animateBook(open) {
    if (!this.bookCover) return;
    gsap.to(this.bookCover.rotation, { z: open ? 2.4 : 0, duration: 0.55, ease: 'power2.out' });
  }

  buildSimulationChamber() {
    const group = new THREE.Group();
    group.position.set(7.5, 0, -5.2);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.7, 16), this.mat('#334155'));
    base.position.y = 0.35;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.25, 16), this.mat('#334155'));
    cap.position.y = 3.1;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.42, 2.4, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#93C5FD', transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    glass.position.y = 1.9;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.34),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('SIMULATION CHAMBER', '#573AFC', '#FFFFFF', 512, 90, '700 24px Inter, sans-serif') })
    );
    sign.position.set(0, 0.4, 1.62);
    group.add(base, cap, glass, sign);
    this.physics.addStaticBox(7.5, 1.6, -5.2, 1.5, 1.6, 1.5, 'simulation');

    // Instanced particle cloud inside chamber
    const count = 90;
    const pGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const pMat = new THREE.MeshBasicMaterial({ color: '#573AFC' });
    this.simParticles = new THREE.InstancedMesh(pGeo, pMat, count);
    this.simParticles.position.set(0, 1.9, 0);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      dummy.position.set((Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 1.8);
      dummy.updateMatrix();
      this.simParticles.setMatrixAt(i, dummy.matrix);
    }
    group.add(this.simParticles);

    this.tagInteractable(base, { zoneId: 'simulation', label: 'Press E · Open Advanced Simulation Chamber' });
    this.tagInteractable(glass, { zoneId: 'simulation', label: 'Press E · Open Advanced Simulation Chamber' });
    this.registerStation('simulation', group);
  }

  buildReactionChamber() {
    const group = new THREE.Group();
    group.position.set(7.5, 0, 0.2);

    const ped = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 2.0), this.mat('#334155'));
    ped.position.y = 0.425;
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.7, 1.7),
      new THREE.MeshBasicMaterial({ color: '#CBD5E1', transparent: true, opacity: 0.25 })
    );
    shield.position.y = 1.7;

    this.reactionMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#F59E0B' })
    );
    this.reactionMesh.position.y = 1.45;

    this.shockwaveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.4, 24),
      new THREE.MeshBasicMaterial({ color: '#EF4444', side: THREE.DoubleSide })
    );
    this.shockwaveRing.rotation.x = -Math.PI / 2;
    this.shockwaveRing.position.y = 1.15;
    this.shockwaveRing.visible = false;

    // Discrete flat-color heat-map tiles on chamber floor (ZERO gradients!)
    const heatColors = ['#3B82F6', '#10B981', '#FACC15', '#EF4444'];
    for (let x = -2; x <= 2; x++) {
      for (let z = -2; z <= 2; z++) {
        const dist = Math.hypot(x, z);
        const colIdx = dist < 1 ? 3 : dist < 1.8 ? 2 : dist < 2.5 ? 1 : 0;
        const tile = new THREE.Mesh(
          new THREE.PlaneGeometry(0.32, 0.32),
          new THREE.MeshBasicMaterial({ color: heatColors[colIdx] })
        );
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(x * 0.35, 0.87, z * 0.35);
        group.add(tile);
        this.heatTiles.push({ tile, dist });
      }
    }

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.34),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('REACTION OBSERVATION CHAMBER', '#DC2626', '#FFFFFF', 540, 90, '700 20px Inter, sans-serif') })
    );
    sign.position.set(-1.22, 0.5, 0);
    sign.rotation.y = -Math.PI / 2;

    group.add(ped, shield, this.reactionMesh, this.shockwaveRing, sign);
    this.physics.addStaticBox(7.5, 1.2, 0.2, 1.2, 1.2, 1.0, 'reaction');

    this.tagInteractable(ped, { zoneId: 'reaction', label: 'Press E · Open Reaction Observation Chamber' });
    this.tagInteractable(shield, { zoneId: 'reaction', label: 'Press E · Open Reaction Observation Chamber' });
    this.registerStation('reaction', group);

    // Loose Chain-Reaction Domino Cylinders near the chamber for Blast Impulse demo
    for (let i = 0; i < 3; i++) {
      const domino = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.34, 12),
        this.mat(['#573AFC', '#0EA5E9', '#10B981'][i])
      );
      domino.position.set(5.95, 0.18, -0.3 + i * 0.5);
      this.scene.add(domino);
      this.tagInteractable(domino, { grabbable: true, label: 'Shockwave Test Cylinder · F grab' });
      this.physics.addDynamicObject(domino, {
        shape: 'cylinder', halfExtents: { x: 0.07, y: 0.17, z: 0.07 }, radius: 0.07, mass: 0.2,
      });
    }
  }

  triggerReactionPulse(color = '#EF4444', scalePeak = 1.6) {
    this.triggerChamberBlast(color, scalePeak / 1.4, false, false);
  }

  triggerChamberBlast(color = '#EF4444', intensity = 1.5, shakeCam = true, slowMo = false) {
    if (!this.reactionMesh || !this.shockwaveRing) return;
    const grp = this.stationGroups.get('reaction');
    const worldCenter = grp
      ? { x: grp.position.x, y: 1.45, z: grp.position.z }
      : { x: 7.5, y: 1.45, z: 0.2 };

    if (slowMo) {
      this.physics.setTimeScale(0.1);
      gsap.globalTimeline.timeScale(0.2);
      setTimeout(() => {
        this.physics.setTimeScale(1.0);
        gsap.globalTimeline.timeScale(1.0);
      }, 2200);
    }

    // Physical Rapier shockwave push on nearby loose objects (domino cylinders/beakers)
    this.physics.applyRadialBlast(worldCenter, 4.2, 1.4 * intensity);

    this.reactionMesh.material.color.set(color);
    const peak = 1.2 + intensity * 0.65;
    gsap.fromTo(this.reactionMesh.scale, { x: 0.65, y: 0.65, z: 0.65 }, { x: peak, y: peak, z: peak, duration: 0.28, yoyo: true, repeat: 1 });

    // Expanding horizontal shockwave ring
    this.shockwaveRing.visible = true;
    this.shockwaveRing.material.color.set(color);
    gsap.fromTo(this.shockwaveRing.scale, { x: 0.35, y: 0.35, z: 1 }, {
      x: 1.9 + intensity * 0.9, y: 1.9 + intensity * 0.9, z: 1, duration: 0.55, ease: 'power2.out',
      onComplete: () => { this.shockwaveRing.visible = false; }
    });

    // Expanding pressure-wave sphere inside sealed glass shield
    if (grp) {
      const waveSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 14),
        new THREE.MeshBasicMaterial({ color, wireframe: true })
      );
      waveSphere.position.set(0, 1.45, 0);
      grp.add(waveSphere);
      gsap.to(waveSphere.scale, {
        x: 3.2 + intensity, y: 3.2 + intensity, z: 3.2 + intensity,
        duration: 0.5, ease: 'power2.out',
        onComplete: () => grp.remove(waveSphere),
      });
    }

    // Pulse discrete thermal heat-map tiles from center outward
    for (const ht of this.heatTiles) {
      const origCol = ht.dist < 1 ? '#EF4444' : ht.dist < 1.8 ? '#FACC15' : ht.dist < 2.5 ? '#10B981' : '#3B82F6';
      ht.tile.material.color.set(ht.dist < 1.9 ? '#EF4444' : '#FACC15');
      setTimeout(() => ht.tile.material.color.set(origCol), 450 + ht.dist * 90);
    }

    // Radial flat-color particle burst inside sealed chamber
    this.triggerParticleBurst(color, worldCenter);

    // Optional gentle camera shake
    if (shakeCam) {
      const cam = this.camera;
      gsap.fromTo(cam.position, { y: cam.position.y }, {
        y: cam.position.y + 0.04 * intensity,
        duration: 0.06,
        yoyo: true,
        repeat: 4,
      });
    }
  }

  buildBiologyCorner() {
    const group = new THREE.Group();
    group.position.set(7.5, 0, 5.2);

    const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.4), this.mat('#E2E8F0'));
    table.position.y = 0.425;
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.08, 1.55), this.mat('#10B981'));
    top.position.y = 0.89;
    group.add(table, top);
    this.physics.addStaticBox(7.5, 0.45, 5.2, 1.37, 0.45, 0.77, 'biology');

    // Microscope
    const mBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.3), this.mat('#1E293B'));
    mBase.position.set(-0.7, 0.96, 0);
    const mArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, 0.06), this.mat('#334155'));
    mArm.position.set(-0.7, 1.15, -0.09);
    const mTube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.25, 10), this.mat('#CBD5E1'));
    mTube.position.set(-0.7, 1.25, 0.02);
    mTube.rotation.x = 0.3;
    group.add(mBase, mArm, mTube);

    // Rotating 3D DNA Double Helix
    this.dnaGroup = new THREE.Group();
    this.dnaGroup.position.set(0.15, 1.35, 0);
    const baseColors = ['#EF4444', '#3B82F6', '#10B981', '#FACC15'];
    for (let i = 0; i < 10; i++) {
      const angle = i * 0.65;
      const y = (i - 4.5) * 0.075;
      const r = 0.14;
      const a1 = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), this.mat(baseColors[i % 4]));
      a1.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      const a2 = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), this.mat(baseColors[(i + 2) % 4]));
      a2.position.set(-Math.cos(angle) * r, y, -Math.sin(angle) * r);
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, r * 2, 6), this.mat('#CBD5E1'));
      rung.position.y = y;
      rung.rotation.z = Math.PI / 2;
      rung.rotation.y = -angle;
      this.dnaGroup.add(a1, a2, rung);
    }
    group.add(this.dnaGroup);

    // Cell Model
    const cell = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), this.mat('#86EFAC'));
    cell.position.set(0.85, 1.12, 0);
    group.add(cell);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.34),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('BIOLOGY CORNER', '#15803D', '#FFFFFF', 460, 84, '700 24px Inter, sans-serif') })
    );
    sign.position.set(0, 0.55, -0.72);
    sign.rotation.y = Math.PI;
    group.add(sign);

    this.tagInteractable(top, { zoneId: 'biology', label: 'Press E · Open Biology Corner' });
    this.tagInteractable(cell, { zoneId: 'biology', label: 'Press E · Open Biology Corner' });

    // Load 3D botanical tree & geological rock GLB specimens beside Biology/Earth Corner
    this.gltfLoader.load('./assets/models/tree.glb', (gltf) => {
      const tree = gltf.scene;
      tree.scale.setScalar(0.28);
      tree.position.set(1.75, 0, 0.35);
      group.add(tree);
    }, undefined, () => {});
    this.gltfLoader.load('./assets/models/rock.glb', (gltf) => {
      const rock = gltf.scene;
      rock.scale.setScalar(0.22);
      rock.position.set(-1.1, 1.02, 0.45);
      group.add(rock);
    }, undefined, () => {});
    this.gltfLoader.load('./assets/models/penguin.gltf', (gltf) => {
      const p = gltf.scene;
      p.scale.setScalar(0.18);
      p.position.set(1.1, 0.94, 0.35);
      group.add(p);
    }, undefined, () => {});
    this.objLoader.load('./assets/models/Decorative_plants.obj', (obj) => {
      obj.scale.setScalar(0.012);
      obj.position.set(2.4, 0, -0.5);
      obj.traverse(ch => { if (ch.isMesh) ch.material = this.mat('#15803D'); });
      group.add(obj);
    }, undefined, () => {});

    this.registerStation('biology', group);
  }

  buildAIComputer() {
    const group = new THREE.Group();
    group.position.set(2.8, 0, 5.5);

    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 1.0), this.mat('#E2E8F0'));
    desk.position.y = 0.425;
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.56, 0.06), this.mat('#1E293B'));
    monitor.position.set(0, 1.2, 0.15);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 0.48),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('AI SCIENCE TERMINAL >_', '#111318', '#22C55E', 420, 220, '700 28px monospace') })
    );
    screen.position.set(0, 1.2, 0.115);
    screen.rotation.y = Math.PI;
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.2), this.mat('#334155'));
    kb.position.set(0, 0.87, -0.18);

    this.objLoader.load('./assets/models/Mouse.obj', (obj) => {
      obj.scale.setScalar(0.03);
      obj.position.set(-0.45, 0.87, -0.18);
      obj.traverse(ch => { if (ch.isMesh) ch.material = this.mat('#334155'); });
      group.add(obj);
    }, undefined, () => {});

    group.add(desk, monitor, screen, kb);
    this.physics.addStaticBox(2.8, 0.45, 5.5, 0.9, 0.45, 0.5, 'ai');

    this.tagInteractable(monitor, { zoneId: 'ai', label: 'Press E · Open AI Research Computer' });
    this.tagInteractable(desk, { zoneId: 'ai', label: 'Press E · Open AI Research Computer' });
    this.registerStation('ai', group);
  }

  buildSpaceZone() {
    const group = new THREE.Group();
    group.position.set(0, 0, -5.2);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.65, 20), this.mat('#1E293B'));
    ped.position.y = 0.325;
    group.add(ped);
    this.physics.addStaticBox(0, 0.325, -5.2, 1.2, 0.325, 1.2, 'space');

    // Gravity Well Wireframe Funnel
    const wellGeo = new THREE.ConeGeometry(1.3, 0.65, 18, 4, true);
    const well = new THREE.Mesh(wellGeo, new THREE.MeshBasicMaterial({ color: '#573AFC', wireframe: true }));
    well.position.y = 1.0;
    well.rotation.x = Math.PI;
    group.add(well);

    // Sun + Orbiting Planets (flat solid colors!)
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), new THREE.MeshBasicMaterial({ color: '#FACC15' }));
    sun.position.y = 1.55;
    group.add(sun);

    const planetDefs = [
      { r: 0.48, size: 0.055, speed: 1.6, color: '#94A3B8' },
      { r: 0.72, size: 0.075, speed: 1.0, color: '#3B82F6' },
      { r: 0.98, size: 0.065, speed: 0.72, color: '#EF4444' },
      { r: 1.26, size: 0.11, speed: 0.42, color: '#D97706' },
    ];
    for (const p of planetDefs) {
      const orbitRing = new THREE.Mesh(
        new THREE.RingGeometry(p.r - 0.008, p.r + 0.008, 36),
        new THREE.MeshBasicMaterial({ color: '#64748B', side: THREE.DoubleSide })
      );
      orbitRing.rotation.x = -Math.PI / 2;
      orbitRing.position.y = 1.55;
      group.add(orbitRing);

      const mesh = new THREE.Mesh(new THREE.SphereGeometry(p.size, 12, 12), new THREE.MeshBasicMaterial({ color: p.color }));
      mesh.position.set(p.r, 1.55, 0);
      group.add(mesh);
      this.planets.push({ mesh, r: p.r, speed: p.speed, angle: Math.random() * 6.28 });
    }

    // Flat-color Black Hole mini display beside solar system
    this.blackHoleGroup = new THREE.Group();
    this.blackHoleGroup.position.set(1.65, 1.55, 0);
    const bhCore = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), new THREE.MeshBasicMaterial({ color: '#000000' }));
    const bhRing1 = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.30, 28), new THREE.MeshBasicMaterial({ color: '#F59E0B', side: THREE.DoubleSide }));
    const bhRing2 = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.38, 28), new THREE.MeshBasicMaterial({ color: '#573AFC', side: THREE.DoubleSide }));
    bhRing1.rotation.x = Math.PI / 2.4;
    bhRing2.rotation.x = Math.PI / 2.4;
    this.blackHoleGroup.add(bhCore, bhRing1, bhRing2);
    group.add(this.blackHoleGroup);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.3),
      new THREE.MeshBasicMaterial({ map: makeFlatTextTexture('SPACE & ASTRONOMY ZONE', '#111827', '#FFFFFF', 512, 80, '700 22px Inter, sans-serif') })
    );
    sign.position.set(0, 0.35, 1.32);
    group.add(sign);

    this.tagInteractable(ped, { zoneId: 'space', label: 'Press E · Open Space & Astronomy Zone' });
    this.tagInteractable(sun, { zoneId: 'space', label: 'Press E · Open Space & Astronomy Zone' });
    this.registerStation('space', group);
  }

  setAntiGravityVisuals(on) {
    this.antiG = on;
    for (const d of this.droplets) {
      d.mesh.visible = on;
      d.rec.body.setEnabled(on);
      if (on) {
        d.rec.body.setTranslation({ x: d.rec.homePos.x, y: 1.45, z: d.rec.homePos.z }, true);
        d.rec.body.setLinvel({
          x: (Math.random() - 0.5) * 0.15,
          y: 0.18 + Math.random() * 0.15,
          z: (Math.random() - 0.5) * 0.15,
        }, true);
      }
    }
  }

  updateScaleLCD(grams) {
    if (!this.scaleCanvas || !this.scaleTex) return;
    const ctx = this.scaleCanvas.getContext('2d');
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#22C55E';
    ctx.font = '700 32px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Number(grams).toFixed(2)} g`, 128, 32);
    this.scaleTex.needsUpdate = true;
  }

  updateSensorLCD(ph, tempC) {
    if (!this.sensorCanvas || !this.sensorTex) return;
    const ctx = this.sensorCanvas.getContext('2d');
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = ph < 6 ? '#EF4444' : ph > 8 ? '#818CF8' : '#22C55E';
    ctx.font = '700 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`pH ${Number(ph).toFixed(2)}`, 128, 44);
    ctx.fillStyle = tempC > 60 ? '#F59E0B' : '#93C5FD';
    ctx.fillText(`${Number(tempC).toFixed(1)} °C`, 128, 92);
    this.sensorTex.needsUpdate = true;
  }

  updateLitmusColor(ph) {
    if (!this.litmusStrip) return;
    const col = ph < 4.5 ? '#EF4444' : ph < 6.5 ? '#F97316' : ph <= 7.5 ? '#10B981' : ph <= 10 ? '#3B82F6' : '#573AFC';
    this.litmusStrip.material.color.set(col);
  }

  updateVesselVisual(vesselId, { color, fillRatio = 0.5, gasActive = false, steamActive = false, precipitateColor = null }) {
    const v = this.vesselVisuals.get(vesselId);
    if (!v) return;
    const clamped = Math.max(0.06, Math.min(1.0, fillRatio));
    v.liquidMesh.material.color.set(color || '#3B82F6');
    gsap.to(v.liquidMesh.scale, { y: clamped, duration: 0.35, ease: 'power2.out' });
    const bot = v.baseY - v.hMax * 0.5;
    gsap.to(v.liquidMesh.position, { y: bot + (v.hMax * clamped) * 0.5, duration: 0.35, ease: 'power2.out' });
    v.gasActive = gasActive;
    v.steamActive = steamActive;
    if (precipitateColor) {
      v.precipMesh.material.color.set(precipitateColor);
      v.precipMesh.visible = true;
    } else {
      v.precipMesh.visible = false;
    }
  }

  setBurnerVisual(mode, hotPlateLevel = 0, stirrerOn = false) {
    this.stirrerActive = stirrerOn;
    if (this.burnerFlame) {
      this.burnerFlame.visible = mode > 0;
      this.burnerFlame.material.color.set(mode === 1 ? '#FACC15' : '#3B82F6');
      this.burnerFlame.scale.setScalar(mode === 2 ? 1.25 : 0.95);
    }
    if (this.hotPlateTop) {
      const hpCols = ['#475569', '#D97706', '#EA580C', '#EF4444'];
      this.hotPlateTop.material.color.set(hpCols[hotPlateLevel] || '#475569');
    }
  }

  setChemistryColor(hex, showFlame = false, flameHex = '#3B82F6') {
    if (this.chemLiquidMesh) {
      this.chemLiquidMesh.material.color.set(hex || '#3B82F6');
    }
    if (this.burnerFlame) {
      this.burnerFlame.visible = showFlame;
      this.burnerFlame.material.color.set(flameHex || '#3B82F6');
    }
  }

  triggerChemAction(action) {
    if (!this.chemBeakerMesh) return;
    if (action === 'stir' && this.chemStirBar) {
      gsap.to(this.chemStirBar.rotation, { y: this.chemStirBar.rotation.y + Math.PI * 10, duration: 1.2, ease: 'power1.inOut' });
    } else if (action === 'shake') {
      const rec = this.chemBeakerMesh.userData.physicsRecord;
      if (rec) {
        rec.body.wakeUp();
        rec.body.applyImpulse({ x: 0.04, y: 0.25, z: -0.04 }, true);
        rec.body.applyTorqueImpulse({ x: 0.02, y: 0.05, z: 0.02 }, true);
      }
    } else if (action === 'pour') {
      this.triggerParticleBurst('#3B82F6', { x: 0, y: 1.45, z: 0.5 });
    }
  }

  triggerParticleBurst(colorHex = '#573AFC', origin = { x: 0, y: 1.35, z: 0.5 }) {
    const burst = new THREE.Group();
    burst.position.set(origin.x, origin.y, origin.z);
    this.scene.add(burst);
    for (let i = 0; i < 16; i++) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 6, 6),
        new THREE.MeshBasicMaterial({ color: colorHex })
      );
      burst.add(p);
      const a = (i / 16) * Math.PI * 2;
      const r = 0.25 + Math.random() * 0.35;
      gsap.to(p.position, {
        x: Math.cos(a) * r,
        y: 0.15 + Math.random() * 0.45,
        z: Math.sin(a) * r,
        duration: 0.65,
        ease: 'power2.out',
      });
      gsap.to(p.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.65 });
    }
    setTimeout(() => this.scene.remove(burst), 700);
  }

  setXRay(on) {
    this.xrayOn = on;
    for (const m of this.archMeshes) {
      m.material.wireframe = on;
    }
  }

  spawnLabItem(item) {
    const pos = { x: (Math.random() - 0.5) * 1.4, y: 1.45, z: 0.4 + (Math.random() - 0.5) * 0.5 };
    if (item.model && (item.model.endsWith('.glb') || item.model.endsWith('.gltf'))) {
      const holder = new THREE.Group();
      holder.position.set(pos.x, pos.y, pos.z);
      this.gltfLoader.load(item.model, (gltf) => {
        gltf.scene.scale.setScalar(0.2);
        holder.add(gltf.scene);
      });
      this.scene.add(holder);
      this.tagInteractable(holder, { grabbable: true, label: `${item.name} · F grab` });
      this.physics.addDynamicObject(holder, { shape: 'box', halfExtents: { x: 0.12, y: 0.12, z: 0.12 }, mass: item.mass || 0.4 });
      return;
    }
    if (item.model && item.model.endsWith('.obj')) {
      const holder = new THREE.Group();
      holder.position.set(pos.x, pos.y, pos.z);
      this.objLoader.load(item.model, (obj) => {
        obj.scale.setScalar(0.08);
        obj.traverse(ch => { if (ch.isMesh) ch.material = this.mat(item.color || '#334155'); });
        holder.add(obj);
      });
      this.scene.add(holder);
      this.tagInteractable(holder, { grabbable: true, label: `${item.name} · F grab` });
      this.physics.addDynamicObject(holder, { shape: 'box', halfExtents: { x: 0.12, y: 0.12, z: 0.12 }, mass: item.mass || 0.25 });
      return;
    }
    const geoMap = {
      cube: new THREE.BoxGeometry(0.18, 0.18, 0.18),
      sphere: new THREE.SphereGeometry(0.11, 14, 14),
      bottle: new THREE.CylinderGeometry(0.07, 0.08, 0.26, 12),
      beaker: new THREE.CylinderGeometry(0.11, 0.1, 0.24, 14),
      flask: new THREE.CylinderGeometry(0.05, 0.12, 0.26, 14),
      magnet: new THREE.BoxGeometry(0.26, 0.08, 0.1),
    };
    const geo = geoMap[item.shape] || new THREE.BoxGeometry(0.18, 0.18, 0.18);
    let mat = this.mat(item.color || '#573AFC');
    if (item.image && item.shape === 'bottle') {
      const tex = this.texLoader.load(item.image);
      tex.colorSpace = THREE.SRGBColorSpace;
      mat = [new THREE.MeshBasicMaterial({ map: tex }), this.mat(item.color || '#CBD5E1'), this.mat(item.color || '#CBD5E1')];
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, pos.y, pos.z);
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.tagInteractable(mesh, {
      grabbable: true,
      zoneId: item.chemId ? 'chemistry' : undefined,
      label: `${item.name} · F grab`,
    });
    this.physics.addDynamicObject(mesh, {
      shape: item.shape === 'sphere' ? 'sphere' : 'box',
      halfExtents: { x: 0.09, y: 0.11, z: 0.09 },
      radius: 0.11,
      mass: item.mass || 0.3,
      magnetic: Boolean(item.magnetic),
      isMagnet: item.id === 'bar_magnet',
    });
  }

  updateStationPos(zoneId, dx, dz) {
    const grp = this.stationGroups.get(zoneId);
    if (!grp) return;
    grp.position.x = Math.max(-10, Math.min(10, grp.position.x + dx));
    grp.position.z = Math.max(-8, Math.min(7, grp.position.z + dz));
    this.physics.updateStationObstacle(zoneId, grp.position.x, grp.position.z);
  }

  resetLayout() {
    for (const [id, def] of this.stationDefaultPos.entries()) {
      const grp = this.stationGroups.get(id);
      if (grp) {
        grp.position.set(def.x, def.y, def.z);
        this.physics.updateStationObstacle(id, def.x, def.z);
      }
    }
  }

  getNearestZone(playerPos, maxDist = 3.0) {
    let best = null;
    let bestD = maxDist;
    for (const z of ZONE_DEFS) {
      const grp = this.stationGroups.get(z.id);
      const px = grp ? grp.position.x : z.pos.x;
      const pz = grp ? grp.position.z : z.pos.z;
      const d = Math.hypot(playerPos.x - px, playerPos.z - pz);
      if (d < bestD) {
        bestD = d;
        best = z.id;
      }
    }
    return best;
  }

  getNearestZoneLabel(playerPos, maxDist = 3.0) {
    const id = this.getNearestZone(playerPos, maxDist);
    return ZONE_DEFS.find(z => z.id === id)?.label || null;
  }

  animate(t, timeScale = 1.0, localChemG = 9.81) {
    const ts = timeScale;
    // Pendulum swing: period scales with sqrt(g)
    if (this.pendulumPivot) {
      const gEff = Math.max(0.4, localChemG);
      const omega = Math.sqrt(gEff / 0.72);
      this.pendulumPivot.rotation.z = 0.42 * Math.sin(t * omega * ts);
    }
    // DNA rotation
    if (this.dnaGroup) {
      this.dnaGroup.rotation.y += 0.015 * ts;
    }
    // Solar system orbits
    for (const p of this.planets) {
      p.angle += 0.012 * p.speed * ts;
      p.mesh.position.x = Math.cos(p.angle) * p.r;
      p.mesh.position.z = Math.sin(p.angle) * p.r;
    }
    // Black hole accretion spin
    if (this.blackHoleGroup) {
      this.blackHoleGroup.rotation.y += 0.025 * ts;
    }
    // Burner flame flicker
    if (this.burnerFlame && this.burnerFlame.visible) {
      const s = 0.92 + Math.sin(t * 24) * 0.12;
      this.burnerFlame.scale.y = s;
    }
    // Magnetic stirrer bar spin
    if (this.chemStirBar && this.stirrerActive) {
      this.chemStirBar.rotation.y += 0.28 * ts;
    }
    // Continuous rising gas bubbles & steam inside active chemistry vessels
    for (const v of this.vesselVisuals.values()) {
      const active = v.gasActive || v.steamActive;
      for (const b of v.bubbles) {
        b.visible = active;
        if (!active) continue;
        b.userData.phase = (b.userData.phase + 0.018 * ts) % 1;
        const topOffset = v.steamActive ? 0.16 : 0.02;
        const bot = v.baseY - v.hMax * 0.45;
        b.position.set(
          b.userData.rx,
          bot + b.userData.phase * (v.hMax * v.liquidMesh.scale.y + topOffset),
          b.userData.rz
        );
        b.material.color.set(v.steamActive && !v.gasActive ? '#E2E8F0' : '#FFFFFF');
      }
    }
  }

  updateSimParticles(positions, colorHex) {
    if (!this.simParticles || !positions) return;
    if (colorHex) this.simParticles.material.color.set(colorHex);
    const dummy = new THREE.Object3D();
    const count = Math.min(this.simParticles.count, Math.floor(positions.length / 3));
    for (let i = 0; i < count; i++) {
      dummy.position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      dummy.updateMatrix();
      this.simParticles.setMatrixAt(i, dummy.matrix);
    }
    this.simParticles.instanceMatrix.needsUpdate = true;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
