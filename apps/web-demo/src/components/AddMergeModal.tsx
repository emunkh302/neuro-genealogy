import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, GitMerge, ShieldCheck, UserPlus, X } from 'lucide-react';
import type { EvidenceType, GenealogyGraphState } from '../types/genealogy';
import { getDisplayName, validateProofOfLineage, wouldCreateCycle } from '../lib/graphEngine';

export type ModalMode =
  | { type: 'NEW_ROOT' }
  | { type: 'ADD_RELATIVE'; anchorId: string; relation: 'CHILD' | 'PARENT' | 'SPOUSE' }
  | { type: 'MERGE'; anchorId: string };

interface AddMergeModalProps {
  mode: ModalMode;
  state: GenealogyGraphState;
  onClose: () => void;
  onCreateNewRoot: (payload: {
    fullName: string;
    clanName: string;
    branchLabel: string;
    gender: 'MALE' | 'FEMALE';
    birthYear?: number;
    title?: string;
    note?: string;
    danVerified: boolean;
  }) => void;
  onAddRelative: (payload: {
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
  }) => void;
  onMergeEdge: (payload: {
    parentId: string;
    childId: string;
    biological: boolean;
    note?: string;
    evidenceLabel?: string;
  }) => void;
}

export default function AddMergeModal({
  mode,
  state,
  onClose,
  onCreateNewRoot,
  onAddRelative,
  onMergeEdge,
}: AddMergeModalProps) {
  const [fullName, setFullName] = useState('');
  const [clanName, setClanName] = useState('Боржигон');
  const [branchLabel, setBranchLabel] = useState('Миний ургийн салаа');
  const [gender, setGender] = useState<'MALE' | 'FEMALE'>('MALE');
  const [birthYear, setBirthYear] = useState(
    mode.type === 'NEW_ROOT' ? '1992' : '1995'
  );
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [biological, setBiological] = useState(true);
  const [danVerified, setDanVerified] = useState(true);
  const [evidenceLabel, setEvidenceLabel] = useState('');

  // Merge state
  const [mergeDirection, setMergeDirection] = useState<'CONNECT_TO_ANCESTOR' | 'ATTACH_DESCENDANT'>(
    'CONNECT_TO_ANCESTOR'
  );
  const [otherId, setOtherId] = useState(() => {
    if (mode.type === 'MERGE') {
      const candidate = state.persons.find((p) => p.uuid === 'ligden-khan' && p.uuid !== mode.anchorId);
      return candidate?.uuid ?? state.persons.find((p) => p.uuid !== mode.anchorId)?.uuid ?? '';
    }
    return '';
  });

  const sortedPersons = useMemo(
    () => [...state.persons].sort((a, b) => a.generationIndex - b.generationIndex),
    [state.persons]
  );

  const anchor =
    mode.type === 'ADD_RELATIVE' || mode.type === 'MERGE'
      ? state.persons.find((p) => p.uuid === mode.anchorId)
      : undefined;

  const mergeParentId =
    mode.type === 'MERGE'
      ? mergeDirection === 'CONNECT_TO_ANCESTOR'
        ? otherId
        : mode.anchorId
      : '';
  const mergeChildId =
    mode.type === 'MERGE'
      ? mergeDirection === 'CONNECT_TO_ANCESTOR'
        ? mode.anchorId
        : otherId
      : '';

  const mergeParent = state.persons.find((p) => p.uuid === mergeParentId);
  const mergeChild = state.persons.find((p) => p.uuid === mergeChildId);

  const cycleBlocked =
    mode.type === 'MERGE' && mergeParentId && mergeChildId
      ? wouldCreateCycle(state.facts, mergeParentId, mergeChildId)
      : false;

  const alreadyExists =
    mode.type === 'MERGE' &&
    state.facts.some(
      (f) => f.status !== 'ARCHIVED' && f.parentId === mergeParentId && f.childId === mergeChildId
    );

  // Quick Proof of Lineage preview if years exist
  const lineagePreview = useMemo(() => {
    if (mode.type !== 'MERGE' || !mergeParent?.birthYearApprox || !mergeChild?.birthYearApprox) {
      return null;
    }
    const genDiff = Math.max(1, mergeChild.generationIndex - mergeParent.generationIndex);
    return validateProofOfLineage(mergeChild.birthYearApprox, mergeParent.birthYearApprox, genDiff);
  }, [mode.type, mergeParent, mergeChild]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode.type === 'NEW_ROOT') {
      if (!fullName.trim()) return;
      onCreateNewRoot({
        fullName: fullName.trim(),
        clanName: clanName.trim() || 'Боржигон',
        branchLabel: branchLabel.trim() || 'Миний салаа',
        gender,
        birthYear: birthYear ? Number(birthYear) : undefined,
        title: title.trim() || undefined,
        note: note.trim() || undefined,
        danVerified,
      });
      onClose();
      return;
    }

    if (mode.type === 'ADD_RELATIVE') {
      if (!fullName.trim()) return;
      onAddRelative({
        anchorId: mode.anchorId,
        relation: mode.relation,
        fullName: fullName.trim(),
        clanName: clanName.trim() || 'Боржигон',
        gender,
        birthYear: birthYear ? Number(birthYear) : undefined,
        title: title.trim() || undefined,
        biological,
        evidenceType: evidenceLabel.trim() ? 'PHOTO_EVIDENCE' : undefined,
        evidenceLabel: evidenceLabel.trim() || undefined,
      });
      onClose();
      return;
    }

    if (mode.type === 'MERGE') {
      if (!mergeParentId || !mergeChildId || cycleBlocked || alreadyExists) return;
      onMergeEdge({
        parentId: mergeParentId,
        childId: mergeChildId,
        biological,
        note: note.trim() || undefined,
        evidenceLabel: evidenceLabel.trim() || undefined,
      });
      onClose();
    }
  };

  const heading =
    mode.type === 'NEW_ROOT'
      ? 'Өөрийн ургийн мод эхлүүлэх'
      : mode.type === 'ADD_RELATIVE'
        ? `${anchor ? getDisplayName(anchor) : ''} — ${
            mode.relation === 'CHILD'
              ? 'Хүүхэд нэмэх'
              : mode.relation === 'PARENT'
                ? 'Эцэг / Эх нэмэх'
                : 'Хань нэмэх'
          }`
        : `Салбар холбох / Нэгтгэх (${anchor ? getDisplayName(anchor) : ''})`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
      <form
        onSubmit={handleSubmit}
        className="glass-panel-gold w-full max-w-lg rounded-3xl p-6 text-slate-100"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-altan-500/20 text-altan-300 ring-1 ring-altan-400/40">
              {mode.type === 'MERGE' ? <GitMerge className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">{heading}</h3>
              <p className="text-xs text-slate-400">
                {mode.type === 'MERGE'
                  ? 'DAG цикл хамгаалалт ба Түүхэн өвийн шалгуур автоматаар ажиллана.'
                  : 'Шинэ зангилаа 3D нейрон сүлжээнд шууд нэмэгдэж, localStorage дээр хадгалагдана.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {mode.type === 'MERGE' ? (
            <>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/35 p-1">
                <button
                  type="button"
                  onClick={() => setMergeDirection('CONNECT_TO_ANCESTOR')}
                  className={`rounded-lg py-2 text-xs font-semibold transition ${
                    mergeDirection === 'CONNECT_TO_ANCESTOR'
                      ? 'bg-altan-500/25 text-altan-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Өвөгтэй холбох (↑)
                </button>
                <button
                  type="button"
                  onClick={() => setMergeDirection('ATTACH_DESCENDANT')}
                  className={`rounded-lg py-2 text-xs font-semibold transition ${
                    mergeDirection === 'ATTACH_DESCENDANT'
                      ? 'bg-altan-500/25 text-altan-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Үр сад холбох (↓)
                </button>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {mergeDirection === 'CONNECT_TO_ANCESTOR'
                    ? 'Холбох дээд өвөг (Чингис хаан, Лигдэн хаан эсвэл өөр зангилаа):'
                    : 'Холбох доод үр сад:'}
                </label>
                <select
                  value={otherId}
                  onChange={(e) => setOtherId(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0a1020] px-3 py-2.5 text-sm text-white focus:border-altan-400 focus:outline-none"
                >
                  {sortedPersons
                    .filter((p) => p.uuid !== mode.anchorId)
                    .map((p) => (
                      <option key={p.uuid} value={p.uuid}>
                        {p.generationIndex}-р үе — {getDisplayName(p)}
                        {p.birthYearApprox ? ` (${p.birthYearApprox})` : ''}
                      </option>
                    ))}
                </select>
              </div>

              {/* Validation Feedback */}
              {cycleBlocked ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>
                    <strong>DAG цикл илэрлээ!</strong> Энэ холбоос нь ургийн графыг тойрог болгох тул хориглогдлоо.
                  </span>
                </div>
              ) : alreadyExists ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>Энэ хоёр хүний хооронд идэвхтэй холбоос аль хэдийн бүртгэгдсэн байна.</span>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <p className="font-semibold">
                      Холбоход бэлэн: {mergeParent ? getDisplayName(mergeParent) : ''} →{' '}
                      {mergeChild ? getDisplayName(mergeChild) : ''}
                    </p>
                    {lineagePreview && (
                      <p className="mt-1 text-[11px] text-emerald-200/80">
                        Он цагийн зөрүү ΔT = {lineagePreview.deltaYears} жил • Боломжит үеийн завсар [{lineagePreview.kMin}–{lineagePreview.kMax}]
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Нотлох баримтын тайлбар (сонголтоор)
                </label>
                <input
                  value={evidenceLabel}
                  onChange={(e) => setEvidenceLabel(e.target.value)}
                  placeholder="ж.нь: 1925 оны архивын лавлагаа / гэр бүлийн бичиг"
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-altan-400 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={biological}
                  onChange={(e) => setBiological(e.target.checked)}
                  className="rounded border-white/20 bg-black/40 accent-altan-500"
                />
                Төрсөн цусан холбоос (Үгүй бол үрчилсэн/дагавар гэж бүртгэнэ)
              </label>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Овог, нэр *</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="ж.нь: Мөнх-Эрдэнэ"
                    className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-altan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Овгийн нэр</label>
                  <input
                    value={clanName}
                    onChange={(e) => setClanName(e.target.value)}
                    placeholder="ж.нь: Боржигон"
                    className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-altan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Хүйс</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE')}
                    className="w-full rounded-xl border border-white/15 bg-[#0a1020] px-3 py-2 text-sm text-white focus:border-altan-400 focus:outline-none"
                  >
                    <option value="MALE">Эрэгтэй</option>
                    <option value="FEMALE">Эмэгтэй</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Төрсөн он</label>
                  <input
                    type="number"
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    placeholder="1992"
                    className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-altan-400 focus:outline-none"
                  />
                </div>
              </div>

              {mode.type === 'NEW_ROOT' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Салбарын нэр</label>
                  <input
                    value={branchLabel}
                    onChange={(e) => setBranchLabel(e.target.value)}
                    placeholder="ж.нь: Эрдэнэбат овогтон"
                    className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-altan-400 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Цол / Тайлбар (сонголтоор)
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ж.нь: Өвөг эцэг, малчин / багш"
                  className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-altan-400 focus:outline-none"
                />
              </div>

              {mode.type === 'NEW_ROOT' ? (
                <label className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  <input
                    type="checkbox"
                    checked={danVerified}
                    onChange={(e) => setDanVerified(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  ДАН жишээ баталгаажуулалтаар тэмдэглэх (Mock e-ID)
                </label>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Нотлох баримт (сонголтоор)
                  </label>
                  <input
                    value={evidenceLabel}
                    onChange={(e) => setEvidenceLabel(e.target.value)}
                    placeholder="ж.нь: Төрсний гэрчилгээ / хуучин зураг"
                    className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-altan-400 focus:outline-none"
                  />
                </div>
              )}
            </>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white"
          >
            Болих
          </button>
          <button
            type="submit"
            disabled={mode.type === 'MERGE' && (cycleBlocked || alreadyExists || !otherId)}
            className="rounded-xl bg-gradient-to-r from-altan-500 to-altan-600 px-5 py-2 text-xs font-bold text-obsidian shadow-lg shadow-amber-900/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {mode.type === 'NEW_ROOT'
              ? 'Ургийн мод үүсгэх'
              : mode.type === 'ADD_RELATIVE'
                ? 'Сүлжээнд нэмэх'
                : 'Холбож нэгтгэх'}
          </button>
        </div>
      </form>
    </div>
  );
}
