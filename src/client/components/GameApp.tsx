import { useEffect, useMemo, useState } from 'react';
import {
  coordsToMoves,
  directionBetween,
  getWallSet,
  inBounds,
  movesToCoords,
} from '../../shared/game/engine.ts';
import {
  MAX_BEATS,
  MAX_TAKES,
  type Coord,
  type LevelDefinition,
  type MoveDir,
  type TakeResult,
  type TakeSubmission,
} from '../../shared/game/types.ts';
import type { PlayerSceneState, PlayerStreakSummary } from '../../shared/api.ts';
import type {
  CommentOutcome,
  SubmitOutcome,
} from '../hooks/useGameSession.ts';
import { notifyToast } from '../utils/devvitBridge.ts';
import { PosterScreen } from './PosterScreen.tsx';
import { ReviewCard } from './ReviewCard.tsx';
import { StageGrid, type ActiveActor } from './StageGrid.tsx';

type GameAppProps = {
  readonly level: LevelDefinition;
  readonly dateKey: string;
  readonly isArchivePost: boolean;
  readonly creatorName: string;
  readonly isLoggedIn: boolean;
  readonly streak: number;
  readonly stats: PlayerStreakSummary;
  readonly progress: PlayerSceneState;
  readonly submitting: boolean;
  readonly commenting: boolean;
  readonly onSubmitTake: (submission: TakeSubmission) => Promise<SubmitOutcome>;
  readonly onSubmitComment: (movieTitle: string) => Promise<CommentOutcome>;
  readonly onLocalSceneChange?: (sceneNumber: number) => void;
  readonly initialScreen?: 'poster' | 'set';
};

type ScreenState = 'poster' | 'set' | 'review';

const FIRST_PLAY_STORAGE_KEY = 'one_take_er_seen_hints_v1';

function readPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function readSeenHints(): boolean {
  try {
    return window.localStorage.getItem(FIRST_PLAY_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeenHints(): void {
  try {
    window.localStorage.setItem(FIRST_PLAY_STORAGE_KEY, '1');
  } catch {
    // Ignore storage restriction inside sandboxed iframes
  }
}

export function GameApp({
  level,
  dateKey,
  isArchivePost,
  creatorName,
  isLoggedIn,
  streak,
  stats,
  progress,
  submitting,
  commenting,
  onSubmitTake,
  onSubmitComment,
  onLocalSceneChange,
  initialScreen = 'set',
}: GameAppProps) {
  const [screen, setScreen] = useState<ScreenState>(initialScreen);
  const [activeActor, setActiveActor] = useState<ActiveActor>('hero');
  const [heroMoves, setHeroMoves] = useState<MoveDir[]>(() =>
    progress.lastMoves ? [...progress.lastMoves.heroMoves] : []
  );
  const [cameraMoves, setCameraMoves] = useState<MoveDir[]>(() =>
    progress.lastMoves ? [...progress.lastMoves.cameraMoves] : []
  );
  const [previewBeat, setPreviewBeat] = useState<number | null>(null);
  const [activeResult, setActiveResult] = useState<TakeResult | null>(
    progress.lastResult
  );

  const [isReplaying, setIsReplaying] = useState<boolean>(false);
  const [replayIndex, setReplayIndex] = useState<number>(0);
  const [showQuickLegend, setShowQuickLegend] = useState<boolean>(false);
  const [hintDismissed, setHintDismissed] = useState<boolean>(() =>
    readSeenHints()
  );
  const [inlineToast, setInlineToast] = useState<string | null>(null);

  const wallSet = useMemo(() => getWallSet(level), [level]);

  const heroCoords = useMemo(
    () => movesToCoords(level.heroStart, heroMoves),
    [level.heroStart, heroMoves]
  );
  const cameraCoords = useMemo(
    () => movesToCoords(level.cameraStart, cameraMoves),
    [level.cameraStart, cameraMoves]
  );

  const pushToast = (
    msg: string,
    appearance: 'success' | 'neutral' = 'neutral'
  ) => {
    notifyToast(msg, appearance, (localMsg) => {
      setInlineToast(localMsg);
    });
  };

  useEffect(() => {
    if (!inlineToast) return;
    const timer = window.setTimeout(() => setInlineToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [inlineToast]);

  // Step-by-step replay timer
  useEffect(() => {
    if (!isReplaying || !activeResult) return;

    const maxIdx = Math.max(0, activeResult.trace.length - 1);
    const reduced = readPrefersReducedMotion();
    const beatMs = reduced ? 140 : 420;
    const endPauseMs = reduced ? 220 : 650;

    if (replayIndex < maxIdx) {
      const timer = window.setTimeout(() => {
        setReplayIndex((idx) => idx + 1);
      }, beatMs);
      return () => window.clearTimeout(timer);
    }

    const doneTimer = window.setTimeout(() => {
      setIsReplaying(false);
      setScreen('review');
    }, endPauseMs);
    return () => window.clearTimeout(doneTimer);
  }, [isReplaying, replayIndex, activeResult]);

  const handleCellTap = (coord: Coord) => {
    if (isReplaying || submitting) return;
    if (previewBeat !== null) {
      setPreviewBeat(null);
    }

    if (wallSet.has(`${coord.x},${coord.y}`)) {
      pushToast('Walls block both Hero and Camera.');
      return;
    }
    if (!inBounds(coord)) return;

    const currentMoves = activeActor === 'hero' ? heroMoves : cameraMoves;
    const currentCoords = activeActor === 'hero' ? heroCoords : cameraCoords;

    if (currentMoves.length >= MAX_BEATS) {
      pushToast(
        `${activeActor === 'hero' ? 'Hero' : 'Camera'} path is full (8/8). Undo or switch actor.`
      );
      return;
    }

    const tip = currentCoords[currentCoords.length - 1];
    if (!tip) return;

    const dir = directionBetween(tip, coord);
    if (!dir) {
      pushToast(
        'Tap an adjacent square to move, or tap current square to wait.'
      );
      return;
    }

    if (activeActor === 'hero') {
      const nextMoves = [...heroMoves, dir];
      setHeroMoves(nextMoves);
      void coordsToMoves(
        level.heroStart,
        movesToCoords(level.heroStart, nextMoves).slice(1)
      );
    } else {
      setCameraMoves([...cameraMoves, dir]);
    }
  };

  const handleUndo = () => {
    if (isReplaying || submitting) return;
    setPreviewBeat(null);
    if (activeActor === 'hero') {
      if (heroMoves.length === 0) return;
      setHeroMoves(heroMoves.slice(0, -1));
    } else {
      if (cameraMoves.length === 0) return;
      setCameraMoves(cameraMoves.slice(0, -1));
    }
  };

  const handleClear = () => {
    if (isReplaying || submitting) return;
    setPreviewBeat(null);
    if (activeActor === 'hero') {
      setHeroMoves([]);
    } else {
      setCameraMoves([]);
    }
  };

  const handleAction = async () => {
    if (isReplaying || submitting) return;
    if (progress.takesUsed >= MAX_TAKES) {
      pushToast('All 5 takes used for this scene!');
      return;
    }
    if (heroMoves.length !== MAX_BEATS || cameraMoves.length !== MAX_BEATS) {
      pushToast(
        `Plot all 8 beats for Hero (${heroMoves.length}/8) and Camera (${cameraMoves.length}/8).`
      );
      return;
    }

    setPreviewBeat(null);
    const outcome = await onSubmitTake({ heroMoves, cameraMoves });
    if (!outcome.ok) {
      pushToast(outcome.message);
      return;
    }

    if (!hintDismissed) {
      markSeenHints();
      setHintDismissed(true);
    }

    setActiveResult(outcome.result);
    setReplayIndex(0);
    setIsReplaying(true);
  };

  const handleReplayFromReview = () => {
    if (!activeResult) return;
    setScreen('set');
    setReplayIndex(0);
    setIsReplaying(true);
  };

  const handleRetryFromReview = () => {
    setScreen('set');
  };

  const currentReplayStep =
    isReplaying && activeResult
      ? (activeResult.trace[replayIndex] ?? null)
      : null;

  const contextualHint = (() => {
    if (submitting) {
      return 'Evaluating take on studio server...';
    }
    if (isReplaying && currentReplayStep) {
      if (currentReplayStep.failedHere) {
        return `CUT! Hero collided with a rolling bed on Beat ${currentReplayStep.beat}.`;
      }
      if (currentReplayStep.isKeyShot) {
        return currentReplayStep.keyShotSuccess
          ? `Key Shot Beat ${currentReplayStep.beat}: In frame! ✓`
          : `Key Shot Beat ${currentReplayStep.beat}: Out of frame! ✗`;
      }
      return `Rolling Take #${progress.takesUsed}... Beat ${currentReplayStep.beat}/${MAX_BEATS}`;
    }

    if (previewBeat !== null) {
      return `Previewing Beat ${previewBeat}: rolling beds shown at Beat ${previewBeat}. Tap a square to resume.`;
    }

    if (hintDismissed) return null;

    if (heroMoves.length === 0) {
      return 'Tap a lit square next to Hero to move, or tap Hero to WAIT.';
    }
    if (heroMoves.length < MAX_BEATS) {
      return `Hero Beat ${heroMoves.length}/8 — grab Meds, avoid beds, hit Sweetheart on Beat 8.`;
    }
    if (cameraMoves.length < MAX_BEATS) {
      return 'Hero ready! Switch to Camera & frame Hero on ★ Key-Shot beats.';
    }
    return 'Both paths 8/8! Press ACTION! to roll the camera.';
  })();

  if (screen === 'poster') {
    return (
      <PosterScreen
        level={level}
        dateKey={dateKey}
        isArchivePost={isArchivePost}
        creatorName={creatorName}
        streak={streak}
        stats={stats}
        bestScore={progress.bestScore}
        takesUsed={progress.takesUsed}
        {...(onLocalSceneChange ? { onLocalSceneChange } : {})}
        onPlay={() => setScreen('set')}
      />
    );
  }

  const reviewResult = activeResult ?? progress.lastResult;
  if (screen === 'review' && reviewResult) {
    return (
      <div className="h-dvh w-full overflow-hidden bg-[#181412] flex flex-col items-center justify-center p-3">
        <ReviewCard
          level={level}
          dateKey={dateKey}
          isArchivePost={isArchivePost}
          username={creatorName}
          isLoggedIn={isLoggedIn}
          result={reviewResult}
          takesUsed={progress.takesUsed}
          bestScore={progress.bestScore}
          stats={stats}
          hasCommented={progress.hasCommented === true}
          commenting={commenting}
          onReplay={handleReplayFromReview}
          onRetry={handleRetryFromReview}
          onSubmitComment={onSubmitComment}
          onNotify={pushToast}
        />
        {inlineToast ? (
          <div className="fixed bottom-3 left-1/2 -translate-x-1/2 bg-[#1C1917] text-[#FAF2E4] border border-[#F59E0B] text-xs font-bold px-3 py-2 rounded-lg shadow-lg z-50">
            {inlineToast}
          </div>
        ) : null}
      </div>
    );
  }

  const readyToRoll =
    !isReplaying &&
    !submitting &&
    heroMoves.length === MAX_BEATS &&
    cameraMoves.length === MAX_BEATS &&
    progress.takesUsed < MAX_TAKES;

  const activeMoveCount =
    activeActor === 'hero' ? heroMoves.length : cameraMoves.length;

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#181412] flex flex-col items-center justify-between px-2.5 py-2">
      {/* Top Clapperboard Header */}
      <header className="w-full max-w-[400px] bg-[#251E1A] rounded-xl border border-[#3E322B] overflow-hidden shrink-0">
        <div className="h-2 w-full clapper-stripes" />
        <div className="flex items-center justify-between px-2.5 py-1.5 gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScreen('poster')}
              disabled={isReplaying || submitting}
              className="min-h-[36px] px-2 rounded-md bg-[#1C1917] text-[#FAF2E4] text-[11px] font-black tracking-wider border border-[#443B34] hover:border-[#F59E0B] cursor-pointer shrink-0"
              title="Back to Poster"
            >
              S#{String(level.sceneNumber).padStart(2, '0')}
            </button>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-black text-[#FAF2E4] truncate">
                {level.title}
              </h1>
              <p className="text-[10px] text-[#CBB799] truncate">
                Takes {progress.takesUsed}/{MAX_TAKES}
                {progress.bestScore
                  ? ` · Best ${progress.bestScore.stars}★`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {reviewResult && !isReplaying ? (
              <button
                type="button"
                onClick={() => setScreen('review')}
                className="min-h-[44px] px-2.5 rounded-lg bg-[#1C1917] text-[#FAF2E4] border border-[#443B34] hover:border-[#F59E0B] font-bold text-[11px] cursor-pointer"
              >
                Dailies
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setShowQuickLegend((v) => !v)}
              aria-label="Toggle set legend"
              className="min-h-[44px] min-w-[44px] rounded-lg bg-[#1C1917] text-[#F59E0B] border border-[#443B34] font-black text-sm flex items-center justify-center cursor-pointer shrink-0"
            >
              {showQuickLegend ? '✕' : '?'}
            </button>
          </div>
        </div>

        {showQuickLegend ? (
          <div className="px-2.5 pb-2 pt-1 border-t border-[#3E322B] text-[10px] text-[#FAF2E4] flex flex-wrap gap-x-3 gap-y-1 bg-[#1C1917]">
            <span>🩺 Grab Meds</span>
            <span>💘 End on Beat 8 only</span>
            <span>🎥 Frame Hero on ★ beats</span>
            <span>🛏️ Avoid beds (Cam glides over)</span>
          </div>
        ) : null}
      </header>

      {/* Beat Counter & Bed Preview Bar (0..8) */}
      <div className="w-full max-w-[400px] flex items-center justify-between gap-1 shrink-0">
        {Array.from({ length: MAX_BEATS + 1 }, (_, b) => {
          const isKeyShot = level.keyShotBeats.includes(b);
          const isReplayBeat = isReplaying && replayIndex === b;
          const isPreview = !isReplaying && previewBeat === b;
          const hasHero = b <= heroMoves.length;
          const hasCam = b <= cameraMoves.length;

          return (
            <button
              key={b}
              type="button"
              disabled={isReplaying || submitting}
              onClick={() =>
                setPreviewBeat((prev) => (prev === b ? null : b))
              }
              aria-label={`Beat ${b}${isKeyShot ? ' key shot' : ''}${
                isPreview ? ' previewing' : ''
              }`}
              className={`relative flex-1 min-h-[38px] rounded-lg border text-[11px] font-black flex flex-col items-center justify-center transition-colors cursor-pointer ${
                isReplayBeat
                  ? 'bg-[#BE123C] border-[#FAF2E4] text-[#FAF2E4]'
                  : isPreview
                    ? 'bg-[#F59E0B] border-[#FAF2E4] text-[#1C1917]'
                    : isKeyShot
                      ? 'bg-[#2D231C] border-[#D97706] text-[#FDE68A]'
                      : 'bg-[#251E1A] border-[#3E322B] text-[#CBB799]'
              }`}
            >
              <span>{b}</span>
              <span className="flex items-center gap-0.5 mt-0.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    hasHero ? 'bg-[#14B8A6]' : 'bg-[#574C43]'
                  }`}
                />
                <span
                  className={`w-1.5 h-1.5 rounded-xs ${
                    hasCam ? 'bg-[#F59E0B]' : 'bg-[#574C43]'
                  }`}
                />
              </span>
              {isKeyShot ? (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 right-0.5 text-[9px] text-[#F59E0B] drop-shadow"
                >
                  ★
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* 6x6 Miniature Set Stage */}
      <StageGrid
        level={level}
        activeActor={activeActor}
        heroCoords={heroCoords}
        cameraCoords={cameraCoords}
        isReplaying={isReplaying}
        replayStep={currentReplayStep}
        previewBeat={previewBeat}
        onCellTap={handleCellTap}
      />

      {/* Contextual Single-Line Cue */}
      <div className="w-full max-w-[400px] min-h-[28px] flex items-center justify-center shrink-0">
        {contextualHint ? (
          <div className="w-full px-2.5 py-1 rounded-lg bg-[#251E1A] border border-[#3E322B] text-[11px] font-semibold text-[#FDE68A] text-center flex items-center justify-between gap-2">
            <span className="truncate flex-1">{contextualHint}</span>
            {!hintDismissed && !isReplaying && previewBeat === null ? (
              <button
                type="button"
                onClick={() => {
                  markSeenHints();
                  setHintDismissed(true);
                }}
                className="text-[10px] text-[#CBB799] underline shrink-0 cursor-pointer"
              >
                Got it
              </button>
            ) : null}
          </div>
        ) : (
          <p className="text-[11px] text-[#A89885] text-center">
            Tap any Beat 0–8 above to preview rolling bed positions.
          </p>
        )}
      </div>

      {/* Bottom Director Controls (all >=44px) */}
      <div className="w-full max-w-[400px] flex flex-col gap-1.5 shrink-0">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isReplaying || submitting}
            onClick={() => setActiveActor('hero')}
            className={`min-h-[44px] rounded-xl font-black text-xs sm:text-sm border-2 flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeActor === 'hero'
                ? 'bg-[#0F766E] border-[#FAF2E4] text-[#FAF2E4] shadow-[0_2px_0_#064E3B]'
                : 'bg-[#251E1A] border-[#3E322B] text-[#CBB799]'
            }`}
          >
            <span aria-hidden="true">●</span>
            <span>HERO ({heroMoves.length}/8)</span>
          </button>

          <button
            type="button"
            disabled={isReplaying || submitting}
            onClick={() => setActiveActor('camera')}
            className={`min-h-[44px] rounded-xl font-black text-xs sm:text-sm border-2 flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeActor === 'camera'
                ? 'bg-[#D97706] border-[#FAF2E4] text-[#FAF2E4] shadow-[0_2px_0_#78350F]'
                : 'bg-[#251E1A] border-[#3E322B] text-[#CBB799]'
            }`}
          >
            <span aria-hidden="true">■</span>
            <span>CAMERA ({cameraMoves.length}/8)</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={isReplaying || submitting || activeMoveCount === 0}
            className="min-h-[46px] rounded-xl bg-[#251E1A] border border-[#443B34] text-[#FAF2E4] disabled:opacity-40 font-bold text-xs sm:text-sm cursor-pointer disabled:cursor-not-allowed"
          >
            ↶ Undo
          </button>

          <button
            type="button"
            onClick={handleClear}
            disabled={isReplaying || submitting || activeMoveCount === 0}
            className="min-h-[46px] rounded-xl bg-[#251E1A] border border-[#443B34] text-[#FAF2E4] disabled:opacity-40 font-bold text-xs sm:text-sm cursor-pointer disabled:cursor-not-allowed"
          >
            ✕ Clear
          </button>

          <button
            type="button"
            onClick={() => void handleAction()}
            disabled={!readyToRoll}
            className={`col-span-2 min-h-[46px] rounded-xl font-black text-sm tracking-wide transition-all flex items-center justify-center gap-1.5 ${
              isReplaying || submitting
                ? 'bg-[#BE123C] text-[#FAF2E4] opacity-90'
                : readyToRoll
                  ? 'bg-[#BE123C] hover:bg-[#9F1239] text-[#FAF2E4] shadow-[0_3px_0_#7F1D1D] cursor-pointer active:translate-y-0.5'
                  : 'bg-[#3A2F2A] text-[#9A8B7A] cursor-not-allowed'
            }`}
          >
            <span>🎬</span>
            <span>
              {submitting
                ? 'SAVING...'
                : isReplaying
                  ? `ROLLING (${replayIndex}/${MAX_BEATS})`
                  : progress.takesUsed >= MAX_TAKES
                    ? 'OUT OF TAKES'
                    : 'ACTION!'}
            </span>
          </button>
        </div>
      </div>

      {inlineToast ? (
        <div
          role="status"
          className="fixed top-14 left-1/2 -translate-x-1/2 bg-[#1C1917] text-[#FAF2E4] border border-[#F59E0B] text-xs font-bold px-3.5 py-2 rounded-xl shadow-xl z-50 max-w-[90vw] text-center"
        >
          {inlineToast}
        </div>
      ) : null}
    </div>
  );
}
