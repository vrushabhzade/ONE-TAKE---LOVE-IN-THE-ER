import { useCallback, useEffect, useState } from 'react';
import { getUtcDateKey } from '../../shared/game/daily.ts';
import { isBetterBestScore, simulateTake } from '../../shared/game/engine.ts';
import {
  MAX_TAKES,
  type BestScore,
  type LevelDefinition,
  type TakeResult,
  type TakeSubmission,
} from '../../shared/game/types.ts';
import {
  type GameStateResponse,
  type PlayerSceneState,
  type PlayerStreakSummary,
  type SubmitCommentResponse,
  type SubmitTakeResponse,
} from '../../shared/api.ts';
import { getLevelBySceneNumber, LEVELS } from '../../shared/levels/index.ts';
import { getSafeClientContext, isDevvitRuntime } from '../utils/devvitBridge.ts';

type SessionState = {
  readonly loading: boolean;
  readonly submitting: boolean;
  readonly commenting: boolean;
  readonly serverBacked: boolean;
  readonly isLoggedIn: boolean;
  readonly username: string;
  readonly level: LevelDefinition;
  readonly dateKey: string;
  readonly todayDateKey: string;
  readonly isArchivePost: boolean;
  readonly streak: number;
  readonly stats: PlayerStreakSummary;
  readonly progress: PlayerSceneState;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isGameStateResponse(value: unknown): value is GameStateResponse {
  return isRecord(value) && value['type'] === 'state';
}

function isSubmitTakeResponse(value: unknown): value is SubmitTakeResponse {
  return isRecord(value) && value['type'] === 'take-result';
}

function isSubmitCommentResponse(value: unknown): value is SubmitCommentResponse {
  return isRecord(value) && value['type'] === 'comment-posted';
}

export type SubmitOutcome =
  | { readonly ok: true; readonly result: TakeResult }
  | { readonly ok: false; readonly message: string };

export type CommentOutcome =
  | {
      readonly ok: true;
      readonly placedAt: 'top-level' | 'pinned-thread';
      readonly text: string;
    }
  | { readonly ok: false; readonly message: string };

export function useGameSession() {
  const ctx = getSafeClientContext();
  const fallbackLevel =
    (ctx.sceneNumber !== null
      ? getLevelBySceneNumber(ctx.sceneNumber)
      : undefined) ?? LEVELS[0];

  if (!fallbackLevel) {
    throw new Error('At least one scene level must exist');
  }

  const todayDateKey = getUtcDateKey();
  const fallbackDate = ctx.dateKey ?? todayDateKey;
  const fallbackUsername = ctx.username ? `u/${ctx.username}` : 'Guest Director';

  const [state, setState] = useState<SessionState>({
    loading: isDevvitRuntime(),
    submitting: false,
    commenting: false,
    serverBacked: false,
    isLoggedIn: Boolean(ctx.username),
    username: fallbackUsername,
    level: fallbackLevel,
    dateKey: fallbackDate,
    todayDateKey,
    isArchivePost: fallbackDate !== todayDateKey,
    streak: 0,
    stats: {
      streak: 0,
      bestStreak: 0,
      totalSolved: 0,
      totalThreeStars: 0,
    },
    progress: {
      sceneNumber: fallbackLevel.sceneNumber,
      dateKey: fallbackDate,
      takesUsed: 0,
      bestScore: null,
      lastResult: null,
      lastMoves: null,
      completedAt: null,
      hasCommented: false,
    },
  });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!isDevvitRuntime()) {
        return;
      }
      try {
        const res = await fetch('/api/state');
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data: unknown = await res.json();
        if (!isGameStateResponse(data) || cancelled) return;

        setState((prev) => ({
          ...prev,
          loading: false,
          serverBacked: true,
          isLoggedIn: data.isLoggedIn,
          username:
            data.username === 'Guest Director'
              ? 'Guest Director'
              : `u/${data.username.replace(/^u\//, '')}`,
          level: data.level,
          dateKey: data.dateKey,
          todayDateKey: data.todayDateKey,
          isArchivePost: data.isArchivePost,
          streak: data.streak,
          stats: data.stats,
          progress: data.progress,
        }));
      } catch (err) {
        console.warn('Falling back to local session state:', err);
        if (!cancelled) {
          setState((prev) => ({ ...prev, loading: false }));
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectLocalScene = useCallback((sceneNumber: number) => {
    if (isDevvitRuntime()) return;
    const target = getLevelBySceneNumber(sceneNumber);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      level: target,
      progress: {
        sceneNumber: target.sceneNumber,
        dateKey: prev.dateKey,
        takesUsed: 0,
        bestScore: null,
        lastResult: null,
        lastMoves: null,
        completedAt: null,
        hasCommented: false,
      },
    }));
  }, []);

  const submitTake = useCallback(
    async (submission: TakeSubmission): Promise<SubmitOutcome> => {
      if (state.progress.takesUsed >= MAX_TAKES) {
        return {
          ok: false,
          message: `All ${MAX_TAKES} takes used for this scene!`,
        };
      }

      if (state.serverBacked || isDevvitRuntime()) {
        setState((prev) => ({ ...prev, submitting: true }));
        try {
          const res = await fetch('/api/take', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(submission),
          });
          const payload: unknown = await res.json();
          if (!res.ok) {
            const msg =
              isRecord(payload) && typeof payload['message'] === 'string'
                ? payload['message']
                : `Server rejected take (${res.status})`;
            setState((prev) => ({ ...prev, submitting: false }));
            return { ok: false, message: msg };
          }

          if (!isSubmitTakeResponse(payload)) {
            setState((prev) => ({ ...prev, submitting: false }));
            return { ok: false, message: 'Unexpected server response' };
          }

          setState((prev) => ({
            ...prev,
            submitting: false,
            serverBacked: true,
            progress: payload.progress,
            streak: payload.streak,
            stats: payload.stats,
          }));
          return { ok: true, result: payload.result };
        } catch (err) {
          setState((prev) => ({ ...prev, submitting: false }));
          const msg =
            err instanceof Error ? err.message : 'Network error submitting take';
          return { ok: false, message: msg };
        }
      }

      const result = simulateTake(state.level, submission);
      if (!result.valid) {
        return {
          ok: false,
          message: result.validationError ?? 'Invalid path.',
        };
      }

      setState((prev) => {
        const nextTakes = prev.progress.takesUsed + 1;
        const candidate: BestScore = {
          stars: result.stars,
          takesUsed: nextTakes,
        };
        const nextBest = isBetterBestScore(candidate, prev.progress.bestScore)
          ? candidate
          : prev.progress.bestScore;
        const nextStreak =
          result.stars > 0 && !prev.isArchivePost
            ? Math.max(1, prev.streak)
            : prev.streak;
        const firstSolve =
          result.stars > 0 &&
          (prev.progress.bestScore === null ||
            prev.progress.bestScore.stars === 0);
        const firstThree =
          result.stars === 3 && prev.progress.bestScore?.stars !== 3;
        return {
          ...prev,
          streak: nextStreak,
          stats: {
            streak: nextStreak,
            bestStreak: Math.max(prev.stats.bestStreak, nextStreak),
            totalSolved: prev.stats.totalSolved + (firstSolve ? 1 : 0),
            totalThreeStars: prev.stats.totalThreeStars + (firstThree ? 1 : 0),
          },
          progress: {
            ...prev.progress,
            takesUsed: nextTakes,
            bestScore: nextBest,
            lastResult: result,
            lastMoves: submission,
            completedAt: new Date().toISOString(),
          },
        };
      });

      return { ok: true, result };
    },
    [state.level, state.progress.takesUsed, state.serverBacked]
  );

  const submitComment = useCallback(
    async (movieTitle: string): Promise<CommentOutcome> => {
      if (!state.serverBacked && !isDevvitRuntime()) {
        setState((prev) => ({
          ...prev,
          progress: { ...prev.progress, hasCommented: true },
        }));
        return {
          ok: true,
          placedAt: movieTitle.trim().length > 0 ? 'top-level' : 'pinned-thread',
          text: movieTitle.trim() || 'Local preview score comment',
        };
      }

      setState((prev) => ({ ...prev, commenting: true }));
      try {
        const res = await fetch('/api/comment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ movieTitle }),
        });
        const payload: unknown = await res.json();
        if (!res.ok) {
          const msg =
            isRecord(payload) && typeof payload['message'] === 'string'
              ? payload['message']
              : `Could not post comment (${res.status})`;
          setState((prev) => ({ ...prev, commenting: false }));
          return { ok: false, message: msg };
        }

        if (!isSubmitCommentResponse(payload)) {
          setState((prev) => ({ ...prev, commenting: false }));
          return { ok: false, message: 'Unexpected comment response' };
        }

        setState((prev) => ({
          ...prev,
          commenting: false,
          progress: { ...prev.progress, hasCommented: true },
        }));
        return {
          ok: true,
          placedAt: payload.placedAt,
          text: payload.text,
        };
      } catch (err) {
        setState((prev) => ({ ...prev, commenting: false }));
        const msg =
          err instanceof Error ? err.message : 'Network error posting comment';
        return { ok: false, message: msg };
      }
    },
    [state.serverBacked]
  );

  return {
    ...state,
    submitTake,
    submitComment,
    selectLocalScene,
  };
}
