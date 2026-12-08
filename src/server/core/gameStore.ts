import {
  getPreviousUtcDateKey,
  getSceneIndexForDateKey,
  getUtcDateKey,
} from '../../shared/game/daily.ts';
import { isBetterBestScore, simulateTake } from '../../shared/game/engine.ts';
import {
  MAX_TAKES,
  type BestScore,
  type LevelDefinition,
  type TakeResult,
  type TakeSubmission,
} from '../../shared/game/types.ts';
import {
  parseSubmitTakeRequest,
  type PlayerSceneState,
  type PlayerStreakSummary,
} from '../../shared/api.ts';
import { LEVELS } from '../../shared/levels/index.ts';

export type SetOptionsLike = {
  nx?: boolean;
  xx?: boolean;
  expiration?: Date;
};

export type TxLike = {
  multi: () => Promise<void>;
  set: (key: string, value: string) => Promise<unknown>;
  exec: () => Promise<unknown[] | null>;
  unwatch: () => Promise<unknown>;
};

export type RedisStore = {
  get: (key: string) => Promise<string | undefined>;
  set: (
    key: string,
    value: string,
    options?: SetOptionsLike
  ) => Promise<string>;
  del?: (...keys: string[]) => Promise<unknown>;
  watch: (...keys: string[]) => Promise<TxLike>;
};

export type PostSceneMeta = {
  readonly sceneNumber: number;
  readonly dateKey: string;
  readonly promptCommentId?: string;
};

export type DailyPostRecord = {
  readonly postId: string;
  readonly sceneNumber: number;
  readonly dateKey: string;
  readonly createdAt: string;
};

export type UserStats = {
  readonly streak: number;
  readonly bestStreak: number;
  readonly totalSolved: number;
  readonly totalThreeStars: number;
  readonly lastSolvedDateKey: string | null;
};

export type RecordTakeOutcome =
  | {
      readonly ok: true;
      readonly result: TakeResult;
      readonly progress: PlayerSceneState;
      readonly streak: number;
      readonly stats: PlayerStreakSummary;
      readonly savedToRedis: boolean;
    }
  | {
      readonly ok: false;
      readonly status: 400 | 409 | 500;
      readonly message: string;
    };

export type EnsureDailyPostOutcome =
  | {
      readonly status: 'created';
      readonly record: DailyPostRecord;
    }
  | {
      readonly status: 'existing';
      readonly record: DailyPostRecord;
    }
  | {
      readonly status: 'locked';
      readonly dateKey: string;
    };

export function getTodayUtcDateKey(now: Date = new Date()): string {
  return getUtcDateKey(now);
}

export function postMetaKey(postId: string): string {
  return `post:${postId}:meta`;
}

export function dailyPostKey(dateKey: string): string {
  return `daily:post:${dateKey}`;
}

export function dailyLockKey(dateKey: string): string {
  return `daily:lock:${dateKey}`;
}

export function userProgressKey(postId: string, userId: string): string {
  return `progress:${postId}:${userId}`;
}

export function userStatsKey(userId: string): string {
  return `user:${userId}:stats`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseBestScore(raw: unknown): BestScore | null {
  if (!isRecord(raw)) return null;
  const stars = raw['stars'];
  const takesUsed = raw['takesUsed'];
  if (
    (stars === 0 || stars === 1 || stars === 2 || stars === 3) &&
    typeof takesUsed === 'number' &&
    Number.isInteger(takesUsed)
  ) {
    return { stars, takesUsed };
  }
  return null;
}

function parsePostMeta(rawJson: string | undefined): PostSceneMeta | null {
  if (!rawJson) return null;
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed)) return null;
    const sceneNumber = parsed['sceneNumber'];
    const dateKey = parsed['dateKey'];
    const promptCommentId = parsed['promptCommentId'];
    if (
      typeof sceneNumber === 'number' &&
      Number.isInteger(sceneNumber) &&
      typeof dateKey === 'string' &&
      dateKey.length > 0
    ) {
      if (typeof promptCommentId === 'string' && promptCommentId.length > 0) {
        return { sceneNumber, dateKey, promptCommentId };
      }
      return { sceneNumber, dateKey };
    }
    return null;
  } catch {
    return null;
  }
}

function parseDailyPostRecord(
  rawJson: string | undefined
): DailyPostRecord | null {
  if (!rawJson) return null;
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed)) return null;
    const postId = parsed['postId'];
    const sceneNumber = parsed['sceneNumber'];
    const dateKey = parsed['dateKey'];
    const createdAt = parsed['createdAt'];
    if (
      typeof postId === 'string' &&
      postId.length > 0 &&
      typeof sceneNumber === 'number' &&
      Number.isInteger(sceneNumber) &&
      typeof dateKey === 'string' &&
      dateKey.length > 0 &&
      typeof createdAt === 'string'
    ) {
      return { postId, sceneNumber, dateKey, createdAt };
    }
    return null;
  } catch {
    return null;
  }
}

export function extractPostDataMeta(postData: unknown): PostSceneMeta | null {
  if (!isRecord(postData)) return null;
  const sceneNumber = postData['sceneNumber'];
  const dateKey = postData['dateKey'];
  if (
    typeof sceneNumber === 'number' &&
    Number.isInteger(sceneNumber) &&
    typeof dateKey === 'string' &&
    dateKey.length > 0
  ) {
    return { sceneNumber, dateKey };
  }
  return null;
}

export function emptySceneState(
  sceneNumber: number,
  dateKey: string
): PlayerSceneState {
  return {
    sceneNumber,
    dateKey,
    takesUsed: 0,
    bestScore: null,
    lastResult: null,
    lastMoves: null,
    completedAt: null,
    hasCommented: false,
  };
}

function parsePlayerSceneState(
  rawJson: string | undefined,
  fallbackSceneNumber: number,
  fallbackDateKey: string
): PlayerSceneState {
  if (!rawJson) {
    return emptySceneState(fallbackSceneNumber, fallbackDateKey);
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed)) {
      return emptySceneState(fallbackSceneNumber, fallbackDateKey);
    }

    const sceneNumber =
      typeof parsed['sceneNumber'] === 'number' &&
      Number.isInteger(parsed['sceneNumber'])
        ? parsed['sceneNumber']
        : fallbackSceneNumber;
    const dateKey =
      typeof parsed['dateKey'] === 'string' && parsed['dateKey'].length > 0
        ? parsed['dateKey']
        : fallbackDateKey;
    const takesUsed =
      typeof parsed['takesUsed'] === 'number' &&
      Number.isInteger(parsed['takesUsed']) &&
      parsed['takesUsed'] >= 0
        ? parsed['takesUsed']
        : 0;

    const bestScore = parseBestScore(parsed['bestScore']);
    const lastMoves = parseSubmitTakeRequest(parsed['lastMoves']);
    const completedAt =
      typeof parsed['completedAt'] === 'string' ? parsed['completedAt'] : null;
    const hasCommented = parsed['hasCommented'] === true;

    return {
      sceneNumber,
      dateKey,
      takesUsed,
      bestScore,
      lastResult: null,
      lastMoves,
      completedAt,
      hasCommented,
    };
  } catch {
    return emptySceneState(fallbackSceneNumber, fallbackDateKey);
  }
}

function nonNegativeInt(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? value
    : 0;
}

function parseUserStats(rawJson: string | undefined): UserStats {
  if (!rawJson) {
    return {
      streak: 0,
      bestStreak: 0,
      totalSolved: 0,
      totalThreeStars: 0,
      lastSolvedDateKey: null,
    };
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed)) {
      return {
        streak: 0,
        bestStreak: 0,
        totalSolved: 0,
        totalThreeStars: 0,
        lastSolvedDateKey: null,
      };
    }
    const streak = nonNegativeInt(parsed['streak']);
    const bestStreak = Math.max(streak, nonNegativeInt(parsed['bestStreak']));
    const totalSolved = nonNegativeInt(parsed['totalSolved']);
    const totalThreeStars = nonNegativeInt(parsed['totalThreeStars']);
    const lastSolvedDateKey =
      typeof parsed['lastSolvedDateKey'] === 'string'
        ? parsed['lastSolvedDateKey']
        : null;
    return {
      streak,
      bestStreak,
      totalSolved,
      totalThreeStars,
      lastSolvedDateKey,
    };
  } catch {
    return {
      streak: 0,
      bestStreak: 0,
      totalSolved: 0,
      totalThreeStars: 0,
      lastSolvedDateKey: null,
    };
  }
}

export function computeEffectiveStreak(
  stats: UserStats,
  todayDateKey: string
): number {
  if (!stats.lastSolvedDateKey) return 0;
  const yesterday = getPreviousUtcDateKey(todayDateKey);
  if (
    stats.lastSolvedDateKey === todayDateKey ||
    stats.lastSolvedDateKey === yesterday
  ) {
    return stats.streak;
  }
  return 0;
}

export function toStreakSummary(
  stats: UserStats,
  todayDateKey: string
): PlayerStreakSummary {
  return {
    streak: computeEffectiveStreak(stats, todayDateKey),
    bestStreak: stats.bestStreak,
    totalSolved: stats.totalSolved,
    totalThreeStars: stats.totalThreeStars,
  };
}

export function updateStatsAfterTake(
  stats: UserStats,
  prevBestStars: number | null,
  newStars: 0 | 1 | 2 | 3,
  postDateKey: string,
  todayDateKey: string
): { readonly nextStats: UserStats; readonly changed: boolean } {
  if (newStars === 0) {
    return { nextStats: stats, changed: false };
  }

  let nextTotalSolved = stats.totalSolved;
  let nextTotalThreeStars = stats.totalThreeStars;
  let changed = false;

  const hadSolvedBefore = prevBestStars !== null && prevBestStars > 0;
  if (!hadSolvedBefore) {
    nextTotalSolved += 1;
    changed = true;
  }

  const hadThreeBefore = prevBestStars === 3;
  if (newStars === 3 && !hadThreeBefore) {
    nextTotalThreeStars += 1;
    changed = true;
  }

  let nextStreak = stats.streak;
  let nextBestStreak = stats.bestStreak;
  let nextLastSolved = stats.lastSolvedDateKey;

  // Daily streak only advances when solving today's UTC scene (archived posts remain playable without skewing streak)
  if (postDateKey === todayDateKey && stats.lastSolvedDateKey !== todayDateKey) {
    const yesterday = getPreviousUtcDateKey(todayDateKey);
    if (stats.lastSolvedDateKey === yesterday) {
      nextStreak = stats.streak + 1;
    } else {
      nextStreak = 1;
    }
    nextBestStreak = Math.max(stats.bestStreak, nextStreak);
    nextLastSolved = todayDateKey;
    changed = true;
  }

  if (!changed) {
    return { nextStats: stats, changed: false };
  }

  return {
    changed: true,
    nextStats: {
      streak: nextStreak,
      bestStreak: nextBestStreak,
      totalSolved: nextTotalSolved,
      totalThreeStars: nextTotalThreeStars,
      lastSolvedDateKey: nextLastSolved,
    },
  };
}

export function selectDailyLevel(
  dateKey: string,
  levels: readonly LevelDefinition[] = LEVELS
): LevelDefinition {
  const idx = getSceneIndexForDateKey(dateKey, levels.length);
  const chosen = levels[idx] ?? levels[0];
  if (!chosen) {
    throw new Error('No levels configured');
  }
  return chosen;
}

export async function ensureDailyPost(
  store: RedisStore,
  dateKey: string,
  createPostFn: (level: LevelDefinition, dateKey: string) => Promise<string>,
  levels: readonly LevelDefinition[] = LEVELS,
  now: Date = new Date()
): Promise<EnsureDailyPostOutcome> {
  const dKey = dailyPostKey(dateKey);
  const existing = parseDailyPostRecord(await store.get(dKey));
  if (existing) {
    return { status: 'existing', record: existing };
  }

  const lockKey = dailyLockKey(dateKey);
  const lockValue = await store.set(lockKey, now.toISOString(), {
    nx: true,
    expiration: new Date(now.getTime() + 120_000),
  });

  if (lockValue !== 'OK') {
    const afterLockCheck = parseDailyPostRecord(await store.get(dKey));
    if (afterLockCheck) {
      return { status: 'existing', record: afterLockCheck };
    }
    return { status: 'locked', dateKey };
  }

  try {
    const doubleCheck = parseDailyPostRecord(await store.get(dKey));
    if (doubleCheck) {
      return { status: 'existing', record: doubleCheck };
    }

    const level = selectDailyLevel(dateKey, levels);
    const postId = await createPostFn(level, dateKey);

    const record: DailyPostRecord = {
      postId,
      sceneNumber: level.sceneNumber,
      dateKey,
      createdAt: now.toISOString(),
    };

    await Promise.all([
      store.set(dKey, JSON.stringify(record)),
      savePostMeta(store, postId, {
        sceneNumber: level.sceneNumber,
        dateKey,
      }),
    ]);

    return { status: 'created', record };
  } catch (error) {
    if (store.del) {
      await store.del(lockKey).catch(() => undefined);
    }
    throw error;
  }
}

export async function savePostMeta(
  store: RedisStore,
  postId: string,
  meta: PostSceneMeta
): Promise<void> {
  await store.set(postMetaKey(postId), JSON.stringify(meta));
}

export async function resolvePostMeta(
  store: RedisStore,
  postId: string,
  postData: unknown
): Promise<PostSceneMeta> {
  const fromRedis = parsePostMeta(await store.get(postMetaKey(postId)));
  const fromPostData = extractPostDataMeta(postData);
  if (fromPostData) {
    if (fromRedis?.promptCommentId) {
      return {
        ...fromPostData,
        promptCommentId: fromRedis.promptCommentId,
      };
    }
    return fromPostData;
  }

  if (fromRedis) return fromRedis;

  const todayDateKey = getTodayUtcDateKey();
  const dailyLevel = selectDailyLevel(todayDateKey);
  return {
    sceneNumber: dailyLevel.sceneNumber,
    dateKey: todayDateKey,
  };
}

export function sanitizeMovieTitle(raw: string): string {
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export type PreparedScoreComment = {
  readonly targetId: string;
  readonly placedAt: 'top-level' | 'pinned-thread';
  readonly text: string;
};

export function prepareScoreComment(
  postId: string,
  level: LevelDefinition,
  meta: PostSceneMeta,
  progress: PlayerSceneState,
  rawMovieTitle: string
): PreparedScoreComment | null {
  if (progress.takesUsed < 1 || !progress.bestScore) {
    return null;
  }

  const best = progress.bestScore;
  const starRow = [1, 2, 3].map((s) => (s <= best.stars ? '★' : '☆')).join('');
  const cleanTitle = sanitizeMovieTitle(rawMovieTitle);
  const summaryLine = `🎬 Scene #${level.sceneNumber} (${meta.dateKey}) · ${starRow} (${best.stars}/3) in ${best.takesUsed}/${MAX_TAKES} takes`;

  if (cleanTitle.length > 0) {
    return {
      targetId: postId,
      placedAt: 'top-level',
      text: `**"${cleanTitle}"**\n\n${summaryLine}`,
    };
  }

  const replyTarget =
    meta.promptCommentId && meta.promptCommentId.startsWith('t1_')
      ? meta.promptCommentId
      : postId;

  return {
    targetId: replyTarget,
    placedAt: replyTarget === postId ? 'top-level' : 'pinned-thread',
    text: summaryLine,
  };
}

export async function markUserCommented(
  store: RedisStore,
  postId: string,
  userId: string,
  level: LevelDefinition,
  dateKey: string
): Promise<void> {
  const pKey = userProgressKey(postId, userId);
  const current = parsePlayerSceneState(
    await store.get(pKey),
    level.sceneNumber,
    dateKey
  );
  await store.set(
    pKey,
    JSON.stringify({
      ...current,
      hasCommented: true,
    })
  );
}

export async function loadUserSceneState(
  store: RedisStore,
  postId: string,
  userId: string | undefined,
  level: LevelDefinition,
  dateKey: string,
  now: Date = new Date()
): Promise<{
  readonly progress: PlayerSceneState;
  readonly streak: number;
  readonly stats: PlayerStreakSummary;
}> {
  const todayDateKey = getTodayUtcDateKey(now);
  if (!userId) {
    const emptyStats: PlayerStreakSummary = {
      streak: 0,
      bestStreak: 0,
      totalSolved: 0,
      totalThreeStars: 0,
    };
    return {
      progress: emptySceneState(level.sceneNumber, dateKey),
      streak: 0,
      stats: emptyStats,
    };
  }

  const [rawState, rawStats] = await Promise.all([
    store.get(userProgressKey(postId, userId)),
    store.get(userStatsKey(userId)),
  ]);

  const parsed = parsePlayerSceneState(rawState, level.sceneNumber, dateKey);
  const stats = parseUserStats(rawStats);
  const summary = toStreakSummary(stats, todayDateKey);

  const recomputedResult = parsed.lastMoves
    ? simulateTake(level, parsed.lastMoves)
    : null;

  return {
    progress: {
      ...parsed,
      lastResult:
        recomputedResult && recomputedResult.valid ? recomputedResult : null,
    },
    streak: summary.streak,
    stats: summary,
  };
}

export async function recordUserTake(
  store: RedisStore,
  postId: string,
  userId: string | undefined,
  level: LevelDefinition,
  dateKey: string,
  submission: TakeSubmission,
  now: Date = new Date()
): Promise<RecordTakeOutcome> {
  const result = simulateTake(level, submission);
  if (!result.valid) {
    return {
      ok: false,
      status: 400,
      message: result.validationError ?? 'Invalid hero or camera path.',
    };
  }

  const todayDateKey = getTodayUtcDateKey(now);

  if (!userId) {
    const ephemeralProgress: PlayerSceneState = {
      sceneNumber: level.sceneNumber,
      dateKey,
      takesUsed: 1,
      bestScore: { stars: result.stars, takesUsed: 1 },
      lastResult: result,
      lastMoves: submission,
      completedAt: now.toISOString(),
    };
    return {
      ok: true,
      result,
      progress: ephemeralProgress,
      streak: 0,
      stats: {
        streak: 0,
        bestStreak: 0,
        totalSolved: 0,
        totalThreeStars: 0,
      },
      savedToRedis: false,
    };
  }

  const pKey = userProgressKey(postId, userId);
  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const txn = await store.watch(pKey);
    try {
      const rawCurrent = await store.get(pKey);
      const current = parsePlayerSceneState(
        rawCurrent,
        level.sceneNumber,
        dateKey
      );

      if (current.takesUsed >= MAX_TAKES) {
        await txn.unwatch();
        return {
          ok: false,
          status: 409,
          message: `Daily take limit reached (${MAX_TAKES}/${MAX_TAKES}).`,
        };
      }

      const prevBestStars = current.bestScore ? current.bestScore.stars : null;
      const nextTakesUsed = current.takesUsed + 1;
      const candidateBest: BestScore = {
        stars: result.stars,
        takesUsed: nextTakesUsed,
      };
      const nextBest = isBetterBestScore(candidateBest, current.bestScore)
        ? candidateBest
        : current.bestScore;

      const nextStoredState: PlayerSceneState = {
        sceneNumber: level.sceneNumber,
        dateKey,
        takesUsed: nextTakesUsed,
        bestScore: nextBest,
        lastResult: null,
        lastMoves: submission,
        completedAt: now.toISOString(),
        hasCommented: current.hasCommented === true,
      };

      await txn.multi();
      await txn.set(pKey, JSON.stringify(nextStoredState));
      const execResult = await txn.exec();

      if (execResult === null) {
        continue;
      }

      const currentStats = parseUserStats(await store.get(userStatsKey(userId)));
      const { nextStats, changed } = updateStatsAfterTake(
        currentStats,
        prevBestStars,
        result.stars,
        dateKey,
        todayDateKey
      );

      if (changed) {
        await store.set(userStatsKey(userId), JSON.stringify(nextStats));
      }

      const summary = toStreakSummary(nextStats, todayDateKey);

      return {
        ok: true,
        result,
        progress: {
          ...nextStoredState,
          lastResult: result,
        },
        streak: summary.streak,
        stats: summary,
        savedToRedis: true,
      };
    } catch (err) {
      await txn.unwatch().catch(() => undefined);
      throw err;
    }
  }

  return {
    ok: false,
    status: 500,
    message: 'Concurrent save conflict — please press Action! again.',
  };
}
