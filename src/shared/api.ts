import { isMoveDir } from './game/engine.ts';
import type {
  BestScore,
  LevelDefinition,
  MoveDir,
  TakeResult,
  TakeSubmission,
} from './game/types.ts';

export type PlayerSceneState = {
  readonly sceneNumber: number;
  readonly dateKey: string;
  readonly takesUsed: number;
  readonly bestScore: BestScore | null;
  readonly lastResult: TakeResult | null;
  readonly lastMoves: TakeSubmission | null;
  readonly completedAt: string | null;
  readonly hasCommented?: boolean;
};

export type PlayerStreakSummary = {
  readonly streak: number;
  readonly bestStreak: number;
  readonly totalSolved: number;
  readonly totalThreeStars: number;
};

export type GameStateResponse = {
  readonly type: 'state';
  readonly postId: string;
  readonly username: string;
  readonly isLoggedIn: boolean;
  readonly level: LevelDefinition;
  readonly dateKey: string;
  readonly todayDateKey: string;
  readonly isArchivePost: boolean;
  readonly streak: number;
  readonly stats: PlayerStreakSummary;
  readonly progress: PlayerSceneState;
};

export type SubmitTakeRequest = {
  readonly heroMoves: readonly MoveDir[];
  readonly cameraMoves: readonly MoveDir[];
};

export type SubmitTakeResponse = {
  readonly type: 'take-result';
  readonly result: TakeResult;
  readonly progress: PlayerSceneState;
  readonly streak: number;
  readonly stats: PlayerStreakSummary;
  readonly savedToRedis: boolean;
};

export type SubmitCommentRequest = {
  readonly movieTitle: string;
};

export type SubmitCommentResponse = {
  readonly type: 'comment-posted';
  readonly commentId: string;
  readonly placedAt: 'top-level' | 'pinned-thread';
  readonly text: string;
};

export type ApiErrorResponse = {
  readonly status: 'error';
  readonly message: string;
};

function isMoveArray(value: unknown): value is MoveDir[] {
  return Array.isArray(value) && value.every((item) => isMoveDir(item));
}

export function parseSubmitTakeRequest(raw: unknown): SubmitTakeRequest | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const heroMoves = Reflect.get(raw, 'heroMoves');
  const cameraMoves = Reflect.get(raw, 'cameraMoves');
  if (!isMoveArray(heroMoves) || !isMoveArray(cameraMoves)) {
    return null;
  }
  return { heroMoves, cameraMoves };
}

export function parseSubmitCommentRequest(
  raw: unknown
): SubmitCommentRequest | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const movieTitle = Reflect.get(raw, 'movieTitle');
  if (typeof movieTitle !== 'string') return null;
  return { movieTitle };
}
