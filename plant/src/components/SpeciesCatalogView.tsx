import React, { useMemo, useState } from 'react';
import { TREE_CATALOG } from '../data/trees';
import type { TreeCategory, TreeSpecies } from '../types';
import { Search, Sparkles, Sprout, TreeDeciduous } from 'lucide-react';

interface SpeciesCatalogViewProps {
  selectedSpeciesId: string;
  onSelectSpeciesToPlant: (speciesId: string) => void;
}

export const SpeciesCatalogView: React.FC<SpeciesCatalogViewProps> = ({
  selectedSpeciesId,
  onSelectSpeciesToPlant,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<TreeCategory | 'All'>('All');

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

  return (
    <div className="flex flex-col gap-5">
      <div className="neu-surface flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0f2942]">
            <TreeDeciduous className="h-5 w-5 text-[#2563eb]" />
            54 Tree Species Botanical Library
          </h2>
          <p className="text-xs text-[#33506e]">
            Every tree has a unique procedural 3D silhouette, foliage palette, and carbon offset profile.
          </p>
        </div>
        <div className="neu-inset rounded-2xl px-4 py-2 text-xs font-bold text-[#1d4ed8]">
          {filteredTrees.length} of {TREE_CATALOG.length} Species
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="neu-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#6482a3]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 54 tree species by name, Latin name, or 3D shape (sakura, bonsai, willow...)"
            className="neu-inset w-full rounded-2xl py-2.5 pl-10 pr-4 text-sm text-[#0f2942] placeholder-[#6482a3] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                categoryFilter === cat
                  ? 'neu-btn-blue'
                  : 'neu-btn text-[#33506e] hover:text-[#0f2942]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Species Cards Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filteredTrees.map((sp: TreeSpecies) => {
          const isSelected = sp.id === selectedSpeciesId;
          return (
            <div
              key={sp.id}
              className={`neu-surface flex flex-col justify-between rounded-3xl p-5 transition ${
                isSelected ? 'ring-2 ring-[#2563eb]' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-4 w-4 rounded-full border border-white shadow-sm"
                        style={{ backgroundColor: sp.leafPrimary }}
                      />
                      <h3 className="text-sm font-extrabold text-[#0f2942]">{sp.name}</h3>
                    </div>
                    <div className="mt-0.5 text-[11px] italic text-[#33506e]">{sp.scientificName}</div>
                  </div>
                  <span className="rounded-full bg-[#dbeafe] px-2.5 py-0.5 text-[10px] font-bold text-[#1d4ed8]">
                    {sp.rarity}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                  <span className="neu-inset rounded-lg px-2.5 py-1 text-[#0f2942]">{sp.category}</span>
                  <span className="neu-inset rounded-lg px-2.5 py-1 capitalize text-[#1d4ed8]">
                    3D: {sp.silhouette}
                  </span>
                  {sp.bioluminescent && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#dbeafe] px-2.5 py-1 text-[#1d4ed8]">
                      <Sparkles className="h-3 w-3" />
                      Luminescent
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#33506e]">{sp.description}</p>
                <p className="mt-1.5 text-[11px] italic text-[#6482a3]">&ldquo;{sp.folklore}&rdquo;</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#d8e6f6] pt-3">
                <div className="text-[11px] font-medium text-[#33506e]">
                  Max {sp.maxHeightM}m • {sp.co2PerYearKg} kg CO₂/yr
                </div>
                <button
                  onClick={() => onSelectSpeciesToPlant(sp.id)}
                  className="neu-btn-blue inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
                >
                  <Sprout className="h-3.5 w-3.5" />
                  Plant This
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
