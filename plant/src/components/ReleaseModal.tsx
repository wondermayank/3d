import React, { useState } from 'react';
import type { PlantedTree, TreeSpecies } from '../types';
import { StageIcon } from './StageIcon';
import { Heart, Sparkles, Wind, X } from 'lucide-react';

interface ReleaseModalProps {
  tree: PlantedTree;
  species: TreeSpecies;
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
  onClose,
  onConfirmRelease,
}) => {
  const [planterName, setPlanterName] = useState(tree.planterName || 'Guardian');
  const [dedicatedTo, setDedicatedTo] = useState(tree.dedicatedTo || '');
  const [dedicationMessage, setDedicationMessage] = useState(
    tree.dedicationMessage || 'May this living tree grow tall beneath clear blue skies and carry my love forever.'
  );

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2942]/35 p-4 backdrop-blur-sm">
      <div className="neu-surface relative w-full max-w-lg rounded-3xl p-6">
        <button
          onClick={onClose}
          className="neu-btn absolute right-4 top-4 rounded-full p-2 text-[#33506e]"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3.5">
          <div className="neu-inset flex h-12 w-12 items-center justify-center rounded-2xl">
            <StageIcon stage={tree.stage} className="h-7 w-7" />
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0f2942]">
              Release Your Tree Ceremony
              <Sparkles className="h-4 w-4 text-[#2563eb]" />
            </h2>
            <p className="text-xs text-[#33506e]">
              Root <span className="font-bold text-[#1d4ed8]">{tree.customName}</span> ({species.name}) permanently
              in WonderGrove 3D Valley
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#0f2942]">Your Name (Planter)</label>
            <input
              value={planterName}
              onChange={(e) => setPlanterName(e.target.value)}
              required
              className="neu-inset w-full rounded-2xl px-3.5 py-2.5 text-sm text-[#0f2942] focus:outline-none"
              placeholder="e.g. Mayank"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#1d4ed8]">
              <Heart className="h-3.5 w-3.5 text-[#2563eb]" />
              Dedicate to a Loved One (Optional)
            </label>
            <input
              value={dedicatedTo}
              onChange={(e) => setDedicatedTo(e.target.value)}
              className="neu-inset w-full rounded-2xl px-3.5 py-2.5 text-sm text-[#0f2942] focus:outline-none"
              placeholder="e.g. Mom, Maya, or Best Friend"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#0f2942]">Dedication Message on Certificate</label>
            <textarea
              rows={3}
              value={dedicationMessage}
              onChange={(e) => setDedicationMessage(e.target.value)}
              className="neu-inset w-full rounded-2xl px-3.5 py-2.5 text-sm text-[#0f2942] focus:outline-none"
              placeholder="Write a heartfelt message..."
            />
          </div>

          <div className="neu-inset rounded-2xl p-3.5 text-xs text-[#33506e]">
            Releasing marks your tree with a Sanctuary Ring on the 3D Valley &amp; Tree Map and issues your official
            downloadable Digital Tree Certificate (<span className="font-mono font-bold text-[#1d4ed8]">{tree.certificateId}</span>).
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="neu-btn rounded-2xl px-4 py-2.5 text-xs font-bold text-[#33506e]"
            >
              Keep Caring First
            </button>
            <button
              type="submit"
              className="neu-btn-blue inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold"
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
