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

export type GrowthStageIndex = 0 | 1 | 2 | 3 | 4 | 5;

export const GROWTH_STAGES: {
  index: GrowthStageIndex;
  name: string;
  minXp: number;
  heightPct: number;
  description: string;
}[] = [
  {
    index: 0,
    name: 'Dormant Seed',
    minXp: 0,
    heightPct: 4,
    description: 'Nestled gently in cool meadow soil, gathering fresh water.',
  },
  {
    index: 1,
    name: 'First Sprout',
    minXp: 40,
    heightPct: 14,
    description: 'Two tender leaves unfurl upward toward bright blue sky.',
  },
  {
    index: 2,
    name: 'Young Sapling',
    minXp: 100,
    heightPct: 32,
    description: 'Slender woody stem strengthens as first side-branches emerge.',
  },
  {
    index: 3,
    name: 'Growing Tree',
    minXp: 180,
    heightPct: 58,
    description: 'A distinct silhouette forms; ready to be released into the sanctuary.',
  },
  {
    index: 4,
    name: 'Mature Canopy',
    minXp: 280,
    heightPct: 84,
    description: 'Deep roots anchor the earth while lush foliage breathes fresh oxygen.',
  },
  {
    index: 5,
    name: 'Ancient Guardian',
    minXp: 400,
    heightPct: 100,
    description: 'A timeless living guardian radiating serenity across the valley.',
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
  customName: string;
  planterName: string;
  dedicatedTo: string;
  dedicationMessage: string;
  x: number; // -55 to 55 meters in 3D world
  z: number; // -55 to 55 meters in 3D world
  plantedAt: string;
  releasedAt?: string;
  status: 'growing' | 'released';
  stage: GrowthStageIndex;
  xp: number;
  hydration: number;
  sunlight: number;
  soilVitality: number;
  careCount: number;
  seedNumber: number;
  journey: JourneyEvent[];
}

export interface ShareBundle {
  v: 2;
  title: string;
  senderName: string;
  recipientName: string;
  loveNote: string;
  createdAt: string;
  trees: PlantedTree[];
}

export type LightingMood = 'morning' | 'daylight' | 'afternoon' | 'evening';

export type AppTab = 'world' | 'journey' | 'map' | 'species' | 'certificates';
