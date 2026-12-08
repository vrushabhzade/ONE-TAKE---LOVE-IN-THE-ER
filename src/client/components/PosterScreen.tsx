import { useState, type MouseEvent } from 'react';
import type { PlayerStreakSummary } from '../../shared/api.ts';
import { formatUtcCountdown } from '../../shared/game/daily.ts';
import { MAX_TAKES, type BestScore, type LevelDefinition } from '../../shared/game/types.ts';
import { LEVELS } from '../../shared/levels/index.ts';
import {
  CameraCutout,
  HeroCutout,
  MedicineCutout,
  StarSticker,
  SweetheartCutout,
} from './PaperIcons.tsx';
import { StatsModal } from './StatsModal.tsx';

type PosterScreenProps = {
  readonly level: LevelDefinition;
  readonly dateKey: string;
  readonly isArchivePost: boolean;
  readonly creatorName: string;
  readonly streak: number;
  readonly stats: PlayerStreakSummary;
  readonly bestScore: BestScore | null;
  readonly takesUsed: number;
  readonly onLocalSceneChange?: (sceneNumber: number) => void;
  readonly onPlay: (event: MouseEvent<HTMLButtonElement>) => void;
};

export function PosterScreen({
  level,
  dateKey,
  isArchivePost,
  creatorName,
  streak,
  stats,
  bestScore,
  takesUsed,
  onLocalSceneChange,
  onPlay,
}: PosterScreenProps) {
  const [showStats, setShowStats] = useState(false);
  const bestStars = bestScore?.stars ?? 0;
  const countdown = formatUtcCountdown();

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#181412] flex items-center justify-center p-3 sm:p-4">
      <div className="relative w-full max-w-[390px] bg-[#FAF2E4] text-[#1C1917] rounded-2xl border-2 border-[#D8C6A8] shadow-[0_14px_34px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col">
        <div className="h-3.5 w-full clapper-stripes border-b-2 border-[#1C1917]" />

        <div className="relative px-4 sm:px-5 pt-3 pb-4 flex flex-col gap-2.5">
          {/* Scene & Date Header */}
          <div className="flex items-center justify-between gap-2 text-xs font-bold tracking-wider uppercase text-[#574C43]">
            <div className="flex items-center gap-1">
              {onLocalSceneChange ? (
                <button
                  type="button"
                  onClick={() =>
                    onLocalSceneChange(
                      level.sceneNumber <= 1
                        ? LEVELS.length
                        : level.sceneNumber - 1
                    )
                  }
                  aria-label="Previous scene"
                  className="min-h-[36px] min-w-[32px] px-1.5 rounded bg-[#E7D8BE] text-[#1C1917] font-black cursor-pointer"
                >
                  ◀
                </button>
              ) : null}
              <span className="inline-flex items-center gap-1.5 bg-[#1C1917] text-[#FAF2E4] px-2.5 py-1 rounded-md">
                SCENE #{String(level.sceneNumber).padStart(2, '0')}
              </span>
              {onLocalSceneChange ? (
                <button
                  type="button"
                  onClick={() =>
                    onLocalSceneChange(
                      level.sceneNumber >= LEVELS.length
                        ? 1
                        : level.sceneNumber + 1
                    )
                  }
                  aria-label="Next scene"
                  className="min-h-[36px] min-w-[32px] px-1.5 rounded bg-[#E7D8BE] text-[#1C1917] font-black cursor-pointer"
                >
                  ▶
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5">
              {isArchivePost ? (
                <span className="px-1.5 py-0.5 rounded bg-[#E7D8BE] text-[#443B34] text-[10px]">
                  ARCHIVE
                </span>
              ) : null}
              <span className="font-mono text-[#574C43]">{dateKey}</span>
              <button
                type="button"
                onClick={() => setShowStats(true)}
                aria-label="Director stats"
                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#F0E3CB] border border-[#D8C6A8] text-sm cursor-pointer flex items-center justify-center"
              >
                📊
              </button>
            </div>
          </div>

          {/* Poster Title */}
          <div className="text-center border-y-2 border-dashed border-[#CBB799] py-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A3412]">
              A Daily Miniature Romance
            </p>
            <h1 className="mt-0.5 text-2xl sm:text-[26px] font-black tracking-tight text-[#1C1917] leading-tight">
              One Take: Love in the ER
            </h1>
            <p className="mt-0.5 text-sm font-bold text-[#0F766E]">
              “{level.title}”
            </p>
          </div>

          {/* Miniature Cast & Props Showcase */}
          <div className="bg-[#F0E3CB] border border-[#D8C6A8] rounded-xl p-2 flex items-center justify-around">
            <div className="flex flex-col items-center gap-0.5">
              <HeroCutout className="w-8 h-8" />
              <span className="text-[11px] font-bold text-[#0F766E]">Hero</span>
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <MedicineCutout className="w-7 h-7" />
              <span className="text-[11px] font-bold text-[#B45309]">Meds</span>
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <SweetheartCutout className="w-8 h-8" />
              <span className="text-[11px] font-bold text-[#BE123C]">Beat 8</span>
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <CameraCutout className="w-8 h-8" />
              <span className="text-[11px] font-bold text-[#B45309]">3×3 Cam</span>
            </div>
          </div>

          {/* Credits, Streak & Rollover Row */}
          <div className="flex items-center justify-between text-xs font-semibold text-[#443B34] bg-[#F5EAD6] px-3 py-2 rounded-lg border border-[#E2D2B7]">
            <span className="truncate">
              Dir. <strong className="text-[#1C1917]">{creatorName}</strong>
            </span>
            <span className="inline-flex items-center gap-2 shrink-0 font-bold">
              <span className="text-[#9A3412]">🔥 {streak}d</span>
              <span className="text-[#574C43] font-mono text-[10px]">
                ⏳ {countdown}
              </span>
            </span>
          </div>

          {bestScore !== null ? (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#1C1917] text-[#FAF2E4] text-xs font-bold">
              <div className="flex items-center gap-1">
                {[1, 2, 3].map((s) => (
                  <StarSticker
                    key={s}
                    filled={s <= bestStars}
                    className="w-4 h-4"
                  />
                ))}
                <span className="ml-1">
                  Best: {bestStars}/3 ({bestScore.takesUsed} take
                  {bestScore.takesUsed === 1 ? '' : 's'})
                </span>
              </div>
              <span className="text-[#F59E0B]">
                {takesUsed}/{MAX_TAKES}
              </span>
            </div>
          ) : null}

          <button
            type="button"
            onClick={onPlay}
            className="min-h-[48px] w-full rounded-xl bg-[#BE123C] hover:bg-[#9F1239] active:scale-[0.99] text-[#FAF2E4] font-black text-base tracking-wide shadow-[0_4px_0_#7F1D1D] transition-all cursor-pointer flex items-center justify-center gap-2 motion-safe-animate"
          >
            <span aria-hidden="true">🎬</span>
            <span>{bestScore !== null ? 'OPEN SET' : 'ACTION — PLAY SCENE'}</span>
          </button>
        </div>
      </div>

      {showStats ? (
        <StatsModal
          username={creatorName}
          stats={stats}
          todayBest={bestScore}
          onClose={() => setShowStats(false)}
        />
      ) : null}
    </div>
  );
}
