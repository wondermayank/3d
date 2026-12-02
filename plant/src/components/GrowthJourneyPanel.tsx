import React, { useState } from 'react';
import {
  GROWTH_STAGES,
  type LightingMood,
  type PlanetSpec,
  type PlantedTree,
  type TreeSpecies,
} from '../types';
import { TreeCanvas3D } from './TreeCanvas3D';
import {
  Droplets,
  Sun,
  Sparkles,
  FastForward,
  Award,
  Send,
  Heart,
  Clock,
  Leaf,
  Wind,
} from 'lucide-react';

interface GrowthJourneyPanelProps {
  tree: PlantedTree | null;
  species: TreeSpecies | null;
  planet: PlanetSpec;
  mood: LightingMood;
  burstKey: number;
  readOnly?: boolean;
  onChangeMood: (mood: LightingMood) => void;
  onCareAction: (treeId: string, action: 'watered' | 'sunlight' | 'nourished' | 'timelapse') => void;
  onOpenReleaseModal: (treeId: string) => void;
  onOpenCertificate: (treeId: string) => void;
  onGoPlant: () => void;
}

export const GrowthJourneyPanel: React.FC<GrowthJourneyPanelProps> = ({
  tree,
  species,
  planet,
  mood,
  burstKey,
  readOnly = false,
  onChangeMood,
  onCareAction,
  onOpenReleaseModal,
  onOpenCertificate,
  onGoPlant,
}) => {
  const [stagePreview, setStagePreview] = useState<number | null>(null);

  if (!tree || !species) {
    return (
      <div className="flex min-h-[460px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
        <Leaf className="mb-3 h-10 w-10 text-emerald-400" />
        <h3 className="text-lg font-semibold text-white">No Tree Selected Yet</h3>
        <p className="mt-1 max-w-md text-sm text-slate-400">
          Plant a seed on any of the 54 planets or select an existing tree from the 3D globe to begin its growth journey.
        </p>
        <button
          onClick={onGoPlant}
          className="mt-5 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
        >
          Plant Your First Tree
        </button>
      </div>
    );
  }

  const activeStageIndex = (stagePreview !== null ? stagePreview : tree.stage) as 0 | 1 | 2 | 3 | 4 | 5;
  const stageMeta = GROWTH_STAGES[tree.stage];
  const nextStage = GROWTH_STAGES[tree.stage + 1];
  const xpProgress = nextStage
    ? Math.min(100, Math.round(((tree.xp - stageMeta.minXp) / (nextStage.minXp - stageMeta.minXp)) * 100))
    : 100;

  const currentHeightM = ((species.maxHeightM * stageMeta.heightPct) / 100).toFixed(1);
  const currentCo2 = ((species.co2PerYearKg * (tree.stage + 1)) / 6).toFixed(1);
  const canRelease = tree.status === 'growing' && tree.stage >= 2;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Close-up 3D Tree View */}
      <div className="lg:col-span-6 flex flex-col gap-3">
        <div className="h-[430px] lg:h-[520px]">
          <TreeCanvas3D
            species={species}
            planet={planet}
            stage={activeStageIndex}
            seedNumber={tree.seedNumber}
            released={tree.status === 'released'}
            mood={mood}
            burstKey={burstKey}
            onChangeMood={onChangeMood}
          />
        </div>

        {/* Stage Inspector Strip */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">
              3D Growth Stage Preview {stagePreview !== null ? '(Previewing)' : '(Live Stage)'}
            </span>
            {stagePreview !== null && (
              <button
                onClick={() => setStagePreview(null)}
                className="text-emerald-400 hover:underline"
              >
                Return to Live Stage ({stageMeta.name})
              </button>
            )}
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {GROWTH_STAGES.map((st) => {
              const unlocked = tree.stage >= st.index;
              const isViewing = activeStageIndex === st.index;
              return (
                <button
                  key={st.index}
                  onClick={() => setStagePreview(st.index === tree.stage ? null : st.index)}
                  className={`flex flex-col items-center rounded-xl border p-2 text-center transition ${
                    isViewing
                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                      : unlocked
                      ? 'border-slate-700 bg-slate-950/70 text-slate-200 hover:border-slate-600'
                      : 'border-slate-800/80 bg-slate-950/30 text-slate-500 hover:border-slate-700'
                  }`}
                  title={`Preview ${st.name}`}
                >
                  <span className="text-base">{st.badge}</span>
                  <span className="mt-0.5 text-[10px] font-medium leading-tight">
                    S{st.index + 1}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Growth Journey Controls, Vitals, Release & Log */}
      <div className="lg:col-span-6 flex flex-col gap-4">
        {/* Header Summary */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-2xl">{stageMeta.badge}</span>
                <h2 className="text-xl font-bold text-white">{tree.customName}</h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    tree.status === 'released'
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40'
                      : 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40'
                  }`}
                >
                  {tree.status === 'released' ? 'Released Sanctuary' : 'Growing Journey'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {species.name} (<span className="italic">{species.scientificName}</span>) on{' '}
                <span className="text-emerald-300">{planet.name}</span> • {tree.lat.toFixed(1)}°,{' '}
                {tree.lon.toFixed(1)}°
              </p>
            </div>

            <button
              onClick={() => onOpenCertificate(tree.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
            >
              <Award className="h-4 w-4 text-amber-400" />
              Digital Certificate
            </button>
          </div>

          {tree.dedicatedTo && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-pink-500/25 bg-pink-500/10 px-3.5 py-2.5 text-xs text-pink-100">
              <Heart className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pink-400" />
              <div>
                <span className="font-semibold">Dedicated to {tree.dedicatedTo}</span>
                {tree.dedicationMessage && (
                  <p className="mt-0.5 italic text-pink-200/80">&ldquo;{tree.dedicationMessage}&rdquo;</p>
                )}
              </div>
            </div>
          )}

          {/* Stage Progress */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-emerald-300">
                Stage {tree.stage + 1}/6: {stageMeta.name}
              </span>
              <span className="text-slate-400">
                {nextStage ? `${tree.xp} / ${nextStage.minXp} XP to ${nextStage.name}` : `${tree.xp} XP • Peak Luminary`}
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-300 transition-all duration-500"
                style={{ width: `${xpProgress}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-400">{stageMeta.description}</p>
          </div>

          {/* Ecological Telemetry */}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-center">
              <div className="text-[11px] text-slate-400">Est. Height</div>
              <div className="mt-0.5 text-base font-bold text-white">{currentHeightM} m</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-center">
              <div className="text-[11px] text-slate-400">CO₂ Absorbed</div>
              <div className="mt-0.5 text-base font-bold text-emerald-300">{currentCo2} kg/yr</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-center">
              <div className="text-[11px] text-slate-400">O₂ Released</div>
              <div className="mt-0.5 text-base font-bold text-sky-300">
                {((species.o2PerYearKg * (tree.stage + 1)) / 6).toFixed(0)} kg/yr
              </div>
            </div>
          </div>
        </div>

        {/* Nurture & Care Actions */}
        {!readOnly && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Nurture Growth Journey</h3>
              <span className="text-xs text-slate-400">{tree.careCount} care actions</span>
            </div>

            {/* Vitals */}
            <div className="mb-4 grid grid-cols-3 gap-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between text-sky-300">
                  <span>Hydration</span>
                  <span>{tree.hydration}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-sky-400" style={{ width: `${tree.hydration}%` }} />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-amber-300">
                  <span>Sunlight</span>
                  <span>{tree.sunlight}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${tree.sunlight}%` }} />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-emerald-300">
                  <span>Soil Vitality</span>
                  <span>{tree.soilVitality}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-emerald-400" style={{ width: `${tree.soilVitality}%` }} />
                </div>
              </div>
            </div>

            {/* Care Buttons */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                onClick={() => onCareAction(tree.id, 'watered')}
                className="flex flex-col items-center gap-1 rounded-xl border border-sky-500/30 bg-sky-500/15 px-3 py-2.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/25 active:scale-95"
              >
                <Droplets className="h-4 w-4 text-sky-400" />
                Water (+28 XP)
              </button>
              <button
                onClick={() => onCareAction(tree.id, 'sunlight')}
                className="flex flex-col items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/15 px-3 py-2.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25 active:scale-95"
              >
                <Sun className="h-4 w-4 text-amber-400" />
                Sunbath (+28 XP)
              </button>
              <button
                onClick={() => onCareAction(tree.id, 'nourished')}
                className="flex flex-col items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/25 active:scale-95"
              >
                <Sparkles className="h-4 w-4 text-emerald-400" />
                Nourish (+35 XP)
              </button>
              <button
                onClick={() => onCareAction(tree.id, 'timelapse')}
                className="flex flex-col items-center gap-1 rounded-xl border border-purple-500/30 bg-purple-500/15 px-3 py-2.5 text-xs font-medium text-purple-200 transition hover:bg-purple-500/25 active:scale-95"
              >
                <FastForward className="h-4 w-4 text-purple-400" />
                +1 Season (+90 XP)
              </button>
            </div>

            {/* Release Your Tree Callout */}
            {tree.status === 'growing' ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-gradient-to-r from-emerald-950/80 to-teal-950/60 p-3.5">
                <div className="max-w-xs">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                    <Wind className="h-4 w-4 text-emerald-400" />
                    Release Your Tree to {planet.name}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    {canRelease
                      ? 'Your tree is strong enough! Release it into the permanent planetary canopy and claim your official Digital Certificate.'
                      : `Nurture to Stage 3 (Young Sapling) to unlock the Release Ceremony (${Math.max(0, 100 - tree.xp)} XP left).`}
                  </p>
                </div>
                <button
                  disabled={!canRelease}
                  onClick={() => onOpenReleaseModal(tree.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                    canRelease
                      ? 'bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/25 hover:bg-emerald-300'
                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  Release Your Tree
                </button>
              </div>
            ) : (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <span>
                  ✨ Released on {new Date(tree.releasedAt || tree.plantedAt).toLocaleDateString()} — permanently rooted on{' '}
                  {planet.name}. You can keep nurturing it to Ancient Luminary!
                </span>
              </div>
            )}
          </div>
        )}

        {/* Journey Timeline */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Clock className="h-4 w-4 text-emerald-400" />
            Growth Journey Log
          </h3>
          <div className="flex max-h-48 flex-col gap-2.5 overflow-y-auto pr-1">
            {[...tree.journey].reverse().map((ev) => (
              <div
                key={ev.id}
                className="flex items-start gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs"
              >
                <span className="mt-0.5 text-sm">{GROWTH_STAGES[ev.stage].badge}</span>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium capitalize text-slate-200">{ev.type}</span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-400">{ev.note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
