import { useState } from 'react';
import {
  AlertTriangle,
  FileCheck2,
  GitMerge,
  Heart,
  Link2,
  Lock,
  Plus,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ERA_META,
  EVIDENCE_TYPE_LABEL,
  STATUS_LABEL,
  type GenealogyGraphState,
  type MasterPerson,
} from '../types/genealogy';
import { getDirectRelations, getDisplayName } from '../lib/graphEngine';

interface PersonDrawerProps {
  person: MasterPerson;
  state: GenealogyGraphState;
  onClose: () => void;
  onSelectPerson: (id: string) => void;
  onOpenAddRelative: (anchorId: string, relation: 'CHILD' | 'PARENT' | 'SPOUSE') => void;
  onOpenMerge: (anchorId: string) => void;
  onAddClaimVariant: (personId: string, clanName: string, branchLabel: string, note: string) => void;
  onLegalLockFact: (factId: string) => void;
  onCheckKinshipFrom: (personId: string) => void;
}

export default function PersonDrawer({
  person,
  state,
  onClose,
  onSelectPerson,
  onOpenAddRelative,
  onOpenMerge,
  onAddClaimVariant,
  onLegalLockFact,
  onCheckKinshipFrom,
}: PersonDrawerProps) {
  const [activeClaimIdx, setActiveClaimIdx] = useState(0);
  const [addingVariant, setAddingVariant] = useState(false);
  const [variantClan, setVariantClan] = useState('');
  const [variantBranch, setVariantBranch] = useState('');
  const [variantNote, setVariantNote] = useState('');

  const safeIdx = Math.min(activeClaimIdx, person.claims.length - 1);
  const activeClaim = person.claims[safeIdx];
  const era = ERA_META[person.era];
  const { parents, children, spouses } = getDirectRelations(state, person.uuid);

  const handleSaveVariant = () => {
    if (!variantClan.trim()) return;
    onAddClaimVariant(
      person.uuid,
      variantClan.trim(),
      variantBranch.trim() || 'Шинэ салбар',
      variantNote.trim() || 'Хэрэглэгчийн нэмсэн зэрэгцээ хувилбар.'
    );
    setVariantClan('');
    setVariantBranch('');
    setVariantNote('');
    setAddingVariant(false);
    setActiveClaimIdx(person.claims.length);
  };

  return (
    <aside className="glass-panel fixed bottom-0 left-0 right-0 z-40 flex max-h-[62vh] w-full flex-col rounded-t-3xl bg-[#080d1a]/95 shadow-2xl md:bottom-[104px] md:left-auto md:right-4 md:top-20 md:max-h-none md:w-[372px] md:rounded-2xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
              style={{ backgroundColor: `${era.color}22`, color: era.color }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: era.color }} />
              {era.label}
            </span>
            <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-300">
              {person.generationIndex}-р үе
            </span>
            {person.isLegendary && (
              <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] text-purple-300">
                Домогт үе
              </span>
            )}
          </div>

          <h2 className="mt-2 truncate font-display text-2xl font-bold text-white">
            {getDisplayName(person)}
          </h2>
          {activeClaim?.title && (
            <p className="mt-0.5 text-xs text-altan-300/90">{activeClaim.title}</p>
          )}
        </div>

        <button
          onClick={onClose}
          className="rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* Trust / Status Row */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Он цаг</p>
            <p className="mt-1 text-sm font-semibold text-white">
              {person.reignYears
                ? person.reignYears
                : person.birthYearApprox
                  ? person.deathYearApprox
                    ? `${person.birthYearApprox}–${person.deathYearApprox}`
                    : person.status === 'ALIVE'
                      ? `${person.birthYearApprox}–одоо`
                      : `~${person.birthYearApprox} он`
                  : 'Тодорхойгүй'}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Баталгаажуулалт</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              {person.isRootPublic ? (
                <>
                  <ShieldCheck className="h-4 w-4 text-altan-400" />
                  <span className="text-altan-300">Түүхэн өв</span>
                </>
              ) : person.danVerifiedMock ? (
                <>
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  ДАН (Жишээ)
                </>
              ) : (
                <span className="text-slate-300">Хэрэглэгчийн бүртгэл</span>
              )}
            </p>
          </div>
        </div>

        {/* Summary */}
        {person.summary && (
          <p className="rounded-xl border border-white/5 bg-white/[0.02] p-3.5 text-xs leading-relaxed text-slate-300">
            {person.summary}
          </p>
        )}

        {/* Quick Actions */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Үйлдэл (Мод өргөжүүлэх ба холбох)
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onOpenAddRelative(person.uuid, 'CHILD')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-altan-500/20 px-3 py-2 text-xs font-semibold text-altan-300 ring-1 ring-altan-400/35 transition hover:bg-altan-500/30"
            >
              <UserPlus className="h-3.5 w-3.5" /> Хүүхэд нэмэх
            </button>
            <button
              onClick={() => onOpenAddRelative(person.uuid, 'PARENT')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10"
            >
              <Plus className="h-3.5 w-3.5" /> Эцэг/эх нэмэх
            </button>
            <button
              onClick={() => onOpenAddRelative(person.uuid, 'SPOUSE')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/5 px-3 py-2 text-xs font-medium text-pink-200 ring-1 ring-pink-400/20 transition hover:bg-pink-500/15"
            >
              <Heart className="h-3.5 w-3.5" /> Хань нэмэх
            </button>
            <button
              onClick={() => onOpenMerge(person.uuid)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-tenger-500/15 px-3 py-2 text-xs font-semibold text-tenger-400 ring-1 ring-tenger-400/30 transition hover:bg-tenger-500/25"
            >
              <GitMerge className="h-3.5 w-3.5" /> Холбох / Нэгтгэх
            </button>
          </div>
          <button
            onClick={() => onCheckKinshipFrom(person.uuid)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <Users className="h-3.5 w-3.5" /> Энэ хүнээс 9 үеийн цус ойртолт шалгах
          </button>
        </div>

        {/* Multi-variant :ProfileClaim Tabs */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Овгийн хувилбарууд ({person.claims.length})
              {person.claims.length > 1 && <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />}
            </p>
            <button
              onClick={() => setAddingVariant((v) => !v)}
              className="text-[11px] font-medium text-altan-400 hover:text-altan-300"
            >
              {addingVariant ? 'Болих' : '+ Өөр хувилбар'}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {person.claims.map((cl, idx) => (
              <button
                key={cl.claimId}
                onClick={() => setActiveClaimIdx(idx)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  idx === safeIdx
                    ? 'bg-altan-500/25 text-altan-300 ring-1 ring-altan-400/45'
                    : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {cl.clanName} ({cl.branchLabel})
              </button>
            ))}
          </div>

          {activeClaim && (
            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3 text-xs text-slate-300">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Салбар: {activeClaim.branchLabel}</span>
                <span>Овог: {activeClaim.clanName}</span>
              </div>
              {activeClaim.birthPlace && (
                <p className="mt-1 text-[11px] text-slate-400">Нутаг: {activeClaim.birthPlace}</p>
              )}
              {activeClaim.note && <p className="mt-1.5 leading-relaxed">{activeClaim.note}</p>}
            </div>
          )}

          {addingVariant && (
            <div className="space-y-2 rounded-xl border border-altan-400/30 bg-altan-500/5 p-3">
              <input
                value={variantClan}
                onChange={(e) => setVariantClan(e.target.value)}
                placeholder="Овгийн нэр (ж.нь: Сартуул)"
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-altan-400 focus:outline-none"
              />
              <input
                value={variantBranch}
                onChange={(e) => setVariantBranch(e.target.value)}
                placeholder="Салбарын нэр (ж.нь: Доржийн салаа)"
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-altan-400 focus:outline-none"
              />
              <textarea
                value={variantNote}
                onChange={(e) => setVariantNote(e.target.value)}
                rows={2}
                placeholder="Тайлбар / үндэслэл..."
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-altan-400 focus:outline-none"
              />
              <button
                onClick={handleSaveVariant}
                className="w-full rounded-lg bg-altan-500 px-3 py-1.5 text-xs font-semibold text-obsidian hover:bg-altan-400"
              >
                Устгалгүй зэрэгцүүлэн хадгалах
              </button>
            </div>
          )}
        </div>

        {/* Direct Relations */}
        <div className="space-y-3">
          {parents.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Эцэг / Эх ({parents.length})
              </p>
              <div className="space-y-1.5">
                {parents.map(({ person: rel, fact }) => (
                  <div
                    key={fact.factId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                  >
                    <button
                      onClick={() => onSelectPerson(rel.uuid)}
                      className="min-w-0 flex-1 text-left text-xs font-medium text-white hover:text-altan-300"
                    >
                      <span className="truncate">{getDisplayName(rel)}</span>
                      <span className="ml-2 text-[10px] text-slate-400">
                        {STATUS_LABEL[fact.status]}
                      </span>
                    </button>
                    {fact.isLegallyLocked ? (
                      <span title="Шүүхээр/Түүхэн өвөөр түгжигдсэн" className="text-altan-400">
                        <Lock className="h-3.5 w-3.5" />
                      </span>
                    ) : (
                      <button
                        title="Шүүхийн жишээ шийдвэрээр түгжих"
                        onClick={() => onLegalLockFact(fact.factId)}
                        className="rounded-lg bg-white/5 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-altan-500/20 hover:text-altan-300"
                      >
                        Түгжих
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {spouses.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Хань ({spouses.length})
              </p>
              <div className="space-y-1.5">
                {spouses.map(({ person: rel, edge }) => (
                  <button
                    key={edge.edgeId}
                    onClick={() => onSelectPerson(rel.uuid)}
                    className="flex w-full items-center justify-between rounded-xl border border-pink-500/15 bg-pink-500/5 px-3 py-2 text-left text-xs font-medium text-pink-100 hover:bg-pink-500/15"
                  >
                    <span>{getDisplayName(rel)}</span>
                    <Heart className="h-3.5 w-3.5 text-pink-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {children.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Үр хүүхэд ({children.length})
              </p>
              <div className="space-y-1.5">
                {children.map(({ person: rel, fact }) => (
                  <button
                    key={fact.factId}
                    onClick={() => onSelectPerson(rel.uuid)}
                    className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-white hover:border-altan-400/40 hover:text-altan-300"
                  >
                    <span>{getDisplayName(rel)}</span>
                    <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
                      <Link2 className="h-3 w-3" /> {rel.generationIndex}-р үе
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Evidence Items */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Хавсаргасан нотлох баримт ({person.evidence.length})
          </p>
          {person.evidence.length === 0 ? (
            <p className="text-xs text-slate-500">Одоогоор баримт хавсаргаагүй байна.</p>
          ) : (
            person.evidence.map((ev) => (
              <div
                key={ev.evidenceId}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs"
              >
                <div className="flex items-center gap-2 font-medium text-slate-100">
                  <FileCheck2 className="h-4 w-4 shrink-0 text-altan-400" />
                  <span>{ev.label}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {EVIDENCE_TYPE_LABEL[ev.type]} • Итгэлцэл: {Math.round(ev.confidenceWeight * 100)}%
                </p>
                <p className="mt-1 truncate font-mono text-[10px] text-slate-500">
                  SHA-256: {ev.fileHash}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}
