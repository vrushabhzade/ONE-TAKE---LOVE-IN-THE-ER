import type { PlayerStreakSummary } from '../../shared/api.ts';
import type { BestScore } from '../../shared/game/types.ts';

type StatsModalProps = {
  readonly username: string;
  readonly stats: PlayerStreakSummary;
  readonly todayBest: BestScore | null;
  readonly onClose: () => void;
};

export function StatsModal({
  username,
  stats,
  todayBest,
  onClose,
}: StatsModalProps) {
  const flairUnlocked = stats.streak >= 3 || stats.bestStreak >= 3;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Director Stats"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[360px] bg-[#FAF2E4] text-[#1C1917] rounded-2xl border-2 border-[#D8C6A8] shadow-2xl overflow-hidden">
        <div className="h-3 w-full clapper-stripes border-b-2 border-[#1C1917]" />
        <div className="p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#9A3412]">
                Director Reel
              </p>
              <h2 className="text-base font-black text-[#1C1917]">{username}</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close stats"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#1C1917] text-[#FAF2E4] font-black text-sm cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="bg-[#F0E3CB] border border-[#D8C6A8] rounded-xl p-2.5 text-center">
              <p className="text-xl font-black text-[#9A3412]">
                🔥 {stats.streak}d
              </p>
              <p className="text-[11px] font-bold text-[#574C43]">
                Current Streak
              </p>
            </div>
            <div className="bg-[#F0E3CB] border border-[#D8C6A8] rounded-xl p-2.5 text-center">
              <p className="text-xl font-black text-[#1C1917]">
                🏆 {stats.bestStreak}d
              </p>
              <p className="text-[11px] font-bold text-[#574C43]">
                Best Streak
              </p>
            </div>
            <div className="bg-[#F0E3CB] border border-[#D8C6A8] rounded-xl p-2.5 text-center">
              <p className="text-xl font-black text-[#0F766E]">
                🎬 {stats.totalSolved}
              </p>
              <p className="text-[11px] font-bold text-[#574C43]">
                Scenes Wrapped
              </p>
            </div>
            <div className="bg-[#F0E3CB] border border-[#D8C6A8] rounded-xl p-2.5 text-center">
              <p className="text-xl font-black text-[#D97706]">
                ★ {stats.totalThreeStars}
              </p>
              <p className="text-[11px] font-bold text-[#574C43]">
                3-Star Cuts
              </p>
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-[#1C1917] text-[#FAF2E4] text-xs flex items-center justify-between">
            <span className="font-bold">Director Flair (3d+ streak)</span>
            <span
              className={`font-black ${
                flairUnlocked ? 'text-[#F59E0B]' : 'text-[#A89885]'
              }`}
            >
              {flairUnlocked ? '🎬 Unlocked' : `${stats.streak}/3 days`}
            </span>
          </div>

          {todayBest ? (
            <p className="text-[11px] text-center font-bold text-[#574C43]">
              Current Scene Best: {todayBest.stars}★ in {todayBest.takesUsed}{' '}
              take{todayBest.takesUsed === 1 ? '' : 's'}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
