import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { PlanetSpec, PlantedTree, TreeSpecies } from '../types';
import {
  createAtmosphereMesh,
  generatePlanetTextures,
  latLonToVector3,
  vector3ToLatLon,
} from '../three/planetBuilder';
import { buildTree3D } from '../three/treeBuilder';
import { Compass, RotateCw, Cloud, Crosshair, Sparkles } from 'lucide-react';

interface PlanetCanvas3DProps {
  planet: PlanetSpec;
  trees: PlantedTree[];
  speciesMap: Map<string, TreeSpecies>;
  selectedTreeId: string | null;
  plantMode: boolean;
  pendingCoords: { lat: number; lon: number } | null;
  onSelectTree: (treeId: string) => void;
  onPickCoords: (coords: { lat: number; lon: number }) => void;
  onTogglePlantMode: () => void;
}

const GLOBE_RADIUS = 2.6;

export const PlanetCanvas3D: React.FC<PlanetCanvas3DProps> = ({
  planet,
  trees,
  speciesMap,
  selectedTreeId,
  plantMode,
  pendingCoords,
  onSelectTree,
  onPickCoords,
  onTogglePlantMode,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showClouds, setShowClouds] = useState(true);
  const [hoverCoords, setHoverCoords] = useState<{ lat: number; lon: number } | null>(null);

  // Refs to access latest callbacks & state inside Three.js event listeners without recreating scene
  const callbacksRef = useRef({ onSelectTree, onPickCoords });
  callbacksRef.current = { onSelectTree, onPickCoords };

  const modeRef = useRef({ plantMode, autoRotate, showClouds });
  modeRef.current = { plantMode, autoRotate, showClouds };

  const sceneObjectsRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    planetGroup: THREE.Group;
    treesGroup: THREE.Group;
    cloudMesh: THREE.Mesh | null;
    reticleMesh: THREE.Mesh;
    globeMesh: THREE.Mesh | null;
    flyTarget: THREE.Vector3 | null;
  } | null>(null);

  // Initialize Three.js Scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 560;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
    camera.position.set(0, 1.8, 7.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.8;
    controls.maxDistance = 13.5;
    controls.enablePan = false;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.55;

    // Lighting
    const ambient = new THREE.AmbientLight('#94a3b8', 0.9);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight('#e0f2fe', '#0f172a', 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fffbeb', 2.1);
    sun.position.set(8, 5, 7);
    scene.add(sun);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.65);
    rimLight.position.set(-7, -3, -6);
    scene.add(rimLight);

    // Starfield
    const starCount = 1400;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 38 + Math.random() * 55;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = 0.75 + Math.random() * 0.25;
      starColors[i * 3] = tint;
      starColors[i * 3 + 1] = tint;
      starColors[i * 3 + 2] = Math.min(1, tint + 0.12);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 0.85 })
    );
    scene.add(stars);

    const planetGroup = new THREE.Group();
    scene.add(planetGroup);

    const treesGroup = new THREE.Group();
    planetGroup.add(treesGroup);

    // Planting reticle
    const reticleGeo = new THREE.RingGeometry(0.11, 0.16, 24);
    const reticleMat = new THREE.MeshBasicMaterial({
      color: '#34d399',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const reticleMesh = new THREE.Mesh(reticleGeo, reticleMat);
    reticleMesh.visible = false;
    planetGroup.add(reticleMesh);

    sceneObjectsRef.current = {
      scene,
      camera,
      controls,
      planetGroup,
      treesGroup,
      cloudMesh: null,
      reticleMesh,
      globeMesh: null,
      flyTarget: null,
    };

    // Raycasting for clicking trees or picking plant coordinates
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (sceneObjectsRef.current) sceneObjectsRef.current.flyTarget = null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const obj = sceneObjectsRef.current;
      if (!obj || !obj.globeMesh) return;
      if (!modeRef.current.plantMode) {
        setHoverCoords(null);
        return;
      }
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(obj.globeMesh, false);
      if (hits.length > 0) {
        const localPoint = obj.planetGroup.worldToLocal(hits[0].point.clone());
        const coords = vector3ToLatLon(localPoint);
        setHoverCoords(coords);
        renderer.domElement.style.cursor = 'crosshair';
      } else {
        setHoverCoords(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Was dragging orbit, not clicking
      const obj = sceneObjectsRef.current;
      if (!obj) return;

      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);

      // First check if user clicked a planted tree
      const treeHits = raycaster.intersectObjects(obj.treesGroup.children, true);
      if (treeHits.length > 0 && !modeRef.current.plantMode) {
        let curr: THREE.Object3D | null = treeHits[0].object;
        while (curr && !curr.userData.treeId) {
          curr = curr.parent;
        }
        if (curr?.userData.treeId) {
          callbacksRef.current.onSelectTree(curr.userData.treeId);
          return;
        }
      }

      // If in plant mode, check globe click
      if (modeRef.current.plantMode && obj.globeMesh) {
        const globeHits = raycaster.intersectObject(obj.globeMesh, false);
        if (globeHits.length > 0) {
          const localPoint = obj.planetGroup.worldToLocal(globeHits[0].point.clone());
          const coords = vector3ToLatLon(localPoint);
          callbacksRef.current.onPickCoords(coords);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      const obj = sceneObjectsRef.current;
      if (!obj) return;

      controls.autoRotate = modeRef.current.autoRotate && !modeRef.current.plantMode;
      if (obj.cloudMesh) {
        obj.cloudMesh.visible = modeRef.current.showClouds;
        obj.cloudMesh.rotation.y = elapsed * 0.018;
      }

      // Orbit moons
      obj.planetGroup.children.forEach((child) => {
        if (child.userData.isMoon) {
          const speed = child.userData.orbitSpeed || 0.25;
          const radius = child.userData.orbitRadius || 4.2;
          const phase = child.userData.orbitPhase || 0;
          const tilt = child.userData.orbitTilt || 0.2;
          const angle = elapsed * speed + phase;
          child.position.set(
            Math.cos(angle) * radius,
            Math.sin(angle * 0.8) * tilt * radius * 0.4,
            Math.sin(angle) * radius
          );
        }
      });

      // Gentle pulse on reticle
      if (obj.reticleMesh.visible) {
        const s = 1 + Math.sin(elapsed * 4.5) * 0.14;
        obj.reticleMesh.scale.set(s, s, 1);
      }

      // Smooth fly-to target
      if (obj.flyTarget) {
        camera.position.lerp(obj.flyTarget, 0.07);
        if (camera.position.distanceTo(obj.flyTarget) < 0.08) {
          obj.flyTarget = null;
        }
      }

      stars.rotation.y = elapsed * 0.004;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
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

  // Rebuild Planet Visuals when `planet` changes
  useEffect(() => {
    const obj = sceneObjectsRef.current;
    if (!obj) return;

    // Clear old planet surface/atmosphere/rings/moons while preserving treesGroup & reticleMesh
    const toRemove = obj.planetGroup.children.filter(
      (c) => c !== obj.treesGroup && c !== obj.reticleMesh
    );
    toRemove.forEach((c) => obj.planetGroup.remove(c));

    const textures = generatePlanetTextures(planet);

    // Core planet sphere
    const globeGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 48);
    const globeMat = new THREE.MeshStandardMaterial({
      map: textures.albedo,
      bumpMap: textures.bump,
      bumpScale: 0.06,
      roughness: planet.biome === 'Oceanic' || planet.biome === 'Crystal' ? 0.45 : 0.78,
      metalness: planet.biome === 'Crystal' ? 0.18 : 0.05,
      emissive: planet.biome === 'Biolume' ? new THREE.Color(planet.surfaceSecondary) : new THREE.Color('#000000'),
      emissiveIntensity: planet.biome === 'Biolume' ? 0.16 : 0,
    });
    const globeMesh = new THREE.Mesh(globeGeo, globeMat);
    obj.planetGroup.add(globeMesh);
    obj.globeMesh = globeMesh;

    // Clouds layer
    const cloudMesh = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS * 1.022, 48, 36),
      new THREE.MeshStandardMaterial({
        map: textures.clouds,
        transparent: true,
        opacity: planet.cloudOpacity,
        depthWrite: false,
      })
    );
    obj.planetGroup.add(cloudMesh);
    obj.cloudMesh = cloudMesh;

    // Atmosphere Fresnel halo
    const atmo = createAtmosphereMesh(planet.atmosphereColor, GLOBE_RADIUS * 1.15);
    obj.planetGroup.add(atmo);

    // Planetary Rings
    if (planet.hasRings && textures.ring) {
      const ringGeo = new THREE.RingGeometry(GLOBE_RADIUS * 1.38, GLOBE_RADIUS * 2.15, 72);
      // Adjust UVs radially so gradient maps from inner to outer edge
      const pos = ringGeo.attributes.position;
      const uv = ringGeo.attributes.uv;
      const v3 = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v3.fromBufferAttribute(pos, i);
        const r = v3.length();
        const u = (r - GLOBE_RADIUS * 1.38) / (GLOBE_RADIUS * 2.15 - GLOBE_RADIUS * 1.38);
        uv.setXY(i, u, 0.5);
      }
      const ringMat = new THREE.MeshBasicMaterial({
        map: textures.ring,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI * 0.42;
      ringMesh.rotation.y = 0.25;
      obj.planetGroup.add(ringMesh);
    }

    // Orbiting Moons
    for (let m = 0; m < planet.moonCount; m++) {
      const moonSize = 0.13 + (m % 2) * 0.07;
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(moonSize, 18, 14),
        new THREE.MeshStandardMaterial({
          color: planet.moonColor,
          roughness: 0.85,
          emissive: planet.biome === 'Biolume' ? planet.moonColor : '#000000',
          emissiveIntensity: 0.15,
        })
      );
      moon.userData = {
        isMoon: true,
        orbitSpeed: 0.16 + m * 0.11,
        orbitRadius: GLOBE_RADIUS * (1.58 + m * 0.34),
        orbitPhase: m * 2.1,
        orbitTilt: (m % 2 === 0 ? 1 : -1) * 0.35,
      };
      obj.planetGroup.add(moon);
    }
  }, [planet]);

  // Rebuild 3D trees mounted on globe surface when trees or selectedTreeId changes
  useEffect(() => {
    const obj = sceneObjectsRef.current;
    if (!obj) return;

    while (obj.treesGroup.children.length > 0) {
      obj.treesGroup.remove(obj.treesGroup.children[0]);
    }

    const up = new THREE.Vector3(0, 1, 0);

    for (const tree of trees) {
      const species = speciesMap.get(tree.speciesId);
      if (!species) continue;

      const wrapper = new THREE.Group();
      wrapper.userData.treeId = tree.id;

      const pos = latLonToVector3(tree.lat, tree.lon, GLOBE_RADIUS - 0.015);
      const normal = pos.clone().normalize();

      wrapper.position.copy(pos);
      wrapper.quaternion.setFromUnitVectors(up, normal);

      const treeMesh = buildTree3D({
        species,
        stage: tree.stage,
        seedNumber: tree.seedNumber,
        released: tree.status === 'released',
        detail: 'low',
      });
      // Scale tree nicely proportional to the planet globe
      const globeTreeScale = 0.14;
      treeMesh.scale.setScalar(globeTreeScale);
      wrapper.add(treeMesh);

      // Selection or Released Beacon Ring on surface
      if (tree.id === selectedTreeId || tree.status === 'released') {
        const isSelected = tree.id === selectedTreeId;
        const beacon = new THREE.Mesh(
          new THREE.RingGeometry(isSelected ? 0.09 : 0.055, isSelected ? 0.13 : 0.078, 24),
          new THREE.MeshBasicMaterial({
            color: isSelected ? '#facc15' : '#34d399',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: isSelected ? 0.95 : 0.68,
          })
        );
        beacon.rotation.x = -Math.PI / 2;
        beacon.position.y = 0.02;
        wrapper.add(beacon);
      }

      obj.treesGroup.add(wrapper);
    }
  }, [trees, speciesMap, selectedTreeId, planet.id]);

  // Update reticle position when pendingCoords or hoverCoords changes
  useEffect(() => {
    const obj = sceneObjectsRef.current;
    if (!obj) return;
    const coords = plantMode ? hoverCoords || pendingCoords : pendingCoords;
    if (!coords) {
      obj.reticleMesh.visible = false;
      return;
    }
    const pos = latLonToVector3(coords.lat, coords.lon, GLOBE_RADIUS + 0.025);
    const normal = pos.clone().normalize();
    obj.reticleMesh.position.copy(pos);
    obj.reticleMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    obj.reticleMesh.visible = true;
  }, [pendingCoords, hoverCoords, plantMode]);

  // Smoothly fly camera toward selectedTree when selectedTreeId changes
  useEffect(() => {
    const obj = sceneObjectsRef.current;
    if (!obj || !selectedTreeId) return;
    const tree = trees.find((t) => t.id === selectedTreeId);
    if (!tree) return;
    const normal = latLonToVector3(tree.lat, tree.lon, 1).normalize();
    const currentDist = obj.camera.position.length();
    const targetDist = Math.min(Math.max(currentDist, 4.9), 6.8);
    obj.flyTarget = normal.multiplyScalar(targetDist);
  }, [selectedTreeId]);

  const handleResetView = () => {
    const obj = sceneObjectsRef.current;
    if (!obj) return;
    obj.flyTarget = new THREE.Vector3(0, 1.8, 7.2);
  };

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-slate-800/80 bg-[radial-gradient(ellipse_at_center,_#0f172a_0%,_#020617_100%)]">
      <div ref={containerRef} className="h-full w-full" />

      {/* Top Left Planet Telemetry Pill */}
      <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-1.5">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/75 px-3.5 py-1.5 text-xs backdrop-blur-md">
          <span
            className="h-2.5 w-2.5 rounded-full shadow-sm"
            style={{ backgroundColor: planet.atmosphereColor, boxShadow: `0 0 10px ${planet.atmosphereColor}` }}
          />
          <span className="font-semibold text-white">{planet.name}</span>
          <span className="text-slate-400">• {planet.biome}</span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-emerald-300">
            {trees.length} {trees.length === 1 ? 'Tree' : 'Trees'}
          </span>
        </div>

        {plantMode && (
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-950/85 px-3.5 py-1.5 text-xs text-emerald-200 shadow-lg backdrop-blur-md">
            <Crosshair className="h-3.5 w-3.5 animate-pulse text-emerald-400" />
            <span>
              Click anywhere on the 3D globe to choose planting spot
              {hoverCoords ? ` (${hoverCoords.lat}°, ${hoverCoords.lon}°)` : ''}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Controls Bar */}
      <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onTogglePlantMode}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium backdrop-blur-md transition ${
              plantMode
                ? 'border border-emerald-400 bg-emerald-500/25 text-emerald-100 shadow-lg shadow-emerald-500/20'
                : 'border border-white/15 bg-slate-950/75 text-slate-200 hover:border-emerald-400/50 hover:text-white'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            {plantMode ? 'Cancel Pick Spot' : 'Pick Spot on Globe'}
          </button>

          <button
            onClick={() => setAutoRotate((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium backdrop-blur-md transition ${
              autoRotate
                ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                : 'border-white/10 bg-slate-950/75 text-slate-400 hover:text-white'
            }`}
          >
            <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} style={{ animationDuration: '8s' }} />
            Orbit
          </button>

          <button
            onClick={() => setShowClouds((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium backdrop-blur-md transition ${
              showClouds
                ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                : 'border-white/10 bg-slate-950/75 text-slate-400 hover:text-white'
            }`}
          >
            <Cloud className="h-3.5 w-3.5" />
            Clouds
          </button>

          <button
            onClick={handleResetView}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-950/75 px-3 py-2 text-xs font-medium text-slate-300 backdrop-blur-md transition hover:border-white/25 hover:text-white"
          >
            <Compass className="h-3.5 w-3.5" />
            Reset Camera
          </button>
        </div>

        <div className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-1.5 text-[11px] text-slate-400 backdrop-blur-md sm:inline-flex">
          <Sparkles className="h-3 w-3 text-amber-300" />
          Drag to orbit • Scroll to zoom • Click a tree to inspect
        </div>
      </div>
    </div>
  );
};
