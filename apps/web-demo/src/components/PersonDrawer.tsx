import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  FileCheck2,
  GitMerge,
  GraduationCap,
  Heart,
  Link2,
  Lock,
  MapPin,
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
  onUpdateAvatar: (personId: string, avatarDataUrl: string) => void;
  onUpdateColor: (personId: string, color: string) => void;
  onLegalLockFact: (factId: string) => void;
  onCheckKinshipFrom: (personId: string) => void;
}

const STAR_COLOR_PRESETS = [
  { hex: '#F5C451', label: 'Алтан нар' },
  { hex: '#38BDF8', label: 'Тэнгэрийн хөх' },
  { hex: '#34D399', label: 'Маргад' },
  { hex: '#C084FC', label: 'Нил ягаан' },
  { hex: '#FB7185', label: 'Бадмаараг' },
  { hex: '#E2E8F0', label: 'Мөнгөн од' },
];

export default function PersonDrawer({
  person,
  state,
  onClose,
  onSelectPerson,
  onOpenAddRelative,
  onOpenMerge,
  onAddClaimVariant,
  onUpdateAvatar,
  onUpdateColor,
  onLegalLockFact,
  onCheckKinshipFrom,
}: PersonDrawerProps) {
  const [activeClaimIdx, setActiveClaimIdx] = useState(0);
  const [addingVariant, setAddingVariant] = useState(false);
  const [variantClan, setVariantClan] = useState('');
  const [variantBranch, setVariantBranch] = useState('');
  const [variantNote, setVariantNote] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const safeIdx = Math.min(activeClaimIdx, person.claims.length - 1);
  const activeClaim = person.claims[safeIdx];
  const era = ERA_META[person.era];
  const { parents, children, spouses } = getDirectRelations(state, person.uuid);
  const isLiving = person.status === 'ALIVE';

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

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateAvatar(person.uuid, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    // Completely borderless translucent floating card (zero border lines, zero colored frame!)
    <aside className="fixed bottom-0 left-0 right-0 z-40 flex max-h-[62vh] w-full flex-col rounded-t-3xl bg-[#070c18]/72 shadow-[0_32px_90px_rgba(0,0,0,0.85)] backdrop-blur-2xl md:bottom-[104px] md:left-auto md:right-4 md:top-20 md:max-h-none md:w-[372px] md:rounded-3xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 p-5 pb-4">
        <div className="flex min-w-0 items-start gap-3.5">
          {/* Portrait inside Drawer with upload option */}
          <div className="group relative h-16 w-16 shrink-0">
            <img
              src={person.avatarUrl}
              alt={getDisplayName(person)}
              className="h-16 w-16 rounded-full object-cover shadow-[0_0_24px_rgba(0,0,0,0.6)]"
            />
            <button
              type="button"
              title="Зураг солих"
              onClick={() => fileRef.current?.click()}
              className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55 opacity-0 transition group-hover:opacity-100"
            >
              <Camera className="h-5 w-5 text-white" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
            {isLiving && (
              <span
                title="Амьд (Зүрхний лугшилт)"
                className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)] animate-soft-pulse"
              />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
                style={{ backgroundColor: `${era.color}1C`, color: era.color }}
              >
                {era.label}
              </span>
              <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                {person.generationIndex}-р үе
              </span>
            </div>

            <h2 className="mt-1.5 truncate font-display text-2xl font-bold text-white">
              {getDisplayName(person)}
            </h2>
            {activeClaim?.title && (
              <p className="mt-0.5 text-xs text-altan-300/85">{activeClaim.title}</p>
            )}
          </div>
        </div>

        <button
          onClick={onClose}
          className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-5">
        {/* Public info if available */}
        {person.publicProfile?.isPublic && (
          <div className="space-y-1.5 rounded-2xl bg-sky-500/10 p-3 text-xs text-slate-200">
            <p className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-emerald-400" />
              {person.publicProfile.birthLocation}
            </p>
            <p className="flex items-center gap-2">
              <GraduationCap className="h-3.5 w-3.5 text-sky-400" />
              {person.publicProfile.school}
            </p>
          </div>
        )}

        {/* Trust / Status Row */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/[0.04] p-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Он цаг</p>
            <p className="mt-1 text-sm font-semibold text-white">
              {person.reignYears
                ? person.reignYears
                : person.birthYearApprox
                  ? person.deathYearApprox
                    ? `${person.birthYearApprox}–${person.deathYearApprox}`
                    : isLiving
                      ? `${person.birthYearApprox}–одоо`
                      : `~${person.birthYearApprox} он`
                  : 'Тодорхойгүй'}
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.04] p-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Төлөв</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold">
              {isLiving ? (
                <span className="text-emerald-300">● Амьд (Лугшилттай)</span>
              ) : person.isRootPublic ? (
                <>
                  <ShieldCheck className="h-4 w-4 text-altan-400" />
                  <span className="text-altan-300">Түүхэн өв</span>
                </>
              ) : (
                <span className="text-slate-300">Өнгөрсөн</span>
              )}
            </p>
          </div>
        </div>

        {/* Custom Star / Sun & Text Color Picker */}
        <div className="space-y-2 rounded-2xl bg-white/[0.035] p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-300">Од / Нар ба бичгийн өнгө</span>
            <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-slate-400 hover:text-white">
              <span>Өөр өнгө</span>
              <input
                type="color"
                value={person.customColor ?? (isLiving ? '#34D399' : era.color)}
                onChange={(e) => onUpdateColor(person.uuid, e.target.value)}
                className="h-5 w-5 cursor-pointer rounded-full border-0 bg-transparent p-0"
              />
            </label>
          </div>
          <div className="flex items-center gap-2">
            {STAR_COLOR_PRESETS.map((c) => {
              const activeHex = person.customColor ?? (isLiving ? '#34D399' : era.color);
              const isAct = activeHex.toLowerCase() === c.hex.toLowerCase();
              return (
                <button
                  key={c.hex}
                  type="button"
                  title={c.label}
                  onClick={() => onUpdateColor(person.uuid, c.hex)}
                  className={`h-6 w-6 rounded-full transition ${isAct ? 'scale-125 ring-2 ring-white/80' : 'opacity-75 hover:opacity-100'}`}
                  style={{
                    backgroundColor: c.hex,
                    boxShadow: isAct ? `0 0 14px ${c.hex}` : undefined,
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Summary */}
        {person.summary && (
          <p className="rounded-2xl bg-white/[0.03] p-3.5 text-xs leading-relaxed text-slate-300">
            {person.summary}
          </p>
        )}

        {/* Quick Actions */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Мод өргөжүүлэх ба холбох
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onOpenAddRelative(person.uuid, 'CHILD')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-altan-500/20 px-3 py-2 text-xs font-semibold text-altan-300 transition hover:bg-altan-500/30"
            >
              <UserPlus className="h-3.5 w-3.5" /> Хүүхэд нэмэх
            </button>
            <button
              onClick={() => onOpenAddRelative(person.uuid, 'PARENT')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.06] px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/12"
            >
              <Plus className="h-3.5 w-3.5" /> Эцэг/эх нэмэх
            </button>
            <button
              onClick={() => onOpenAddRelative(person.uuid, 'SPOUSE')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-pink-500/10 px-3 py-2 text-xs font-medium text-pink-200 transition hover:bg-pink-500/20"
            >
              <Heart className="h-3.5 w-3.5" /> Хань нэмэх
            </button>
            <button
              onClick={() => onOpenMerge(person.uuid)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-tenger-500/15 px-3 py-2 text-xs font-semibold text-tenger-400 transition hover:bg-tenger-500/25"
            >
              <GitMerge className="h-3.5 w-3.5" /> Холбох / Нэгтгэх
            </button>
          </div>
          <button
            onClick={() => onCheckKinshipFrom(person.uuid)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500/12 px-3 py-2 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/22"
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
              {addingVariant ? 'Болих' : 'Өөр хувилбар +'}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {person.claims.map((cl, idx) => (
              <button
                key={cl.claimId}
                onClick={() => setActiveClaimIdx(idx)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  idx === safeIdx
                    ? 'bg-altan-500/25 text-altan-300'
                    : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {cl.clanName} ({cl.branchLabel})
              </button>
            ))}
          </div>

          {activeClaim && (
            <div className="rounded-2xl bg-white/[0.035] p-3 text-xs text-slate-300">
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
            <div className="space-y-2 rounded-2xl bg-altan-500/10 p-3">
              <input
                value={variantClan}
                onChange={(e) => setVariantClan(e.target.value)}
                placeholder="Овгийн нэр (ж.нь: Сартуул)"
                className="w-full rounded-lg bg-black/45 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none"
              />
              <input
                value={variantBranch}
                onChange={(e) => setVariantBranch(e.target.value)}
                placeholder="Салбарын нэр (ж.нь: Доржийн салаа)"
                className="w-full rounded-lg bg-black/45 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none"
              />
              <textarea
                value={variantNote}
                onChange={(e) => setVariantNote(e.target.value)}
                rows={2}
                placeholder="Тайлбар / үндэслэл..."
                className="w-full rounded-lg bg-black/45 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none"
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
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2"
                  >
                    <button
                      onClick={() => onSelectPerson(rel.uuid)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-medium text-white hover:text-altan-300"
                    >
                      <img src={rel.avatarUrl} alt="" className="h-6 w-6 rounded-full object-cover" />
                      <span className="truncate">{getDisplayName(rel)}</span>
                      <span className="text-[10px] text-slate-400">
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
                    className="flex w-full items-center justify-between rounded-xl bg-pink-500/10 px-3 py-2 text-left text-xs font-medium text-pink-100 hover:bg-pink-500/18"
                  >
                    <span className="flex items-center gap-2">
                      <img src={rel.avatarUrl} alt="" className="h-6 w-6 rounded-full object-cover" />
                      {getDisplayName(rel)}
                    </span>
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
                    className="flex w-full items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-left text-xs font-medium text-white hover:bg-white/[0.08] hover:text-altan-300"
                  >
                    <span className="flex items-center gap-2">
                      <img src={rel.avatarUrl} alt="" className="h-6 w-6 rounded-full object-cover" />
                      {getDisplayName(rel)}
                    </span>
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
              <div key={ev.evidenceId} className="rounded-2xl bg-white/[0.03] p-3 text-xs">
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
