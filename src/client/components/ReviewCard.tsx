import { useState } from 'react';
import type { PlayerStreakSummary } from '../../shared/api.ts';
import { formatUtcCountdown } from '../../shared/game/daily.ts';
import {
  MAX_TAKES,
  type BestScore,
  type LevelDefinition,
  type TakeResult,
} from '../../shared/game/types.ts';
import type { CommentOutcome } from '../hooks/useGameSession.ts';
import { buildSpoilerFreeShareText } from '../utils/shareText.ts';
import { StarSticker } from './PaperIcons.tsx';
import { StatsModal } from './StatsModal.tsx';

type ReviewCardProps = {
  readonly level: LevelDefinition;
  readonly dateKey: string;
  readonly isArchivePost: boolean;
  readonly username: string;
  readonly isLoggedIn: boolean;
  readonly result: TakeResult;
  readonly takesUsed: number;
  readonly bestScore: BestScore | null;
  readonly stats: PlayerStreakSummary;
  readonly hasCommented: boolean;
  readonly commenting: boolean;
  readonly onReplay: () => void;
  readonly onRetry: () => void;
  readonly onSubmitComment: (movieTitle: string) => Promise<CommentOutcome>;
  readonly onNotify: (msg: string, appearance?: 'success' | 'neutral') => void;
};

export function ReviewCard({
  level,
  dateKey,
  isArchivePost,
  username,
  isLoggedIn,
  result,
  takesUsed,
  bestScore,
  stats,
  hasCommented,
  commenting,
  onReplay,
  onRetry,
  onSubmitComment,
  onNotify,
}: ReviewCardProps) {
  const [copied, setCopied] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showCommentBox, setShowCommentBox] = useState(false);
  const [movieTitle, setMovieTitle] = useState('');

  const shareText = buildSpoilerFreeShareText(level, dateKey, result, takesUsed);
  const takesRemaining = Math.max(0, MAX_TAKES - takesUsed);
  const canRetry = takesRemaining > 0;
  const countdown = formatUtcCountdown();

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      onNotify('Copied spoiler-free dailies card!', 'success');
    } catch {
      onNotify('Clipboard unavailable — select text below to copy.');
    }
  };

  const handlePostComment = async () => {
    const outcome = await onSubmitComment(movieTitle);
    if (!outcome.ok) {
      onNotify(outcome.message);
      return;
    }
    setShowCommentBox(false);
    onNotify(
      outcome.placedAt === 'top-level'
        ? 'Movie title posted to Reddit comments!'
        : 'Score posted to pinned Director Slate thread!',
      'success'
    );
  };

  const headline = !result.survived
    ? `CUT! Hit gurney on Beat ${result.failBeat ?? '?'}`
    : result.stars === 3
      ? 'THAT’S A WRAP! 3-STAR ONE TAKE!'
      : result.stars === 2
        ? 'GOOD TAKE! ALMOST PERFECT'
        : result.stars === 1
          ? 'ROUGH CUT — KEEP ROLLING'
          : 'NO STARS — CHECK YOUR MARKS';

  return (
    <div className="w-full max-w-[390px] bg-[#FAF2E4] text-[#1C1917] rounded-2xl border-2 border-[#D8C6A8] shadow-[0_14px_34px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col">
      <div className="h-3 w-full clapper-stripes border-b-2 border-[#1C1917]" />

      <div className="p-3.5 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#574C43]">
          <span>
            S#{String(level.sceneNumber).padStart(2, '0')} · Take {takesUsed}/
            {MAX_TAKES}
          </span>
          <div className="flex items-center gap-1.5">
            {bestScore ? (
              <span className="px-2 py-0.5 rounded bg-[#1C1917] text-[#F59E0B]">
                Best: {bestScore.stars}★ ({bestScore.takesUsed}t)
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => setShowStats(true)}
              aria-label="Open director stats"
              className="min-h-[34px] min-w-[34px] rounded-lg bg-[#F0E3CB] border border-[#D8C6A8] text-sm cursor-pointer flex items-center justify-center"
            >
              📊
            </button>
          </div>
        </div>

        {/* Stars + Headline */}
        <div className="flex flex-col items-center gap-1">
          <div
            className="flex items-center gap-3"
            aria-label={`${result.stars} of 3 stars`}
          >
            {[1, 2, 3].map((s) => (
              <StarSticker
                key={s}
                filled={s <= result.stars}
                className="w-8 h-8"
              />
            ))}
          </div>
          <h2 className="text-[15px] font-black text-center text-[#1C1917] leading-tight">
            {headline}
          </h2>
        </div>

        {/* Streak & Next Scene Strip */}
        <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#F5EAD6] border border-[#E2D2B7] text-[11px] font-bold">
          <span className="text-[#9A3412]">
            🔥 {stats.streak}d streak
            {stats.bestStreak > stats.streak
              ? ` (Best ${stats.bestStreak}d)`
              : ''}
          </span>
          <span className="text-[#574C43] font-mono">
            {isArchivePost ? `Archive ${dateKey}` : `Next UTC: ${countdown}`}
          </span>
        </div>

        {/* 3 Star Breakdown Rows */}
        <div className="flex flex-col gap-1 text-xs">
          <div
            className={`flex items-center justify-between px-3 py-1.5 rounded-lg border ${
              result.breakdown.star1MedicineAndSurvived
                ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                : 'bg-[#FEF2F2] border-[#DC2626]/40 text-[#991B1B]'
            }`}
          >
            <span className="font-bold">🩺 Star 1 · Medicine & Survive</span>
            <span className="font-black">
              {result.breakdown.star1MedicineAndSurvived
                ? `Beat ${result.medicinePickedAtBeat} ✓`
                : !result.survived
                  ? `Cut B${result.failBeat} ✗`
                  : 'Missed ✗'}
            </span>
          </div>

          <div
            className={`flex items-center justify-between px-3 py-1.5 rounded-lg border ${
              result.breakdown.star2SweetheartAtBeat8Only
                ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                : 'bg-[#FEF2F2] border-[#DC2626]/40 text-[#991B1B]'
            }`}
          >
            <span className="font-bold">💘 Star 2 · Sweetheart on Beat 8</span>
            <span className="font-black">
              {result.breakdown.star2SweetheartAtBeat8Only
                ? 'On Mark ✓'
                : result.touchedSweetheartEarlyAtBeat !== null
                  ? `Early B${result.touchedSweetheartEarlyAtBeat} ✗`
                  : 'Missed ✗'}
            </span>
          </div>

          <div
            className={`flex items-center justify-between px-3 py-1.5 rounded-lg border ${
              result.breakdown.star3AllKeyShotsFramed
                ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                : 'bg-[#FEF2F2] border-[#DC2626]/40 text-[#991B1B]'
            }`}
          >
            <span className="font-bold">🎥 Star 3 · Key Shots Framed</span>
            <span className="font-black">
              {level.keyShotBeats
                .map((b) =>
                  result.survived && !result.missedKeyShotBeats.includes(b)
                    ? `B${b}✓`
                    : `B${b}✗`
                )
                .join(' ')}
            </span>
          </div>
        </div>

        {/* Spoiler-free Share Text Preview (hidden while comment composer is expanded to keep zero scroll on 640px phones) */}
        {!showCommentBox ? (
          <pre className="text-[11px] leading-snug font-mono bg-[#F0E3CB] text-[#1C1917] p-2 rounded-lg border border-[#D8C6A8] whitespace-pre-wrap select-text">
            {shareText}
          </pre>
        ) : (
          <div className="bg-[#F0E3CB] border border-[#D8C6A8] rounded-xl p-2.5 flex flex-col gap-2">
            <label className="text-[11px] font-bold text-[#1C1917] flex flex-col gap-1">
              <span>Pitch a Movie Title (optional)</span>
              <input
                type="text"
                maxLength={80}
                value={movieTitle}
                onChange={(e) => setMovieTitle(e.target.value)}
                placeholder="e.g. Two Hearts, One Gurney"
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#FAF2E4] border border-[#C8B392] text-sm font-semibold text-[#1C1917] placeholder:text-[#9A8B7A]"
              />
            </label>
            <p className="text-[10px] text-[#574C43] leading-snug">
              Posts to Reddit as <strong>{username}</strong> only when you tap
              below. Blank titles reply in the pinned slate thread.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowCommentBox(false)}
                disabled={commenting}
                className="min-h-[44px] rounded-lg bg-[#E7D8BE] text-[#1C1917] font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handlePostComment()}
                disabled={commenting || !isLoggedIn}
                className="min-h-[44px] rounded-lg bg-[#BE123C] hover:bg-[#9F1239] disabled:opacity-50 text-[#FAF2E4] font-black text-xs cursor-pointer"
              >
                {commenting
                  ? 'Posting...'
                  : !isLoggedIn
                    ? 'Sign in to Post'
                    : 'Post as Me'}
              </button>
            </div>
          </div>
        )}

        {/* Primary Action Buttons (>=44px touch targets) */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onReplay}
            className="min-h-[44px] rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF2E4] font-bold text-sm cursor-pointer transition-colors"
          >
            ▶ Replay Take
          </button>

          <button
            type="button"
            onClick={onRetry}
            disabled={!canRetry}
            className={`min-h-[44px] rounded-xl font-bold text-sm transition-colors ${
              canRetry
                ? 'bg-[#0F766E] hover:bg-[#0D5F58] text-[#FAF2E4] cursor-pointer'
                : 'bg-[#D6C7B2] text-[#78695E] cursor-not-allowed'
            }`}
          >
            {canRetry ? `↺ Retry (${takesRemaining} left)` : '0 Takes Left'}
          </button>
        </div>

        {/* Share + Separate Optional Reddit Comment Trigger */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleCopyShare()}
            className="min-h-[44px] rounded-xl bg-[#D97706] hover:bg-[#B45309] text-[#FAF2E4] font-black text-xs sm:text-sm shadow-[0_3px_0_#92400E] cursor-pointer transition-all"
          >
            {copied ? '✓ Copied Share' : '📋 Copy Share'}
          </button>

          <button
            type="button"
            disabled={hasCommented || showCommentBox}
            onClick={() => setShowCommentBox(true)}
            className={`min-h-[44px] rounded-xl font-black text-xs sm:text-sm transition-all ${
              hasCommented
                ? 'bg-[#ECFDF5] border border-[#059669] text-[#065F46] cursor-default'
                : 'bg-[#251E1A] hover:bg-[#3A2F2A] text-[#FAF2E4] cursor-pointer'
            }`}
          >
            {hasCommented ? '✓ Title Posted' : '💬 Movie Title'}
          </button>
        </div>
      </div>

      {showStats ? (
        <StatsModal
          username={username}
          stats={stats}
          todayBest={bestScore}
          onClose={() => setShowStats(false)}
        />
      ) : null}
    </div>
  );
}
