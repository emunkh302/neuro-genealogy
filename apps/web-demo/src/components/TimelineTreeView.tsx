import { ShieldCheck, AlertTriangle, GitBranch, Sparkles } from 'lucide-react';
import { ERA_META, type EraKey, type GenealogyGraphState, type MasterPerson } from '../types/genealogy';
import { getDisplayName, getPrimaryClaim } from '../lib/graphEngine';

interface TimelineTreeViewProps {
  state: GenealogyGraphState;
  selectedId: string | null;
  highlightPersonIds: string[];
  onSelectPerson: (id: string) => void;
}

const ERA_ORDER: EraKey[] = ['LEGENDARY', 'PRE_IMPERIAL', 'IMPERIAL', 'YUAN', 'NORTHERN_YUAN', 'MODERN_BRANCH'];

export default function TimelineTreeView({
  state,
  selectedId,
  highlightPersonIds,
  onSelectPerson,
}: TimelineTreeViewProps) {
  const highlightSet = new Set(highlightPersonIds);

  return (
    <div className="h-full w-full overflow-y-auto px-5 pb-28 pt-28 md:pl-24 md:pr-10 md:pt-24">
      <div className="mx-auto max-w-5xl space-y-10">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-altan-400">
              Үеийн дараалал • 2D Уншихад хялбар горим
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-white md:text-4xl">
              Бөртэ Чоно, Гуа Маралаас Лигдэн хаан хүртэлх Алтан ураг
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Нийт {state.persons.length} зангилаа • {state.facts.filter((f) => f.status !== 'ARCHIVED').length} холбоос
          </p>
        </div>

        {ERA_ORDER.map((eraKey) => {
          const meta = ERA_META[eraKey];
          const members = state.persons
            .filter((p) => p.era === eraKey)
            .sort((a, b) => a.generationIndex - b.generationIndex);
          if (members.length === 0) return null;

          // Group by generation index inside era
          const genMap = new Map<number, MasterPerson[]>();
          for (const m of members) {
            const list = genMap.get(m.generationIndex) ?? [];
            list.push(m);
            genMap.set(m.generationIndex, list);
          }

          return (
            <section key={eraKey} className="space-y-4">
              <div className="flex items-center gap-3 border-b border-white/10 pb-2.5">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: meta.color }} />
                <h3 className="text-lg font-semibold text-white">{meta.label}</h3>
                <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-slate-300">
                  {meta.years}
                </span>
              </div>

              <div className="relative space-y-3 border-l border-white/10 pl-5">
                {Array.from(genMap.entries()).map(([gen, group]) => (
                  <div key={gen} className="relative grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    <span
                      className="absolute -left-[25px] top-3 h-2.5 w-2.5 rounded-full ring-4 ring-obsidian"
                      style={{ backgroundColor: meta.color }}
                    />
                    {group.map((p) => {
                      const claim = getPrimaryClaim(p);
                      const isSel = p.uuid === selectedId;
                      const isHi = highlightSet.has(p.uuid);
                      const disputed = p.claims.length > 1;
                      return (
                        <button
                          key={p.uuid}
                          onClick={() => onSelectPerson(p.uuid)}
                          className={`group flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                            isHi
                              ? 'border-tenger-400/70 bg-tenger-500/15 shadow-lg shadow-sky-900/30'
                              : isSel
                                ? 'border-altan-400/70 bg-altan-500/15 shadow-lg shadow-amber-900/20'
                                : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-300">
                              {gen}-р үе
                            </span>
                            <div className="flex items-center gap-1.5">
                              {disputed && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] text-rose-300">
                                  <AlertTriangle className="h-3 w-3" /> {p.claims.length} хувилбар
                                </span>
                              )}
                              {p.isRootPublic && (
                                <ShieldCheck className="h-4 w-4 text-altan-400" />
                              )}
                              {p.era === 'MODERN_BRANCH' && !disputed && (
                                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                              )}
                            </div>
                          </div>

                          <p className="mt-2.5 flex items-center gap-2.5 text-sm font-semibold text-white group-hover:text-altan-300">
                            {p.avatarUrl && (
                              <img
                                src={p.avatarUrl}
                                alt=""
                                className="h-8 w-8 shrink-0 rounded-full object-cover shadow"
                              />
                            )}
                            <span>{getDisplayName(p)}</span>
                          </p>
                          {claim?.title && (
                            <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">{claim.title}</p>
                          )}
                          <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
                            <GitBranch className="h-3 w-3" />
                            <span>{claim?.clanName}</span>
                            {p.birthYearApprox && (
                              <>
                                <span>•</span>
                                <span>
                                  {p.reignYears
                                    ? p.reignYears
                                    : p.deathYearApprox
                                      ? `${p.birthYearApprox}–${p.deathYearApprox}`
                                      : p.status === 'ALIVE'
                                        ? `${p.birthYearApprox}–одоо`
                                        : `~${p.birthYearApprox} он`}
                                </span>
                              </>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
