import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { PlantedTree, TreeSpecies } from '../types';
import { buildTree3D } from '../three/treeBuilder';
import { getTerrainHeight, WORLD_BOUND } from '../three/worldTerrain';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Crosshair,
  Droplets,
  Sparkles,
  Sprout,
  Sun,
} from 'lucide-react';

interface WorldCanvas3DProps {
  trees: PlantedTree[];
  speciesMap: Map<string, TreeSpecies>;
  selectedTreeId: string | null;
  plantMode: boolean;
  pendingCoords: { x: number; z: number };
  readOnly?: boolean;
  onSelectTree: (treeId: string) => void;
  onPickCoords: (coords: { x: number; z: number }) => void;
  onTogglePlantMode: () => void;
  onCareSelected?: (treeId: string, action: 'watered' | 'sunlight' | 'nourished') => void;
  onOpenJourney?: (treeId: string) => void;
}

export const WorldCanvas3D: React.FC<WorldCanvas3DProps> = ({
  trees,
  speciesMap,
  selectedTreeId,
  plantMode,
  pendingCoords,
  readOnly = false,
  onSelectTree,
  onPickCoords,
  onTogglePlantMode,
  onCareSelected,
  onOpenJourney,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoverCoords, setHoverCoords] = useState<{ x: number; z: number } | null>(null);
  const [playerPosUI, setPlayerPosUI] = useState<{ x: number; z: number }>({ x: 0, z: 4 });

  const callbacksRef = useRef({ onSelectTree, onPickCoords });
  callbacksRef.current = { onSelectTree, onPickCoords };

  const modeRef = useRef({ plantMode });
  modeRef.current = { plantMode };

  const keysRef = useRef<{ up: boolean; down: boolean; left: boolean; right: boolean }>({
    up: false,
    down: false,
    left: false,
    right: false,
  });

  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    terrainMesh: THREE.Mesh;
    treesGroup: THREE.Group;
    reticleMesh: THREE.Mesh;
    playerGroup: THREE.Group;
    playerPos: THREE.Vector3;
    flyTo: THREE.Vector3 | null;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#dceeff');
    scene.fog = new THREE.Fog('#dceeff', 46, 130);

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 520;

    const camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 220);
    camera.position.set(0, 12, 22);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 5;
    controls.maxDistance = 48;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.target.set(0, getTerrainHeight(0, 4) + 1.4, 4);

    // Bright Daylight Sky & Sun
    const hemi = new THREE.HemisphereLight('#ffffff', '#84cc9e', 1.15);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fffdf5', 2.0);
    sun.position.set(28, 42, 24);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 130;
    const d = 55;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);

    // Rolling Meadow Terrain
    const size = 130;
    const segs = 96;
    const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const cMeadow = new THREE.Color('#86cf96');
    const cHill = new THREE.Color('#6bbf85');
    const cShore = new THREE.Color('#dbeafe');

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = getTerrainHeight(vx, vz);
      posAttr.setY(i, vy);

      const pondDist = Math.hypot(vx - 15, vz - 14);
      const col = pondDist < 10.5 ? cShore : vy > 1.2 ? cHill : cMeadow;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // Clear Light-Blue Pond Water
    const pondGeo = new THREE.CircleGeometry(9.6, 40);
    pondGeo.rotateX(-Math.PI / 2);
    const pondMesh = new THREE.Mesh(
      pondGeo,
      new THREE.MeshStandardMaterial({
        color: '#60a5fa',
        roughness: 0.15,
        metalness: 0.1,
        transparent: true,
        opacity: 0.85,
      })
    );
    pondMesh.position.set(15, -0.45, 14);
    pondMesh.receiveShadow = true;
    scene.add(pondMesh);

    // Decorative Sanctuary Plaza Stones at center
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.1, 0.16, 24),
      new THREE.MeshStandardMaterial({ color: '#eff6ff', roughness: 0.85 })
    );
    plaza.position.set(0, getTerrainHeight(0, 0) + 0.02, 0);
    plaza.receiveShadow = true;
    scene.add(plaza);

    // Stylized White Clouds drifting overhead
    const cloudsGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.95,
      flatShading: true,
    });
    for (let c = 0; c < 12; c++) {
      const cluster = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2 + p * 0.4, 1), cloudMat);
        puff.position.set((p - 1) * 2.1, p === 1 ? 0.6 : 0, (p % 2) * 0.6);
        puff.scale.set(1.3, 0.65, 1.0);
        cluster.add(puff);
      }
      cluster.position.set((Math.random() - 0.5) * 110, 22 + Math.random() * 8, (Math.random() - 0.5) * 110);
      cluster.userData.speed = 0.4 + Math.random() * 0.5;
      cloudsGroup.add(cluster);
    }
    scene.add(cloudsGroup);

    // Explorer Avatar (sleek Blue & White figure)
    const playerGroup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 0.65, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.4 })
    );
    body.position.y = 0.72;
    body.castShadow = true;
    playerGroup.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 })
    );
    head.position.y = 1.48;
    head.castShadow = true;
    playerGroup.add(head);

    const playerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.58, 24),
      new THREE.MeshBasicMaterial({ color: '#3b82f6', side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    playerRing.rotation.x = -Math.PI / 2;
    playerRing.position.y = 0.06;
    playerGroup.add(playerRing);

    const startY = getTerrainHeight(0, 4);
    playerGroup.position.set(0, startY, 4);
    scene.add(playerGroup);

    // Trees group
    const treesGroup = new THREE.Group();
    scene.add(treesGroup);

    // Planting reticle
    const reticleMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.9, 28),
      new THREE.MeshBasicMaterial({ color: '#2563eb', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    reticleMesh.rotation.x = -Math.PI / 2;
    reticleMesh.position.set(pendingCoords.x, getTerrainHeight(pendingCoords.x, pendingCoords.z) + 0.08, pendingCoords.z);
    scene.add(reticleMesh);

    sceneRef.current = {
      scene,
      camera,
      controls,
      terrainMesh,
      treesGroup,
      reticleMesh,
      playerGroup,
      playerPos: new THREE.Vector3(0, startY, 4),
      flyTo: null,
    };

    // Keyboard controls (WASD / Arrow keys)
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keysRef.current.up = true;
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keysRef.current.down = true;
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keysRef.current.left = true;
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keysRef.current.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keysRef.current.up = false;
      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keysRef.current.down = false;
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keysRef.current.left = false;
      if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const setPtr = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
      if (sceneRef.current) sceneRef.current.flyTo = null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const obj = sceneRef.current;
      if (!obj) return;
      if (!modeRef.current.plantMode) {
        setHoverCoords(null);
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      setPtr(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(obj.terrainMesh, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        const x = Number(THREE.MathUtils.clamp(pt.x, -WORLD_BOUND, WORLD_BOUND).toFixed(1));
        const z = Number(THREE.MathUtils.clamp(pt.z, -WORLD_BOUND, WORLD_BOUND).toFixed(1));
        setHoverCoords({ x, z });
        renderer.domElement.style.cursor = 'crosshair';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 7) return;
      const obj = sceneRef.current;
      if (!obj) return;

      setPtr(e);
      raycaster.setFromCamera(pointer, camera);

      // Check clicking a 3D tree
      if (!modeRef.current.plantMode) {
        const treeHits = raycaster.intersectObjects(obj.treesGroup.children, true);
        if (treeHits.length > 0) {
          let curr: THREE.Object3D | null = treeHits[0].object;
          while (curr && !curr.userData.treeId) curr = curr.parent;
          if (curr?.userData.treeId) {
            callbacksRef.current.onSelectTree(curr.userData.treeId);
            return;
          }
        }
      }

      // Ground click: either pick planting coords OR walk Explorer there
      const groundHits = raycaster.intersectObject(obj.terrainMesh, false);
      if (groundHits.length > 0) {
        const pt = groundHits[0].point;
        const x = Number(THREE.MathUtils.clamp(pt.x, -WORLD_BOUND, WORLD_BOUND).toFixed(1));
        const z = Number(THREE.MathUtils.clamp(pt.z, -WORLD_BOUND, WORLD_BOUND).toFixed(1));
        if (modeRef.current.plantMode) {
          callbacksRef.current.onPickCoords({ x, z });
        } else {
          obj.flyTo = new THREE.Vector3(x, getTerrainHeight(x, z), z);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const nw = container.clientWidth || 800;
      const nh = container.clientHeight || 520;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let animId = 0;
    const clock = new THREE.Clock();
    let uiSyncTimer = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const obj = sceneRef.current;
      if (!obj) return;

      // Move Explorer via keys or touch D-pad
      const keys = keysRef.current;
      const moveX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const moveZ = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);

      if (moveX !== 0 || moveZ !== 0) {
        obj.flyTo = null;
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

        const moveVec = new THREE.Vector3()
          .addScaledVector(forward, -moveZ)
          .addScaledVector(right, moveX)
          .normalize()
          .multiplyScalar(14 * dt);

        const nx = THREE.MathUtils.clamp(obj.playerPos.x + moveVec.x, -WORLD_BOUND, WORLD_BOUND);
        const nz = THREE.MathUtils.clamp(obj.playerPos.z + moveVec.z, -WORLD_BOUND, WORLD_BOUND);
        const ny = getTerrainHeight(nx, nz);
        const delta = new THREE.Vector3(nx - obj.playerPos.x, ny - obj.playerPos.y, nz - obj.playerPos.z);

        obj.playerPos.set(nx, ny, nz);
        obj.playerGroup.position.copy(obj.playerPos);
        camera.position.add(delta);
        controls.target.add(delta);
      } else if (obj.flyTo) {
        const diff = new THREE.Vector3().subVectors(obj.flyTo, obj.playerPos);
        if (diff.length() < 0.25) {
          obj.flyTo = null;
        } else {
          const step = diff.multiplyScalar(0.08);
          const nx = obj.playerPos.x + step.x;
          const nz = obj.playerPos.z + step.z;
          const ny = getTerrainHeight(nx, nz);
          const actualDelta = new THREE.Vector3(nx - obj.playerPos.x, ny - obj.playerPos.y, nz - obj.playerPos.z);
          obj.playerPos.set(nx, ny, nz);
          obj.playerGroup.position.copy(obj.playerPos);
          camera.position.add(actualDelta);
          controls.target.add(actualDelta);
        }
      }

      // Gentle sway on trees
      obj.treesGroup.children.forEach((wrapper, idx) => {
        const canopy = wrapper.getObjectByName('canopy-sway');
        if (canopy) {
          canopy.rotation.z = Math.sin(elapsed * 1.4 + idx) * 0.024;
        }
      });

      // Drift clouds
      cloudsGroup.children.forEach((cl) => {
        cl.position.x += (cl.userData.speed || 0.5) * dt;
        if (cl.position.x > 65) cl.position.x = -65;
      });

      // Reticle pulse
      const s = 1 + Math.sin(elapsed * 4) * 0.12;
      obj.reticleMesh.scale.set(s, s, 1);

      uiSyncTimer += dt;
      if (uiSyncTimer > 0.25) {
        uiSyncTimer = 0;
        setPlayerPosUI({
          x: Number(obj.playerPos.x.toFixed(1)),
          z: Number(obj.playerPos.z.toFixed(1)),
        });
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Sync trees into 3D World
  useEffect(() => {
    const obj = sceneRef.current;
    if (!obj) return;
    while (obj.treesGroup.children.length > 0) {
      obj.treesGroup.remove(obj.treesGroup.children[0]);
    }

    for (const tree of trees) {
      const species = speciesMap.get(tree.speciesId);
      if (!species) continue;

      const wrapper = new THREE.Group();
      wrapper.userData.treeId = tree.id;
      const y = getTerrainHeight(tree.x, tree.z);
      wrapper.position.set(tree.x, y, tree.z);

      const treeMesh = buildTree3D({
        species,
        stage: tree.stage,
        seedNumber: tree.seedNumber,
        released: tree.status === 'released',
        detail: 'high',
      });
      treeMesh.scale.setScalar(1.35);
      wrapper.add(treeMesh);

      // Selection or Released ground ring
      const isSelected = tree.id === selectedTreeId;
      if (isSelected || tree.status === 'released') {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(isSelected ? 1.15 : 0.85, isSelected ? 1.45 : 1.05, 28),
          new THREE.MeshBasicMaterial({
            color: isSelected ? '#2563eb' : '#60a5fa',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: isSelected ? 0.9 : 0.55,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.08;
        wrapper.add(ring);
      }

      obj.treesGroup.add(wrapper);
    }
  }, [trees, speciesMap, selectedTreeId]);

  // Move Explorer toward selected tree when selectedTreeId changes
  useEffect(() => {
    const obj = sceneRef.current;
    if (!obj || !selectedTreeId) return;
    const t = trees.find((tr) => tr.id === selectedTreeId);
    if (!t) return;
    const tx = THREE.MathUtils.clamp(t.x, -WORLD_BOUND, WORLD_BOUND);
    const tz = THREE.MathUtils.clamp(t.z + 3.2, -WORLD_BOUND, WORLD_BOUND);
    obj.flyTo = new THREE.Vector3(tx, getTerrainHeight(tx, tz), tz);
  }, [selectedTreeId]);

  // Update reticle
  useEffect(() => {
    const obj = sceneRef.current;
    if (!obj) return;
    const c = plantMode ? hoverCoords || pendingCoords : pendingCoords;
    obj.reticleMesh.visible = plantMode;
    obj.reticleMesh.position.set(c.x, getTerrainHeight(c.x, c.z) + 0.08, c.z);
  }, [plantMode, hoverCoords, pendingCoords]);

  const handleWalkToPlantSpot = () => {
    onPickCoords(playerPosUI);
  };

  const handleResetView = () => {
    const obj = sceneRef.current;
    if (!obj) return;
    const y = getTerrainHeight(0, 4);
    obj.playerPos.set(0, y, 4);
    obj.playerGroup.position.set(0, y, 4);
    obj.controls.target.set(0, y + 1.4, 4);
    obj.camera.position.set(0, y + 12, 22);
    obj.flyTo = null;
  };

  const setDir = (dir: 'up' | 'down' | 'left' | 'right', active: boolean) => {
    keysRef.current[dir] = active;
  };

  const selectedTree = trees.find((t) => t.id === selectedTreeId) || null;
  const selectedSpecies = selectedTree ? speciesMap.get(selectedTree.speciesId) || null : null;

  return (
    <div className="neu-surface relative h-full w-full overflow-hidden rounded-3xl">
      <div ref={containerRef} className="h-full w-full touch-none" />

      {/* Top Left World Telemetry */}
      <div className="pointer-events-none absolute left-3 top-3 flex max-w-[54%] flex-col gap-1.5 sm:left-4 sm:top-4 sm:max-w-none">
        <div className="neu-surface-sm inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-xs">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#2563eb] sm:h-2.5 sm:w-2.5" />
          <span className="truncate font-bold text-[#0f2942]">
            <span className="sm:hidden">Valley</span>
            <span className="hidden sm:inline">WonderGrove 3D Valley</span>
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-[#dbeafe] px-2 py-0.5 text-[10px] font-semibold text-[#1d4ed8] sm:text-[11px]">
            {trees.length} {trees.length === 1 ? 'Tree' : 'Trees'}
          </span>
        </div>

        {plantMode && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#2563eb] bg-[#eff6ff] px-3 py-1 text-[11px] font-semibold text-[#1d4ed8] shadow-md sm:text-xs">
            <Crosshair className="h-3.5 w-3.5 shrink-0 animate-pulse" />
            <span>
              Tap ground to pick spot
              {hoverCoords ? ` (${hoverCoords.x}m, ${hoverCoords.z}m)` : ''}
            </span>
          </div>
        )}
      </div>

      {/* Top Right Quick Controls */}
      <div className="absolute right-3 top-3 flex flex-wrap items-center gap-1.5 sm:right-4 sm:top-4 sm:gap-2">
        <button
          type="button"
          onClick={handleResetView}
          className="neu-btn inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#1e3a8a] sm:px-3 sm:py-2"
          aria-label="Center camera"
        >
          <Compass className="h-3.5 w-3.5 text-[#2563eb]" />
          <span className="hidden sm:inline">Center</span>
        </button>
        {!readOnly && (
          <>
            <button
              type="button"
              onClick={handleWalkToPlantSpot}
              className="neu-btn hidden items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#1e3a8a] sm:inline-flex"
              title="Use your Explorer's current position as the planting spot"
            >
              <Sprout className="h-3.5 w-3.5 text-[#2563eb]" />
              Use My Spot
            </button>
            <button
              type="button"
              onClick={onTogglePlantMode}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-xs ${
                plantMode ? 'neu-btn-blue' : 'neu-btn text-[#1d4ed8]'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              {plantMode ? 'Cancel' : 'Pick Spot'}
            </button>
          </>
        )}
      </div>

      {/* Bottom Left: Mobile-Friendly Move Controls (WASD / Touch D-Pad) */}
      <div className="absolute bottom-3 left-3 flex items-center gap-2 sm:bottom-4 sm:left-4">
        <div className="neu-surface-sm grid grid-cols-3 gap-1 rounded-2xl p-1 sm:p-1.5">
          <div />
          <button
            type="button"
            aria-label="Move Forward"
            onPointerDown={() => setDir('up', true)}
            onPointerUp={() => setDir('up', false)}
            onPointerLeave={() => setDir('up', false)}
            className="neu-btn flex h-7 w-7 items-center justify-center rounded-lg text-[#1d4ed8] sm:h-8 sm:w-8"
          >
            <ArrowUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Move Left"
            onPointerDown={() => setDir('left', true)}
            onPointerUp={() => setDir('left', false)}
            onPointerLeave={() => setDir('left', false)}
            className="neu-btn flex h-7 w-7 items-center justify-center rounded-lg text-[#1d4ed8] sm:h-8 sm:w-8"
          >
            <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
          <button
            type="button"
            aria-label="Move Backward"
            onPointerDown={() => setDir('down', true)}
            onPointerUp={() => setDir('down', false)}
            onPointerLeave={() => setDir('down', false)}
            className="neu-btn flex h-7 w-7 items-center justify-center rounded-lg text-[#1d4ed8] sm:h-8 sm:w-8"
          >
            <ArrowDown className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
          <button
            type="button"
            aria-label="Move Right"
            onPointerDown={() => setDir('right', true)}
            onPointerUp={() => setDir('right', false)}
            onPointerLeave={() => setDir('right', false)}
            className="neu-btn flex h-7 w-7 items-center justify-center rounded-lg text-[#1d4ed8] sm:h-8 sm:w-8"
          >
            <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>

        <div className="neu-surface-sm hidden rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-[#33506e] md:block">
          WASD / Arrows or Tap Ground to Walk • Drag to Look • Click a Tree to Care
        </div>
      </div>

      {/* Bottom Right: Quick In-World Tree Care HUD */}
      {selectedTree && selectedSpecies && !readOnly && (
        <div className="neu-surface-sm absolute bottom-3 right-3 flex w-[205px] flex-col gap-2 rounded-2xl p-2.5 sm:bottom-4 sm:right-4 sm:w-[252px] sm:p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-[#0f2942]">{selectedTree.customName}</div>
              <div className="truncate text-[10px] font-medium text-[#2563eb]">{selectedSpecies.name}</div>
            </div>
            {onOpenJourney && (
              <button
                type="button"
                onClick={() => onOpenJourney(selectedTree.id)}
                className="shrink-0 rounded-lg bg-[#dbeafe] px-2 py-1 text-[10px] font-bold text-[#1d4ed8] hover:bg-[#bfdbfe]"
              >
                Inspect
              </button>
            )}
          </div>

          {onCareSelected && (
            <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={() => onCareSelected(selectedTree.id, 'watered')}
                className="neu-btn flex items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-semibold text-[#1d4ed8] sm:gap-1"
              >
                <Droplets className="h-3 w-3 shrink-0 text-[#0ea5e9]" />
                <span>Water</span>
              </button>
              <button
                type="button"
                onClick={() => onCareSelected(selectedTree.id, 'sunlight')}
                className="neu-btn flex items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-semibold text-[#1d4ed8] sm:gap-1"
              >
                <Sun className="h-3 w-3 shrink-0 text-[#3b82f6]" />
                <span>Sun</span>
              </button>
              <button
                type="button"
                onClick={() => onCareSelected(selectedTree.id, 'nourished')}
                className="neu-btn flex items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-semibold text-[#1d4ed8] sm:gap-1"
              >
                <Sparkles className="h-3 w-3 shrink-0 text-[#2563eb]" />
                <span>Care</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
