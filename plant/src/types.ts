export type TreeSilhouette =
  | 'oak'
  | 'conifer'
  | 'sakura'
  | 'weeping'
  | 'palm'
  | 'baobab'
  | 'cypress'
  | 'redwood'
  | 'bonsai'
  | 'mangrove'
  | 'crystal'
  | 'umbrella'
  | 'birch'
  | 'dragonblood';

export type TreeCategory =
  | 'Temperate'
  | 'Tropical'
  | 'Blossom'
  | 'Boreal'
  | 'Arid'
  | 'Sacred'
  | 'Cosmic';

export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Mythic';

export interface TreeSpecies {
  id: string;
  name: string;
  scientificName: string;
  category: TreeCategory;
  silhouette: TreeSilhouette;
  barkColor: string;
  leafPrimary: string;
  leafSecondary: string;
  accentColor: string;
  bioluminescent: boolean;
  co2PerYearKg: number;
  o2PerYearKg: number;
  maxHeightM: number;
  rarity: Rarity;
  description: string;
  folklore: string;
}

export type PlanetBiome =
  | 'Terran'
  | 'Oceanic'
  | 'Sakura'
  | 'Emerald'
  | 'Desert'
  | 'Arctic'
  | 'Volcanic'
  | 'Biolume'
  | 'Crystal'
  | 'Nebula'
  | 'Golden'
  | 'Alpine';

export interface PlanetSpec {
  id: string;
  name: string;
  subtitle: string;
  sector: string;
  biome: PlanetBiome;
  surfacePrimary: string;
  surfaceSecondary: string;
  oceanColor: string;
  hasOcean: boolean;
  atmosphereColor: string;
  cloudColor: string;
  cloudOpacity: number;
  hasRings: boolean;
  ringColor: string;
  moonCount: number;
  moonColor: string;
  gravity: number;
  climateTempC: number;
  oxygenPct: number;
  seed: number;
  description: string;
  idealCategories: TreeCategory[];
}

export type GrowthStageIndex = 0 | 1 | 2 | 3 | 4 | 5;

export const GROWTH_STAGES: {
  index: GrowthStageIndex;
  name: string;
  minXp: number;
  heightPct: number;
  badge: string;
  description: string;
}[] = [
  {
    index: 0,
    name: 'Dormant Seed',
    minXp: 0,
    heightPct: 4,
    badge: '🌰',
    description: 'Nestled gently in living mineral soil, gathering cosmic moisture.',
  },
  {
    index: 1,
    name: 'First Sprout',
    minXp: 40,
    heightPct: 14,
    badge: '🌱',
    description: 'Two tender cotyledon leaves unfurl toward the starlight.',
  },
  {
    index: 2,
    name: 'Young Sapling',
    minXp: 100,
    heightPct: 32,
    badge: '🌿',
    description: 'Slender woody stem strengthens as first side-branches emerge.',
  },
  {
    index: 3,
    name: 'Growing Tree',
    minXp: 180,
    heightPct: 58,
    badge: '🌳',
    description: 'A distinct silhouette forms; ready to be released to the wild canopy.',
  },
  {
    index: 4,
    name: 'Mature Canopy',
    minXp: 280,
    heightPct: 84,
    badge: '🌲',
    description: 'Deep roots anchor the biome while lush foliage breathes oxygen.',
  },
  {
    index: 5,
    name: 'Ancient Luminary',
    minXp: 400,
    heightPct: 100,
    badge: '✨',
    description: 'A timeless planetary guardian humming with radiant life energy.',
  },
];

export type JourneyEventType =
  | 'planted'
  | 'watered'
  | 'sunlight'
  | 'nourished'
  | 'timelapse'
  | 'milestone'
  | 'released';

export interface JourneyEvent {
  id: string;
  timestamp: string;
  type: JourneyEventType;
  note: string;
  stage: GrowthStageIndex;
}

export interface PlantedTree {
  id: string;
  certificateId: string;
  speciesId: string;
  planetId: string;
  customName: string;
  planterName: string;
  dedicatedTo: string;
  dedicationMessage: string;
  lat: number; // -85 to 85
  lon: number; // -180 to 180
  plantedAt: string;
  releasedAt?: string;
  status: 'growing' | 'released';
  stage: GrowthStageIndex;
  xp: number; // 0 to 450+
  hydration: number; // 0 to 100
  sunlight: number; // 0 to 100
  soilVitality: number; // 0 to 100
  careCount: number;
  seedNumber: number;
  journey: JourneyEvent[];
}

export interface ShareBundle {
  v: 1;
  title: string;
  senderName: string;
  recipientName: string;
  loveNote: string;
  planetId: string;
  createdAt: string;
  trees: PlantedTree[];
}

export type LightingMood = 'dawn' | 'daylight' | 'golden' | 'night';

export type AppTab = 'planet' | 'journey' | 'map' | 'atlas' | 'certificates';
