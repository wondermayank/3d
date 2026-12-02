import React, { useMemo, useState } from 'react';
import type { PlantedTree, ShareBundle } from '../types';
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
  trees: PlantedTree[];
  onClose: () => void;
  onImportBundle: (bundle: ShareBundle) => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  trees,
  onClose,
  onImportBundle,
}) => {
  const [title, setTitle] = useState('A Living 3D Tree Sanctuary for You');
  const [senderName, setSenderName] = useState('With Love');
  const [recipientName, setRecipientName] = useState('');
  const [loveNote, setLoveNote] = useState(
    'I planted and cared for these trees in our 3D Valley. Open this link in your browser to walk through our trees, see them in 3D, and view every certificate.'
  );
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState('');

  const bundle: ShareBundle = useMemo(
    () => ({
      v: 2,
      title: title.trim() || 'WonderGrove 3D Sanctuary',
      senderName: senderName.trim() || 'Someone Special',
      recipientName: recipientName.trim() || 'Loved One',
      loveNote: loveNote.trim(),
      createdAt: new Date().toISOString(),
      trees,
    }),
    [title, senderName, recipientName, loveNote, trees]
  );

  const shareUrl = useMemo(() => encodeShareBundle(bundle), [bundle]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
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
    a.download = 'wondergrove-sanctuary.trees.json';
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
        if (parsed && parsed.v === 2 && Array.isArray(parsed.trees)) {
          setImportError('');
          onImportBundle(parsed);
          onClose();
        } else {
          setImportError('Invalid .trees.json file.');
        }
      } catch {
        setImportError('Could not read file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0f2942]/35 p-4 backdrop-blur-sm">
      <div className="neu-surface relative w-full max-w-xl rounded-3xl p-6">
        <button
          onClick={onClose}
          className="neu-btn absolute right-4 top-4 rounded-full p-2 text-[#33506e]"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="neu-inset flex h-11 w-11 items-center justify-center rounded-2xl text-[#2563eb]">
            <Heart className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#0f2942]">Share 3D Trees with a Loved One</h2>
            <p className="text-xs text-[#33506e]">
              Generates a local browser link containing all {trees.length} trees, dedications &amp; certificates.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0f2942]">From (Your Name)</label>
              <input
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="neu-inset w-full rounded-2xl px-3 py-2 text-xs text-[#0f2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0f2942]">To (Loved One)</label>
              <input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g. Sarah"
                className="neu-inset w-full rounded-2xl px-3 py-2 text-xs text-[#0f2942] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#0f2942]">Gift Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="neu-inset w-full rounded-2xl px-3 py-2 text-xs text-[#0f2942] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#0f2942]">Heartfelt Note</label>
            <textarea
              rows={2}
              value={loveNote}
              onChange={(e) => setLoveNote(e.target.value)}
              className="neu-inset w-full rounded-2xl px-3 py-2 text-xs text-[#0f2942] focus:outline-none"
            />
          </div>

          {/* Generated Local Browser Link */}
          <div className="neu-inset rounded-2xl p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="flex items-center gap-1.5 font-bold text-[#1d4ed8]">
                <Link2 className="h-3.5 w-3.5" />
                Local Browser Share Link ({shareUrl.length} chars)
              </span>
              <span className="text-[#33506e]">Works offline via URL hash</span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="share-url-input"
                readOnly
                value={shareUrl}
                className="neu-surface-sm flex-1 rounded-xl px-3 py-2 font-mono text-[11px] text-[#0f2942] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="neu-btn-blue inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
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
                className="neu-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-[#1d4ed8]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Preview in New Tab
              </a>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="neu-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#33506e]"
              >
                <Download className="h-3.5 w-3.5" />
                Export .trees.json
              </button>
              <label className="neu-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#33506e]">
                <Upload className="h-3.5 w-3.5" />
                Import .trees.json
                <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
              </label>
            </div>
            {importError && <p className="mt-2 text-xs font-semibold text-blue-700">{importError}</p>}
          </div>

          <div className="flex items-center justify-between pt-1 text-[11px] text-[#6482a3]">
            <span className="flex items-center gap-1">
              <Share2 className="h-3.5 w-3.5 text-[#2563eb]" />
              Self-contained local browser sharing
            </span>
            <button
              type="button"
              onClick={onClose}
              className="neu-btn rounded-xl px-4 py-2 text-xs font-bold text-[#0f2942]"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
