import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Sparkles, X } from 'lucide-react';

export interface TourStop {
  personId: string;
  eraLabel: string;
  title: string;
  years: string;
  narration: string;
  distance?: number;
}

export const GOLDEN_LINEAGE_TOUR: TourStop[] = [
  {
    personId: 'borte-chino',
    eraLabel: '1-р үе • Домогт эхлэл',
    title: 'Бөртэ Чоно ба Гуа Марал',
    years: '~740 он',
    narration:
      '«Монголын нууц товчоо»-д тэмдэглэснээр тэнгэрээс заяат Бөртэ Чоно, Гуа Марал хоёр Бурхан Халдунд нутагласнаар Монголын язгуур ургийн түүх эхэлсэн билээ.',
    distance: 28,
  },
  {
    personId: 'alun-goa',
    eraLabel: '12–13-р үе • Эв нэгдлийн сургаал',
    title: 'Алун Гоо ба Бодончар Мунхаг',
    years: '~1026–1045 он',
    narration:
      'Алун Гоо эх хөвгүүддээ «Таван сумны сургаал»-ыг үлдээж эв нэгдэл хүчтэйг сануулсан. Түүний отгон хүү Бодончар Мунхагаас Боржигин овог эхтэй.',
    distance: 28,
  },
  {
    personId: 'chinggis',
    eraLabel: '23-р үе • Их Монгол Улс',
    title: 'Тэмүжин (Чингис хаан)',
    years: '1162–1227 (Хаанчлал: 1206–1227)',
    narration:
      'Тархай бутархай аймгуудыг нэгтгэн Их Монгол Улсыг байгуулсан Их хаан. Эндээс Зүчи, Цагадай, Өгэдэй, Толуй нарын их салбарууд дэлхийг хамарсан сүлжээ болон салаална.',
    distance: 36,
  },
  {
    personId: 'kublai',
    eraLabel: '25-р үе • Их Юань Улс',
    title: 'Хубилай Сэцэн хаан',
    years: '1215–1294 (Хаанчлал: 1260–1294)',
    narration:
      'Толуйн хүү Хубилай Сэцэн хаан 1271 онд Их Юань улсыг байгуулан, эрдэм соёл, худалдаа харилцааны шинэ эрин үеийг эхлүүлжээ.',
    distance: 32,
  },
  {
    personId: 'dayan-khan',
    eraLabel: '38-р үе • Дахин нэгдсэн Монгол',
    title: 'Батмөнх Даян хаан & Мандухай сэцэн хатан',
    years: '1464–1517',
    narration:
      'Бутарсан зургаан түмэн Монголыг дахин нэгтгэж, Алтан ургийн төрийн ёсыг сэргээсэн. Отгон хүү Гэрсэнзээс Ар Халхын хаад эхэлсэн.',
    distance: 34,
  },
  {
    personId: 'ligden-khan',
    eraLabel: '45-р үе • Сүүлчийн Их хаан',
    title: 'Лигдэн Хутагт хаан',
    years: '1588–1634 (Хаанчлал: 1604–1634)',
    narration:
      'Их Монгол Улсын сүүлчийн хаан. Тэрээр Ганжуурыг монгол хэлээр хөрвүүлэн хэвлүүлж, Монгол төрийн тусгаар тогтнолын төлөө тууштай тэмцсэн юм.',
    distance: 30,
  },
  {
    personId: 'demo-dorj-1890',
    eraLabel: 'Орчин үе • Таны ургийн салаа',
    title: 'Дорж (1890) — Олон хувилбарт холбоос',
    years: '1890–1962 (Жишээ)',
    narration:
      'Орчин үеийн хэн ч өөрийн ургаа энэ мэтээр үүсгэн, Аль ч өвөгтэй холбох, 9 үеийн цус ойртолтоо шалгах, маргаантай овгоо устгалгүй хадгалах боломжтой!',
    distance: 34,
  },
];

interface GuidedTourOverlayProps {
  stepIndex: number;
  isPlaying: boolean;
  onPrev: () => void;
  onNext: () => void;
  onJump: (idx: number) => void;
  onTogglePlay: () => void;
  onClose: () => void;
}

export default function GuidedTourOverlay({
  stepIndex,
  isPlaying,
  onPrev,
  onNext,
  onJump,
  onTogglePlay,
  onClose,
}: GuidedTourOverlayProps) {
  const stop = GOLDEN_LINEAGE_TOUR[stepIndex] ?? GOLDEN_LINEAGE_TOUR[0];

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      onNext();
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPlaying, stepIndex, onNext]);

  return (
    <div className="glass-panel-gold fixed bottom-5 left-1/2 z-40 w-[94vw] max-w-xl -translate-x-1/2 rounded-3xl p-5 shadow-2xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-altan-300">
            <Sparkles className="h-3.5 w-3.5 text-altan-400" />
            <span>Алтан ургийн аялал • {stop.eraLabel}</span>
          </div>
          <h3 className="mt-1 font-display text-2xl font-bold leading-tight text-white md:text-[26px]">
            {stop.title}
          </h3>
          <p className="mt-0.5 text-xs font-medium text-altan-300/80">{stop.years}</p>
        </div>

        <button
          onClick={onClose}
          title="Аяллаас гарах"
          className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Elder-friendly larger crisp Mongolian narration */}
      <p className="mt-3 text-[15px] leading-relaxed text-slate-100/95 md:text-base">
        {stop.narration}
      </p>

      {/* Progress dots + Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3.5">
        <div className="flex items-center gap-1.5">
          {GOLDEN_LINEAGE_TOUR.map((s, idx) => (
            <button
              key={s.personId}
              title={s.title}
              onClick={() => onJump(idx)}
              className={`h-2 rounded-full transition-all ${
                idx === stepIndex
                  ? 'w-7 bg-altan-400 shadow-[0_0_10px_rgba(226,178,74,0.75)]'
                  : 'w-2 bg-white/25 hover:bg-white/50'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onPrev}
            disabled={stepIndex === 0}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" /> Өмнөх
          </button>

          <button
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1.5 rounded-xl bg-altan-500/20 px-3 py-1.5 text-xs font-semibold text-altan-200 ring-1 ring-altan-400/40 transition hover:bg-altan-500/30"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? 'Зогсоох' : 'Автомат'}
          </button>

          <button
            onClick={onNext}
            className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-altan-400 to-altan-600 px-3.5 py-1.5 text-xs font-bold text-obsidian shadow-md transition hover:brightness-110"
          >
            {stepIndex === GOLDEN_LINEAGE_TOUR.length - 1 ? 'Дахин эхлэх' : 'Дараах'}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
