import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { GrowthStageIndex, LightingMood, TreeSpecies } from '../types';
import { buildTree3D } from '../three/treeBuilder';
import { Sun, Sunrise, Sunset, CloudMoon } from 'lucide-react';

interface TreeCanvas3DProps {
  species: TreeSpecies;
  stage: GrowthStageIndex;
  seedNumber: number;
  released: boolean;
  mood: LightingMood;
  burstKey: number;
  onChangeMood: (mood: LightingMood) => void;
}

const MOOD_PRESETS: Record<
  LightingMood,
  { bg: string; sunColor: string; sunIntensity: number; ambient: string; ambientInt: number; label: string }
> = {
  morning: {
    bg: '#e0f2fe',
    sunColor: '#fffbeb',
    sunIntensity: 1.9,
    ambient: '#e0f2fe',
    ambientInt: 1.15,
    label: 'Morning',
  },
  daylight: {
    bg: '#d7ebfc',
    sunColor: '#ffffff',
    sunIntensity: 2.2,
    ambient: '#bae6fd',
    ambientInt: 1.25,
    label: 'Daylight',
  },
  afternoon: {
    bg: '#e5effb',
    sunColor: '#fef3c7',
    sunIntensity: 2.0,
    ambient: '#dbeafe',
    ambientInt: 1.05,
    label: 'Afternoon',
  },
  evening: {
    bg: '#c7ddf5',
    sunColor: '#93c5fd',
    sunIntensity: 1.35,
    ambient: '#bfdbfe',
    ambientInt: 0.95,
    label: 'Blue Dusk',
  },
};

export const TreeCanvas3D: React.FC<TreeCanvas3DProps> = ({
  species,
  stage,
  seedNumber,
  released,
  mood,
  burstKey,
  onChangeMood,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const refs = useRef<{
    scene: THREE.Scene;
    treeHolder: THREE.Group;
    sunLight: THREE.DirectionalLight;
    ambientLight: THREE.HemisphereLight;
    burstParticles: THREE.Points | null;
    burstAge: number;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 440;

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    camera.position.set(4.1, 2.7, 4.9);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.25, 0);
    controls.minDistance = 2.6;
    controls.maxDistance = 10.5;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.7;

    const ambientLight = new THREE.HemisphereLight('#e0f2fe', '#93c5fd', 1.15);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight('#ffffff', 2.1);
    sunLight.position.set(5, 8, 5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    scene.add(sunLight);

    // Light-blue & crisp meadow floating pedestal
    const islandHolder = new THREE.Group();
    const turf = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.68, 0.24, 32),
      new THREE.MeshStandardMaterial({ color: '#6ee7b7', roughness: 0.85, flatShading: true })
    );
    turf.position.y = -0.12;
    turf.receiveShadow = true;
    islandHolder.add(turf);

    const baseRim = new THREE.Mesh(
      new THREE.ConeGeometry(1.66, 1.15, 16),
      new THREE.MeshStandardMaterial({ color: '#bfdbfe', roughness: 0.75, flatShading: true })
    );
    baseRim.rotation.x = Math.PI;
    baseRim.position.y = -0.81;
    islandHolder.add(baseRim);

    for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + 0.4;
      const stone = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.13 + (i % 2) * 0.05, 0),
        new THREE.MeshStandardMaterial({ color: '#eff6ff', roughness: 0.75, flatShading: true })
      );
      stone.position.set(Math.cos(a) * 1.15, 0.04, Math.sin(a) * 1.15);
      stone.castShadow = true;
      islandHolder.add(stone);
    }
    scene.add(islandHolder);

    const treeHolder = new THREE.Group();
    scene.add(treeHolder);

    // Gentle floating light-blue motes
    const moteCount = 55;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.6 + Math.random() * 2.1;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.2 + Math.random() * 3.6;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({ color: '#ffffff', size: 0.065, transparent: true, opacity: 0.85 })
    );
    scene.add(motes);

    refs.current = {
      scene,
      treeHolder,
      sunLight,
      ambientLight,
      burstParticles: null,
      burstAge: 0,
    };

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const nw = container.clientWidth || 640;
      const nh = container.clientHeight || 440;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = clock.getDelta();
      const elapsed = clock.getElapsedTime();
      const r = refs.current;
      if (!r) return;

      const treeObj = r.treeHolder.children[0];
      if (treeObj) {
        const canopy = treeObj.getObjectByName('canopy-sway');
        if (canopy) {
          canopy.rotation.z = Math.sin(elapsed * 1.35) * 0.028;
          canopy.rotation.x = Math.cos(elapsed * 1.05) * 0.018;
        }
      }

      motes.rotation.y = elapsed * 0.14;
      motes.position.y = Math.sin(elapsed * 0.9) * 0.1;

      if (r.burstParticles) {
        r.burstAge += dt;
        const positions = r.burstParticles.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < positions.count; i++) {
          positions.setXYZ(
            i,
            positions.getX(i) * 1.022,
            positions.getY(i) + 0.032,
            positions.getZ(i) * 1.022
          );
        }
        positions.needsUpdate = true;
        const mat = r.burstParticles.material as THREE.PointsMaterial;
        mat.opacity = Math.max(0, 1 - r.burstAge / 1.6);
        if (r.burstAge > 1.6) {
          r.scene.remove(r.burstParticles);
          r.burstParticles = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const r = refs.current;
    if (!r) return;
    while (r.treeHolder.children.length > 0) {
      r.treeHolder.remove(r.treeHolder.children[0]);
    }
    const treeMesh = buildTree3D({
      species,
      stage,
      seedNumber,
      released,
      detail: 'high',
    });
    r.treeHolder.add(treeMesh);
  }, [species, stage, seedNumber, released]);

  useEffect(() => {
    const r = refs.current;
    if (!r) return;
    const preset = MOOD_PRESETS[mood];
    r.sunLight.color.set(preset.sunColor);
    r.sunLight.intensity = preset.sunIntensity;
    r.ambientLight.color.set(preset.ambient);
    r.ambientLight.intensity = preset.ambientInt;
  }, [mood]);

  useEffect(() => {
    if (burstKey === 0) return;
    const r = refs.current;
    if (!r) return;
    if (r.burstParticles) r.scene.remove(r.burstParticles);
    const count = 80;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = 0.15 + Math.random() * 0.85;
      pos[i * 3] = Math.cos(a) * rad;
      pos[i * 3 + 1] = 0.2 + Math.random() * 1.6;
      pos[i * 3 + 2] = Math.sin(a) * rad;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: '#2563eb',
      size: 0.11,
      transparent: true,
      opacity: 1,
    });
    const pts = new THREE.Points(geo, mat);
    r.scene.add(pts);
    r.burstParticles = pts;
    r.burstAge = 0;
  }, [burstKey]);

  return (
    <div
      className="neu-surface relative h-full w-full overflow-hidden rounded-3xl transition-colors duration-500"
      style={{ backgroundColor: MOOD_PRESETS[mood].bg }}
    >
      <div ref={containerRef} className="h-full w-full touch-none" />

      {/* Top Left Species Tag */}
      <div className="pointer-events-none absolute left-3 top-3 sm:left-4 sm:top-4">
        <div className="neu-surface-sm inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs">
          <span className="font-bold text-[#0f2942]">{species.name}</span>
          <span className="hidden italic text-[#33506e] sm:inline">{species.scientificName}</span>
        </div>
      </div>

      {/* Bottom Sky Mood Switcher */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
        <div className="neu-surface-sm flex items-center gap-1 rounded-2xl p-1">
          {(
            [
              { id: 'morning', Icon: Sunrise, label: 'Morning' },
              { id: 'daylight', Icon: Sun, label: 'Day' },
              { id: 'afternoon', Icon: Sunset, label: 'Soft' },
              { id: 'evening', Icon: CloudMoon, label: 'Dusk' },
            ] as const
          ).map(({ id, Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangeMood(id)}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                mood === id
                  ? 'bg-[#2563eb] text-white shadow-sm'
                  : 'text-[#33506e] hover:text-[#0f2942]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <span className="neu-surface-sm hidden rounded-xl px-3 py-1.5 text-[11px] font-medium text-[#33506e] sm:inline">
          Drag to orbit 3D tree
        </span>
      </div>
    </div>
  );
};
