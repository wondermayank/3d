import React from 'react';
import type { PlanetSpec, PlantedTree, TreeSpecies } from '../types';
import { GROWTH_STAGES } from '../types';
import { Award, Download, Heart, Printer, ShieldCheck, X } from 'lucide-react';

interface CertificateModalProps {
  tree: PlantedTree;
  species: TreeSpecies;
  planet: PlanetSpec;
  onClose: () => void;
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  tree,
  species,
  planet,
  onClose,
}) => {
  const stageInfo = GROWTH_STAGES[tree.stage];
  const dateStr = new Date(tree.releasedAt || tree.plantedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Render crisp offline PNG via HTML5 Canvas
  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1400;
    canvas.height = 980;
    const ctx = canvas.getContext('2d')!;

    // Deep cosmic background
    const bg = ctx.createLinearGradient(0, 0, 1400, 980);
    bg.addColorStop(0, '#040b16');
    bg.addColorStop(0.5, '#0b1829');
    bg.addColorStop(1, '#06151e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1400, 980);

    // Subtle radial glow behind emblem
    const glow = ctx.createRadialGradient(700, 260, 20, 700, 260, 420);
    glow.addColorStop(0, `${planet.atmosphereColor}33`);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1400, 980);

    // Ornate double gold/emerald frame
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, 1328, 908);

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(52, 52, 1296, 876);

    // Header
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AETHERGROVE INTERPLANETARY BOTANICAL SANCTUARY', 700, 118);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 50px Georgia, serif';
    ctx.fillText('Digital Tree Sanctuary Certificate', 700, 185);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText(
      tree.status === 'released'
        ? 'Officially Released & Rooted in the Living Canopy'
        : 'Active Living Growth Journey Record',
      700,
      228
    );

    // Divider
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(280, 260);
    ctx.lineTo(1120, 260);
    ctx.stroke();

    // Tree & Dedication
    ctx.fillStyle = '#94a3b8';
    ctx.font = '20px sans-serif';
    ctx.fillText('THIS CERTIFIES THAT THE LIVING TREE', 700, 315);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText(`“${tree.customName}”`, 700, 372);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = '26px sans-serif';
    ctx.fillText(`${species.name}  •  ${species.scientificName}`, 700, 418);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '21px sans-serif';
    ctx.fillText(
      `Planted by ${tree.planterName}  on Planet ${planet.name} (${planet.biome} Biome)`,
      700,
      475
    );

    if (tree.dedicatedTo) {
      ctx.fillStyle = '#f472b6';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.fillText(`♥ Dedicated with Love to ${tree.dedicatedTo} ♥`, 700, 535);
    }

    if (tree.dedicationMessage) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'italic 21px Georgia, serif';
      const msg = tree.dedicationMessage.slice(0, 96);
      ctx.fillText(`"${msg}${tree.dedicationMessage.length > 96 ? '...' : ''}"`, 700, 582);
    }

    // Telemetry boxes
    const boxes = [
      { label: 'PLANET COORDINATES', val: `${tree.lat.toFixed(2)}°, ${tree.lon.toFixed(2)}°` },
      { label: 'GROWTH STAGE', val: `${stageInfo.name} (${tree.xp} XP)` },
      { label: 'EST. CARBON OFFSET', val: `${species.co2PerYearKg} kg CO₂ / yr` },
      { label: 'CERTIFICATE ID', val: tree.certificateId },
    ];
    boxes.forEach((b, i) => {
      const bx = 110 + i * 305;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(bx, 640, 275, 110);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
      ctx.strokeRect(bx, 640, 275, 110);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(b.label, bx + 137, 676);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(b.val, bx + 137, 718);
    });

    // Footer & Seal
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px sans-serif';
    ctx.fillText(`Issued: ${dateStr}`, 110, 845);
    ctx.fillText(`Sector: ${planet.sector}  •  Tree Seed #${tree.seedNumber}`, 110, 875);

    // Circular Verification Seal
    ctx.beginPath();
    ctx.arc(1210, 845, 58, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('VERIFIED', 1210, 840);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('SANCTUARY', 1210, 862);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tree.certificateId}-${tree.customName.replace(/\s+/g, '_')}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-3xl">
        {/* Toolbar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Award className="h-5 w-5 text-amber-400" />
            Digital Tree Certificate
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Download className="h-4 w-4" />
              Download PNG
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              Print / PDF
            </button>
            <button
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Ornate Printable Certificate Card */}
        <div
          id="printable-certificate"
          className="relative overflow-hidden rounded-3xl border-2 border-emerald-400/50 bg-[radial-gradient(ellipse_at_top,_#0f293a_0%,_#060d19_65%,_#020617_100%)] p-6 sm:p-10 shadow-2xl"
        >
          <div className="pointer-events-none absolute inset-3 rounded-2xl border border-amber-400/35" />

          <div className="relative z-10 text-center">
            <div className="text-[11px] font-bold tracking-[0.25em] text-emerald-400 uppercase">
              AetherGrove Interplanetary Botanical Sanctuary
            </div>
            <h2 className="mt-2 font-serif text-3xl font-bold text-white sm:text-4xl">
              Digital Tree Certificate
            </h2>
            <p className="mt-1 text-xs font-medium text-amber-300">
              {tree.status === 'released'
                ? 'Official Release & Living Canopy Record'
                : 'Active Growth Journey Certificate Preview'}
            </p>

            <div className="mx-auto my-5 h-px w-56 bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />

            <p className="text-xs uppercase tracking-widest text-slate-400">
              This certifies the living sanctuary tree
            </p>
            <div className="mt-2 flex items-center justify-center gap-2 font-serif text-2xl font-bold text-white sm:text-3xl">
              <span>{stageInfo.badge}</span>
              <span>&ldquo;{tree.customName}&rdquo;</span>
            </div>
            <div className="mt-1 text-sm font-medium text-emerald-300">
              {species.name} <span className="italic text-slate-400">({species.scientificName})</span>
            </div>

            <div className="mt-4 text-sm text-slate-300">
              Planted by <span className="font-semibold text-white">{tree.planterName}</span> on{' '}
              <span className="font-semibold text-sky-300">{planet.name}</span> ({planet.biome} World)
            </div>

            {tree.dedicatedTo && (
              <div className="mx-auto mt-4 max-w-xl rounded-2xl border border-pink-400/30 bg-pink-500/10 px-5 py-3">
                <div className="flex items-center justify-center gap-1.5 text-sm font-semibold text-pink-200">
                  <Heart className="h-4 w-4 text-pink-400" />
                  Dedicated with Love to {tree.dedicatedTo}
                </div>
                {tree.dedicationMessage && (
                  <p className="mt-1 font-serif text-xs italic text-pink-100/85">
                    &ldquo;{tree.dedicationMessage}&rdquo;
                  </p>
                )}
              </div>
            )}

            {/* Metrics */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-emerald-500/25 bg-slate-950/70 p-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">COORDINATES</div>
                <div className="mt-1 text-xs font-bold text-white">
                  {tree.lat.toFixed(2)}°, {tree.lon.toFixed(2)}°
                </div>
              </div>
              <div className="rounded-xl border border-emerald-500/25 bg-slate-950/70 p-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">STAGE</div>
                <div className="mt-1 text-xs font-bold text-emerald-300">{stageInfo.name}</div>
              </div>
              <div className="rounded-xl border border-emerald-500/25 bg-slate-950/70 p-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">CARBON OFFSET</div>
                <div className="mt-1 text-xs font-bold text-sky-300">{species.co2PerYearKg} kg CO₂/yr</div>
              </div>
              <div className="rounded-xl border border-emerald-500/25 bg-slate-950/70 p-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">CERTIFICATE ID</div>
                <div className="mt-1 font-mono text-xs font-bold text-amber-300">{tree.certificateId}</div>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-4 text-left text-xs text-slate-400">
              <div>
                <div>Issued on {dateStr}</div>
                <div className="text-[11px] text-slate-500">
                  Sector: {planet.sector} • Seed Signature #{tree.seedNumber}
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-full border border-amber-400/50 bg-amber-500/10 px-4 py-1.5 text-amber-300">
                <ShieldCheck className="h-4 w-4" />
                <span className="text-[11px] font-bold tracking-wider uppercase">Verified Living Record</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
