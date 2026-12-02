import React, { useEffect, useMemo, useState } from 'react';
import { PLANET_CATALOG } from './data/planets';
import { TREE_CATALOG } from './data/trees';
import type {
  AppTab,
  LightingMood,
  PlanetSpec,
  PlantedTree,
  ShareBundle,
  TreeSpecies,
} from './types';
import { GROWTH_STAGES } from './types';
import {
  computeStageFromXp,
  decodeShareBundleFromHash,
  generateCertificateId,
  loadSanctuary,
  saveSanctuary,
} from './utils/storage';
import { PlanetCanvas3D } from './components/PlanetCanvas3D';
import { TreeMapView } from './components/TreeMapView';
import { GrowthJourneyPanel } from './components/GrowthJourneyPanel';
import { AtlasView } from './components/AtlasView';
import { ReleaseModal } from './components/ReleaseModal';
import { CertificateModal } from './components/CertificateModal';
import { ShareModal } from './components/ShareModal';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Compass,
  Globe,
  Heart,
  Map as MapIcon,
  Share2,
  Sparkles,
  Sprout,
  TreePine,
  X,
} from 'lucide-react';

export function App() {
  const speciesMap = useMemo(() => new Map<string, TreeSpecies>(TREE_CATALOG.map((t) => [t.id, t])), []);
  const planetMap = useMemo(() => new Map<string, PlanetSpec>(PLANET_CATALOG.map((p) => [p.id, p])), []);

  const initialSanctuary = useMemo(() => loadSanctuary(), []);
  const [trees, setTrees] = useState<PlantedTree[]>(initialSanctuary.trees);
  const [activePlanetId, setActivePlanetId] = useState<string>(initialSanctuary.activePlanetId);

  // Check URL hash for a shared planet gift link
  const [sharedBundle, setSharedBundle] = useState<ShareBundle | null>(() =>
    decodeShareBundleFromHash(window.location.hash)
  );
  const [viewingShared, setViewingShared] = useState<boolean>(() =>
    Boolean(decodeShareBundleFromHash(window.location.hash))
  );

  const [activeTab, setActiveTab] = useState<AppTab>('planet');
  const [selectedTreeId, setSelectedTreeId] = useState<string | null>(() => {
    const bundle = decodeShareBundleFromHash(window.location.hash);
    if (bundle && bundle.trees.length > 0) return bundle.trees[0].id;
    return initialSanctuary.trees[0]?.id ?? null;
  });

  // Planting form state
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>(TREE_CATALOG[0].id);
  const [customTreeName, setCustomTreeName] = useState<string>('');
  const [planterName, setPlanterName] = useState<string>('Explorer');
  const [dedicatedTo, setDedicatedTo] = useState<string>('');
  const [plantMode, setPlantMode] = useState<boolean>(false);
  const [pendingCoords, setPendingCoords] = useState<{ lat: number; lon: number }>({
    lat: 24.5,
    lon: 14.2,
  });

  // 3D Tree Studio mood & celebration burst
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

  // Persist user's own sanctuary whenever trees or activePlanetId change
  useEffect(() => {
    saveSanctuary({ activePlanetId, trees });
  }, [activePlanetId, trees]);

  // Listen to hash changes (e.g. pasting a #share=... link into the same tab)
  useEffect(() => {
    const onHashChange = () => {
      const decoded = decodeShareBundleFromHash(window.location.hash);
      if (decoded) {
        setSharedBundle(decoded);
        setViewingShared(true);
        setActivePlanetId(decoded.planetId);
        if (decoded.trees[0]) setSelectedTreeId(decoded.trees[0].id);
        setActiveTab('planet');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const displayedTrees = viewingShared && sharedBundle ? sharedBundle.trees : trees;
  const effectivePlanetId =
    viewingShared && sharedBundle ? sharedBundle.planetId : activePlanetId;

  const activePlanet = planetMap.get(effectivePlanetId) || PLANET_CATALOG[0];
  const activePlanetIndex = PLANET_CATALOG.findIndex((p) => p.id === activePlanet.id);

  const planetTrees = useMemo(
    () => displayedTrees.filter((t) => t.planetId === activePlanet.id),
    [displayedTrees, activePlanet.id]
  );

  const selectedTree = useMemo(
    () => displayedTrees.find((t) => t.id === selectedTreeId) || planetTrees[0] || null,
    [displayedTrees, selectedTreeId, planetTrees]
  );

  const selectedSpecies = selectedTree ? speciesMap.get(selectedTree.speciesId) || null : null;
  const plantingSpecies = speciesMap.get(selectedSpeciesId) || TREE_CATALOG[0];

  const handleCyclePlanet = (delta: number) => {
    if (viewingShared) return;
    const nextIdx = (activePlanetIndex + delta + PLANET_CATALOG.length) % PLANET_CATALOG.length;
    const nextPlanet = PLANET_CATALOG[nextIdx];
    setActivePlanetId(nextPlanet.id);
    const firstOnPlanet = trees.find((t) => t.planetId === nextPlanet.id);
    setSelectedTreeId(firstOnPlanet ? firstOnPlanet.id : null);
  };

  const handleSelectPlanet = (planetId: string) => {
    if (viewingShared) setViewingShared(false);
    setActivePlanetId(planetId);
    const firstOnPlanet = trees.find((t) => t.planetId === planetId);
    setSelectedTreeId(firstOnPlanet ? firstOnPlanet.id : null);
    setActiveTab('planet');
  };

  const handleRandomCoords = () => {
    const lat = Number(((Math.random() - 0.5) * 130).toFixed(2));
    const lon = Number(((Math.random() - 0.5) * 340).toFixed(2));
    setPendingCoords({ lat, lon });
  };

  const handlePlantTree = (e?: React.FormEvent, overrideCoords?: { lat: number; lon: number }) => {
    if (e) e.preventDefault();
    if (viewingShared) {
      setViewingShared(false);
    }
    const coords = overrideCoords || pendingCoords;
    const sp = speciesMap.get(selectedSpeciesId) || TREE_CATALOG[0];
    const nowIso = new Date().toISOString();
    const newId = `tree-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const certId = generateCertificateId(activePlanet.id);
    const treeName = customTreeName.trim() || `${sp.name.split(' ')[0]} of ${activePlanet.name.split(' ')[0]}`;

    const newTree: PlantedTree = {
      id: newId,
      certificateId: certId,
      speciesId: sp.id,
      planetId: activePlanet.id,
      customName: treeName,
      planterName: planterName.trim() || 'Explorer',
      dedicatedTo: dedicatedTo.trim(),
      dedicationMessage: dedicatedTo.trim()
        ? `Planted with love for ${dedicatedTo.trim()} on ${activePlanet.name}.`
        : '',
      lat: coords.lat,
      lon: coords.lon,
      plantedAt: nowIso,
      status: 'growing',
      stage: 0,
      xp: 10,
      hydration: 72,
      sunlight: 78,
      soilVitality: 85,
      careCount: 1,
      seedNumber: Math.floor(100 + Math.random() * 899),
      journey: [
        {
          id: `ev-${Date.now()}`,
          timestamp: nowIso,
          type: 'planted',
          note: `Planted ${sp.name} seed at ${coords.lat.toFixed(1)}°, ${coords.lon.toFixed(1)}° on ${activePlanet.name}.`,
          stage: 0,
        },
      ],
    };

    setTrees((prev) => [newTree, ...prev]);
    setSelectedTreeId(newId);
    setCustomTreeName('');
    setPlantMode(false);
    setBurstKey((k) => k + 1);
    showToast(`🌱 Planted "${treeName}" on ${activePlanet.name}!`);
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
          watered: `Gentle cosmic rain hydrated ${t.customName} (+${xpGain} XP).`,
          sunlight: `Warm starlight energized photosynthesis (+${xpGain} XP).`,
          nourished: `Mineral-rich compost boosted root strength (+${xpGain} XP).`,
          timelapse: `One planetary season passed—rings deepened (+${xpGain} XP).`,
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
                ? `Released to the wild canopy & dedicated to ${payload.dedicatedTo}.`
                : 'Released permanently into the living planetary canopy.',
              stage: nextStage,
            },
          ],
        };
      })
    );

    setReleaseTreeId(null);
    setBurstKey((k) => k + 1);
    setCertificateTreeId(payload.treeId);
    showToast('✨ Tree Released! Digital Certificate Issued.');
  };

  const handleSaveSharedToSanctuary = () => {
    if (!sharedBundle) return;
    setTrees((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const incoming = sharedBundle.trees.filter((t) => !existingIds.has(t.id));
      return [...incoming, ...prev];
    });
    setActivePlanetId(sharedBundle.planetId);
    setViewingShared(false);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    showToast(`♥ Saved ${sharedBundle.trees.length} gift trees from ${sharedBundle.senderName} to your sanctuary!`);
  };

  const handleImportBundle = (bundle: ShareBundle) => {
    setSharedBundle(bundle);
    setViewingShared(true);
    setActivePlanetId(bundle.planetId);
    if (bundle.trees[0]) setSelectedTreeId(bundle.trees[0].id);
    setActiveTab('planet');
    showToast(`Loaded shared planet "${bundle.title}"!`);
  };

  const releaseTree = displayedTrees.find((t) => t.id === releaseTreeId) || null;
  const certTree = displayedTrees.find((t) => t.id === certificateTreeId) || null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/20">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-white">AetherGrove</h1>
                <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 sm:inline">
                  54 Worlds • 54 Trees
                </span>
              </div>
              <p className="text-[11px] text-slate-400">3D Living Planets, Growth Journey &amp; Shareable Sanctuary</p>
            </div>
          </div>

          {/* Main Tabs */}
          <nav className="flex flex-wrap items-center gap-1 rounded-2xl border border-slate-800 bg-slate-900/90 p-1">
            {(
              [
                { id: 'planet', label: '3D Planet & Plant', Icon: Globe },
                { id: 'journey', label: '3D Tree Journey', Icon: Sprout },
                { id: 'map', label: 'Tree Map', Icon: MapIcon },
                { id: 'atlas', label: '54+ Atlas', Icon: Compass },
                { id: 'certificates', label: 'Certificates', Icon: Award },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === id
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          {/* Share with Loved One Button */}
          <button
            onClick={() => setShareModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-pink-500/20 transition hover:brightness-110"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share Planet Link
          </button>
        </div>
      </header>

      {/* Shared Gift Planet Arrival Banner */}
      {viewingShared && sharedBundle && (
        <div className="border-b border-pink-500/30 bg-gradient-to-r from-pink-950/80 via-purple-950/70 to-slate-950 px-4 py-3">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pink-500/20 text-pink-300">
                <Heart className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                  <span>{sharedBundle.title}</span>
                  <span className="rounded-full bg-pink-500/20 px-2.5 py-0.5 text-[11px] font-medium text-pink-200">
                    From {sharedBundle.senderName} → {sharedBundle.recipientName}
                  </span>
                </div>
                <p className="mt-0.5 text-xs italic text-pink-100/85">
                  &ldquo;{sharedBundle.loveNote}&rdquo;
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleSaveSharedToSanctuary}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Save Gift to My Sanctuary
              </button>
              <button
                onClick={() => {
                  setViewingShared(false);
                  window.history.replaceState(null, '', window.location.pathname + window.location.search);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                My Sanctuary
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5">
        {activeTab === 'planet' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* 3D Planet Globe */}
            <div className="lg:col-span-8 h-[480px] lg:h-[650px]">
              <PlanetCanvas3D
                planet={activePlanet}
                trees={planetTrees}
                speciesMap={speciesMap}
                selectedTreeId={selectedTree?.id ?? null}
                plantMode={plantMode}
                pendingCoords={pendingCoords}
                onSelectTree={(id) => setSelectedTreeId(id)}
                onPickCoords={(coords) => {
                  setPendingCoords(coords);
                  setPlantMode(false);
                  showToast(`📍 Coordinates selected: ${coords.lat}°, ${coords.lon}°`);
                }}
                onTogglePlantMode={() => setPlantMode((v) => !v)}
              />
            </div>

            {/* Right Control Column */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              {/* Planet Switcher Card */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                    Planet {activePlanetIndex + 1} of {PLANET_CATALOG.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      disabled={viewingShared}
                      onClick={() => handleCyclePlanet(-1)}
                      className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:text-white disabled:opacity-40"
                      title="Previous Planet"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      disabled={viewingShared}
                      onClick={() => handleCyclePlanet(1)}
                      className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:text-white disabled:opacity-40"
                      title="Next Planet"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <select
                  disabled={viewingShared}
                  value={activePlanet.id}
                  onChange={(e) => handleSelectPlanet(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-white focus:border-sky-400 focus:outline-none disabled:opacity-60"
                >
                  {PLANET_CATALOG.map((p, idx) => (
                    <option key={p.id} value={p.id}>
                      #{idx + 1} {p.name} ({p.biome})
                    </option>
                  ))}
                </select>

                <p className="mt-2 text-xs text-slate-300">{activePlanet.description}</p>

                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-sky-300">
                    {activePlanet.climateTempC}°C
                  </span>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-emerald-300">
                    {activePlanet.oxygenPct}% O₂
                  </span>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-slate-300">
                    {activePlanet.gravity}g
                  </span>
                  {activePlanet.hasRings && (
                    <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-amber-300">
                      Ringed
                    </span>
                  )}
                </div>
              </div>

              {/* Plant a Tree Card */}
              {!viewingShared && (
                <form
                  onSubmit={(e) => handlePlantTree(e)}
                  className="flex flex-col gap-3 rounded-2xl border border-emerald-500/25 bg-slate-900/80 p-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                      <Sprout className="h-4 w-4 text-emerald-400" />
                      Plant a Tree on {activePlanet.name}
                    </h2>
                    <span className="text-[11px] text-slate-400">54 Species</span>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Choose Tree Species
                    </label>
                    <select
                      value={selectedSpeciesId}
                      onChange={(e) => setSelectedSpeciesId(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                    >
                      {TREE_CATALOG.map((sp, idx) => (
                        <option key={sp.id} value={sp.id}>
                          #{idx + 1} {sp.name} — {sp.category} ({sp.silhouette})
                        </option>
                      ))}
                    </select>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="italic">{plantingSpecies.scientificName}</span>
                      <span className="text-emerald-300">{plantingSpecies.co2PerYearKg} kg CO₂/yr</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-300">Tree Name</label>
                      <input
                        value={customTreeName}
                        onChange={(e) => setCustomTreeName(e.target.value)}
                        placeholder="e.g. Hope Willow"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-300">Your Name</label>
                      <input
                        value={planterName}
                        onChange={(e) => setPlanterName(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] text-slate-300">
                      Dedicate to Loved One (Optional)
                    </label>
                    <input
                      value={dedicatedTo}
                      onChange={(e) => setDedicatedTo(e.target.value)}
                      placeholder="e.g. For Mom / Forever Us"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder-slate-500 focus:border-pink-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs">
                    <span className="text-slate-300">
                      Spot: <strong className="text-emerald-300">{pendingCoords.lat}°, {pendingCoords.lon}°</strong>
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPlantMode((v) => !v)}
                        className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-sky-300 hover:bg-slate-700"
                      >
                        {plantMode ? 'Picking...' : 'Pick 3D'}
                      </button>
                      <button
                        type="button"
                        onClick={handleRandomCoords}
                        className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                      >
                        Random
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110"
                  >
                    <Sprout className="h-4 w-4" />
                    Plant Seed on 3D Planet
                  </button>
                </form>
              )}

              {/* Selected Tree Quick Inspector */}
              {selectedTree && selectedSpecies && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                        <span>{GROWTH_STAGES[selectedTree.stage].badge}</span>
                        <span>{selectedTree.customName}</span>
                      </div>
                      <div className="text-[11px] text-emerald-300">
                        {selectedSpecies.name} • {GROWTH_STAGES[selectedTree.stage].name}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        selectedTree.status === 'released'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {selectedTree.status === 'released' ? 'Released' : 'Growing'}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      onClick={() => setActiveTab('journey')}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
                    >
                      <TreePine className="h-3.5 w-3.5" />
                      3D Tree &amp; Grow
                    </button>
                    <button
                      onClick={() => setCertificateTreeId(selectedTree.id)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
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
            {/* Quick Tree Selector Bar on Active Planet */}
            {displayedTrees.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Sprout className="h-4 w-4 text-emerald-400" />
                  <span>Inspecting Tree:</span>
                  <select
                    value={selectedTree?.id || ''}
                    onChange={(e) => {
                      const chosen = displayedTrees.find((t) => t.id === e.target.value);
                      if (chosen) {
                        setSelectedTreeId(chosen.id);
                        if (!viewingShared) setActivePlanetId(chosen.planetId);
                      }
                    }}
                    className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white focus:border-emerald-400 focus:outline-none"
                  >
                    {displayedTrees.map((t) => {
                      const sp = speciesMap.get(t.speciesId);
                      const pl = planetMap.get(t.planetId);
                      return (
                        <option key={t.id} value={t.id}>
                          {GROWTH_STAGES[t.stage].badge} {t.customName} ({sp?.name}) — {pl?.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <button
                  onClick={() => setActiveTab('planet')}
                  className="text-xs font-medium text-sky-300 hover:underline"
                >
                  ← View on 3D Planet Globe
                </button>
              </div>
            )}

            <GrowthJourneyPanel
              tree={selectedTree}
              species={selectedSpecies}
              planet={selectedTree ? planetMap.get(selectedTree.planetId) || activePlanet : activePlanet}
              mood={mood}
              burstKey={burstKey}
              readOnly={viewingShared}
              onChangeMood={setMood}
              onCareAction={handleCareAction}
              onOpenReleaseModal={(id) => setReleaseTreeId(id)}
              onOpenCertificate={(id) => setCertificateTreeId(id)}
              onGoPlant={() => setActiveTab('planet')}
            />
          </div>
        )}

        {activeTab === 'map' && (
          <TreeMapView
            planet={activePlanet}
            trees={planetTrees}
            allTrees={displayedTrees}
            speciesMap={speciesMap}
            selectedTreeId={selectedTree?.id ?? null}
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

        {activeTab === 'atlas' && (
          <AtlasView
            activePlanetId={activePlanet.id}
            selectedSpeciesId={selectedSpeciesId}
            onSelectPlanet={handleSelectPlanet}
            onSelectSpeciesToPlant={(spId) => {
              setSelectedSpeciesId(spId);
              setActiveTab('planet');
              showToast(`Selected ${speciesMap.get(spId)?.name} — ready to plant!`);
            }}
          />
        )}

        {activeTab === 'certificates' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <Award className="h-5 w-5 text-amber-400" />
                  Digital Tree Certificates &amp; Sanctuary Records
                </h2>
                <p className="text-xs text-slate-400">
                  Every planted &amp; released tree earns a downloadable PNG / printable PDF Digital Certificate.
                </p>
              </div>
              <button
                onClick={() => setShareModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-pink-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-pink-400"
              >
                <Heart className="h-4 w-4" />
                Share Planet &amp; Certificates Link
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {displayedTrees.map((t) => {
                const sp = speciesMap.get(t.speciesId);
                const pl = planetMap.get(t.planetId);
                const st = GROWTH_STAGES[t.stage];
                return (
                  <div
                    key={t.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 hover:border-amber-400/40"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-amber-300">
                          {t.certificateId}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            t.status === 'released'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-sky-500/20 text-sky-300'
                          }`}
                        >
                          {t.status === 'released' ? 'Released Official' : 'In Progress'}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center gap-2 text-base font-bold text-white">
                        <span>{st.badge}</span>
                        <span>{t.customName}</span>
                      </div>
                      <div className="text-xs text-emerald-300">
                        {sp?.name} • {pl?.name}
                      </div>

                      {t.dedicatedTo && (
                        <div className="mt-2 text-xs text-pink-300">♥ Dedicated to {t.dedicatedTo}</div>
                      )}
                      <div className="mt-2 text-[11px] text-slate-400">
                        Planter: {t.planterName} • {t.lat.toFixed(1)}°, {t.lon.toFixed(1)}°
                      </div>
                    </div>

                    <div className="mt-4 flex gap-2 border-t border-slate-800 pt-3">
                      <button
                        onClick={() => setCertificateTreeId(t.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                      >
                        <Award className="h-3.5 w-3.5" />
                        Open Certificate
                      </button>
                      <button
                        onClick={() => {
                          setSelectedTreeId(t.id);
                          if (!viewingShared) setActivePlanetId(t.planetId);
                          setActiveTab('journey');
                        }}
                        className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                      >
                        3D View
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      {releaseTree && speciesMap.get(releaseTree.speciesId) && (
        <ReleaseModal
          tree={releaseTree}
          species={speciesMap.get(releaseTree.speciesId)!}
          planet={planetMap.get(releaseTree.planetId) || activePlanet}
          onClose={() => setReleaseTreeId(null)}
          onConfirmRelease={handleConfirmRelease}
        />
      )}

      {certTree && speciesMap.get(certTree.speciesId) && (
        <CertificateModal
          tree={certTree}
          species={speciesMap.get(certTree.speciesId)!}
          planet={planetMap.get(certTree.planetId) || activePlanet}
          onClose={() => setCertificateTreeId(null)}
        />
      )}

      {shareModalOpen && (
        <ShareModal
          planet={activePlanet}
          planetTrees={planetTrees}
          allTrees={displayedTrees}
          onClose={() => setShareModalOpen(false)}
          onImportBundle={handleImportBundle}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-2xl border border-emerald-400/40 bg-slate-900/95 px-4 py-3 text-xs font-semibold text-emerald-200 shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
