import React from 'react';
import type { PlantedTree, TreeSpecies } from '../types';
import { GROWTH_STAGES } from '../types';
import { StageIcon } from './StageIcon';
import { Award, Download, Heart, Printer, ShieldCheck, X } from 'lucide-react';

interface CertificateModalProps {
  tree: PlantedTree;
  species: TreeSpecies;
  onClose: () => void;
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  tree,
  species,
  onClose,
}) => {
  const stageInfo = GROWTH_STAGES[tree.stage];
  const dateStr = new Date(tree.releasedAt || tree.plantedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Render crisp Light-Blue & White PNG Certificate via HTML5 Canvas
  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1400;
    canvas.height = 980;
    const ctx = canvas.getContext('2d')!;

    // Clean light-blue & white background (no gradients)
    ctx.fillStyle = '#eaf2fb';
    ctx.fillRect(0, 0, 1400, 980);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(48, 48, 1304, 884);

    // Crisp Blue Frames
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 5;
    ctx.strokeRect(48, 48, 1304, 884);

    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2;
    ctx.strokeRect(66, 66, 1268, 848);

    // Header
    ctx.fillStyle = '#2563eb';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WONDERGROVE 3D LIVING TREE SANCTUARY • BY WONDERMAYANK.IN', 700, 128);

    ctx.fillStyle = '#0f2942';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText('Digital Tree Certificate', 700, 195);

    ctx.fillStyle = '#1d4ed8';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText(
      tree.status === 'released'
        ? 'Officially Released & Rooted in the Living 3D Valley'
        : 'Active Living Tree Growth Journey Record',
      700,
      238
    );

    // Divider
    ctx.strokeStyle = '#bfdbfe';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(260, 270);
    ctx.lineTo(1140, 270);
    ctx.stroke();

    // Tree & Dedication
    ctx.fillStyle = '#33506e';
    ctx.font = '20px sans-serif';
    ctx.fillText('THIS CERTIFIES THAT THE LIVING TREE', 700, 325);

    ctx.fillStyle = '#0f2942';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText(`“${tree.customName}”`, 700, 382);

    ctx.fillStyle = '#2563eb';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`${species.name}  •  ${species.scientificName}`, 700, 428);

    ctx.fillStyle = '#33506e';
    ctx.font = '22px sans-serif';
    ctx.fillText(`Planted & Nurtured by ${tree.planterName} in WonderGrove 3D Valley`, 700, 480);

    if (tree.dedicatedTo) {
      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.fillText(`Dedicated with Love to ${tree.dedicatedTo}`, 700, 540);
    }

    if (tree.dedicationMessage) {
      ctx.fillStyle = '#33506e';
      ctx.font = 'italic 21px Georgia, serif';
      const msg = tree.dedicationMessage.slice(0, 94);
      ctx.fillText(`"${msg}${tree.dedicationMessage.length > 94 ? '...' : ''}"`, 700, 585);
    }

    // Telemetry boxes
    const boxes = [
      { label: 'VALLEY POSITION', val: `${tree.x.toFixed(1)}m, ${tree.z.toFixed(1)}m` },
      { label: 'GROWTH STAGE', val: `${stageInfo.name}` },
      { label: 'CARBON OFFSET', val: `${species.co2PerYearKg} kg CO₂ / yr` },
      { label: 'CERTIFICATE ID', val: tree.certificateId },
    ];
    boxes.forEach((b, i) => {
      const bx = 110 + i * 305;
      ctx.fillStyle = '#eff6ff';
      ctx.fillRect(bx, 645, 275, 110);
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, 645, 275, 110);
      ctx.fillStyle = '#33506e';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(b.label, bx + 137, 680);
      ctx.fillStyle = '#0f2942';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(b.val, bx + 137, 722);
    });

    // Footer & Verification Seal
    ctx.textAlign = 'left';
    ctx.fillStyle = '#33506e';
    ctx.font = '18px sans-serif';
    ctx.fillText(`Issued: ${dateStr}`, 110, 845);
    ctx.fillText(`Seed Signature #${tree.seedNumber}  •  by wondermayank.in`, 110, 875);

    ctx.beginPath();
    ctx.arc(1210, 845, 58, 0, Math.PI * 2);
    ctx.fillStyle = '#dbeafe';
    ctx.fill();
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#1d4ed8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('VERIFIED', 1210, 840);
    ctx.fillStyle = '#0f2942';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('SANCTUARY', 1210, 862);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tree.certificateId}-${tree.customName.replace(/\s+/g, '_')}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0f2942]/35 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-3xl">
        {/* Toolbar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="neu-surface-sm inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-extrabold text-[#0f2942]">
            <Award className="h-5 w-5 text-[#2563eb]" />
            Digital Tree Certificate
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPng}
              className="neu-btn-blue inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold"
            >
              <Download className="h-4 w-4" />
              Download PNG
            </button>
            <button
              onClick={() => window.print()}
              className="neu-btn inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-bold text-[#0f2942]"
            >
              <Printer className="h-4 w-4 text-[#2563eb]" />
              Print / PDF
            </button>
            <button
              onClick={onClose}
              className="neu-btn rounded-2xl p-2 text-[#33506e]"
              aria-label="Close certificate"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Crisp White & Light-Blue Certificate Card */}
        <div
          id="printable-certificate"
          className="neu-surface relative overflow-hidden rounded-3xl bg-[#ffffff] p-6 sm:p-10"
        >
          <div className="pointer-events-none absolute inset-3 rounded-2xl border-2 border-[#bfdbfe]" />

          <div className="relative z-10 text-center">
            <div className="text-[11px] font-extrabold tracking-[0.22em] text-[#2563eb] uppercase">
              WonderGrove 3D Living Tree Sanctuary • by wondermayank.in
            </div>
            <h2 className="mt-2 font-serif text-3xl font-bold text-[#0f2942] sm:text-4xl">
              Digital Tree Certificate
            </h2>
            <p className="mt-1 text-xs font-semibold text-[#1d4ed8]">
              {tree.status === 'released'
                ? 'Official Release & Living Sanctuary Record'
                : 'Active Living Growth Journey Certificate'}
            </p>

            <div className="mx-auto my-5 h-0.5 w-48 bg-[#bfdbfe]" />

            <p className="text-xs font-semibold uppercase tracking-widest text-[#6482a3]">
              This certifies the living sanctuary tree
            </p>
            <div className="mt-2 flex items-center justify-center gap-2.5 font-serif text-2xl font-bold text-[#0f2942] sm:text-3xl">
              <StageIcon stage={tree.stage} className="h-7 w-7" />
              <span>&ldquo;{tree.customName}&rdquo;</span>
            </div>
            <div className="mt-1 text-sm font-bold text-[#2563eb]">
              {species.name} <span className="font-normal italic text-[#33506e]">({species.scientificName})</span>
            </div>

            <div className="mt-3 text-sm text-[#33506e]">
              Planted &amp; cared for by <span className="font-bold text-[#0f2942]">{tree.planterName}</span> in WonderGrove 3D Valley
            </div>

            {tree.dedicatedTo && (
              <div className="neu-inset mx-auto mt-4 max-w-xl rounded-2xl px-5 py-3">
                <div className="flex items-center justify-center gap-1.5 text-sm font-bold text-[#1d4ed8]">
                  <Heart className="h-4 w-4 text-[#2563eb]" />
                  Dedicated with Love to {tree.dedicatedTo}
                </div>
                {tree.dedicationMessage && (
                  <p className="mt-1 font-serif text-xs italic text-[#33506e]">
                    &ldquo;{tree.dedicationMessage}&rdquo;
                  </p>
                )}
              </div>
            )}

            {/* Metrics */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="neu-inset rounded-2xl p-3">
                <div className="text-[10px] font-bold tracking-wider text-[#6482a3]">VALLEY SPOT</div>
                <div className="mt-1 text-xs font-extrabold text-[#0f2942]">
                  {tree.x.toFixed(1)}m, {tree.z.toFixed(1)}m
                </div>
              </div>
              <div className="neu-inset rounded-2xl p-3">
                <div className="text-[10px] font-bold tracking-wider text-[#6482a3]">STAGE</div>
                <div className="mt-1 text-xs font-extrabold text-[#1d4ed8]">{stageInfo.name}</div>
              </div>
              <div className="neu-inset rounded-2xl p-3">
                <div className="text-[10px] font-bold tracking-wider text-[#6482a3]">CARBON OFFSET</div>
                <div className="mt-1 text-xs font-extrabold text-[#0284c7]">{species.co2PerYearKg} kg CO₂/yr</div>
              </div>
              <div className="neu-inset rounded-2xl p-3">
                <div className="text-[10px] font-bold tracking-wider text-[#6482a3]">CERTIFICATE ID</div>
                <div className="mt-1 font-mono text-xs font-extrabold text-[#2563eb]">{tree.certificateId}</div>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#dbeafe] pt-4 text-left text-xs text-[#33506e]">
              <div>
                <div className="font-semibold">Issued on {dateStr}</div>
                <div className="text-[11px] text-[#6482a3]">
                  Seed Signature #{tree.seedNumber} • by wondermayank.in
                </div>
              </div>

              <div className="inline-flex items-center gap-2 rounded-full bg-[#dbeafe] px-4 py-1.5 text-[#1d4ed8]">
                <ShieldCheck className="h-4 w-4 text-[#2563eb]" />
                <span className="text-[11px] font-extrabold tracking-wider uppercase">Verified Living Record</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
