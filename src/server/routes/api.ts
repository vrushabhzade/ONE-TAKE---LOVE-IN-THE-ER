import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import {
  parseSubmitCommentRequest,
  parseSubmitTakeRequest,
  type ApiErrorResponse,
  type GameStateResponse,
  type SubmitCommentResponse,
  type SubmitTakeResponse,
} from '../../shared/api.ts';
import { getLevelBySceneNumber, LEVELS } from '../../shared/levels/index.ts';
import {
  getTodayUtcDateKey,
  loadUserSceneState,
  markUserCommented,
  prepareScoreComment,
  recordUserTake,
  resolvePostMeta,
} from '../core/gameStore.ts';
import { tryUpdateStreakFlair } from '../core/post.ts';

function isRedditThingId(
  id: string
): id is `t1_${string}` | `t3_${string}` {
  return id.startsWith('t1_') || id.startsWith('t3_');
}

export const api = new Hono();

api.get('/state', async (c) => {
  const { postId, userId, postData } = context;

  if (!postId) {
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'postId is required but missing from context' },
      400
    );
  }

  try {
    const [meta, username] = await Promise.all([
      resolvePostMeta(redis, postId, postData),
      reddit.getCurrentUsername().catch(() => undefined),
    ]);

    const level = getLevelBySceneNumber(meta.sceneNumber) ?? LEVELS[0];
    if (!level) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Scene level not found' },
        500
      );
    }

    const todayDateKey = getTodayUtcDateKey();
    const { progress, streak, stats } = await loadUserSceneState(
      redis,
      postId,
      userId,
      level,
      meta.dateKey
    );

    return c.json<GameStateResponse>({
      type: 'state',
      postId,
      username: username ?? 'Guest Director',
      isLoggedIn: Boolean(userId),
      level,
      dateKey: meta.dateKey,
      todayDateKey,
      isArchivePost: meta.dateKey !== todayDateKey,
      streak,
      stats,
      progress,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load scene state';
    console.error(`API /state error for post ${postId}:`, error);
    return c.json<ApiErrorResponse>({ status: 'error', message }, 500);
  }
});

api.post('/take', async (c) => {
  const { postId, userId, postData, subredditName } = context;

  if (!postId) {
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'Invalid JSON request body' },
      400
    );
  }

  const submission = parseSubmitTakeRequest(body);
  if (!submission) {
    return c.json<ApiErrorResponse>(
      {
        status: 'error',
        message: 'Request must include heroMoves and cameraMoves arrays',
      },
      400
    );
  }

  try {
    const meta = await resolvePostMeta(redis, postId, postData);
    const level = getLevelBySceneNumber(meta.sceneNumber) ?? LEVELS[0];
    if (!level) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Scene level not found' },
        500
      );
    }

    const outcome = await recordUserTake(
      redis,
      postId,
      userId,
      level,
      meta.dateKey,
      submission
    );

    if (!outcome.ok) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: outcome.message },
        outcome.status
      );
    }

    if (userId && outcome.streak >= 3) {
      const username = await reddit.getCurrentUsername().catch(() => undefined);
      await tryUpdateStreakFlair(subredditName, username, outcome.streak);
    }

    return c.json<SubmitTakeResponse>({
      type: 'take-result',
      result: outcome.result,
      progress: outcome.progress,
      streak: outcome.streak,
      stats: outcome.stats,
      savedToRedis: outcome.savedToRedis,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to evaluate take';
    console.error(`API /take error for post ${postId}:`, error);
    return c.json<ApiErrorResponse>({ status: 'error', message }, 500);
  }
});

api.post('/comment', async (c) => {
  const { postId, userId, postData } = context;

  if (!postId) {
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }

  if (!userId) {
    return c.json<ApiErrorResponse>(
      {
        status: 'error',
        message: 'Sign in to Reddit to post a comment under your account.',
      },
      401
    );
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'Invalid JSON request body' },
      400
    );
  }

  const parsed = parseSubmitCommentRequest(body);
  if (!parsed) {
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'movieTitle string is required' },
      400
    );
  }

  try {
    const meta = await resolvePostMeta(redis, postId, postData);
    const level = getLevelBySceneNumber(meta.sceneNumber) ?? LEVELS[0];
    if (!level) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Scene level not found' },
        500
      );
    }

    const { progress } = await loadUserSceneState(
      redis,
      postId,
      userId,
      level,
      meta.dateKey
    );

    if (progress.hasCommented) {
      return c.json<ApiErrorResponse>(
        {
          status: 'error',
          message: 'You already posted your movie title for this scene.',
        },
        409
      );
    }

    const prepared = prepareScoreComment(
      postId,
      level,
      meta,
      progress,
      parsed.movieTitle
    );
    if (!prepared) {
      return c.json<ApiErrorResponse>(
        {
          status: 'error',
          message: 'Complete at least one take before posting a comment.',
        },
        400
      );
    }

    const targetId = prepared.targetId;
    if (!isRedditThingId(targetId)) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Invalid Reddit target id for comment.' },
        400
      );
    }

    const created = await reddit.submitComment({
      id: targetId,
      text: prepared.text,
      runAs: 'USER',
    });

    await markUserCommented(redis, postId, userId, level, meta.dateKey);

    return c.json<SubmitCommentResponse>({
      type: 'comment-posted',
      commentId: created.id,
      placedAt: prepared.placedAt,
      text: prepared.text,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to submit comment';
    console.error(`API /comment error for post ${postId}:`, error);
    return c.json<ApiErrorResponse>({ status: 'error', message }, 403);
  }
});
