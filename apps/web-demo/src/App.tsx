import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  Compass,
  Download,
  GitFork,
  History,
  ListTree,
  Network,
  RotateCcw,
  Scale,
  Search,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { buildGoldenLineageSeed } from './data/goldenLineage';
import {
  appendAudit,
  chainHash,
  clearGraphState,
  findKinshipPath,
  getDisplayName,
  loadGraphState,
  makeId,
  saveGraphState,
} from './lib/graphEngine';
import {
  ERA_META,
  type ConsensusBallot,
  type EvidenceType,
  type GenealogyGraphState,
} from './types/genealogy';
import NeuralGraph3D from './components/NeuralGraph3D';
import TimelineTreeView from './components/TimelineTreeView';
import PersonDrawer from './components/PersonDrawer';
import AddMergeModal, { type ModalMode } from './components/AddMergeModal';
import {
  AuditPanel,
  ConsensusPanel,
  KinshipPanel,
  LineageProofPanel,
} from './components/FeaturePanels';
import GuidedTourOverlay, { GOLDEN_LINEAGE_TOUR } from './components/GuidedTourOverlay';

type ActivePanel = 'NONE' | 'KINSHIP' | 'LINEAGE' | 'CONSENSUS' | 'AUDIT';

export default function App() {
  const [state, setState] = useState<GenealogyGraphState>(() =>
    loadGraphState(buildGoldenLineageSeed())
  );
  const [viewMode, setViewMode] = useState<'3D' | 'TIMELINE'>('3D');
  const [selectedId, setSelectedId] = useState<string | null>('chinggis');
  const [focusRequest, setFocusRequest] = useState<{ id: string; nonce: number; distance?: number } | null>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>('NONE');
  const [modalMode, setModalMode] = useState<ModalMode | null>(null);

  // Guided Tour state («Алтан ургийн аялал»)
  const [tourOpen, setTourOpen] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [tourPlaying, setTourPlaying] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  // Kinship checker state
  const [kinA, setKinA] = useState('demo-temuulen-1988');
  const [kinB, setKinB] = useState('demo-anujin-1991');
  const [kinshipActive, setKinshipActive] = useState(false);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  useEffect(() => {
    saveGraphState(state);
  }, [state]);

  const selectedPerson = useMemo(
    () => state.persons.find((p) => p.uuid === selectedId) ?? null,
    [state.persons, selectedId]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return state.persons
      .filter((p) => {
        const nameMatch = p.claims.some(
          (c) =>
            c.fullName.toLowerCase().includes(q) ||
            c.clanName.toLowerCase().includes(q) ||
            (c.title ?? '').toLowerCase().includes(q)
        );
        return nameMatch || ERA_META[p.era].label.toLowerCase().includes(q);
      })
      .slice(0, 8);
  }, [searchQuery, state.persons]);

  const kinshipResult = useMemo(() => {
    if (!kinshipActive && activePanel !== 'KINSHIP') return null;
    return findKinshipPath(state, kinA, kinB, 9);
  }, [state, kinA, kinB, kinshipActive, activePanel]);

  // Auto-fly camera to common ancestor when Kinship Check highlights a path
  useEffect(() => {
    if ((kinshipActive || activePanel === 'KINSHIP') && kinshipResult?.commonAncestorId) {
      setFocusRequest({ id: kinshipResult.commonAncestorId, nonce: Date.now() });
    }
  }, [kinshipActive, activePanel, kinshipResult?.commonAncestorId]);

  const selectAndFocus = (id: string, distance?: number) => {
    setSelectedId(id);
    setFocusRequest({ id, nonce: Date.now(), distance });
    setSearchOpen(false);
    setSearchQuery('');
  };

  const jumpTour = (idx: number) => {
    const safeIdx = (idx + GOLDEN_LINEAGE_TOUR.length) % GOLDEN_LINEAGE_TOUR.length;
    const stop = GOLDEN_LINEAGE_TOUR[safeIdx];
    setTourIndex(safeIdx);
    setViewMode('3D');
    setActivePanel('NONE');
    setSelectedId(stop.personId);
    setFocusRequest({ id: stop.personId, nonce: Date.now(), distance: stop.distance ?? 32 });
  };

  const startTour = () => {
    setTourOpen(true);
    setTourPlaying(true);
    jumpTour(0);
  };

  // ---- Mutations ----
  const handleCreateNewRoot = (payload: {
    fullName: string;
    clanName: string;
    branchLabel: string;
    gender: 'MALE' | 'FEMALE';
    birthYear?: number;
    title?: string;
    note?: string;
    danVerified: boolean;
  }) => {
    const id = makeId('usr');
    const existingModernCount = state.persons.filter((p) => p.era === 'MODERN_BRANCH').length;
    const newPerson = {
      uuid: id,
      status: 'ALIVE' as const,
      gender: payload.gender,
      birthYearApprox: payload.birthYear,
      generationIndex: 51,
      era: 'MODERN_BRANCH' as const,
      isRootPublic: false,
      accessLevel: 2 as const,
      danVerifiedMock: payload.danVerified,
      branchGroup: 'user_demo',
      summary: payload.note ?? `${payload.branchLabel} — хэрэглэгчийн эхлүүлсэн бие даасан ургийн мод.`,
      laneX: 8.5 + (existingModernCount % 4) * 2.1,
      laneZ: -1.5 + Math.floor(existingModernCount / 4) * 2.0,
      claims: [
        {
          claimId: makeId('cl'),
          branchId: makeId('br'),
          branchLabel: payload.branchLabel,
          fullName: payload.fullName,
          title: payload.title,
          clanName: payload.clanName,
          isPrimary: true,
        },
      ],
      evidence: [],
    };

    setState((prev) => ({
      ...prev,
      persons: [...prev.persons, newPerson],
      auditLog: appendAudit(
        prev.auditLog,
        'Хэрэглэгч (Демо)',
        'NEW_BRANCH_CREATED',
        'MasterPerson',
        id,
        `«${payload.fullName}» (${payload.clanName}) бие даасан ургийн мод эхлүүллээ.`
      ),
    }));
    selectAndFocus(id);
    showToast(`«${payload.fullName}» шинэ ургийн мод үүсгэлээ!`);
  };

  const handleAddRelative = (payload: {
    anchorId: string;
    relation: 'CHILD' | 'PARENT' | 'SPOUSE';
    fullName: string;
    clanName: string;
    gender: 'MALE' | 'FEMALE';
    birthYear?: number;
    title?: string;
    biological: boolean;
    evidenceType?: EvidenceType;
    evidenceLabel?: string;
  }) => {
    const anchor = state.persons.find((p) => p.uuid === payload.anchorId);
    if (!anchor) return;

    const id = makeId('usr');
    const gen =
      payload.relation === 'CHILD'
        ? anchor.generationIndex + 1
        : payload.relation === 'PARENT'
          ? Math.max(1, anchor.generationIndex - 1)
          : anchor.generationIndex;

    const siblingShift = (Math.random() - 0.5) * 3.8;
    const newPerson = {
      uuid: id,
      status: (payload.birthYear ?? 1990) >= 1945 ? ('ALIVE' as const) : ('DECEASED' as const),
      gender: payload.gender,
      birthYearApprox: payload.birthYear,
      generationIndex: gen,
      era: anchor.era === 'LEGENDARY' ? 'PRE_IMPERIAL' as const : anchor.era === 'MODERN_BRANCH' ? 'MODERN_BRANCH' as const : 'MODERN_BRANCH' as const,
      isRootPublic: false,
      accessLevel: 2 as const,
      branchGroup: 'user_demo',
      summary: `${getDisplayName(anchor)} зангилаанаас нэмсэн ${
        payload.relation === 'CHILD' ? 'үр хүүхэд' : payload.relation === 'PARENT' ? 'эцэг/эх' : 'хань'
      }.`,
      laneX: (anchor.laneX ?? 2) + siblingShift,
      laneZ: (anchor.laneZ ?? 1) + 1.4,
      claims: [
        {
          claimId: makeId('cl'),
          branchId: 'branch-user',
          branchLabel: 'Хэрэглэгчийн нэмэлт',
          fullName: payload.fullName,
          title: payload.title,
          clanName: payload.clanName,
          isPrimary: true,
        },
      ],
      evidence: payload.evidenceLabel
        ? [
            {
              evidenceId: makeId('ev'),
              type: payload.evidenceType ?? 'PHOTO_EVIDENCE',
              label: payload.evidenceLabel,
              fileHash: chainHash(payload.evidenceLabel + Date.now()),
              confidenceWeight: 0.72,
            },
          ]
        : [],
    };

    const nextFacts = [...state.facts];
    const nextSpouses = [...state.spouses];

    if (payload.relation === 'CHILD') {
      nextFacts.push({
        factId: makeId('f'),
        parentId: anchor.uuid,
        childId: id,
        biological: payload.biological,
        status: 'ACTIVE',
        isLegallyLocked: false,
        validFrom: new Date().toISOString(),
        validUntil: null,
        evidence: newPerson.evidence,
      });
    } else if (payload.relation === 'PARENT') {
      nextFacts.push({
        factId: makeId('f'),
        parentId: id,
        childId: anchor.uuid,
        biological: payload.biological,
        status: 'ACTIVE',
        isLegallyLocked: false,
        validFrom: new Date().toISOString(),
        validUntil: null,
        evidence: newPerson.evidence,
      });
    } else {
      nextSpouses.push({
        edgeId: makeId('sp'),
        personAId: anchor.uuid,
        personBId: id,
        status: 'ACTIVE',
      });
    }

    setState((prev) => ({
      ...prev,
      persons: [...prev.persons, newPerson],
      facts: nextFacts,
      spouses: nextSpouses,
      auditLog: appendAudit(
        prev.auditLog,
        'Хэрэглэгч (Демо)',
        `ADD_${payload.relation}`,
        'MasterPerson',
        id,
        `«${getDisplayName(anchor)}» → «${payload.fullName}» холбогдлоо.`
      ),
    }));
    selectAndFocus(id);
    showToast(`«${payload.fullName}» сүлжээнд амжилттай нэмэгдлээ!`);
  };

  const handleMergeEdge = (payload: {
    parentId: string;
    childId: string;
    biological: boolean;
    note?: string;
    evidenceLabel?: string;
  }) => {
    const p = state.persons.find((x) => x.uuid === payload.parentId);
    const c = state.persons.find((x) => x.uuid === payload.childId);
    if (!p || !c) return;

    const factId = makeId('f-merge');
    const newEv = payload.evidenceLabel
      ? [
          {
            evidenceId: makeId('ev'),
            type: 'STATE_ARCHIVE' as const,
            label: payload.evidenceLabel,
            fileHash: chainHash(payload.evidenceLabel + factId),
            confidenceWeight: 0.85,
          },
        ]
      : [];

    setState((prev) => ({
      ...prev,
      facts: [
        ...prev.facts,
        {
          factId,
          parentId: payload.parentId,
          childId: payload.childId,
          biological: payload.biological,
          status: 'ACTIVE',
          isLegallyLocked: false,
          validFrom: new Date().toISOString(),
          validUntil: null,
          evidence: newEv,
          note: payload.note ?? 'Салбар холбох / нэгтгэх үйлдлээр үүссэн.',
        },
      ],
      auditLog: appendAudit(
        prev.auditLog,
        'Хэрэглэгч (Демо)',
        'BRANCH_MERGED',
        'ParentageFact',
        factId,
        `«${getDisplayName(p)}» → «${getDisplayName(c)}» салбар амжилттай нэгдлээ.`
      ),
    }));
    setKinA(payload.childId);
    setKinB(payload.parentId);
    setKinshipActive(true);
    showToast(`«${getDisplayName(p)}» болон «${getDisplayName(c)}» амжилттай холбогдлоо!`);
  };

  const handleAddClaimVariant = (
    personId: string,
    clanName: string,
    branchLabel: string,
    note: string
  ) => {
    setState((prev) => ({
      ...prev,
      persons: prev.persons.map((p) => {
        if (p.uuid !== personId) return p;
        return {
          ...p,
          claims: [
            ...p.claims,
            {
              claimId: makeId('cl'),
              branchId: makeId('br'),
              branchLabel,
              fullName: getDisplayName(p),
              clanName,
              note,
              isPrimary: false,
            },
          ],
        };
      }),
      auditLog: appendAudit(
        prev.auditLog,
        'Хэрэглэгч (Демо)',
        'VARIANT_CLAIM_ADDED',
        'ProfileClaim',
        personId,
        `Өгөгдөл устгалгүй шинэ «${clanName}» (${branchLabel}) хувилбар нэмэгдлээ.`
      ),
    }));
    showToast(`«${clanName}» зэрэгцээ хувилбар хадгалагдлаа!`);
  };

  const handleLegalLockFact = (factId: string) => {
    const decree = `MOCK-COURT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    setState((prev) => ({
      ...prev,
      facts: prev.facts.map((f) =>
        f.factId === factId
          ? {
              ...f,
              status: 'ACTIVE_LOCKED',
              isLegallyLocked: true,
              legalResolution: {
                resolutionId: makeId('lr'),
                courtJurisdiction: 'Монгол Улсын жишээ шүүх',
                decreeNumber: decree,
                verdictDate: new Date().toISOString().slice(0, 10),
                sealSignature: chainHash(decree + factId),
              },
            }
          : f
      ),
      auditLog: appendAudit(
        prev.auditLog,
        'Шүүхийн PKI (Жишээ)',
        'LEGAL_LOCK_APPLIED',
        'ParentageFact',
        factId,
        `«${decree}» шийдвэрээр холбоосыг түгжив.`
      ),
    }));
    showToast(`Шүүхийн жишээ шийдвэрээр (${decree}) түгжигдлээ!`);
  };

  const handleConsensusOutcome = (status: 'ACTIVE' | 'DISPUTED') => {
    const targetFactId = state.consensusCase.targetFactId;
    setState((prev) => ({
      ...prev,
      consensusCase: { ...prev.consensusCase, resolvedStatus: status },
      facts: prev.facts.map((f) =>
        f.factId === targetFactId ? { ...f, status } : f
      ),
      auditLog: appendAudit(
        prev.auditLog,
        'Жигнэсэн санал хураалт',
        `CONSENSUS_${status}`,
        'ParentageFact',
        targetFactId ?? 'unknown',
        `Санал хураалтын үр дүн: ${status === 'ACTIVE' ? 'БАТАЛГААЖЛАА' : 'МАРГААНТАЙ'}.`
      ),
    }));
    showToast(status === 'ACTIVE' ? 'Санал хураалтаар баталгаажлаа!' : 'Маргаантай төлөвт шилжлээ.');
  };

  const handleCourtLockConsensus = () => {
    const targetFactId = state.consensusCase.targetFactId;
    if (targetFactId) handleLegalLockFact(targetFactId);
    setState((prev) => ({
      ...prev,
      consensusCase: { ...prev.consensusCase, resolvedStatus: 'ACTIVE_LOCKED' },
    }));
  };

  const handleResetDemo = () => {
    clearGraphState();
    const fresh = buildGoldenLineageSeed();
    setState(fresh);
    setSelectedId('chinggis');
    setKinshipActive(false);
    setActivePanel('NONE');
    showToast('Анхны Бөртэ Чоно → Лигдэн хааны санг сэргээлээ.');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'altan-urag-neuro-genealogy.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSON файл татаж авлаа.');
  };

  return (
    <div className="cosmic-bg relative h-screen w-screen overflow-hidden font-sans text-slate-100">
      {/* ---- Top Floating Command Bar ---- */}
      <header className="pointer-events-none absolute left-0 right-0 top-0 z-30 flex items-center justify-between gap-3 px-4 py-3.5 md:px-6">
        {/* Brand */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl glass-panel px-3.5 py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-altan-400 to-altan-600 text-obsidian shadow-lg shadow-amber-900/40">
            <GitFork className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold tracking-wide altan-text">
                НЕЙРО-УРАГ
              </span>
              <span className="hidden items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-soft-pulse" />
                ДЕМО
              </span>
            </div>
            <p className="hidden text-[10px] text-slate-400 md:block">
              Бөртэ Чоно → Чингис хаан → Лигдэн хаан ({state.persons.length} зангилаа)
            </p>
          </div>
        </div>

        {/* Center Search */}
        <div className="pointer-events-auto relative hidden max-w-sm flex-1 md:block">
          <div className="flex items-center gap-2 rounded-2xl glass-panel px-3.5 py-2">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Хаан, өвөг, овог хайх (ж.нь: Хубилай)..."
              className="w-full bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
            />
          </div>
          {searchOpen && searchResults.length > 0 && (
            <div className="glass-panel absolute left-0 right-0 top-12 overflow-hidden rounded-2xl p-1.5">
              {searchResults.map((p) => (
                <button
                  key={p.uuid}
                  onClick={() => selectAndFocus(p.uuid)}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition hover:bg-white/10"
                >
                  <span className="font-medium text-white">{getDisplayName(p)}</span>
                  <span className="text-[10px] text-slate-400">
                    {p.generationIndex}-р үе • {ERA_META[p.era].label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* View Toggle */}
          <div className="flex items-center rounded-2xl glass-panel p-1">
            <button
              onClick={() => setViewMode('3D')}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                viewMode === '3D'
                  ? 'bg-altan-500/25 text-altan-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Network className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">3D Нейрон</span>
            </button>
            <button
              onClick={() => setViewMode('TIMELINE')}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                viewMode === 'TIMELINE'
                  ? 'bg-altan-500/25 text-altan-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ListTree className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">2D Үе</span>
            </button>
          </div>

          <button
            onClick={startTour}
            className="hidden items-center gap-1.5 rounded-2xl border border-altan-400/35 bg-altan-500/15 px-3 py-2 text-xs font-semibold text-altan-200 transition hover:bg-altan-500/25 lg:flex"
          >
            <Compass className="h-3.5 w-3.5 text-altan-400" />
            Алтан ургийн аялал
          </button>

          <button
            onClick={() => setModalMode({ type: 'NEW_ROOT' })}
            className="flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-altan-400 to-altan-600 px-3.5 py-2 text-xs font-bold text-obsidian shadow-lg shadow-amber-900/35 transition hover:brightness-110"
          >
            <UserPlus className="h-4 w-4" />
            <span className="hidden sm:inline">Өөрийн ураг эхлүүлэх</span>
          </button>
        </div>
      </header>

      {/* ---- Left Tool Rail ---- */}
      <nav className="absolute left-4 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-2 rounded-2xl glass-panel p-1.5 md:flex">
        {[
          { key: 'KINSHIP' as const, icon: Users, title: '9 үеийн цус ойртолт' },
          { key: 'LINEAGE' as const, icon: Calculator, title: 'Түүхэн өвийн шалгуур' },
          { key: 'CONSENSUS' as const, icon: Scale, title: 'Жигнэсэн санал хураалт' },
          { key: 'AUDIT' as const, icon: History, title: 'WORM аудит бүртгэл' },
        ].map((item) => {
          const Icon = item.icon;
          const active = activePanel === item.key;
          return (
            <button
              key={item.key}
              title={item.title}
              onClick={() => {
                setActivePanel(active ? 'NONE' : item.key);
                if (item.key === 'KINSHIP' && !active) setKinshipActive(true);
              }}
              className={`group relative flex h-10 w-10 items-center justify-center rounded-xl transition ${
                active
                  ? 'bg-altan-500/25 text-altan-300 ring-1 ring-altan-400/50'
                  : 'text-slate-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="pointer-events-none absolute left-12 whitespace-nowrap rounded-lg border border-white/10 bg-[#090f1d]/95 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 shadow-xl transition group-hover:opacity-100">
                {item.title}
              </span>
            </button>
          );
        })}

        <div className="my-0.5 h-px bg-white/10" />

        <button
          title="JSON татаж авах"
          onClick={handleExportJson}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <Download className="h-4 w-4" />
        </button>
        <button
          title="Анхны төлөвт сэргээх"
          onClick={handleResetDemo}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </nav>

      {/* Mobile Compact Feature Bar */}
      <div className="absolute left-3 top-[68px] z-20 flex gap-1.5 overflow-x-auto md:hidden">
        <button
          onClick={startTour}
          className="whitespace-nowrap rounded-xl border border-altan-400/35 bg-altan-500/20 px-3 py-1.5 text-[11px] font-semibold text-altan-200"
        >
          Аялал
        </button>
        {[
          { key: 'KINSHIP' as const, label: '9 үе' },
          { key: 'LINEAGE' as const, label: 'Шалгуур' },
          { key: 'CONSENSUS' as const, label: 'Санал' },
          { key: 'AUDIT' as const, label: 'Аудит' },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setActivePanel(activePanel === item.key ? 'NONE' : item.key)}
            className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-[11px] font-medium glass-panel ${
              activePanel === item.key ? 'text-altan-300 ring-1 ring-altan-400/50' : 'text-slate-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* ---- Main Viewport ---- */}
      <main className="h-full w-full">
        {viewMode === '3D' ? (
          <NeuralGraph3D
            state={state}
            selectedId={selectedId}
            highlightPersonIds={kinshipResult?.pathPersonIds ?? []}
            highlightFactIds={kinshipResult?.pathFactIds ?? []}
            focusRequest={focusRequest}
            tourActive={tourOpen}
            onSelectPerson={(id) => setSelectedId(id)}
          />
        ) : (
          <TimelineTreeView
            state={state}
            selectedId={selectedId}
            highlightPersonIds={kinshipResult?.pathPersonIds ?? []}
            onSelectPerson={(id) => setSelectedId(id)}
          />
        )}
      </main>

      {/* ---- Active Feature Panel ---- */}
      {activePanel === 'KINSHIP' && (
        <KinshipPanel
          state={state}
          personAId={kinA}
          personBId={kinB}
          result={kinshipResult}
          onChangeA={(id) => {
            setKinA(id);
            setKinshipActive(true);
          }}
          onChangeB={(id) => {
            setKinB(id);
            setKinshipActive(true);
          }}
          onClear={() => setKinshipActive(false)}
          onClose={() => setActivePanel('NONE')}
        />
      )}
      {activePanel === 'LINEAGE' && (
        <LineageProofPanel onClose={() => setActivePanel('NONE')} />
      )}
      {activePanel === 'CONSENSUS' && (
        <ConsensusPanel
          state={state}
          onUpdateBallots={(ballots: ConsensusBallot[]) =>
            setState((prev) => ({
              ...prev,
              consensusCase: { ...prev.consensusCase, ballots },
            }))
          }
          onAddEvidence={(kind, label) =>
            setState((prev) => ({
              ...prev,
              consensusCase: {
                ...prev.consensusCase,
                evidence: [...prev.consensusCase.evidence, { id: makeId('cev'), kind, label }],
              },
            }))
          }
          onApplyOutcome={handleConsensusOutcome}
          onCourtLock={handleCourtLockConsensus}
          onClose={() => setActivePanel('NONE')}
        />
      )}
      {activePanel === 'AUDIT' && (
        <AuditPanel state={state} onClose={() => setActivePanel('NONE')} />
      )}

      {/* ---- Right Person Inspector Drawer (hidden during guided tour for unobstructed cinema view) ---- */}
      {selectedPerson && !tourOpen && (
        <PersonDrawer
          person={selectedPerson}
          state={state}
          onClose={() => setSelectedId(null)}
          onSelectPerson={(id) => selectAndFocus(id)}
          onOpenAddRelative={(anchorId, relation) =>
            setModalMode({ type: 'ADD_RELATIVE', anchorId, relation })
          }
          onOpenMerge={(anchorId) => setModalMode({ type: 'MERGE', anchorId })}
          onAddClaimVariant={handleAddClaimVariant}
          onLegalLockFact={handleLegalLockFact}
          onCheckKinshipFrom={(id) => {
            setKinA(id);
            setKinshipActive(true);
            setActivePanel('KINSHIP');
          }}
        />
      )}

      {/* ---- Guided Tour Overlay («Алтан ургийн аялал») ---- */}
      {tourOpen && (
        <GuidedTourOverlay
          stepIndex={tourIndex}
          isPlaying={tourPlaying}
          onPrev={() => jumpTour(tourIndex - 1)}
          onNext={() => jumpTour(tourIndex + 1)}
          onJump={jumpTour}
          onTogglePlay={() => setTourPlaying((p) => !p)}
          onClose={() => {
            setTourOpen(false);
            setTourPlaying(false);
          }}
        />
      )}

      {/* ---- Add / Merge Modal ---- */}
      {modalMode && (
        <AddMergeModal
          mode={modalMode}
          state={state}
          onClose={() => setModalMode(null)}
          onCreateNewRoot={handleCreateNewRoot}
          onAddRelative={handleAddRelative}
          onMergeEdge={handleMergeEdge}
        />
      )}

      {/* ---- Live Subtle Legend (Top-Left below header, 3D view only) ---- */}
      {activePanel === 'NONE' && viewMode === '3D' && (
        <div className="pointer-events-none absolute left-20 top-20 z-10 hidden items-center gap-3 rounded-xl bg-black/30 px-3 py-1.5 text-[10px] text-slate-300 backdrop-blur-md lg:flex">
          <Activity className="h-3 w-3 text-altan-400" />
          {Object.entries(ERA_META).map(([k, v]) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: v.color }} />
              {v.label}
            </span>
          ))}
        </div>
      )}

      {/* ---- Toast Notification ---- */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-altan-400/40 bg-[#0b1222]/95 px-4 py-2.5 text-xs font-medium text-altan-200 shadow-2xl backdrop-blur-xl">
          <Sparkles className="h-4 w-4 text-altan-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
