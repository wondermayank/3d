import LZString from 'lz-string';
import { GROWTH_STAGES, type GrowthStageIndex, type PlantedTree, type ShareBundle } from '../types';

const STORAGE_KEY = 'wondergrove_3d_world_v2';

export interface WorldState {
  trees: PlantedTree[];
}

export function computeStageFromXp(xp: number): GrowthStageIndex {
  let stage: GrowthStageIndex = 0;
  for (const s of GROWTH_STAGES) {
    if (xp >= s.minXp) stage = s.index;
  }
  return stage;
}

export function generateCertificateId(): string {
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `WG-3D-${rand}`;
}

export function createStarterTrees(): PlantedTree[] {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000).toISOString();

  return [
    {
      id: 'starter-oak-1',
      certificateId: 'WG-3D-OAK01',
      speciesId: 'tree-01',
      customName: 'Heartwood Guardian',
      planterName: 'Mayank',
      dedicatedTo: 'Every Nature Lover',
      dedicationMessage: 'May these roots hold steady and shelter life for generations.',
      x: -7.5,
      z: -6.0,
      plantedAt: daysAgo(12),
      releasedAt: daysAgo(2),
      status: 'released',
      stage: 5,
      xp: 420,
      hydration: 92,
      sunlight: 95,
      soilVitality: 94,
      careCount: 9,
      seedNumber: 101,
      journey: [
        { id: 'j1', timestamp: daysAgo(12), type: 'planted', note: 'Planted seed in sunlit meadow soil.', stage: 0 },
        { id: 'j2', timestamp: daysAgo(8), type: 'watered', note: 'Fresh spring rain awakened the sprout.', stage: 1 },
        { id: 'j3', timestamp: daysAgo(4), type: 'milestone', note: 'Reached Mature Canopy under clear blue skies.', stage: 4 },
        { id: 'j4', timestamp: daysAgo(2), type: 'released', note: 'Released permanently into WonderGrove 3D World.', stage: 5 },
      ],
    },
    {
      id: 'starter-sakura-2',
      certificateId: 'WG-3D-SAKU2',
      speciesId: 'tree-09',
      customName: 'Spring Promise',
      planterName: 'Explorer',
      dedicatedTo: 'Someone Cherished',
      dedicationMessage: 'Growing brighter with each gentle season.',
      x: 8.2,
      z: -4.5,
      plantedAt: daysAgo(3),
      status: 'growing',
      stage: 2,
      xp: 120,
      hydration: 76,
      sunlight: 82,
      soilVitality: 80,
      careCount: 3,
      seedNumber: 207,
      journey: [
        { id: 'j5', timestamp: daysAgo(3), type: 'planted', note: 'Planted Yoshino Sakura beside the eastern ridge.', stage: 0 },
        { id: 'j6', timestamp: daysAgo(1), type: 'sunlight', note: 'Unfurled tender buds in bright daylight.', stage: 2 },
      ],
    },
    {
      id: 'starter-willow-3',
      certificateId: 'WG-3D-WILL3',
      speciesId: 'tree-47',
      customName: 'Blue River Willow',
      planterName: 'Sanctuary Guide',
      dedicatedTo: 'Peace & Calm',
      dedicationMessage: 'Swaying quietly beside the clear blue pond.',
      x: -2.0,
      z: 9.5,
      plantedAt: daysAgo(6),
      releasedAt: daysAgo(1),
      status: 'released',
      stage: 4,
      xp: 310,
      hydration: 96,
      sunlight: 88,
      soilVitality: 90,
      careCount: 7,
      seedNumber: 512,
      journey: [
        { id: 'j7', timestamp: daysAgo(6), type: 'planted', note: 'Seeded near the southern water basin.', stage: 0 },
        { id: 'j8', timestamp: daysAgo(1), type: 'released', note: 'Released into the sanctuary valley.', stage: 4 },
      ],
    },
  ];
}

export function loadWorldState(): WorldState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { trees: createStarterTrees() };
    }
    const parsed = JSON.parse(raw) as WorldState;
    if (!Array.isArray(parsed.trees) || parsed.trees.length === 0) {
      return { trees: createStarterTrees() };
    }
    return parsed;
  } catch {
    return { trees: createStarterTrees() };
  }
}

export function saveWorldState(state: WorldState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function encodeShareBundle(bundle: ShareBundle): string {
  const json = JSON.stringify(bundle);
  const compressed = LZString.compressToEncodedURIComponent(json);
  const base = window.location.href.split('#')[0];
  return `${base}#share=${compressed}`;
}

export function decodeShareBundleFromHash(hash: string): ShareBundle | null {
  try {
    if (!hash || !hash.includes('share=')) return null;
    const match = hash.match(/share=([^&]+)/);
    if (!match || !match[1]) return null;
    const decompressed = LZString.decompressFromEncodedURIComponent(match[1]);
    if (!decompressed) return null;
    const parsed = JSON.parse(decompressed) as ShareBundle;
    if (parsed && parsed.v === 2 && Array.isArray(parsed.trees)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
