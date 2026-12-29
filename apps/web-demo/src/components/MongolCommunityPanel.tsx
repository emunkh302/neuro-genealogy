import { useMemo } from 'react';
import { GraduationCap, MapPin, UserCheck, UserPlus, Users, X } from 'lucide-react';
import type { GenealogyGraphState, MasterPerson } from '../types/genealogy';
import { getDisplayName, getPrimaryClaim } from '../lib/graphEngine';

interface MongolCommunityPanelProps {
  state: GenealogyGraphState;
  selfPerson: MasterPerson | null;
  onToggleFriend: (personId: string) => void;
  onVisitPerson: (personId: string) => void;
  onClose: () => void;
}

export default function MongolCommunityPanel({
  state,
  selfPerson,
  onToggleFriend,
  onVisitPerson,
  onClose,
}: MongolCommunityPanelProps) {
  const publicUsers = useMemo(
    () => state.persons.filter((p) => p.publicProfile?.isPublic && !p.publicProfile.isSelf),
    [state.persons]
  );

  const friends = publicUsers.filter((p) => p.publicProfile?.isFriend);
  const suggested = useMemo(() => {
    const myProvince = selfPerson?.publicProfile?.province ?? '';
    const mySchool = selfPerson?.publicProfile?.school ?? '';
    const myClan = selfPerson ? getPrimaryClaim(selfPerson)?.clanName ?? '' : '';

    return publicUsers
      .filter((p) => !p.publicProfile?.isFriend)
      .map((p) => {
        const reasons: string[] = [];
        let score = 0;
        if (mySchool && p.publicProfile?.school === mySchool) {
          reasons.push(`Нэг сургууль: ${mySchool}`);
          score += 3;
        }
        if (myProvince && p.publicProfile?.province === myProvince) {
          reasons.push(`Нэг нутаг: ${myProvince}`);
          score += 2;
        }
        const clan = getPrimaryClaim(p)?.clanName ?? '';
        if (myClan && clan === myClan) {
          reasons.push(`Ижил овог: ${clan}`);
          score += 1;
        }
        return { person: p, reasons, score };
      })
      .sort((a, b) => b.score - a.score);
  }, [publicUsers, selfPerson]);

  return (
    <div className="glass-panel absolute left-4 top-20 z-30 flex max-h-[calc(100vh-140px)] w-[364px] max-w-[calc(100vw-32px)] flex-col rounded-3xl border-0 p-5 md:left-[76px]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-tenger-400">
            Нийтийн ургийн сүлжээ
          </p>
          <h3 className="mt-0.5 text-base font-bold text-white">Монгол — Найзууд & Санал</h3>
        </div>
        <button
          onClick={onClose}
          className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Self public summary */}
      {selfPerson && selfPerson.publicProfile && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-emerald-500/10 p-3">
          <img
            src={selfPerson.avatarUrl}
            alt={getDisplayName(selfPerson)}
            className="h-11 w-11 rounded-full object-cover shadow-lg"
          />
          <div className="min-w-0 flex-1 text-xs">
            <p className="truncate font-semibold text-white">
              {getDisplayName(selfPerson)}{' '}
              <span className="font-normal text-emerald-300">
                ({getPrimaryClaim(selfPerson)?.clanName})
              </span>
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-slate-300">
              <MapPin className="h-3 w-3 shrink-0 text-emerald-400" />
              {selfPerson.publicProfile.province}
            </p>
            <p className="flex items-center gap-1.5 truncate text-[11px] text-slate-300">
              <GraduationCap className="h-3 w-3 shrink-0 text-sky-400" />
              {selfPerson.publicProfile.school}
            </p>
          </div>
        </div>
      )}

      <div className="mt-4 flex-1 space-y-5 overflow-y-auto pr-1 text-xs">
        {/* Friends section */}
        <section className="space-y-2">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            <Users className="h-3.5 w-3.5" /> Миний найзуудын удам ({friends.length})
          </p>
          {friends.length === 0 ? (
            <p className="rounded-xl bg-white/[0.03] p-3 text-[11px] text-slate-400">
              Доорх саналуудаас найз нэмж нийтийн ургийн модыг нь харна уу.
            </p>
          ) : (
            friends.map((p) => (
              <div
                key={p.uuid}
                className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-2.5 transition hover:bg-white/[0.08]"
              >
                <button
                  onClick={() => onVisitPerson(p.uuid)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <img
                    src={p.avatarUrl}
                    alt={getDisplayName(p)}
                    className="h-10 w-10 shrink-0 rounded-full object-cover shadow"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{getDisplayName(p)}</p>
                    <p className="truncate text-[11px] text-slate-300">
                      {getPrimaryClaim(p)?.clanName} • {p.publicProfile?.province}
                    </p>
                    <p className="truncate text-[10px] text-sky-300/90">
                      {p.publicProfile?.school}
                    </p>
                  </div>
                </button>
                <button
                  title="Найзаас хасах"
                  onClick={() => onToggleFriend(p.uuid)}
                  className="rounded-xl bg-emerald-500/15 p-2 text-emerald-300 hover:bg-rose-500/20 hover:text-rose-300"
                >
                  <UserCheck className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </section>

        {/* Suggested users section */}
        <section className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-altan-300">
            Танд санал болгох хүмүүс ({suggested.length})
          </p>
          <p className="text-[10px] text-slate-400">
            Төрсөн нутаг, төгссөн сургууль, овог зэрэг нийтийн мэдээллээр тааруулав.
          </p>

          {suggested.map(({ person: p, reasons }) => (
            <div
              key={p.uuid}
              className="space-y-2 rounded-2xl bg-white/[0.035] p-3 transition hover:bg-white/[0.065]"
            >
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => onVisitPerson(p.uuid)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <img
                    src={p.avatarUrl}
                    alt={getDisplayName(p)}
                    className="h-10 w-10 shrink-0 rounded-full object-cover shadow"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{getDisplayName(p)}</p>
                    <p className="truncate text-[11px] text-slate-300">
                      {getPrimaryClaim(p)?.clanName} • {p.publicProfile?.familyTreeSize ?? 12} гишүүн
                    </p>
                  </div>
                </button>
                <button
                  onClick={() => onToggleFriend(p.uuid)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-tenger-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-tenger-400 transition hover:bg-tenger-500/30"
                >
                  <UserPlus className="h-3.5 w-3.5" /> Найз
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[10px]">
                {reasons.length > 0 ? (
                  reasons.map((r) => (
                    <span
                      key={r}
                      className="rounded-full bg-altan-500/15 px-2 py-0.5 font-medium text-altan-300"
                    >
                      {r}
                    </span>
                  ))
                ) : (
                  <span className="rounded-full bg-white/5 px-2 py-0.5 text-slate-400">
                    {p.publicProfile?.province} • {p.publicProfile?.school}
                  </span>
                )}
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
