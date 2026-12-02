import React, { useMemo, useState } from 'react';
import type { PlanetSpec, PlantedTree, TreeSpecies } from '../types';
import { GROWTH_STAGES } from '../types';
import { generatePlanetTextures } from '../three/planetBuilder';
import {
  MapPin,
  Search,
  Sparkles,
  Sprout,
  Award,
  Crosshair,
  TreePine,
} from 'lucide-react';

interface TreeMapViewProps {
  planet: PlanetSpec;
  trees: PlantedTree[];
  allTrees: PlantedTree[];
  speciesMap: Map<string, TreeSpecies>;
  selectedTreeId: string | null;
  onSelectTree: (treeId: string) => void;
  onOpenJourney: (treeId: string) => void;
  onOpenCertificate: (treeId: string) => void;
  onQuickPlantAtCoords: (coords: { lat: number; lon: number }) => void;
}

export const TreeMapView: React.FC<TreeMapViewProps> = ({
  planet,
  trees,
  allTrees,
  speciesMap,
  selectedTreeId,
  onSelectTree,
  onOpenJourney,
  onOpenCertificate,
  onQuickPlantAtCoords,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | 'released' | 'growing'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mapClickPlant, setMapClickPlant] = useState(false);

  const mapDataUrl = useMemo(() => {
    const tex = generatePlanetTextures(planet);
    const canvas = tex.albedo.image as HTMLCanvasElement;
    return canvas.toDataURL();
  }, [planet]);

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
    if (!mapClickPlant) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = (e.clientX - rect.left) / rect.width;
    const yPct = (e.clientY - rect.top) / rect.height;
    const lon = Number(((xPct * 360) - 180).toFixed(2));
    const lat = Number((90 - yPct * 180).toFixed(2));
    onQuickPlantAtCoords({
      lat: Math.max(-82, Math.min(82, lat)),
      lon: Math.max(-180, Math.min(180, lon)),
    });
    setMapClickPlant(false);
  };

  const totalCo2 = trees.reduce((acc, t) => {
    const sp = speciesMap.get(t.speciesId);
    const factor = (t.stage + 1) / 6;
    return acc + (sp ? sp.co2PerYearKg * factor : 0);
  }, 0);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Equirectangular Interactive Map */}
      <div className="lg:col-span-8 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              <MapPin className="h-5 w-5 text-emerald-400" />
              {planet.name} — Living Tree Map
            </h2>
            <p className="text-xs text-slate-400">
              Equirectangular planetary cartography • Click any marker to inspect, or plant directly onto coordinates
            </p>
          </div>
          <button
            onClick={() => setMapClickPlant((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              mapClickPlant
                ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30'
                : 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
            }`}
          >
            <Crosshair className="h-4 w-4" />
            {mapClickPlant ? 'Click Map to Plant Here...' : 'Plant on Map Coordinates'}
          </button>
        </div>

        {/* Map Surface */}
        <div
          onClick={handleMapClick}
          className={`relative aspect-[2/1] w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl ${
            mapClickPlant ? 'cursor-crosshair ring-2 ring-emerald-400' : ''
          }`}
        >
          <img
            src={mapDataUrl}
            alt={`${planet.name} projection`}
            className="h-full w-full select-none object-cover opacity-90"
            draggable={false}
          />

          {/* Graticule grid overlay */}
          <svg
            viewBox="0 0 360 180"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
            preserveAspectRatio="none"
          >
            {[-60, -30, 0, 30, 60].map((lat) => {
              const y = 90 - lat;
              return (
                <line
                  key={`lat-${lat}`}
                  x1="0"
                  y1={y}
                  x2="360"
                  y2={y}
                  stroke={lat === 0 ? '#34d399' : '#94a3b8'}
                  strokeWidth={lat === 0 ? '0.6' : '0.35'}
                  strokeDasharray={lat === 0 ? undefined : '2 2'}
                />
              );
            })}
            {[-120, -60, 0, 60, 120].map((lon) => {
              const x = lon + 180;
              return (
                <line
                  key={`lon-${lon}`}
                  x1={x}
                  y1="0"
                  x2={x}
                  y2="180"
                  stroke={lon === 0 ? '#38bdf8' : '#94a3b8'}
                  strokeWidth={lon === 0 ? '0.6' : '0.35'}
                  strokeDasharray={lon === 0 ? undefined : '2 2'}
                />
              );
            })}
          </svg>

          {/* Tree Pins */}
          {filteredTrees.map((tree) => {
            const sp = speciesMap.get(tree.speciesId);
            const leftPct = ((tree.lon + 180) / 360) * 100;
            const topPct = ((90 - tree.lat) / 180) * 100;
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
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className="group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
                title={`${tree.customName} (${sp?.name})`}
              >
                <span
                  className={`absolute -inset-2 rounded-full transition ${
                    isSelected
                      ? 'animate-ping bg-amber-400/50'
                      : isReleased
                      ? 'bg-emerald-400/25 group-hover:bg-emerald-400/45'
                      : 'bg-sky-400/20 group-hover:bg-sky-400/40'
                  }`}
                />
                <span
                  className={`relative flex h-6 w-6 items-center justify-center rounded-full border text-xs shadow-lg transition-transform group-hover:scale-125 ${
                    isSelected
                      ? 'border-amber-200 bg-amber-400 text-slate-950 scale-110'
                      : isReleased
                      ? 'border-emerald-200 bg-emerald-500 text-slate-950'
                      : 'border-sky-200 bg-sky-500 text-slate-950'
                  }`}
                >
                  {GROWTH_STAGES[tree.stage].badge}
                </span>

                {/* Tooltip */}
                <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-44 -translate-x-1/2 rounded-xl border border-slate-700 bg-slate-950/95 p-2 text-left text-[11px] shadow-xl group-hover:block">
                  <div className="font-semibold text-white">{tree.customName}</div>
                  <div className="text-emerald-300">{sp?.name}</div>
                  <div className="text-slate-400">
                    {tree.lat.toFixed(1)}°, {tree.lon.toFixed(1)}° •{' '}
                    {isReleased ? 'Released' : 'Growing'}
                  </div>
                </span>
              </button>
            );
          })}

          {/* Legend */}
          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-3 rounded-xl border border-white/10 bg-slate-950/80 px-3 py-1.5 text-[11px] backdrop-blur-md">
            <span className="flex items-center gap-1.5 text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Released ({trees.filter((t) => t.status === 'released').length})
            </span>
            <span className="flex items-center gap-1.5 text-sky-300">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
              Growing ({trees.filter((t) => t.status === 'growing').length})
            </span>
          </div>
        </div>

        {/* Planet Telemetry Summary */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-[11px] text-slate-400">Trees on {planet.name}</div>
            <div className="mt-1 text-xl font-bold text-white">{trees.length}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-[11px] text-slate-400">Released Sanctuary</div>
            <div className="mt-1 text-xl font-bold text-emerald-400">
              {trees.filter((t) => t.status === 'released').length}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-[11px] text-slate-400">Planet CO₂ Sequestered</div>
            <div className="mt-1 text-xl font-bold text-sky-300">{totalCo2.toFixed(0)} kg/yr</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-[11px] text-slate-400">Total Galaxy Trees</div>
            <div className="mt-1 text-xl font-bold text-amber-300">{allTrees.length}</div>
          </div>
        </div>
      </div>

      {/* Right: Filter & Tree Directory */}
      <div className="lg:col-span-4 flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <TreePine className="h-4 w-4 text-emerald-400" />
            Coordinates Registry
          </h3>
          <span className="text-xs text-slate-400">{filteredTrees.length} shown</span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tree, species, loved one..."
            className="w-full rounded-xl border border-slate-700/80 bg-slate-950 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div className="flex gap-1.5">
          {(['all', 'released', 'growing'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`flex-1 rounded-lg py-1.5 text-xs font-medium capitalize transition ${
                filterStatus === status
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                  : 'bg-slate-950/60 text-slate-400 hover:text-white'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
          {filteredTrees.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
              No trees match on {planet.name}. Click &ldquo;Plant on Map Coordinates&rdquo; to seed one!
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
                  className={`cursor-pointer rounded-xl border p-3 transition ${
                    isSelected
                      ? 'border-amber-400/60 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                        <span>{stageInfo.badge}</span>
                        <span>{tree.customName}</span>
                      </div>
                      <div className="text-[11px] text-emerald-300">{sp?.name}</div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        tree.status === 'released'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {tree.status === 'released' ? 'Released' : stageInfo.name}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      📍 {tree.lat.toFixed(1)}°, {tree.lon.toFixed(1)}°
                    </span>
                    {tree.dedicatedTo && (
                      <span className="truncate max-w-[140px] text-pink-300">
                        ♥ {tree.dedicatedTo}
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenJourney(tree.id);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-800 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
                    >
                      <Sprout className="h-3 w-3 text-emerald-400" />
                      3D Growth
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCertificate(tree.id);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-800 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-slate-700"
                    >
                      {tree.status === 'released' ? (
                        <>
                          <Award className="h-3 w-3 text-amber-400" />
                          Certificate
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3 w-3 text-amber-400" />
                          Preview Cert
                        </>
                      )}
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
