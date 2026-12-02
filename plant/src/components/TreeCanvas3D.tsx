import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { GrowthStageIndex, LightingMood, PlanetSpec, TreeSpecies } from '../types';
import { buildTree3D } from '../three/treeBuilder';
import { Sun, Sunrise, Sunset, Moon } from 'lucide-react';

interface TreeCanvas3DProps {
  species: TreeSpecies;
  planet: PlanetSpec;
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
  dawn: {
    bg: 'radial-gradient(circle at 50% 35%, #4c1d95 0%, #1e1b4b 45%, #090d16 100%)',
    sunColor: '#fda4af',
    sunIntensity: 1.9,
    ambient: '#fbcfe8',
    ambientInt: 0.9,
    label: 'Dawn',
  },
  daylight: {
    bg: 'radial-gradient(circle at 50% 35%, #0c4a6e 0%, #0f172a 55%, #030712 100%)',
    sunColor: '#fffbeb',
    sunIntensity: 2.3,
    ambient: '#bae6fd',
    ambientInt: 1.05,
    label: 'Daylight',
  },
  golden: {
    bg: 'radial-gradient(circle at 50% 35%, #7c2d12 0%, #1c1917 52%, #090d16 100%)',
    sunColor: '#fbbf24',
    sunIntensity: 2.2,
    ambient: '#fed7aa',
    ambientInt: 0.85,
    label: 'Golden Hour',
  },
  night: {
    bg: 'radial-gradient(circle at 50% 35%, #0f172a 0%, #020617 70%, #000000 100%)',
    sunColor: '#67e8f9',
    sunIntensity: 0.95,
    ambient: '#334155',
    ambientInt: 0.7,
    label: 'Biolume Night',
  },
};

export const TreeCanvas3D: React.FC<TreeCanvas3DProps> = ({
  species,
  planet,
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
    islandHolder: THREE.Group;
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
    const h = container.clientHeight || 480;

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    camera.position.set(4.1, 2.7, 4.9);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.25, 0);
    controls.minDistance = 2.6;
    controls.maxDistance = 10.5;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.75;

    const ambientLight = new THREE.HemisphereLight('#bae6fd', '#1e293b', 1.0);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight('#fffbeb', 2.2);
    sunLight.position.set(5, 8, 5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    scene.add(sunLight);

    const rim = new THREE.DirectionalLight('#34d399', 0.65);
    rim.position.set(-5, 3, -5);
    scene.add(rim);

    const islandHolder = new THREE.Group();
    scene.add(islandHolder);

    const treeHolder = new THREE.Group();
    scene.add(treeHolder);

    // Ambient floating fireflies / pollen motes
    const moteCount = 70;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.6 + Math.random() * 2.2;
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.2 + Math.random() * 3.8;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: '#fde68a',
      size: 0.06,
      transparent: true,
      opacity: 0.75,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    refs.current = {
      scene,
      treeHolder,
      islandHolder,
      sunLight,
      ambientLight,
      burstParticles: null,
      burstAge: 0,
    };

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const nw = container.clientWidth || 640;
      const nh = container.clientHeight || 480;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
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

      // Gentle wind sway on canopy
      const treeObj = r.treeHolder.children[0];
      if (treeObj) {
        const canopy = treeObj.getObjectByName('canopy-sway');
        if (canopy) {
          canopy.rotation.z = Math.sin(elapsed * 1.35) * 0.028;
          canopy.rotation.x = Math.cos(elapsed * 1.05) * 0.018;
        }
        const halo = treeObj.getObjectByName('luminary-halo');
        if (halo) {
          halo.rotation.z = elapsed * 0.6;
        }
      }

      // Floating motes
      motes.rotation.y = elapsed * 0.14;
      motes.position.y = Math.sin(elapsed * 0.9) * 0.12;

      // Celebration burst animation
      if (r.burstParticles) {
        r.burstAge += dt;
        const positions = r.burstParticles.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < positions.count; i++) {
          const vx = (positions.getX(i) * 0.025);
          const vy = 0.035;
          const vz = (positions.getZ(i) * 0.025);
          positions.setXYZ(i, positions.getX(i) + vx, positions.getY(i) + vy, positions.getZ(i) + vz);
        }
        positions.needsUpdate = true;
        const mat = r.burstParticles.material as THREE.PointsMaterial;
        mat.opacity = Math.max(0, 1 - r.burstAge / 1.8);
        if (r.burstAge > 1.8) {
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

  // Update Pedestal Island for active Planet Biome
  useEffect(() => {
    const r = refs.current;
    if (!r) return;
    while (r.islandHolder.children.length > 0) {
      r.islandHolder.remove(r.islandHolder.children[0]);
    }

    // Top turf disc matching planet primary surface
    const turf = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.68, 0.24, 32),
      new THREE.MeshStandardMaterial({
        color: planet.surfacePrimary,
        roughness: 0.88,
        flatShading: true,
      })
    );
    turf.position.y = -0.12;
    turf.receiveShadow = true;
    r.islandHolder.add(turf);

    // Rock underside cone
    const rock = new THREE.Mesh(
      new THREE.ConeGeometry(1.66, 1.25, 12),
      new THREE.MeshStandardMaterial({
        color: '#334155',
        roughness: 0.95,
        flatShading: true,
      })
    );
    rock.rotation.x = Math.PI;
    rock.position.y = -0.86;
    r.islandHolder.add(rock);

    // Decorative biome stones
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + 0.5;
      const stone = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.14 + (i % 2) * 0.06, 0),
        new THREE.MeshStandardMaterial({
          color: planet.surfaceSecondary,
          roughness: 0.8,
          flatShading: true,
        })
      );
      stone.position.set(Math.cos(a) * 1.15, 0.04, Math.sin(a) * 1.15);
      stone.castShadow = true;
      r.islandHolder.add(stone);
    }
  }, [planet]);

  // Rebuild 3D Tree when species / stage / released changes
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

  // Update Lighting Mood
  useEffect(() => {
    const r = refs.current;
    if (!r) return;
    const preset = MOOD_PRESETS[mood];
    r.sunLight.color.set(preset.sunColor);
    r.sunLight.intensity = preset.sunIntensity;
    r.ambientLight.color.set(preset.ambient);
    r.ambientLight.intensity = preset.ambientInt;
  }, [mood]);

  // Trigger celebratory particle burst when burstKey increments
  useEffect(() => {
    if (burstKey === 0) return;
    const r = refs.current;
    if (!r) return;
    if (r.burstParticles) {
      r.scene.remove(r.burstParticles);
    }
    const count = 90;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const rad = 0.15 + Math.random() * 0.85;
      pos[i * 3] = Math.cos(a) * rad;
      pos[i * 3 + 1] = 0.2 + Math.random() * 1.8;
      pos[i * 3 + 2] = Math.sin(a) * rad;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: species.accentColor,
      size: 0.12,
      transparent: true,
      opacity: 1,
    });
    const pts = new THREE.Points(geo, mat);
    r.scene.add(pts);
    r.burstParticles = pts;
    r.burstAge = 0;
  }, [burstKey, species.accentColor]);

  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-2xl border border-slate-800/80 transition-colors duration-700"
      style={{ background: MOOD_PRESETS[mood].bg }}
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Top Left Species Tag */}
      <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-1">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/70 px-3.5 py-1.5 text-xs backdrop-blur-md">
          <span className="font-semibold text-white">{species.name}</span>
          <span className="italic text-slate-400">{species.scientificName}</span>
          {species.bioluminescent && (
            <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-medium text-cyan-300">
              Bioluminescent
            </span>
          )}
        </div>
      </div>

      {/* Bottom Lighting Mood Switcher */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-slate-950/75 p-1 backdrop-blur-md">
          {(
            [
              { id: 'dawn', Icon: Sunrise, label: 'Dawn' },
              { id: 'daylight', Icon: Sun, label: 'Day' },
              { id: 'golden', Icon: Sunset, label: 'Golden' },
              { id: 'night', Icon: Moon, label: 'Night' },
            ] as const
          ).map(({ id, Icon, label }) => (
            <button
              key={id}
              onClick={() => onChangeMood(id)}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                mood === id
                  ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <span className="hidden rounded-lg border border-white/10 bg-slate-950/65 px-2.5 py-1 text-[11px] text-slate-400 backdrop-blur-md sm:inline">
          Drag to rotate 3D tree
        </span>
      </div>
    </div>
  );
};
