import React, { useEffect, useMemo, useState } from 'react';
import { TREE_CATALOG } from './data/trees';
import type {
  AppTab,
  LightingMood,
  PlantedTree,
  ShareBundle,
  TreeSpecies,
} from './types';
import { GROWTH_STAGES } from './types';
import {
  computeStageFromXp,
  decodeShareBundleFromHash,
  generateCertificateId,
  loadWorldState,
  saveWorldState,
} from './utils/storage';
import { WORLD_BOUND } from './three/worldTerrain';
import { WorldCanvas3D } from './components/WorldCanvas3D';
import { TreeMapView } from './components/TreeMapView';
import { GrowthJourneyPanel } from './components/GrowthJourneyPanel';
import { SpeciesCatalogView } from './components/SpeciesCatalogView';
import { ReleaseModal } from './components/ReleaseModal';
import { CertificateModal } from './components/CertificateModal';
import { ShareModal } from './components/ShareModal';
import { StageIcon } from './components/StageIcon';
import {
  Award,
  BookOpen,
  ExternalLink,
  Heart,
  Map as MapIcon,
  Share2,
  Sparkles,
  Sprout,
  Trees,
  X,
} from 'lucide-react';

export function App() {
  const speciesMap = useMemo(() => new Map<string, TreeSpecies>(TREE_CATALOG.map((t) => [t.id, t])), []);

  const initialWorld = useMemo(() => loadWorldState(), []);
  const [trees, setTrees] = useState<PlantedTree[]>(initialWorld.trees);

  const [sharedBundle, setSharedBundle] = useState<ShareBundle | null>(() =>
    decodeShareBundleFromHash(window.location.hash)
  );
  const [viewingShared, setViewingShared] = useState<boolean>(() =>
    Boolean(decodeShareBundleFromHash(window.location.hash))
  );

  const [activeTab, setActiveTab] = useState<AppTab>('world');
  const [selectedTreeId, setSelectedTreeId] = useState<string | null>(() => {
    const bundle = decodeShareBundleFromHash(window.location.hash);
    if (bundle && bundle.trees.length > 0) return bundle.trees[0].id;
    return initialWorld.trees[0]?.id ?? null;
  });

  // Planting form state
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>(TREE_CATALOG[0].id);
  const [customTreeName, setCustomTreeName] = useState<string>('');
  const [planterName, setPlanterName] = useState<string>('Explorer');
  const [dedicatedTo, setDedicatedTo] = useState<string>('');
  const [plantMode, setPlantMode] = useState<boolean>(false);
  const [pendingCoords, setPendingCoords] = useState<{ x: number; z: number }>({
    x: 4.5,
    z: 3.0,
  });

  // 3D Tree Studio mood & burst
  const [mood, setMood] = useState<LightingMood>('daylight');
  const [burstKey, setBurstKey] = useState<number>(0);

  // Modals & toast
  const [releaseTreeId, setReleaseTreeId] = useState<string | null>(null);
  const [certificateTreeId, setCertificateTreeId] = useState<string | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  useEffect(() => {
    saveWorldState({ trees });
  }, [trees]);

  useEffect(() => {
    const onHashChange = () => {
      const decoded = decodeShareBundleFromHash(window.location.hash);
      if (decoded) {
        setSharedBundle(decoded);
        setViewingShared(true);
        if (decoded.trees[0]) setSelectedTreeId(decoded.trees[0].id);
        setActiveTab('world');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const displayedTrees = viewingShared && sharedBundle ? sharedBundle.trees : trees;

  const selectedTree = useMemo(
    () => displayedTrees.find((t) => t.id === selectedTreeId) || displayedTrees[0] || null,
    [displayedTrees, selectedTreeId]
  );

  const selectedSpecies = selectedTree ? speciesMap.get(selectedTree.speciesId) || null : null;
  const plantingSpecies = speciesMap.get(selectedSpeciesId) || TREE_CATALOG[0];

  const handleRandomCoords = () => {
    const x = Number(((Math.random() - 0.5) * WORLD_BOUND * 1.4).toFixed(1));
    const z = Number(((Math.random() - 0.5) * WORLD_BOUND * 1.4).toFixed(1));
    setPendingCoords({ x, z });
  };

  const handlePlantTree = (e?: React.FormEvent, overrideCoords?: { x: number; z: number }) => {
    if (e) e.preventDefault();
    if (viewingShared) setViewingShared(false);

    const coords = overrideCoords || pendingCoords;
    const sp = speciesMap.get(selectedSpeciesId) || TREE_CATALOG[0];
    const nowIso = new Date().toISOString();
    const newId = `tree-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const certId = generateCertificateId();
    const treeName = customTreeName.trim() || `${sp.name.split(' ')[0]} Grove`;

    const newTree: PlantedTree = {
      id: newId,
      certificateId: certId,
      speciesId: sp.id,
      customName: treeName,
      planterName: planterName.trim() || 'Explorer',
      dedicatedTo: dedicatedTo.trim(),
      dedicationMessage: dedicatedTo.trim()
        ? `Planted with love for ${dedicatedTo.trim()} in WonderGrove 3D Valley.`
        : '',
      x: coords.x,
      z: coords.z,
      plantedAt: nowIso,
      status: 'growing',
      stage: 0,
      xp: 10,
      hydration: 74,
      sunlight: 80,
      soilVitality: 85,
      careCount: 1,
      seedNumber: Math.floor(100 + Math.random() * 899),
      journey: [
        {
          id: `ev-${Date.now()}`,
          timestamp: nowIso,
          type: 'planted',
          note: `Planted ${sp.name} seed at (${coords.x.toFixed(1)}m, ${coords.z.toFixed(1)}m).`,
          stage: 0,
        },
      ],
    };

    setTrees((prev) => [newTree, ...prev]);
    setSelectedTreeId(newId);
    setCustomTreeName('');
    setPlantMode(false);
    setBurstKey((k) => k + 1);
    showToast(`Planted "${treeName}" in the 3D Valley!`);
  };

  const handleCareAction = (
    treeId: string,
    action: 'watered' | 'sunlight' | 'nourished' | 'timelapse'
  ) => {
    const xpGain = action === 'timelapse' ? 90 : action === 'nourished' ? 35 : 28;
    const nowIso = new Date().toISOString();

    setTrees((prev) =>
      prev.map((t) => {
        if (t.id !== treeId) return t;
        const nextXp = t.xp + xpGain;
        const nextStage = computeStageFromXp(nextXp);
        const leveledUp = nextStage > t.stage;
        const sp = speciesMap.get(t.speciesId);

        const noteMap: Record<typeof action, string> = {
          watered: `Fresh spring water hydrated ${t.customName} (+${xpGain} XP).`,
          sunlight: `Warm blue-sky sunlight energized growth (+${xpGain} XP).`,
          nourished: `Mineral-rich soil care strengthened roots (+${xpGain} XP).`,
          timelapse: `One full season passed—canopy expanded (+${xpGain} XP).`,
        };

        const newEvents = [
          ...t.journey,
          {
            id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            timestamp: nowIso,
            type: action,
            note: noteMap[action],
            stage: nextStage,
          },
        ];

        if (leveledUp) {
          newEvents.push({
            id: `ev-ms-${Date.now()}`,
            timestamp: nowIso,
            type: 'milestone',
            note: `Milestone reached: ${GROWTH_STAGES[nextStage].name} (${sp?.name ?? ''})!`,
            stage: nextStage,
          });
        }

        return {
          ...t,
          xp: nextXp,
          stage: nextStage,
          hydration: Math.min(100, t.hydration + (action === 'watered' ? 22 : 6)),
          sunlight: Math.min(100, t.sunlight + (action === 'sunlight' ? 22 : 6)),
          soilVitality: Math.min(100, t.soilVitality + (action === 'nourished' ? 20 : 5)),
          careCount: t.careCount + 1,
          journey: newEvents,
        };
      })
    );

    setBurstKey((k) => k + 1);
    if (action !== 'timelapse') {
      showToast(`Cared for your tree (+${xpGain} XP)`);
    }
  };

  const handleConfirmRelease = (payload: {
    treeId: string;
    planterName: string;
    dedicatedTo: string;
    dedicationMessage: string;
  }) => {
    const nowIso = new Date().toISOString();
    setTrees((prev) =>
      prev.map((t) => {
        if (t.id !== payload.treeId) return t;
        const nextStage = Math.max(t.stage, 3) as PlantedTree['stage'];
        const nextXp = Math.max(t.xp, GROWTH_STAGES[nextStage].minXp);
        return {
          ...t,
          planterName: payload.planterName,
          dedicatedTo: payload.dedicatedTo,
          dedicationMessage: payload.dedicationMessage,
          status: 'released',
          releasedAt: nowIso,
          stage: nextStage,
          xp: nextXp,
          journey: [
            ...t.journey,
            {
              id: `ev-rel-${Date.now()}`,
              timestamp: nowIso,
              type: 'released',
              note: payload.dedicatedTo
                ? `Released into the Sanctuary & dedicated to ${payload.dedicatedTo}.`
                : 'Released permanently into WonderGrove 3D Valley.',
              stage: nextStage,
            },
          ],
        };
      })
    );

    setReleaseTreeId(null);
    setBurstKey((k) => k + 1);
    setCertificateTreeId(payload.treeId);
    showToast('Tree Released! Digital Certificate Issued.');
  };

  const handleSaveSharedToSanctuary = () => {
    if (!sharedBundle) return;
    setTrees((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const incoming = sharedBundle.trees.filter((t) => !existingIds.has(t.id));
      return [...incoming, ...prev];
    });
    setViewingShared(false);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    showToast(`Saved ${sharedBundle.trees.length} shared trees from ${sharedBundle.senderName}!`);
  };

  const handleImportBundle = (bundle: ShareBundle) => {
    setSharedBundle(bundle);
    setViewingShared(true);
    if (bundle.trees[0]) setSelectedTreeId(bundle.trees[0].id);
    setActiveTab('world');
    showToast(`Loaded shared sanctuary "${bundle.title}"!`);
  };

  const releaseTree = displayedTrees.find((t) => t.id === releaseTreeId) || null;
  const certTree = displayedTrees.find((t) => t.id === certificateTreeId) || null;

  const navItems: { id: AppTab; label: string; shortLabel: string; Icon: React.ElementType }[] = [
    { id: 'world', label: '3D World & Plant', shortLabel: '3D World', Icon: Trees },
    { id: 'journey', label: 'Growth & Care', shortLabel: 'Care', Icon: Sprout },
    { id: 'map', label: 'Tree Map', shortLabel: 'Map', Icon: MapIcon },
    { id: 'species', label: '54 Species', shortLabel: '54 Trees', Icon: BookOpen },
    { id: 'certificates', label: 'Certificates', shortLabel: 'Certs', Icon: Award },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#eaf2fb] text-[#0f2942]">
      {/* Proper Neumorphic Header */}
      <header className="sticky top-0 z-30 border-b border-white/70 bg-[#eaf2fb]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between">
          {/* Heading & Brand */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <div className="neu-btn-blue flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl sm:h-11 sm:w-11">
                <Trees className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <h1 className="whitespace-nowrap text-base font-extrabold tracking-tight text-[#0f2942] sm:text-lg">
                    WonderGrove 3D
                  </h1>
                  <span className="whitespace-nowrap rounded-full bg-[#dbeafe] px-2 py-0.5 text-[10px] font-bold text-[#1d4ed8]">
                    54 Trees
                  </span>
                </div>
                <p className="truncate text-[11px] font-medium text-[#33506e]">
                  Walk, Plant &amp; Care for Trees in a Living 3D Sanctuary
                </p>
              </div>
            </div>

            {/* Mobile Share button */}
            <button
              onClick={() => setShareModalOpen(true)}
              className="neu-btn-blue inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold md:hidden"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share
            </button>
          </div>

          {/* Desktop Navigation */}
          <nav className="neu-inset hidden items-center gap-1 rounded-2xl p-1.5 md:flex">
            {navItems.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  activeTab === id
                    ? 'bg-[#2563eb] text-white shadow-sm'
                    : 'text-[#33506e] hover:text-[#0f2942]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          {/* Desktop Share CTA */}
          <button
            onClick={() => setShareModalOpen(true)}
            className="neu-btn-blue hidden items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold md:inline-flex"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share Tree Link
          </button>
        </div>
      </header>

      {/* Shared Gift Arrival Banner */}
      {viewingShared && sharedBundle && (
        <div className="border-b border-[#bfdbfe] bg-[#dbeafe] px-4 py-3">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="neu-surface-sm mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#2563eb]">
                <Heart className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-[#0f2942]">
                  <span>{sharedBundle.title}</span>
                  <span className="rounded-full bg-[#ffffff] px-2.5 py-0.5 text-[11px] font-bold text-[#1d4ed8]">
                    From {sharedBundle.senderName} to {sharedBundle.recipientName}
                  </span>
                </div>
                <p className="mt-0.5 text-xs italic text-[#33506e]">
                  &ldquo;{sharedBundle.loveNote}&rdquo;
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleSaveSharedToSanctuary}
                className="neu-btn-blue inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Save to My Valley
              </button>
              <button
                onClick={() => {
                  setViewingShared(false);
                  window.history.replaceState(null, '', window.location.pathname + window.location.search);
                }}
                className="neu-btn inline-flex items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold text-[#33506e]"
              >
                <X className="h-3.5 w-3.5" />
                My Valley
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-24 md:pb-8">
        {activeTab === 'world' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Walkable 3D Valley World */}
            <div className="h-[420px] sm:h-[520px] lg:col-span-8 lg:h-[640px]">
              <WorldCanvas3D
                trees={displayedTrees}
                speciesMap={speciesMap}
                selectedTreeId={selectedTree?.id ?? null}
                plantMode={plantMode}
                pendingCoords={pendingCoords}
                readOnly={viewingShared}
                onSelectTree={(id) => setSelectedTreeId(id)}
                onPickCoords={(coords) => {
                  setPendingCoords(coords);
                  setPlantMode(false);
                  showToast(`Spot chosen at (${coords.x}m, ${coords.z}m)`);
                }}
                onTogglePlantMode={() => setPlantMode((v) => !v)}
                onCareSelected={(id, action) => handleCareAction(id, action)}
                onOpenJourney={(id) => {
                  setSelectedTreeId(id);
                  setActiveTab('journey');
                }}
              />
            </div>

            {/* Right Control Column: Plant & Selected Tree */}
            <div className="flex flex-col gap-5 lg:col-span-4">
              {!viewingShared && (
                <form
                  onSubmit={(e) => handlePlantTree(e)}
                  className="neu-surface flex flex-col gap-3.5 rounded-3xl p-5"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0f2942]">
                      <Sprout className="h-5 w-5 text-[#2563eb]" />
                      Plant a Tree
                    </h2>
                    <span className="rounded-full bg-[#dbeafe] px-2.5 py-0.5 text-[11px] font-bold text-[#1d4ed8]">
                      54 Species
                    </span>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#0f2942]">
                      Select Tree Species
                    </label>
                    <select
                      value={selectedSpeciesId}
                      onChange={(e) => setSelectedSpeciesId(e.target.value)}
                      className="neu-inset w-full rounded-2xl px-3 py-2.5 text-xs font-semibold text-[#0f2942] focus:outline-none"
                    >
                      {TREE_CATALOG.map((sp, idx) => (
                        <option key={sp.id} value={sp.id}>
                          #{idx + 1} {sp.name} — {sp.category} ({sp.silhouette})
                        </option>
                      ))}
                    </select>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#33506e]">
                      <span className="italic">{plantingSpecies.scientificName}</span>
                      <span className="font-bold text-[#1d4ed8]">{plantingSpecies.co2PerYearKg} kg CO₂/yr</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#0f2942]">Tree Name</label>
                      <input
                        value={customTreeName}
                        onChange={(e) => setCustomTreeName(e.target.value)}
                        placeholder="e.g. Blue Hope"
                        className="neu-inset w-full rounded-2xl px-3 py-2 text-xs text-[#0f2942] placeholder-[#6482a3] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#0f2942]">Your Name</label>
                      <input
                        value={planterName}
                        onChange={(e) => setPlanterName(e.target.value)}
                        className="neu-inset w-full rounded-2xl px-3 py-2 text-xs text-[#0f2942] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#0f2942]">
                      Dedicate to Loved One (Optional)
                    </label>
                    <input
                      value={dedicatedTo}
                      onChange={(e) => setDedicatedTo(e.target.value)}
                      placeholder="e.g. For Mom / Best Friend"
                      className="neu-inset w-full rounded-2xl px-3 py-2 text-xs text-[#0f2942] placeholder-[#6482a3] focus:outline-none"
                    />
                  </div>

                  <div className="neu-inset flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs">
                    <span className="text-[#33506e]">
                      Spot: <strong className="text-[#1d4ed8]">{pendingCoords.x}m, {pendingCoords.z}m</strong>
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPlantMode((v) => !v)}
                        className="neu-btn rounded-xl px-2.5 py-1 text-[11px] font-bold text-[#1d4ed8]"
                      >
                        {plantMode ? 'Picking...' : 'Pick 3D'}
                      </button>
                      <button
                        type="button"
                        onClick={handleRandomCoords}
                        className="neu-btn rounded-xl px-2.5 py-1 text-[11px] font-bold text-[#33506e]"
                      >
                        Random
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="neu-btn-blue inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold"
                  >
                    <Sprout className="h-4 w-4" />
                    Plant Tree in 3D World
                  </button>
                </form>
              )}

              {/* Selected Tree Quick Inspector */}
              {selectedTree && selectedSpecies && (
                <div className="neu-surface rounded-3xl p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="neu-inset flex h-10 w-10 items-center justify-center rounded-2xl">
                        <StageIcon stage={selectedTree.stage} className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-[#0f2942]">{selectedTree.customName}</div>
                        <div className="text-[11px] font-semibold text-[#2563eb]">
                          {selectedSpecies.name} • {GROWTH_STAGES[selectedTree.stage].name}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        selectedTree.status === 'released'
                          ? 'bg-[#2563eb] text-white'
                          : 'bg-[#dbeafe] text-[#1d4ed8]'
                      }`}
                    >
                      {selectedTree.status === 'released' ? 'Released' : 'Growing'}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <button
                      onClick={() => setActiveTab('journey')}
                      className="neu-btn-blue inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs font-bold"
                    >
                      <Sprout className="h-3.5 w-3.5" />
                      Care &amp; Grow
                    </button>
                    <button
                      onClick={() => setCertificateTreeId(selectedTree.id)}
                      className="neu-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs font-bold text-[#1d4ed8]"
                    >
                      <Award className="h-3.5 w-3.5" />
                      Certificate
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'journey' && (
          <div className="flex flex-col gap-4">
            {displayedTrees.length > 0 && (
              <div className="neu-surface flex flex-wrap items-center justify-between gap-3 rounded-3xl px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#33506e]">
                  <Sprout className="h-4 w-4 text-[#2563eb]" />
                  <span className="font-bold text-[#0f2942]">Inspecting Tree:</span>
                  <select
                    value={selectedTree?.id || ''}
                    onChange={(e) => setSelectedTreeId(e.target.value)}
                    className="neu-inset rounded-2xl px-3 py-2 text-xs font-bold text-[#0f2942] focus:outline-none"
                  >
                    {displayedTrees.map((t) => {
                      const sp = speciesMap.get(t.speciesId);
                      return (
                        <option key={t.id} value={t.id}>
                          {t.customName} ({sp?.name}) — {GROWTH_STAGES[t.stage].name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <button
                  onClick={() => setActiveTab('world')}
                  className="neu-btn rounded-xl px-3.5 py-2 text-xs font-bold text-[#1d4ed8]"
                >
                  Back to 3D Valley
                </button>
              </div>
            )}

            <GrowthJourneyPanel
              tree={selectedTree}
              species={selectedSpecies}
              mood={mood}
              burstKey={burstKey}
              readOnly={viewingShared}
              onChangeMood={setMood}
              onCareAction={handleCareAction}
              onOpenReleaseModal={(id) => setReleaseTreeId(id)}
              onOpenCertificate={(id) => setCertificateTreeId(id)}
              onGoPlant={() => setActiveTab('world')}
            />
          </div>
        )}

        {activeTab === 'map' && (
          <TreeMapView
            trees={displayedTrees}
            speciesMap={speciesMap}
            selectedTreeId={selectedTree?.id ?? null}
            readOnly={viewingShared}
            onSelectTree={(id) => setSelectedTreeId(id)}
            onOpenJourney={(id) => {
              setSelectedTreeId(id);
              setActiveTab('journey');
            }}
            onOpenCertificate={(id) => setCertificateTreeId(id)}
            onQuickPlantAtCoords={(coords) => {
              setPendingCoords(coords);
              handlePlantTree(undefined, coords);
            }}
          />
        )}

        {activeTab === 'species' && (
          <SpeciesCatalogView
            selectedSpeciesId={selectedSpeciesId}
            onSelectSpeciesToPlant={(spId) => {
              setSelectedSpeciesId(spId);
              setActiveTab('world');
              showToast(`Selected ${speciesMap.get(spId)?.name} — ready to plant!`);
            }}
          />
        )}

        {activeTab === 'certificates' && (
          <div className="flex flex-col gap-5">
            <div className="neu-surface flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0f2942]">
                  <Award className="h-5 w-5 text-[#2563eb]" />
                  Digital Tree Certificates
                </h2>
                <p className="text-xs text-[#33506e]">
                  Every planted and released tree receives a downloadable PNG and printable Digital Certificate.
                </p>
              </div>
              <button
                onClick={() => setShareModalOpen(true)}
                className="neu-btn-blue inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold"
              >
                <Heart className="h-4 w-4" />
                Share Sanctuary Link
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {displayedTrees.map((t) => {
                const sp = speciesMap.get(t.speciesId);
                return (
                  <div
                    key={t.id}
                    className="neu-surface flex flex-col justify-between rounded-3xl p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#2563eb]">
                          {t.certificateId}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            t.status === 'released'
                              ? 'bg-[#2563eb] text-white'
                              : 'bg-[#dbeafe] text-[#1d4ed8]'
                          }`}
                        >
                          {t.status === 'released' ? 'Released' : 'Growing'}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-2.5">
                        <div className="neu-inset flex h-10 w-10 items-center justify-center rounded-2xl">
                          <StageIcon stage={t.stage} className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-base font-extrabold text-[#0f2942]">{t.customName}</div>
                          <div className="text-xs font-semibold text-[#2563eb]">{sp?.name}</div>
                        </div>
                      </div>

                      {t.dedicatedTo && (
                        <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[#1d4ed8]">
                          <Heart className="h-3.5 w-3.5" />
                          Dedicated to {t.dedicatedTo}
                        </div>
                      )}
                      <div className="mt-2 text-[11px] text-[#33506e]">
                        Planter: {t.planterName} • Spot ({t.x.toFixed(1)}m, {t.z.toFixed(1)}m)
                      </div>
                    </div>

                    <div className="mt-4 flex gap-2 border-t border-[#d8e6f6] pt-3">
                      <button
                        onClick={() => setCertificateTreeId(t.id)}
                        className="neu-btn-blue inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold"
                      >
                        <Award className="h-3.5 w-3.5" />
                        Open Certificate
                      </button>
                      <button
                        onClick={() => {
                          setSelectedTreeId(t.id);
                          setActiveTab('journey');
                        }}
                        className="neu-btn rounded-2xl px-3.5 py-2 text-xs font-bold text-[#0f2942]"
                      >
                        3D Care
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Proper Footer by wondermayank.in */}
      <footer className="mb-16 border-t border-white/80 bg-[#e4effb] px-4 py-6 md:mb-0">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
          <div>
            <div className="text-sm font-extrabold text-[#0f2942]">
              WonderGrove 3D — Living Tree Sanctuary
            </div>
            <p className="text-xs text-[#33506e]">
              Plant 54 tree species, explore in 3D, nurture growth, and share digital certificates.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold text-[#1d4ed8]">
            <span>Crafted by</span>
            <a
              href="https://wondermayank.in"
              target="_blank"
              rel="noopener noreferrer"
              className="neu-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[#2563eb] hover:text-[#1e3a8a]"
            >
              wondermayank.in
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/80 bg-[#eaf2fb]/95 px-2 py-2 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          {navItems.map(({ id, shortLabel, Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-bold transition ${
                activeTab === id
                  ? 'bg-[#2563eb] text-white shadow-sm'
                  : 'text-[#33506e]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{shortLabel}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Modals */}
      {releaseTree && speciesMap.get(releaseTree.speciesId) && (
        <ReleaseModal
          tree={releaseTree}
          species={speciesMap.get(releaseTree.speciesId)!}
          onClose={() => setReleaseTreeId(null)}
          onConfirmRelease={handleConfirmRelease}
        />
      )}

      {certTree && speciesMap.get(certTree.speciesId) && (
        <CertificateModal
          tree={certTree}
          species={speciesMap.get(certTree.speciesId)!}
          onClose={() => setCertificateTreeId(null)}
        />
      )}

      {shareModalOpen && (
        <ShareModal
          trees={displayedTrees}
          onClose={() => setShareModalOpen(false)}
          onImportBundle={handleImportBundle}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="neu-surface-sm fixed bottom-20 right-4 z-50 rounded-2xl border border-[#93c5fd] bg-[#ffffff] px-4 py-3 text-xs font-bold text-[#1d4ed8] md:bottom-6">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
