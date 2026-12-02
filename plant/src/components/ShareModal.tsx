import React, { useMemo, useState } from 'react';
import type { PlanetSpec, PlantedTree, ShareBundle } from '../types';
import { encodeShareBundle } from '../utils/storage';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Link2,
  Share2,
  Upload,
  X,
} from 'lucide-react';

interface ShareModalProps {
  planet: PlanetSpec;
  planetTrees: PlantedTree[];
  allTrees: PlantedTree[];
  onClose: () => void;
  onImportBundle: (bundle: ShareBundle) => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  planet,
  planetTrees,
  allTrees,
  onClose,
  onImportBundle,
}) => {
  const [title, setTitle] = useState(`A Living World for You — ${planet.name}`);
  const [senderName, setSenderName] = useState('With All My Love');
  const [recipientName, setRecipientName] = useState('');
  const [loveNote, setLoveNote] = useState(
    'I planted and grew these trees on our own 3D planet. Open this link in your browser to explore our living world, spin the globe, and read every tree certificate.'
  );
  const [scope, setScope] = useState<'planet' | 'all'>('planet');
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState('');

  const bundle: ShareBundle = useMemo(() => {
    const chosenTrees = scope === 'planet' ? planetTrees : allTrees;
    return {
      v: 1,
      title: title.trim() || `${planet.name} Sanctuary`,
      senderName: senderName.trim() || 'Someone Special',
      recipientName: recipientName.trim() || 'Loved One',
      loveNote: loveNote.trim(),
      planetId: planet.id,
      createdAt: new Date().toISOString(),
      trees: chosenTrees,
    };
  }, [title, senderName, recipientName, loveNote, scope, planet, planetTrees, allTrees]);

  const shareUrl = useMemo(() => encodeShareBundle(bundle), [bundle]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
      const input = document.getElementById('share-url-input') as HTMLInputElement | null;
      if (input) {
        input.select();
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${planet.name.toLowerCase().replace(/\s+/g, '-')}-sanctuary.planet.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ShareBundle;
        if (parsed && parsed.v === 1 && Array.isArray(parsed.trees) && parsed.planetId) {
          setImportError('');
          onImportBundle(parsed);
          onClose();
        } else {
          setImportError('Invalid .planet.json file.');
        }
      } catch {
        setImportError('Could not read file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-xl rounded-3xl border border-pink-400/35 bg-slate-900 p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-pink-500/20 text-pink-300 ring-1 ring-pink-400/40">
            <Heart className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Share Planet with a Loved One</h2>
            <p className="text-xs text-slate-400">
              Creates a self-contained local browser link containing your 3D planet, trees, dedications &amp; certificates.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">From (Your Name)</label>
              <input
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-pink-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">To (Loved One)</label>
              <input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g. Sarah"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-pink-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Gift Planet Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-pink-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Heartfelt Note</label>
            <textarea
              rows={2}
              value={loveNote}
              onChange={(e) => setLoveNote(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-pink-400 focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setScope('planet')}
              className={`flex-1 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                scope === 'planet'
                  ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-800 bg-slate-950 text-slate-400'
              }`}
            >
              This Planet ({planetTrees.length} {planetTrees.length === 1 ? 'tree' : 'trees'})
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`flex-1 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                scope === 'all'
                  ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                  : 'border-slate-800 bg-slate-950 text-slate-400'
              }`}
            >
              Entire Sanctuary ({allTrees.length} trees)
            </button>
          </div>

          {/* Generated Local Browser Link */}
          <div className="rounded-2xl border border-slate-700 bg-slate-950 p-3.5">
            <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <Link2 className="h-3.5 w-3.5" />
                Ready Local Browser Share Link ({shareUrl.length} chars)
              </span>
              <span>Works offline via URL hash</span>
            </div>

            <div className="flex gap-2">
              <input
                id="share-url-input"
                readOnly
                value={shareUrl}
                className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 font-mono text-[11px] text-slate-300 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-pink-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-pink-400"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Preview Link in New Tab
              </a>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Export .planet.json
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" />
                Import .planet.json
                <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
              </label>
            </div>
            {importError && <p className="mt-2 text-xs text-rose-400">{importError}</p>}
          </div>

          <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
            <span className="flex items-center gap-1">
              <Share2 className="h-3.5 w-3.5" />
              No server needed — opens directly in any local browser
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
