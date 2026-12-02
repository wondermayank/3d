import React, { useMemo, useState } from 'react';
import { PLANET_CATALOG } from '../data/planets';
import { TREE_CATALOG } from '../data/trees';
import type { PlanetBiome, PlanetSpec, TreeCategory, TreeSpecies } from '../types';
import { Globe, Search, Sprout, Sparkles, TreeDeciduous } from 'lucide-react';

interface AtlasViewProps {
  activePlanetId: string;
  selectedSpeciesId: string;
  onSelectPlanet: (planetId: string) => void;
  onSelectSpeciesToPlant: (speciesId: string) => void;
}

export const AtlasView: React.FC<AtlasViewProps> = ({
  activePlanetId,
  selectedSpeciesId,
  onSelectPlanet,
  onSelectSpeciesToPlant,
}) => {
  const [subTab, setSubTab] = useState<'trees' | 'planets'>('trees');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<TreeCategory | 'All'>('All');
  const [biomeFilter, setBiomeFilter] = useState<PlanetBiome | 'All'>('All');

  const categories: (TreeCategory | 'All')[] = [
    'All',
    'Temperate',
    'Blossom',
    'Boreal',
    'Tropical',
    'Arid',
    'Sacred',
    'Cosmic',
  ];

  const biomes: (PlanetBiome | 'All')[] = [
    'All',
    'Terran',
    'Emerald',
    'Sakura',
    'Oceanic',
    'Biolume',
    'Golden',
    'Desert',
    'Arctic',
    'Nebula',
    'Crystal',
    'Volcanic',
    'Alpine',
  ];

  const filteredTrees = useMemo(() => {
    const q = query.toLowerCase().trim();
    return TREE_CATALOG.filter((t) => {
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.scientificName.toLowerCase().includes(q) ||
        t.silhouette.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [query, categoryFilter]);

  const filteredPlanets = useMemo(() => {
    const q = query.toLowerCase().trim();
    return PLANET_CATALOG.filter((p) => {
      if (biomeFilter !== 'All' && p.biome !== biomeFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.sector.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [query, biomeFilter]);

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
        <div>
          <h2 className="text-lg font-bold text-white">
            Botanical &amp; Planetary Atlas ({TREE_CATALOG.length} Trees • {PLANET_CATALOG.length} Planets)
          </h2>
          <p className="text-xs text-slate-400">
            Explore every 3D tree silhouette and living exoplanet—click any entry to travel or plant immediately.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 p-1">
          <button
            onClick={() => setSubTab('trees')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              subTab === 'trees'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <TreeDeciduous className="h-4 w-4" />
            {TREE_CATALOG.length} Tree Species
          </button>
          <button
            onClick={() => setSubTab('planets')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              subTab === 'planets'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Globe className="h-4 w-4" />
            {PLANET_CATALOG.length} Planets
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              subTab === 'trees'
                ? 'Search 54 tree species by name, Latin name, silhouette (sakura, bonsai, crystal...)'
                : 'Search 54 planets by name, sector, biome, or features...'
            }
            className="w-full rounded-xl border border-slate-700/80 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {subTab === 'trees'
            ? categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                    categoryFilter === cat
                      ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                      : 'bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))
            : biomes.map((b) => (
                <button
                  key={b}
                  onClick={() => setBiomeFilter(b)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                    biomeFilter === b
                      ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50'
                      : 'bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {b}
                </button>
              ))}
        </div>
      </div>

      {/* Grid */}
      {subTab === 'trees' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTrees.map((sp: TreeSpecies) => {
            const isSelected = sp.id === selectedSpeciesId;
            return (
              <div
                key={sp.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                  isSelected
                    ? 'border-emerald-400/70 bg-emerald-950/30'
                    : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/20"
                          style={{
                            background: `linear-gradient(135deg, ${sp.leafPrimary}, ${sp.accentColor})`,
                          }}
                        />
                        <h3 className="text-sm font-bold text-white">{sp.name}</h3>
                      </div>
                      <div className="mt-0.5 text-[11px] italic text-slate-400">{sp.scientificName}</div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        sp.rarity === 'Mythic'
                          ? 'bg-purple-500/20 text-purple-300'
                          : sp.rarity === 'Rare'
                          ? 'bg-amber-500/20 text-amber-300'
                          : sp.rarity === 'Uncommon'
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {sp.rarity}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px]">
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">{sp.category}</span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 capitalize text-emerald-300">
                      3D: {sp.silhouette}
                    </span>
                    {sp.bioluminescent && (
                      <span className="inline-flex items-center gap-1 rounded bg-cyan-500/20 px-2 py-0.5 text-cyan-300">
                        <Sparkles className="h-2.5 w-2.5" />
                        Glows
                      </span>
                    )}
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{sp.description}</p>
                  <p className="mt-1.5 text-[11px] italic text-slate-400">&ldquo;{sp.folklore}&rdquo;</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                  <div className="text-[11px] text-slate-400">
                    Max {sp.maxHeightM}m • {sp.co2PerYearKg} kg CO₂/yr
                  </div>
                  <button
                    onClick={() => onSelectSpeciesToPlant(sp.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    <Sprout className="h-3.5 w-3.5" />
                    Plant This
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPlanets.map((pl: PlanetSpec) => {
            const isCurrent = pl.id === activePlanetId;
            return (
              <div
                key={pl.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                  isCurrent
                    ? 'border-sky-400/70 bg-sky-950/30'
                    : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center gap-3">
                    <div
                      className="h-11 w-11 shrink-0 rounded-full border border-white/20 shadow-inner"
                      style={{
                        background: `radial-gradient(circle at 30% 30%, ${pl.surfaceSecondary}, ${pl.surfacePrimary} 55%, ${pl.oceanColor})`,
                        boxShadow: `0 0 18px ${pl.atmosphereColor}55`,
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate text-sm font-bold text-white">{pl.name}</h3>
                        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-sky-300">
                          {pl.biome}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {pl.subtitle} • {pl.sector}
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-300">{pl.description}</p>

                  <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] text-slate-300">
                    <span className="rounded bg-slate-800 px-2 py-0.5">{pl.climateTempC}°C avg</span>
                    <span className="rounded bg-slate-800 px-2 py-0.5">{pl.oxygenPct}% O₂</span>
                    <span className="rounded bg-slate-800 px-2 py-0.5">{pl.gravity}g</span>
                    {pl.hasRings && (
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-300">Ringed</span>
                    )}
                    <span className="rounded bg-slate-800 px-2 py-0.5">
                      {pl.moonCount} {pl.moonCount === 1 ? 'Moon' : 'Moons'}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                  <div className="text-[11px] text-slate-400">
                    Best: {pl.idealCategories.slice(0, 2).join(', ')}
                  </div>
                  <button
                    onClick={() => onSelectPlanet(pl.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      isCurrent
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-sky-500/20 text-sky-200 hover:bg-sky-500 hover:text-slate-950'
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {isCurrent ? 'Viewing in 3D' : 'Visit 3D Planet'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
