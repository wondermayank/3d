import * as THREE from 'three';
import type { GrowthStageIndex, TreeSpecies } from '../types';
import { createRng } from '../utils/noise';

export interface BuildTreeOptions {
  species: TreeSpecies;
  stage: GrowthStageIndex;
  seedNumber?: number;
  released?: boolean;
  detail?: 'low' | 'high';
}

function makeMaterial(
  color: string,
  options: {
    roughness?: number;
    metalness?: number;
    emissive?: string;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    flatShading?: boolean;
  } = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: options.roughness ?? 0.85,
    metalness: options.metalness ?? 0.05,
    emissive: options.emissive ? new THREE.Color(options.emissive) : new THREE.Color('#000000'),
    emissiveIntensity: options.emissiveIntensity ?? 0,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    flatShading: options.flatShading ?? true,
  });
}

function addBranchCylinder(
  parent: THREE.Object3D,
  start: THREE.Vector3,
  end: THREE.Vector3,
  rBottom: number,
  rTop: number,
  material: THREE.Material,
  radialSegments = 7
) {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  if (len < 0.001) return;

  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(start).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

/**
 * Builds a procedural 3D tree mesh group centered at (0,0,0) growing upward along +Y.
 * Unit height at stage 5 is roughly ~3.2 - 4.2 units (can be scaled cleanly for globe vs studio).
 */
export function buildTree3D(opts: BuildTreeOptions): THREE.Group {
  const { species, stage, seedNumber = 42, released = false, detail = 'high' } = opts;
  const rng = createRng(seedNumber + stage * 13);
  const group = new THREE.Group();
  group.name = 'procedural-tree';

  const isHigh = detail === 'high';
  const segs = isHigh ? 8 : 5;
  const isGlow = species.bioluminescent || stage === 5;
  const glowFactor = species.bioluminescent ? (stage === 5 ? 0.65 : 0.4) : stage === 5 ? 0.14 : 0;

  const barkMat = makeMaterial(species.barkColor, { roughness: 0.92 });
  const leafMat1 = makeMaterial(species.leafPrimary, {
    roughness: species.silhouette === 'crystal' ? 0.25 : 0.78,
    metalness: species.silhouette === 'crystal' ? 0.3 : 0.04,
    emissive: isGlow ? species.leafPrimary : undefined,
    emissiveIntensity: glowFactor,
    transparent: species.silhouette === 'crystal',
    opacity: species.silhouette === 'crystal' ? 0.88 : 1,
  });
  const leafMat2 = makeMaterial(species.leafSecondary, {
    roughness: species.silhouette === 'crystal' ? 0.2 : 0.82,
    metalness: species.silhouette === 'crystal' ? 0.25 : 0.04,
    emissive: isGlow ? species.leafSecondary : undefined,
    emissiveIntensity: glowFactor * 0.9,
  });
  const accentMat = makeMaterial(species.accentColor, {
    roughness: 0.45,
    emissive: species.bioluminescent || released || stage === 5 ? species.accentColor : undefined,
    emissiveIntensity: species.bioluminescent ? 0.85 : released ? 0.45 : stage === 5 ? 0.35 : 0,
  });

  // STAGE 0: Seed
  if (stage === 0) {
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, segs + 4, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
      makeMaterial('#4b3621', { roughness: 0.95 })
    );
    mound.scale.set(1.2, 0.55, 1.2);
    group.add(mound);

    const seed = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), accentMat);
    seed.position.y = 0.22;
    seed.scale.set(0.85, 1.35, 0.85);
    seed.castShadow = true;
    group.add(seed);
    return group;
  }

  // STAGE 1: Sprout
  if (stage === 1) {
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.05, 0.28, 0.02),
      new THREE.Vector3(-0.02, 0.56, 0),
    ]);
    const stem = new THREE.Mesh(
      new THREE.TubeGeometry(stemCurve, 6, 0.045, 6, false),
      makeMaterial('#65a30d', { roughness: 0.7 })
    );
    stem.castShadow = true;
    group.add(stem);

    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 5), leafMat1);
      leaf.scale.set(1.5, 0.35, 0.85);
      leaf.position.set(side * 0.17, 0.56, 0);
      leaf.rotation.z = side * 0.35;
      leaf.castShadow = true;
      group.add(leaf);
    }
    return group;
  }

  // Growth scale for stages 2..5
  const stageScale = stage === 2 ? 0.48 : stage === 3 ? 0.72 : stage === 4 ? 0.92 : 1.08;
  const canopyGroup = new THREE.Group();
  canopyGroup.name = 'canopy-sway';
  group.add(canopyGroup);

  const addFoliageBlob = (
    pos: THREE.Vector3,
    radius: number,
    scaleVec: [number, number, number] = [1, 0.85, 1],
    useAccent = false
  ) => {
    const geo =
      species.silhouette === 'crystal'
        ? new THREE.OctahedronGeometry(radius, 0)
        : new THREE.IcosahedronGeometry(radius, isHigh ? 1 : 0);
    const mat = useAccent ? accentMat : rng() > 0.45 ? leafMat1 : leafMat2;
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(pos);
    m.scale.set(...scaleVec);
    m.rotation.set(rng() * 0.6, rng() * Math.PI, rng() * 0.6);
    m.castShadow = true;
    m.receiveShadow = true;
    canopyGroup.add(m);
  };

  const sil = species.silhouette;

  // Build silhouette-specific geometry
  if (sil === 'conifer' || sil === 'redwood') {
    const height = (sil === 'redwood' ? 3.9 : 3.2) * stageScale;
    const baseRadius = (sil === 'redwood' ? 0.34 : 0.22) * stageScale;
    addBranchCylinder(
      group,
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, height * 0.92, 0),
      baseRadius,
      baseRadius * 0.16,
      barkMat,
      segs
    );

    const tiers = stage === 2 ? 3 : stage === 3 ? 5 : isHigh ? 7 : 5;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1 || 1);
      const y = height * (0.28 + t * 0.68);
      const coneR = (1.15 - t * 0.78) * (sil === 'redwood' ? 1.1 : 1.0) * stageScale;
      const coneH = (height / tiers) * 1.55;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(coneR, coneH, isHigh ? 9 : 6),
        i % 2 === 0 ? leafMat1 : leafMat2
      );
      cone.position.y = y;
      cone.rotation.y = i * 0.5;
      cone.castShadow = true;
      cone.receiveShadow = true;
      canopyGroup.add(cone);
    }
  } else if (sil === 'palm') {
    const height = 3.1 * stageScale;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.22 * stageScale, height * 0.35, 0.08),
      new THREE.Vector3(0.35 * stageScale, height * 0.72, -0.05),
      new THREE.Vector3(0.26 * stageScale, height, 0),
    ]);
    const trunk = new THREE.Mesh(
      new THREE.TubeGeometry(curve, isHigh ? 14 : 8, 0.14 * stageScale, segs, false),
      barkMat
    );
    trunk.castShadow = true;
    group.add(trunk);

    const apex = new THREE.Vector3(0.26 * stageScale, height, 0);
    const frondCount = stage === 2 ? 5 : isHigh ? 9 : 6;
    for (let i = 0; i < frondCount; i++) {
      const angle = (i / frondCount) * Math.PI * 2 + rng() * 0.2;
      const frondGroup = new THREE.Group();
      frondGroup.position.copy(apex);
      frondGroup.rotation.y = angle;
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.24 * stageScale, 1.35 * stageScale, 4),
        i % 2 === 0 ? leafMat1 : leafMat2
      );
      frond.rotation.z = -Math.PI * 0.62;
      frond.position.set(0.58 * stageScale, -0.1 * stageScale, 0);
      frond.scale.set(0.35, 1, 1.2);
      frond.castShadow = true;
      frondGroup.add(frond);
      canopyGroup.add(frondGroup);
    }
    if (stage >= 4) {
      for (let c = 0; c < 3; c++) {
        const a = (c / 3) * Math.PI * 2;
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.11 * stageScale, 6, 6), accentMat);
        fruit.position.set(apex.x + Math.cos(a) * 0.14, apex.y - 0.14, Math.sin(a) * 0.14);
        canopyGroup.add(fruit);
      }
    }
  } else if (sil === 'baobab') {
    const height = 2.8 * stageScale;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38 * stageScale, 0.62 * stageScale, height * 0.68, segs + 2),
      barkMat
    );
    trunk.position.y = height * 0.34;
    trunk.castShadow = true;
    group.add(trunk);

    const top = new THREE.Vector3(0, height * 0.65, 0);
    const branchCount = isHigh ? 6 : 4;
    for (let i = 0; i < branchCount; i++) {
      const a = (i / branchCount) * Math.PI * 2 + rng() * 0.3;
      const end = new THREE.Vector3(
        Math.cos(a) * 0.9 * stageScale,
        height * (0.9 + rng() * 0.15),
        Math.sin(a) * 0.9 * stageScale
      );
      addBranchCylinder(group, top, end, 0.16 * stageScale, 0.06 * stageScale, barkMat, segs);
      addFoliageBlob(end, 0.42 * stageScale, [1.35, 0.55, 1.35]);
    }
    addFoliageBlob(new THREE.Vector3(0, height * 0.98, 0), 0.55 * stageScale, [1.4, 0.6, 1.4]);
  } else if (sil === 'cypress') {
    const height = 3.4 * stageScale;
    addBranchCylinder(
      group,
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, height * 0.7, 0),
      0.16 * stageScale,
      0.05 * stageScale,
      barkMat,
      segs
    );
    const layers = isHigh ? 6 : 4;
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1 || 1);
      const r = Math.sin(t * Math.PI * 0.85 + 0.2) * 0.52 * stageScale;
      addFoliageBlob(
        new THREE.Vector3(0, height * (0.22 + t * 0.72), 0),
        Math.max(0.18, r),
        [0.85, 1.45, 0.85]
      );
    }
  } else if (sil === 'weeping') {
    const height = 2.9 * stageScale;
    addBranchCylinder(
      group,
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08 * stageScale, height * 0.58, 0),
      0.24 * stageScale,
      0.12 * stageScale,
      barkMat,
      segs
    );
    const crownCenter = new THREE.Vector3(0.08 * stageScale, height * 0.7, 0);
    addFoliageBlob(crownCenter, 0.75 * stageScale, [1.25, 0.7, 1.25]);
    const curtainCount = isHigh ? 12 : 7;
    for (let i = 0; i < curtainCount; i++) {
      const a = (i / curtainCount) * Math.PI * 2;
      const dist = (0.55 + rng() * 0.45) * stageScale;
      const strandLen = (1.1 + rng() * 0.75) * stageScale;
      const strand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06 * stageScale, 0.02 * stageScale, strandLen, 5),
        i % 3 === 0 ? accentMat : i % 2 === 0 ? leafMat1 : leafMat2
      );
      strand.position.set(
        crownCenter.x + Math.cos(a) * dist,
        crownCenter.y - strandLen * 0.45,
        crownCenter.z + Math.sin(a) * dist
      );
      strand.castShadow = true;
      canopyGroup.add(strand);
    }
  } else if (sil === 'bonsai') {
    const height = 2.1 * stageScale;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.35 * stageScale, height * 0.28, 0.14 * stageScale),
      new THREE.Vector3(0.32 * stageScale, height * 0.6, -0.1 * stageScale),
      new THREE.Vector3(0.05 * stageScale, height * 0.9, 0),
    ]);
    const trunk = new THREE.Mesh(
      new THREE.TubeGeometry(curve, isHigh ? 14 : 8, 0.14 * stageScale, segs, false),
      barkMat
    );
    trunk.castShadow = true;
    group.add(trunk);
    const pads: [number, number, number, number][] = [
      [-0.45, 0.48, 0.15, 0.46],
      [0.45, 0.72, -0.12, 0.52],
      [0.05, 0.98, 0, 0.62],
    ];
    for (const [px, py, pz, r] of pads) {
      addFoliageBlob(
        new THREE.Vector3(px * stageScale, py * height, pz * stageScale),
        r * stageScale,
        [1.45, 0.42, 1.35]
      );
    }
    if (stage >= 4) {
      addFoliageBlob(new THREE.Vector3(0.18 * stageScale, height * 1.05, 0.12 * stageScale), 0.18 * stageScale, [1, 0.8, 1], true);
    }
  } else if (sil === 'mangrove') {
    const height = 2.6 * stageScale;
    const hub = new THREE.Vector3(0, height * 0.44, 0);
    const rootCount = isHigh ? 8 : 5;
    for (let i = 0; i < rootCount; i++) {
      const a = (i / rootCount) * Math.PI * 2 + rng() * 0.2;
      const foot = new THREE.Vector3(Math.cos(a) * 0.75 * stageScale, 0, Math.sin(a) * 0.75 * stageScale);
      const mid = new THREE.Vector3(Math.cos(a) * 0.4 * stageScale, height * 0.25, Math.sin(a) * 0.4 * stageScale);
      addBranchCylinder(group, foot, mid, 0.08 * stageScale, 0.07 * stageScale, barkMat, 6);
      addBranchCylinder(group, mid, hub, 0.07 * stageScale, 0.09 * stageScale, barkMat, 6);
    }
    addBranchCylinder(group, hub, new THREE.Vector3(0, height * 0.72, 0), 0.18 * stageScale, 0.12 * stageScale, barkMat, segs);
    const clusterCount = isHigh ? 6 : 4;
    for (let i = 0; i < clusterCount; i++) {
      const a = (i / clusterCount) * Math.PI * 2;
      addFoliageBlob(
        new THREE.Vector3(Math.cos(a) * 0.55 * stageScale, height * 0.78, Math.sin(a) * 0.55 * stageScale),
        0.52 * stageScale,
        [1.2, 0.75, 1.2]
      );
    }
    addFoliageBlob(new THREE.Vector3(0, height * 0.9, 0), 0.62 * stageScale, [1.25, 0.75, 1.25]);
  } else if (sil === 'crystal') {
    const height = 3.2 * stageScale;
    const shardCount = isHigh ? 7 : 4;
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2;
      const tilt = i === 0 ? 0 : 0.28 + rng() * 0.25;
      const h = (i === 0 ? height : height * (0.55 + rng() * 0.35));
      const shard = new THREE.Mesh(
        new THREE.ConeGeometry(0.22 * stageScale, h, 5),
        i % 3 === 0 ? accentMat : i % 2 === 0 ? leafMat1 : leafMat2
      );
      shard.position.set(Math.cos(a) * 0.22 * stageScale, h * 0.48, Math.sin(a) * 0.22 * stageScale);
      shard.rotation.z = Math.cos(a) * tilt;
      shard.rotation.x = Math.sin(a) * tilt;
      shard.castShadow = true;
      canopyGroup.add(shard);
    }
  } else if (sil === 'dragonblood' || sil === 'umbrella') {
    const height = (sil === 'dragonblood' ? 2.5 : 2.8) * stageScale;
    addBranchCylinder(
      group,
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, height * 0.55, 0),
      0.24 * stageScale,
      0.15 * stageScale,
      barkMat,
      segs
    );
    const hub = new THREE.Vector3(0, height * 0.52, 0);
    const ribs = isHigh ? 7 : 5;
    for (let i = 0; i < ribs; i++) {
      const a = (i / ribs) * Math.PI * 2;
      const end = new THREE.Vector3(Math.cos(a) * 0.95 * stageScale, height * 0.84, Math.sin(a) * 0.95 * stageScale);
      addBranchCylinder(group, hub, end, 0.09 * stageScale, 0.04 * stageScale, barkMat, 5);
      addFoliageBlob(end, 0.45 * stageScale, [1.45, 0.35, 1.45]);
    }
    addFoliageBlob(new THREE.Vector3(0, height * 0.9, 0), 0.75 * stageScale, [1.7, 0.38, 1.7]);
  } else if (sil === 'birch') {
    const height = 3.1 * stageScale;
    const stems = stage >= 3 ? 3 : 2;
    for (let s = 0; s < stems; s++) {
      const a = (s / stems) * Math.PI * 2;
      const base = new THREE.Vector3(Math.cos(a) * 0.12 * stageScale, 0, Math.sin(a) * 0.12 * stageScale);
      const top = new THREE.Vector3(Math.cos(a) * 0.38 * stageScale, height * (0.82 + s * 0.08), Math.sin(a) * 0.38 * stageScale);
      addBranchCylinder(group, base, top, 0.09 * stageScale, 0.03 * stageScale, barkMat, segs);
      addFoliageBlob(top, 0.45 * stageScale, [1.05, 1.15, 1.05]);
      addFoliageBlob(
        top.clone().add(new THREE.Vector3(0.22 * stageScale, -0.35 * stageScale, 0.15 * stageScale)),
        0.34 * stageScale,
        [1, 1.1, 1]
      );
    }
  } else {
    // 'oak' and 'sakura' default lush branching canopy
    const height = (sil === 'sakura' ? 2.7 : 3.0) * stageScale;
    const trunkTop = new THREE.Vector3(0.05 * stageScale, height * 0.46, 0);
    addBranchCylinder(
      group,
      new THREE.Vector3(0, 0, 0),
      trunkTop,
      0.26 * stageScale,
      0.16 * stageScale,
      barkMat,
      segs
    );

    // Root flares
    if (stage >= 3 && isHigh) {
      for (let r = 0; r < 4; r++) {
        const a = (r / 4) * Math.PI * 2 + 0.4;
        addBranchCylinder(
          group,
          new THREE.Vector3(Math.cos(a) * 0.36 * stageScale, 0, Math.sin(a) * 0.36 * stageScale),
          new THREE.Vector3(0, 0.26 * stageScale, 0),
          0.08 * stageScale,
          0.05 * stageScale,
          barkMat,
          5
        );
      }
    }

    const bCount = stage === 2 ? 3 : isHigh ? 5 : 4;
    for (let i = 0; i < bCount; i++) {
      const a = (i / bCount) * Math.PI * 2 + rng() * 0.35;
      const spread = (0.65 + rng() * 0.3) * stageScale;
      const bEnd = new THREE.Vector3(
        Math.cos(a) * spread,
        height * (0.72 + rng() * 0.15),
        Math.sin(a) * spread
      );
      addBranchCylinder(group, trunkTop, bEnd, 0.11 * stageScale, 0.045 * stageScale, barkMat, 6);
      addFoliageBlob(bEnd, (0.48 + rng() * 0.15) * stageScale, [1.25, 0.82, 1.25]);
      if (sil === 'sakura' || stage >= 4) {
        addFoliageBlob(
          bEnd.clone().add(new THREE.Vector3((rng() - 0.5) * 0.3, 0.18 * stageScale, (rng() - 0.5) * 0.3)),
          0.22 * stageScale,
          [1, 0.9, 1],
          true
        );
      }
    }
    addFoliageBlob(new THREE.Vector3(0, height * 0.92, 0), 0.62 * stageScale, [1.3, 0.85, 1.3]);
  }

  // Released / Ancient Luminary halo ring
  if (released || stage === 5) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.95 * stageScale, 0.022, 6, isHigh ? 32 : 16),
      makeMaterial(species.accentColor, {
        emissive: species.accentColor,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.72,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.08;
    halo.name = 'luminary-halo';
    group.add(halo);
  }

  return group;
}
