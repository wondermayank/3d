import LZString from 'lz-string';
import { GROWTH_STAGES, type GrowthStageIndex, type PlantedTree, type ShareBundle } from '../types';

const STORAGE_KEY = 'aethergrove_sanctuary_v1';

export interface SanctuaryState {
  activePlanetId: string;
  trees: PlantedTree[];
}

export function computeStageFromXp(xp: number): GrowthStageIndex {
  let stage: GrowthStageIndex = 0;
  for (const s of GROWTH_STAGES) {
    if (xp >= s.minXp) stage = s.index;
  }
  return stage;
}

export function generateCertificateId(planetId: string): string {
  const num = planetId.replace('planet-', '').padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `AG-P${num}-${rand}`;
}

export function createStarterTrees(): PlantedTree[] {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000).toISOString();

  return [
    {
      id: 'starter-oak-1',
      certificateId: 'AG-P01-TERRA1',
      speciesId: 'tree-01',
      planetId: 'planet-01',
      customName: 'Heartwood Guardian',
      planterName: 'Sanctuary Founder',
      dedicatedTo: 'Every Future Forest',
      dedicationMessage: 'May these roots hold steady and shelter life for centuries.',
      lat: 36.2,
      lon: -8.5,
      plantedAt: daysAgo(14),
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
        { id: 'j1', timestamp: daysAgo(14), type: 'planted', note: 'Planted seed in fertile coastal loam.', stage: 0 },
        { id: 'j2', timestamp: daysAgo(10), type: 'watered', note: 'First spring rain awakened the sprout.', stage: 1 },
        { id: 'j3', timestamp: daysAgo(6), type: 'milestone', note: 'Reached Mature Canopy under clear skies.', stage: 4 },
        { id: 'j4', timestamp: daysAgo(2), type: 'released', note: 'Released into Terra Gaia’s living canopy.', stage: 5 },
      ],
    },
    {
      id: 'starter-sakura-2',
      certificateId: 'AG-P01-BLOOM2',
      speciesId: 'tree-09',
      planetId: 'planet-01',
      customName: 'Spring Promise',
      planterName: 'Explorer',
      dedicatedTo: 'Someone Cherished',
      dedicationMessage: 'Growing brighter with each gentle season.',
      lat: 18.4,
      lon: 112.6,
      plantedAt: daysAgo(3),
      status: 'growing',
      stage: 2,
      xp: 115,
      hydration: 76,
      sunlight: 82,
      soilVitality: 80,
      careCount: 3,
      seedNumber: 207,
      journey: [
        { id: 'j5', timestamp: daysAgo(3), type: 'planted', note: 'Planted Yoshino Sakura sapling.', stage: 0 },
        { id: 'j6', timestamp: daysAgo(1), type: 'sunlight', note: 'Unfurled tender pink buds in morning light.', stage: 2 },
      ],
    },
    {
      id: 'starter-astral-3',
      certificateId: 'AG-P03-SAKU3',
      speciesId: 'tree-48',
      planetId: 'planet-03',
      customName: 'Moonpetal Beacon',
      planterName: 'Stargazer',
      dedicatedTo: 'Beloved Starlight',
      dedicationMessage: 'Across every orbit, this blossom remembers your warmth.',
      lat: -12.8,
      lon: 42.0,
      plantedAt: daysAgo(8),
      releasedAt: daysAgo(1),
      status: 'released',
      stage: 5,
      xp: 440,
      hydration: 98,
      sunlight: 90,
      soilVitality: 96,
      careCount: 11,
      seedNumber: 888,
      journey: [
        { id: 'j7', timestamp: daysAgo(8), type: 'planted', note: 'Seeded in Sakura Orbit blossom basin.', stage: 0 },
        { id: 'j8', timestamp: daysAgo(1), type: 'released', note: 'Released as an Ancient Luminary.', stage: 5 },
      ],
    },
  ];
}

export function loadSanctuary(): SanctuaryState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { activePlanetId: 'planet-01', trees: createStarterTrees() };
    }
    const parsed = JSON.parse(raw) as SanctuaryState;
    if (!Array.isArray(parsed.trees) || !parsed.activePlanetId) {
      return { activePlanetId: 'planet-01', trees: createStarterTrees() };
    }
    return parsed;
  } catch {
    return { activePlanetId: 'planet-01', trees: createStarterTrees() };
  }
}

export function saveSanctuary(state: SanctuaryState): void {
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
    if (parsed && parsed.v === 1 && Array.isArray(parsed.trees) && parsed.planetId) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
