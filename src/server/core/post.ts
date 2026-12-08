import { reddit, redis } from '@devvit/web/server';
import type { LevelDefinition } from '../../shared/game/types.ts';
import { getLevelBySceneNumber, LEVELS } from '../../shared/levels/index.ts';
import {
  ensureDailyPost,
  getTodayUtcDateKey,
  savePostMeta,
  type EnsureDailyPostOutcome,
} from './gameStore.ts';

export type CreateScenePostOptions = {
  readonly sceneNumber?: number;
  readonly dateKey?: string;
};

async function submitSceneCustomPost(
  level: LevelDefinition,
  dateKey: string
): Promise<string> {
  const post = await reddit.submitCustomPost({
    title: `🎬 One Take: Love in the ER — Scene #${level.sceneNumber}: "${level.title}" (${dateKey})`,
    entry: 'default',
    postData: {
      sceneNumber: level.sceneNumber,
      dateKey,
      levelId: level.id,
    },
    textFallback: {
      text: `One Take: Love in the ER — Scene #${level.sceneNumber}: "${level.title}" (${dateKey}). Open on Reddit to direct the scene in 8 beats!`,
    },
    styles: {
      backgroundColor: '#181412FF',
      backgroundColorDark: '#181412FF',
    },
  });

  let promptCommentId: string | undefined;
  try {
    const promptComment = await reddit.submitComment({
      id: post.id,
      text: `🎬 **Director's Slate — Scene #${level.sceneNumber}: "${level.title}"**\n\nReply here with your spoiler-free score, or post a top-level comment with your own movie title after finishing!`,
      runAs: 'APP',
    });
    await promptComment.distinguish(true);
    promptCommentId = promptComment.id;
  } catch (err) {
    console.warn('Could not create/pin Director Slate prompt comment:', err);
  }

  await savePostMeta(
    redis,
    post.id,
    promptCommentId
      ? {
          sceneNumber: level.sceneNumber,
          dateKey,
          promptCommentId,
        }
      : {
          sceneNumber: level.sceneNumber,
          dateKey,
        }
  );

  return post.id;
}

export async function tryUpdateStreakFlair(
  subredditName: string | undefined,
  username: string | undefined,
  streak: number
): Promise<void> {
  if (!subredditName || !username || streak < 3) return;
  try {
    await reddit.setUserFlair({
      subredditName,
      username,
      text: `🎬 ${streak}d ER Director`,
      backgroundColor: '#1C1917',
      textColor: 'light',
    });
  } catch {
    // Non-blocking: flair may be disabled or unavailable in playtest
  }
}

export async function createPost(
  options: CreateScenePostOptions = {}
): Promise<{ readonly id: string }> {
  const sceneNumber = options.sceneNumber ?? 1;
  const dateKey = options.dateKey ?? getTodayUtcDateKey();
  const level = getLevelBySceneNumber(sceneNumber) ?? LEVELS[0];

  if (!level) {
    throw new Error('No levels configured');
  }

  const id = await submitSceneCustomPost(level, dateKey);
  return { id };
}

export async function ensureTodayDailyPost(
  dateKey: string = getTodayUtcDateKey()
): Promise<EnsureDailyPostOutcome> {
  return ensureDailyPost(
    redis,
    dateKey,
    (level, targetDateKey) => submitSceneCustomPost(level, targetDateKey),
    LEVELS
  );
}
