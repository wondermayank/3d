import React, { useState } from 'react';
import {
  GROWTH_STAGES,
  type LightingMood,
  type PlantedTree,
  type TreeSpecies,
} from '../types';
import { TreeCanvas3D } from './TreeCanvas3D';
import { StageIcon } from './StageIcon';
import {
  Award,
  Clock,
  Droplets,
  FastForward,
  Heart,
  Leaf,
  Send,
  Sparkles,
  Sun,
  Wind,
} from 'lucide-react';

interface GrowthJourneyPanelProps {
  tree: PlantedTree | null;
  species: TreeSpecies | null;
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
      <div className="neu-surface flex min-h-[420px] flex-col items-center justify-center rounded-3xl p-8 text-center">
        <div className="neu-inset flex h-14 w-14 items-center justify-center rounded-2xl text-[#2563eb]">
          <Leaf className="h-7 w-7" />
        </div>
        <h3 className="mt-4 text-lg font-bold text-[#0f2942]">No Tree Selected Yet</h3>
        <p className="mt-1 max-w-md text-sm text-[#33506e]">
          Walk around the 3D Valley and plant a seed, or tap an existing tree to start its growth journey.
        </p>
        <button
          onClick={onGoPlant}
          className="neu-btn-blue mt-5 rounded-2xl px-6 py-3 text-sm font-bold"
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
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Close-up 3D Tree View */}
      <div className="flex flex-col gap-4 lg:col-span-6">
        <div className="h-[360px] sm:h-[440px] lg:h-[500px]">
          <TreeCanvas3D
            species={species}
            stage={activeStageIndex}
            seedNumber={tree.seedNumber}
            released={tree.status === 'released'}
            mood={mood}
            burstKey={burstKey}
            onChangeMood={onChangeMood}
          />
        </div>

        {/* Stage Inspector Strip */}
        <div className="neu-surface rounded-3xl p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#0f2942]">
              3D Growth Stage {stagePreview !== null ? '(Previewing)' : '(Live Stage)'}
            </span>
            {stagePreview !== null && (
              <button
                onClick={() => setStagePreview(null)}
                className="font-semibold text-[#2563eb] hover:underline"
              >
                Return to Live Stage ({stageMeta.name})
              </button>
            )}
          </div>
          <div className="grid grid-cols-6 gap-2">
            {GROWTH_STAGES.map((st) => {
              const unlocked = tree.stage >= st.index;
              const isViewing = activeStageIndex === st.index;
              return (
                <button
                  key={st.index}
                  onClick={() => setStagePreview(st.index === tree.stage ? null : st.index)}
                  className={`flex flex-col items-center rounded-2xl p-2 text-center transition ${
                    isViewing
                      ? 'neu-btn-blue'
                      : unlocked
                      ? 'neu-btn text-[#0f2942]'
                      : 'neu-inset text-[#6482a3]'
                  }`}
                  title={`Preview ${st.name}`}
                >
                  <StageIcon stage={st.index} className="h-5 w-5" />
                  <span className="mt-1 text-[10px] font-bold leading-tight">S{st.index + 1}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Growth Journey Controls, Vitals, Release & Log */}
      <div className="flex flex-col gap-4 lg:col-span-6">
        {/* Header Summary */}
        <div className="neu-surface rounded-3xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="neu-inset flex h-9 w-9 items-center justify-center rounded-xl">
                  <StageIcon stage={tree.stage} className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-extrabold text-[#0f2942]">{tree.customName}</h2>
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                    tree.status === 'released'
                      ? 'bg-[#2563eb] text-white'
                      : 'bg-[#dbeafe] text-[#1d4ed8]'
                  }`}
                >
                  {tree.status === 'released' ? 'Released Sanctuary' : 'Growing Journey'}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#33506e]">
                {species.name} (<span className="italic">{species.scientificName}</span>) • Valley Spot ({tree.x.toFixed(1)}m,{' '}
                {tree.z.toFixed(1)}m)
              </p>
            </div>

            <button
              onClick={() => onOpenCertificate(tree.id)}
              className="neu-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[#1d4ed8]"
            >
              <Award className="h-4 w-4 text-[#2563eb]" />
              Certificate
            </button>
          </div>

          {tree.dedicatedTo && (
            <div className="neu-inset mt-3.5 flex items-start gap-2.5 rounded-2xl px-4 py-3 text-xs text-[#0f2942]">
              <Heart className="mt-0.5 h-4 w-4 shrink-0 text-[#2563eb]" />
              <div>
                <span className="font-bold">Dedicated to {tree.dedicatedTo}</span>
                {tree.dedicationMessage && (
                  <p className="mt-0.5 italic text-[#33506e]">&ldquo;{tree.dedicationMessage}&rdquo;</p>
                )}
              </div>
            </div>
          )}

          {/* Stage Progress */}
          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
              <span className="font-bold text-[#1d4ed8]">
                Stage {tree.stage + 1}/6: {stageMeta.name}
              </span>
              <span className="font-medium text-[#33506e]">
                {nextStage ? `${tree.xp} / ${nextStage.minXp} XP to ${nextStage.name}` : `${tree.xp} XP • Peak Guardian`}
              </span>
            </div>
            <div className="neu-inset mt-2 h-3 w-full overflow-hidden rounded-full p-0.5">
              <div
                className="h-full rounded-full bg-[#2563eb] transition-all duration-500"
                style={{ width: `${xpProgress}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-[#33506e]">{stageMeta.description}</p>
          </div>

          {/* Ecological Telemetry */}
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="neu-inset rounded-2xl p-3 text-center">
              <div className="text-[11px] font-medium text-[#33506e]">Est. Height</div>
              <div className="mt-0.5 text-base font-extrabold text-[#0f2942]">{currentHeightM} m</div>
            </div>
            <div className="neu-inset rounded-2xl p-3 text-center">
              <div className="text-[11px] font-medium text-[#33506e]">CO₂ Absorbed</div>
              <div className="mt-0.5 text-base font-extrabold text-[#1d4ed8]">{currentCo2} kg/yr</div>
            </div>
            <div className="neu-inset rounded-2xl p-3 text-center">
              <div className="text-[11px] font-medium text-[#33506e]">O₂ Released</div>
              <div className="mt-0.5 text-base font-extrabold text-[#0284c7]">
                {((species.o2PerYearKg * (tree.stage + 1)) / 6).toFixed(0)} kg/yr
              </div>
            </div>
          </div>
        </div>

        {/* Nurture & Care Actions */}
        {!readOnly && (
          <div className="neu-surface rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0f2942]">Take Care of Your Tree</h3>
              <span className="text-xs font-medium text-[#33506e]">{tree.careCount} care actions</span>
            </div>

            {/* Vitals */}
            <div className="mb-4 grid grid-cols-3 gap-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between font-semibold text-[#0284c7]">
                  <span>Hydration</span>
                  <span>{tree.hydration}%</span>
                </div>
                <div className="neu-inset h-2 rounded-full p-0.5">
                  <div className="h-full rounded-full bg-[#38bdf8]" style={{ width: `${tree.hydration}%` }} />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between font-semibold text-[#2563eb]">
                  <span>Sunlight</span>
                  <span>{tree.sunlight}%</span>
                </div>
                <div className="neu-inset h-2 rounded-full p-0.5">
                  <div className="h-full rounded-full bg-[#3b82f6]" style={{ width: `${tree.sunlight}%` }} />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between font-semibold text-[#1d4ed8]">
                  <span>Soil Care</span>
                  <span>{tree.soilVitality}%</span>
                </div>
                <div className="neu-inset h-2 rounded-full p-0.5">
                  <div className="h-full rounded-full bg-[#1d4ed8]" style={{ width: `${tree.soilVitality}%` }} />
                </div>
              </div>
            </div>

            {/* Care Buttons */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                onClick={() => onCareAction(tree.id, 'watered')}
                className="neu-btn flex flex-col items-center gap-1 rounded-2xl px-3 py-3 text-xs font-bold text-[#0f2942]"
              >
                <Droplets className="h-4 w-4 text-[#0ea5e9]" />
                <span>Water (+28)</span>
              </button>
              <button
                onClick={() => onCareAction(tree.id, 'sunlight')}
                className="neu-btn flex flex-col items-center gap-1 rounded-2xl px-3 py-3 text-xs font-bold text-[#0f2942]"
              >
                <Sun className="h-4 w-4 text-[#3b82f6]" />
                <span>Sunbath (+28)</span>
              </button>
              <button
                onClick={() => onCareAction(tree.id, 'nourished')}
                className="neu-btn flex flex-col items-center gap-1 rounded-2xl px-3 py-3 text-xs font-bold text-[#0f2942]"
              >
                <Sparkles className="h-4 w-4 text-[#2563eb]" />
                <span>Nourish (+35)</span>
              </button>
              <button
                onClick={() => onCareAction(tree.id, 'timelapse')}
                className="neu-btn flex flex-col items-center gap-1 rounded-2xl px-3 py-3 text-xs font-bold text-[#1d4ed8]"
              >
                <FastForward className="h-4 w-4 text-[#1d4ed8]" />
                <span>+1 Season</span>
              </button>
            </div>

            {/* Release Your Tree Callout */}
            {tree.status === 'growing' ? (
              <div className="neu-inset mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                <div className="max-w-xs">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0f2942]">
                    <Wind className="h-4 w-4 text-[#2563eb]" />
                    Release Your Tree into the Sanctuary
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#33506e]">
                    {canRelease
                      ? 'Your tree is strong enough! Release it permanently into the 3D Valley and claim your Digital Tree Certificate.'
                      : `Care up to Stage 3 (Young Sapling) to unlock the Release Ceremony (${Math.max(0, 100 - tree.xp)} XP left).`}
                  </p>
                </div>
                <button
                  disabled={!canRelease}
                  onClick={() => onOpenReleaseModal(tree.id)}
                  className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
                    canRelease
                      ? 'neu-btn-blue'
                      : 'cursor-not-allowed bg-[#dbeafe] text-[#6482a3]'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  Release Your Tree
                </button>
              </div>
            ) : (
              <div className="neu-inset mt-4 rounded-2xl p-3.5 text-xs font-medium text-[#1d4ed8]">
                Released on {new Date(tree.releasedAt || tree.plantedAt).toLocaleDateString()} — rooted permanently in
                WonderGrove 3D Valley. Keep caring to reach Ancient Guardian!
              </div>
            )}
          </div>
        )}

        {/* Journey Timeline */}
        <div className="neu-surface rounded-3xl p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#0f2942]">
            <Clock className="h-4 w-4 text-[#2563eb]" />
            Tree Growth Journey Log
          </h3>
          <div className="flex max-h-48 flex-col gap-2.5 overflow-y-auto pr-1">
            {[...tree.journey].reverse().map((ev) => (
              <div
                key={ev.id}
                className="neu-inset flex items-start gap-3 rounded-2xl px-3.5 py-2.5 text-xs"
              >
                <div className="mt-0.5 shrink-0">
                  <StageIcon stage={ev.stage} className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold capitalize text-[#0f2942]">{ev.type}</span>
                    <span className="text-[10px] text-[#6482a3]">
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#33506e]">{ev.note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
