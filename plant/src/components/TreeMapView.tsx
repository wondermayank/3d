import React, { useMemo, useState } from 'react';
import type { PlantedTree, TreeSpecies } from '../types';
import { GROWTH_STAGES } from '../types';
import { WORLD_BOUND } from '../three/worldTerrain';
import { StageIcon } from './StageIcon';
import {
  Award,
  Crosshair,
  Heart,
  MapPin,
  Search,
  Sprout,
  TreePine,
} from 'lucide-react';

interface TreeMapViewProps {
  trees: PlantedTree[];
  speciesMap: Map<string, TreeSpecies>;
  selectedTreeId: string | null;
  readOnly?: boolean;
  onSelectTree: (treeId: string) => void;
  onOpenJourney: (treeId: string) => void;
  onOpenCertificate: (treeId: string) => void;
  onQuickPlantAtCoords: (coords: { x: number; z: number }) => void;
}

export const TreeMapView: React.FC<TreeMapViewProps> = ({
  trees,
  speciesMap,
  selectedTreeId,
  readOnly = false,
  onSelectTree,
  onOpenJourney,
  onOpenCertificate,
  onQuickPlantAtCoords,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | 'released' | 'growing'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mapClickPlant, setMapClickPlant] = useState(false);

  const filteredTrees = useMemo(() => {
    return trees.filter((t) => {
      if (filterStatus !== 'all' && t.status !== filterStatus) return false;
      if (!searchQuery.trim()) return true;
      const sp = speciesMap.get(t.speciesId);
      const q = searchQuery.toLowerCase();
      return (
        t.customName.toLowerCase().includes(q) ||
        t.dedicatedTo.toLowerCase().includes(q) ||
        t.planterName.toLowerCase().includes(q) ||
        (sp?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [trees, filterStatus, searchQuery, speciesMap]);

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!mapClickPlant || readOnly) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = (e.clientX - rect.left) / rect.width;
    const zPct = (e.clientY - rect.top) / rect.height;
    const x = Number(((xPct * 2 - 1) * WORLD_BOUND).toFixed(1));
    const z = Number(((zPct * 2 - 1) * WORLD_BOUND).toFixed(1));
    onQuickPlantAtCoords({ x, z });
    setMapClickPlant(false);
  };

  const totalCo2 = trees.reduce((acc, t) => {
    const sp = speciesMap.get(t.speciesId);
    const factor = (t.stage + 1) / 6;
    return acc + (sp ? sp.co2PerYearKg * factor : 0);
  }, 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Top-Down 2D Sanctuary Valley Map */}
      <div className="flex flex-col gap-4 lg:col-span-8">
        <div className="neu-surface flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4 sm:p-5">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0f2942]">
              <MapPin className="h-5 w-5 text-[#2563eb]" />
              WonderGrove 3D Valley — Tree Map
            </h2>
            <p className="text-xs text-[#33506e]">
              Top-down sanctuary cartography • Tap any marker to inspect or plant directly on meadow coordinates
            </p>
          </div>
          {!readOnly && (
            <button
              onClick={() => setMapClickPlant((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
                mapClickPlant ? 'neu-btn-blue' : 'neu-btn text-[#1d4ed8]'
              }`}
            >
              <Crosshair className="h-4 w-4" />
              {mapClickPlant ? 'Tap Map to Plant Here...' : 'Plant on Map Spot'}
            </button>
          )}
        </div>

        {/* Interactive Map Canvas */}
        <div
          onClick={handleMapClick}
          className={`neu-surface relative aspect-[4/3] w-full overflow-hidden rounded-3xl bg-[#eef6ff] p-2 sm:aspect-[16/10] ${
            mapClickPlant ? 'cursor-crosshair ring-2 ring-[#2563eb]' : ''
          }`}
        >
          <div className="neu-inset relative h-full w-full overflow-hidden rounded-2xl bg-[#e3f0fd]">
            {/* Vector Valley Terrain SVG */}
            <svg viewBox="0 0 200 200" className="h-full w-full" preserveAspectRatio="none">
              {/* Contour rings */}
              <circle cx="100" cy="100" r="88" fill="#dbeafe" stroke="#bfdbfe" strokeWidth="0.6" />
              <circle cx="100" cy="100" r="62" fill="#e6f2fe" stroke="#bfdbfe" strokeWidth="0.6" />
              <circle cx="100" cy="100" r="34" fill="#eff6ff" stroke="#93c5fd" strokeWidth="0.6" />

              {/* Central Sanctuary Plaza */}
              <circle cx="100" cy="100" r="8" fill="#ffffff" stroke="#93c5fd" strokeWidth="0.8" />

              {/* Blue Pond at (15, 14) -> mapped to svg (100 + 15/52*100, 100 + 14/52*100) ≈ (129, 127) */}
              <ellipse cx="129" cy="127" rx="18" ry="16" fill="#60a5fa" opacity="0.65" />
              <ellipse cx="129" cy="127" rx="13" ry="11" fill="#3b82f6" opacity="0.5" />

              {/* Grid lines */}
              {[40, 100, 160].map((v) => (
                <React.Fragment key={v}>
                  <line x1={v} y1="0" x2={v} y2="200" stroke="#93c5fd" strokeWidth="0.35" strokeDasharray="2 2" />
                  <line x1="0" y1={v} x2="200" y2={v} stroke="#93c5fd" strokeWidth="0.35" strokeDasharray="2 2" />
                </React.Fragment>
              ))}
            </svg>

            {/* Tree Pins */}
            {filteredTrees.map((tree) => {
              const sp = speciesMap.get(tree.speciesId);
              const leftPct = ((tree.x / WORLD_BOUND + 1) / 2) * 100;
              const topPct = ((tree.z / WORLD_BOUND + 1) / 2) * 100;
              const isSelected = tree.id === selectedTreeId;
              const isReleased = tree.status === 'released';

              return (
                <button
                  key={tree.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectTree(tree.id);
                  }}
                  style={{
                    left: `${Math.max(4, Math.min(96, leftPct))}%`,
                    top: `${Math.max(6, Math.min(94, topPct))}%`,
                  }}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
                  title={`${tree.customName} (${sp?.name})`}
                >
                  <span
                    className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform group-hover:scale-125 ${
                      isSelected
                        ? 'scale-110 border-[#ffffff] bg-[#2563eb] text-white shadow-lg'
                        : isReleased
                        ? 'border-[#2563eb] bg-[#ffffff] text-[#1d4ed8] shadow-md'
                        : 'border-[#93c5fd] bg-[#eff6ff] text-[#2563eb] shadow'
                    }`}
                  >
                    <StageIcon stage={tree.stage} className="h-4 w-4" />
                  </span>

                  {/* Tooltip */}
                  <span className="neu-surface-sm pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-44 -translate-x-1/2 rounded-2xl p-2.5 text-left text-[11px] group-hover:block">
                    <div className="font-bold text-[#0f2942]">{tree.customName}</div>
                    <div className="font-medium text-[#2563eb]">{sp?.name}</div>
                    <div className="text-[#33506e]">
                      ({tree.x.toFixed(1)}m, {tree.z.toFixed(1)}m) • {isReleased ? 'Released' : 'Growing'}
                    </div>
                  </span>
                </button>
              );
            })}

            {/* Legend */}
            <div className="neu-surface-sm pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-2xl px-3.5 py-1.5 text-[11px] font-semibold">
              <span className="flex items-center gap-1.5 text-[#1d4ed8]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2563eb]" />
                Released ({trees.filter((t) => t.status === 'released').length})
              </span>
              <span className="flex items-center gap-1.5 text-[#0284c7]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#93c5fd]" />
                Growing ({trees.filter((t) => t.status === 'growing').length})
              </span>
            </div>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="neu-surface-sm rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-[#33506e]">Total Valley Trees</div>
            <div className="mt-1 text-xl font-extrabold text-[#0f2942]">{trees.length}</div>
          </div>
          <div className="neu-surface-sm rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-[#33506e]">Released Trees</div>
            <div className="mt-1 text-xl font-extrabold text-[#2563eb]">
              {trees.filter((t) => t.status === 'released').length}
            </div>
          </div>
          <div className="neu-surface-sm rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-[#33506e]">CO₂ Sequestered</div>
            <div className="mt-1 text-xl font-extrabold text-[#0284c7]">{totalCo2.toFixed(0)} kg/yr</div>
          </div>
          <div className="neu-surface-sm rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-[#33506e]">Growing Now</div>
            <div className="mt-1 text-xl font-extrabold text-[#1d4ed8]">
              {trees.filter((t) => t.status === 'growing').length}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Filter & Tree Directory */}
      <div className="neu-surface flex flex-col gap-3 rounded-3xl p-4 sm:p-5 lg:col-span-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#0f2942]">
            <TreePine className="h-4 w-4 text-[#2563eb]" />
            Tree Coordinates
          </h3>
          <span className="text-xs font-medium text-[#33506e]">{filteredTrees.length} shown</span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#6482a3]" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tree, species, loved one..."
            className="neu-inset w-full rounded-2xl py-2.5 pl-10 pr-3 text-xs text-[#0f2942] placeholder-[#6482a3] focus:outline-none"
          />
        </div>

        <div className="neu-inset flex gap-1.5 rounded-2xl p-1">
          {(['all', 'released', 'growing'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`flex-1 rounded-xl py-1.5 text-xs font-bold capitalize transition ${
                filterStatus === status
                  ? 'bg-[#2563eb] text-white shadow-sm'
                  : 'text-[#33506e] hover:text-[#0f2942]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="flex max-h-[420px] flex-col gap-2.5 overflow-y-auto pr-1">
          {filteredTrees.length === 0 ? (
            <div className="neu-inset rounded-2xl p-6 text-center text-xs text-[#6482a3]">
              No matching trees found. Tap &ldquo;Plant on Map Spot&rdquo; to seed a new tree!
            </div>
          ) : (
            filteredTrees.map((tree) => {
              const sp = speciesMap.get(tree.speciesId);
              const stageInfo = GROWTH_STAGES[tree.stage];
              const isSelected = tree.id === selectedTreeId;
              return (
                <div
                  key={tree.id}
                  onClick={() => onSelectTree(tree.id)}
                  className={`cursor-pointer rounded-2xl p-3.5 transition ${
                    isSelected
                      ? 'neu-surface-sm ring-2 ring-[#2563eb]'
                      : 'neu-inset hover:bg-[#edf5fe]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StageIcon stage={tree.stage} className="h-5 w-5 shrink-0" />
                      <div>
                        <div className="text-sm font-bold text-[#0f2942]">{tree.customName}</div>
                        <div className="text-[11px] font-medium text-[#2563eb]">{sp?.name}</div>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        tree.status === 'released'
                          ? 'bg-[#2563eb] text-white'
                          : 'bg-[#dbeafe] text-[#1d4ed8]'
                      }`}
                    >
                      {tree.status === 'released' ? 'Released' : stageInfo.name}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#33506e]">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-[#2563eb]" />
                      {tree.x.toFixed(1)}m, {tree.z.toFixed(1)}m
                    </span>
                    {tree.dedicatedTo && (
                      <span className="flex max-w-[140px] items-center gap-1 truncate font-medium text-[#1d4ed8]">
                        <Heart className="h-3 w-3 shrink-0" />
                        {tree.dedicatedTo}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenJourney(tree.id);
                      }}
                      className="neu-btn inline-flex flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-bold text-[#0f2942]"
                    >
                      <Sprout className="h-3 w-3 text-[#2563eb]" />
                      3D Care
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCertificate(tree.id);
                      }}
                      className="neu-btn inline-flex flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-bold text-[#1d4ed8]"
                    >
                      <Award className="h-3 w-3 text-[#2563eb]" />
                      Certificate
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
