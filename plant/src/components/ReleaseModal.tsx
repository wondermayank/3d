import React, { useState } from 'react';
import type { PlanetSpec, PlantedTree, TreeSpecies } from '../types';
import { GROWTH_STAGES } from '../types';
import { Sparkles, Wind, X, Heart } from 'lucide-react';

interface ReleaseModalProps {
  tree: PlantedTree;
  species: TreeSpecies;
  planet: PlanetSpec;
  onClose: () => void;
  onConfirmRelease: (payload: {
    treeId: string;
    planterName: string;
    dedicatedTo: string;
    dedicationMessage: string;
  }) => void;
}

export const ReleaseModal: React.FC<ReleaseModalProps> = ({
  tree,
  species,
  planet,
  onClose,
  onConfirmRelease,
}) => {
  const [planterName, setPlanterName] = useState(tree.planterName || 'Guardian');
  const [dedicatedTo, setDedicatedTo] = useState(tree.dedicatedTo || '');
  const [dedicationMessage, setDedicationMessage] = useState(
    tree.dedicationMessage || 'May this living tree grow tall beneath distant stars and carry my love forever.'
  );

  const stageInfo = GROWTH_STAGES[tree.stage];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmRelease({
      treeId: tree.id,
      planterName: planterName.trim() || 'Guardian',
      dedicatedTo: dedicatedTo.trim(),
      dedicationMessage: dedicationMessage.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-emerald-500/35 bg-slate-900 p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-2xl ring-1 ring-emerald-400/40">
            {stageInfo.badge}
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              Release Your Tree Ceremony
              <Sparkles className="h-4 w-4 text-amber-300" />
            </h2>
            <p className="text-xs text-slate-400">
              Root <span className="text-emerald-300">{tree.customName}</span> ({species.name}) permanently on{' '}
              <span className="text-sky-300">{planet.name}</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Your Name (Planter)</label>
            <input
              value={planterName}
              onChange={(e) => setPlanterName(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
              placeholder="e.g. Alex"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-pink-200">
              <Heart className="h-3.5 w-3.5 text-pink-400" />
              Dedicate to a Loved One (Optional)
            </label>
            <input
              value={dedicatedTo}
              onChange={(e) => setDedicatedTo(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-pink-400 focus:outline-none"
              placeholder="e.g. Maya, Mom, or Our Anniversary"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Dedication Message on Certificate</label>
            <textarea
              rows={3}
              value={dedicationMessage}
              onChange={(e) => setDedicationMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
              placeholder="Write a heartfelt message..."
            />
          </div>

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/40 p-3 text-xs text-emerald-200">
            Releasing marks your tree with a glowing sanctuary beacon on the 3D Globe &amp; Tree Map and mints your
            official downloadable Digital Tree Certificate (<span className="font-mono">{tree.certificateId}</span>).
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              Keep Nurturing First
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/25 hover:brightness-110"
            >
              <Wind className="h-4 w-4" />
              Release &amp; Issue Certificate
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
