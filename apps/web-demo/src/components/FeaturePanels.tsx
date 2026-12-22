import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FilePlus2,
  Lock,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { ConsensusBallot, GenealogyGraphState, KinshipPathResult } from '../types/genealogy';
import {
  EVIDENCE_POINTS,
  evaluateConsensus,
  getDisplayName,
  makeId,
  validateProofOfLineage,
} from '../lib/graphEngine';

// ---- 1. 9-Generation Consanguinity Checker ----
export function KinshipPanel({
  state,
  personAId,
  personBId,
  result,
  onChangeA,
  onChangeB,
  onClear,
  onClose,
}: {
  state: GenealogyGraphState;
  personAId: string;
  personBId: string;
  result: KinshipPathResult | null;
  onChangeA: (id: string) => void;
  onChangeB: (id: string) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const sorted = useMemo(
    () => [...state.persons].sort((a, b) => a.generationIndex - b.generationIndex),
    [state.persons]
  );

  const badgeClass =
    result?.riskLevel === 'HIGH'
      ? 'border-rose-500/45 bg-rose-500/12 text-rose-200'
      : result?.riskLevel === 'CAUTION'
        ? 'border-amber-500/45 bg-amber-500/12 text-amber-200'
        : result?.riskLevel === 'SAFE'
          ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-200'
          : 'border-white/10 bg-white/[0.03] text-slate-300';

  return (
    <div className="glass-panel absolute left-4 top-20 z-30 flex max-h-[calc(100vh-160px)] w-[356px] max-w-[calc(100vw-32px)] flex-col rounded-2xl p-5 md:left-[76px]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-400">
            Удмын аюулгүй байдал
          </p>
          <h3 className="mt-0.5 text-base font-bold text-white">9 үеийн цус ойртолтын шалгалт</h3>
        </div>
        <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 space-y-3 overflow-y-auto">
        <div>
          <label className="mb-1 block text-xs text-slate-400">Хүн А</label>
          <select
            value={personAId}
            onChange={(e) => onChangeA(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-[#0a1020] px-3 py-2 text-xs text-white focus:border-altan-400 focus:outline-none"
          >
            {sorted.map((p) => (
              <option key={p.uuid} value={p.uuid}>
                {p.generationIndex}-р үе — {getDisplayName(p)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Хүн Б</label>
          <select
            value={personBId}
            onChange={(e) => onChangeB(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-[#0a1020] px-3 py-2 text-xs text-white focus:border-altan-400 focus:outline-none"
          >
            {sorted.map((p) => (
              <option key={p.uuid} value={p.uuid}>
                {p.generationIndex}-р үе — {getDisplayName(p)}
              </option>
            ))}
          </select>
        </div>

        {/* Preset shortcuts */}
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => {
              onChangeA('demo-temuulen-1988');
              onChangeB('demo-anujin-1991');
            }}
            className="rounded-lg bg-rose-500/15 px-2 py-1 text-[10px] font-medium text-rose-300 hover:bg-rose-500/25"
          >
            Жишээ 1: Тэмүүлэн ↔ Анужин
          </button>
          <button
            onClick={() => {
              onChangeA('batu-khan');
              onChangeB('kublai');
            }}
            className="rounded-lg bg-amber-500/15 px-2 py-1 text-[10px] font-medium text-amber-300 hover:bg-amber-500/25"
          >
            Жишээ 2: Бат хан ↔ Хубилай
          </button>
          <button
            onClick={() => {
              onChangeA('ligden-khan');
              onChangeB('altan-khan');
            }}
            className="rounded-lg bg-sky-500/15 px-2 py-1 text-[10px] font-medium text-sky-300 hover:bg-sky-500/25"
          >
            Жишээ 3: Лигдэн ↔ Алтан хан
          </button>
        </div>

        {result && (
          <div className={`rounded-2xl border p-4 text-xs ${badgeClass}`}>
            <div className="flex items-center gap-2 font-bold">
              {result.riskLevel === 'HIGH' ? (
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
              ) : result.riskLevel === 'CAUTION' ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              ) : (
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <span>{result.label}</span>
            </div>
            <p className="mt-2 leading-relaxed opacity-90">{result.description}</p>
            {result.found && (
              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-black/25 p-2.5 text-center font-mono text-[11px]">
                <div>
                  <p className="text-[9px] uppercase text-slate-400">А талаас</p>
                  <p className="font-bold text-white">{result.distA} үе</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase text-slate-400">Б талаас</p>
                  <p className="font-bold text-white">{result.distB} үе</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase text-slate-400">Нийт зам</p>
                  <p className="font-bold text-tenger-400">{result.totalHops}</p>
                </div>
              </div>
            )}
            <p className="mt-2.5 text-[10px] text-slate-300/80">
              3D сүлжээ дээр холбогдох зам цэнхэр гэрлээр тодорч харагдана.
            </p>
          </div>
        )}

        <button
          onClick={onClear}
          className="w-full rounded-xl border border-white/10 bg-white/5 py-2 text-xs text-slate-300 hover:bg-white/10"
        >
          Гэрэлтүүлсэн замыг арилгах
        </button>
      </div>
    </div>
  );
}

// ---- 2. Proof of Lineage Calculator (III.1) ----
export function LineageProofPanel({ onClose }: { onClose: () => void }) {
  const [currentYear, setCurrentYear] = useState(2026);
  const [historicalYear, setHistoricalYear] = useState(1162);
  const [generations, setGenerations] = useState(30);

  const res = validateProofOfLineage(currentYear, historicalYear, generations);

  return (
    <div className="glass-panel absolute left-4 top-20 z-30 flex w-[356px] max-w-[calc(100vw-32px)] flex-col rounded-2xl p-5 md:left-[76px]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-purple-300">
            Бүлэг III.1 Томьёо
          </p>
          <h3 className="mt-0.5 text-base font-bold text-white">Түүхэн өвийн шалгуур</h3>
        </div>
        <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 space-y-3.5 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'Бөртэ Чоно (~740)', yr: 740, g: 44 },
            { label: 'Чингис хаан (1162)', yr: 1162, g: 30 },
            { label: 'Лигдэн хаан (1588)', yr: 1588, g: 15 },
          ].map((p) => (
            <button
              key={p.yr}
              onClick={() => {
                setHistoricalYear(p.yr);
                setGenerations(p.g);
              }}
              className="rounded-lg bg-white/5 px-2.5 py-1 text-[10px] text-slate-300 hover:bg-altan-500/20 hover:text-altan-300"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Түүхэн өвгийн он</label>
            <input
              type="number"
              value={historicalYear}
              onChange={(e) => setHistoricalYear(Number(e.target.value))}
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 font-mono text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Одоогийн он</label>
            <input
              type="number"
              value={currentYear}
              onChange={(e) => setCurrentYear(Number(e.target.value))}
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 font-mono text-white"
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="text-slate-400">Нийт үеийн тоо (k)</span>
            <span className="font-mono font-bold text-altan-300">{generations} үе</span>
          </div>
          <input
            type="range"
            min={1}
            max={70}
            value={generations}
            onChange={(e) => setGenerations(Number(e.target.value))}
            className="w-full accent-altan-500"
          />
        </div>

        <div
          className={`rounded-2xl border p-4 ${
            res.valid
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {res.valid ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-400" />
            )}
            <span>{res.valid ? 'Хүчинтэй — Зөвшөөрөгдөх завсар' : 'Хүчингүй — Автоматаар татгалзана'}</span>
          </div>
          <p className="mt-1.5 leading-relaxed opacity-90">{res.message}</p>
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-black/30 p-2 text-center font-mono text-[11px]">
            <div>
              <p className="text-[9px] text-slate-400">ΔT (жил)</p>
              <p className="font-bold text-white">{res.deltaYears}</p>
            </div>
            <div>
              <p className="text-[9px] text-slate-400">k_min</p>
              <p className="font-bold text-emerald-300">{res.kMin}</p>
            </div>
            <div>
              <p className="text-[9px] text-slate-400">k_max</p>
              <p className="font-bold text-amber-300">{res.kMax}</p>
            </div>
          </div>
        </div>
        <p className="text-[10px] leading-relaxed text-slate-500">
          Томьёо: k_min = ⌊ΔT / 35⌋ ≤ k ≤ ⌈ΔT / 22⌉ = k_max (дундаж биологийн үе 25–33 жил).
        </p>
      </div>
    </div>
  );
}

// ---- 3. Weighted Consensus & Dispute Voting Simulator (III.2 & III.3) ----
export function ConsensusPanel({
  state,
  onUpdateBallots,
  onAddEvidence,
  onApplyOutcome,
  onCourtLock,
  onClose,
}: {
  state: GenealogyGraphState;
  onUpdateBallots: (ballots: ConsensusBallot[]) => void;
  onAddEvidence: (kind: 'STATE_ARCHIVE_CERTIFIED' | 'CIVIL_ID_OR_DEATH_CERT' | 'HANDWRITTEN_OR_PHOTO', label: string) => void;
  onApplyOutcome: (status: 'ACTIVE' | 'DISPUTED') => void;
  onCourtLock: () => void;
  onClose: () => void;
}) {
  const cc = state.consensusCase;
  const ev = useMemo(() => evaluateConsensus(cc), [cc]);
  const isLocked = cc.resolvedStatus === 'ACTIVE_LOCKED';

  const addBallot = (branchId: string, vote: 1 | -1, hasVeto: boolean, degree: number, rep: number) => {
    const branchName = branchId === cc.branchAId ? 'Батын салбар' : 'Сараагийн салбар';
    onUpdateBallots([
      ...cc.ballots,
      {
        id: makeId('bl'),
        voterName: `${branchName.split(' ')[0]} гишүүн (${degree}-р үе)`,
        branchId,
        degreeDistance: degree,
        reputation: rep,
        vote,
        hasEvidenceVeto: hasVeto,
      },
    ]);
  };

  return (
    <div className="glass-panel absolute left-4 top-20 z-30 flex max-h-[calc(100vh-160px)] w-[380px] max-w-[calc(100vw-32px)] flex-col rounded-2xl p-5 md:left-[76px]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-400">
            Бүлэг III.2 • III.3 Симулятор
          </p>
          <h3 className="mt-0.5 text-base font-bold text-white">Жигнэсэн санал хураалт</h3>
        </div>
        <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex-1 space-y-4 overflow-y-auto pr-1 text-xs">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="font-semibold text-white">{cc.title}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{cc.description}</p>
        </div>

        {/* Live Score Card */}
        <div className="grid grid-cols-3 gap-2 text-center font-mono">
          <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
            <p className="text-[9px] uppercase text-slate-400">S_total</p>
            <p className={`mt-0.5 text-base font-bold ${ev.totalScore >= 15 ? 'text-emerald-400' : 'text-amber-300'}`}>
              {ev.totalScore.toFixed(1)}
            </p>
            <p className="text-[9px] text-slate-500">босго: 15.0</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
            <p className="text-[9px] uppercase text-slate-400">Кворум</p>
            <p className={`mt-0.5 text-base font-bold ${ev.quorumOverall >= 0.65 ? 'text-emerald-400' : 'text-amber-300'}`}>
              {(ev.quorumOverall * 100).toFixed(0)}%
            </p>
            <p className="text-[9px] text-slate-500">доод: 65%</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
            <p className="text-[9px] uppercase text-slate-400">Хориг (Veto)</p>
            <p className={`mt-0.5 text-base font-bold ${ev.vetoRatio <= 0.3 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {(ev.vetoRatio * 100).toFixed(0)}%
            </p>
            <p className="text-[9px] text-slate-500">дээд: 30%</p>
          </div>
        </div>

        {/* Evidence Buttons */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-slate-300">
            Баримт ({cc.evidence.length}) — Оноо: +{ev.evidenceScore.toFixed(1)}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              disabled={isLocked}
              onClick={() => onAddEvidence('STATE_ARCHIVE_CERTIFIED', 'Төрийн архивын лавлагаа (+5.0)')}
              className="inline-flex items-center gap-1 rounded-lg bg-altan-500/15 px-2 py-1 text-[10px] text-altan-300 hover:bg-altan-500/25 disabled:opacity-40"
            >
              <FilePlus2 className="h-3 w-3" /> Архив (+5.0)
            </button>
            <button
              disabled={isLocked}
              onClick={() => onAddEvidence('CIVIL_ID_OR_DEATH_CERT', 'Иргэний лавлагаа (+3.0)')}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2 py-1 text-[10px] text-sky-300 hover:bg-sky-500/25 disabled:opacity-40"
            >
              <FilePlus2 className="h-3 w-3" /> Лавлагаа (+3.0)
            </button>
            <button
              disabled={isLocked}
              onClick={() => onAddEvidence('HANDWRITTEN_OR_PHOTO', 'Гэрэл зураг / гар бичмэл (+1.5)')}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] text-slate-200 hover:bg-white/20 disabled:opacity-40"
            >
              <FilePlus2 className="h-3 w-3" /> Зураг (+1.5)
            </button>
          </div>
        </div>

        {/* Ballots List */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-300">
              Санал ({cc.ballots.length}) — Саналын оноо: {ev.voteScore.toFixed(2)}
            </p>
            <div className="flex gap-1">
              <button
                disabled={isLocked}
                onClick={() => addBallot(cc.branchBId, -1, true, 1, 1.5)}
                className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] text-rose-300 hover:bg-rose-500/25 disabled:opacity-40"
              >
                + Хориг (-1)
              </button>
              <button
                disabled={isLocked}
                onClick={() => addBallot(cc.branchAId, 1, false, 1, 1.8)}
                className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
              >
                + Дэмжих
              </button>
            </div>
          </div>

          <div className="space-y-1">
            {cc.ballots.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.025] px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-100">{b.voterName}</p>
                  <p className="text-[10px] text-slate-400">
                    {b.degreeDistance}-р үе • Нэр хүнд {b.reputation}
                    {b.hasEvidenceVeto ? ' • Баримттай хориг' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      b.vote === 1 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {b.vote === 1 ? '+1' : '-1'}
                  </span>
                  {!isLocked && (
                    <button
                      onClick={() => onUpdateBallots(cc.ballots.filter((x) => x.id !== b.id))}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Status & Actions */}
        {isLocked ? (
          <div className="flex items-center gap-2 rounded-xl border border-altan-400/45 bg-altan-500/15 p-3 text-altan-200">
            <Lock className="h-4 w-4 shrink-0 text-altan-400" />
            <span>
              <strong>Шүүхийн шийдвэрээр түгжигдсэн.</strong> Олон нийтийн саналаар өөрчлөх боломжгүй.
            </span>
          </div>
        ) : (
          <div className="space-y-2">
            {ev.reasons.length > 0 && (
              <ul className="space-y-0.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                {ev.reasons.map((r) => (
                  <li key={r}>• {r}</li>
                ))}
              </ul>
            )}

            <button
              onClick={() => onApplyOutcome(ev.approved ? 'ACTIVE' : 'DISPUTED')}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
                ev.approved
                  ? 'bg-emerald-500 text-obsidian hover:bg-emerald-400'
                  : 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/40 hover:bg-rose-500/35'
              }`}
            >
              <Users className="h-4 w-4" />
              {ev.approved ? 'Граф дээр БАТАЛГААЖУУЛАХ' : 'МАРГААНТАЙ төлөвт шилжүүлэх'}
            </button>

            <button
              onClick={onCourtLock}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-altan-400/35 bg-altan-500/15 py-2 text-xs font-semibold text-altan-300 hover:bg-altan-500/25"
            >
              <Scale className="h-4 w-4" />
              Шүүхийн шийдвэрээр түгжих (Жишээ PKI)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---- 4. WORM Immutable Audit Panel ----
export function AuditPanel({
  state,
  onClose,
}: {
  state: GenealogyGraphState;
  onClose: () => void;
}) {
  return (
    <div className="glass-panel absolute left-4 top-20 z-30 flex max-h-[calc(100vh-160px)] w-[380px] max-w-[calc(100vw-32px)] flex-col rounded-2xl p-5 md:left-[76px]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-sky-400">
            WORM • Хэш гинжин бүртгэл
          </p>
          <h3 className="mt-0.5 text-base font-bold text-white">Өөрчлөгдөшгүй аудит лог</h3>
        </div>
        <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
        {state.auditLog.map((item) => (
          <div
            key={item.eventId}
            className="rounded-xl border border-white/10 bg-white/[0.025] p-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold text-altan-300">
                #{item.seqId} • {item.action}
              </span>
              <span className="text-[10px] text-slate-500">
                {new Date(item.timestamp).toLocaleTimeString('mn-MN')}
              </span>
            </div>
            <p className="mt-1 text-slate-200">{item.detail}</p>
            <p className="mt-1 text-[10px] text-slate-400">Гүйцэтгэгч: {item.actor}</p>
            <p className="mt-1 truncate font-mono text-[9px] text-slate-500">
              HASH: {item.eventHash}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
