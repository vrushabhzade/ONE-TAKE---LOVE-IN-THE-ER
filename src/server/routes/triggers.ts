import { Hono } from 'hono';
import type { OnAppInstallRequest, TriggerResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { getTodayUtcDateKey } from '../core/gameStore.ts';
import { ensureTodayDailyPost } from '../core/post.ts';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const input = await c.req.json<OnAppInstallRequest>();
    const dateKey = getTodayUtcDateKey();
    const outcome = await ensureTodayDailyPost(dateKey);
    const postId =
      outcome.status === 'locked' ? 'locked' : outcome.record.postId;

    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Daily post ${outcome.status} in r/${context.subredditName} (${postId}, trigger: ${input.type})`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating initial daily post: ${error}`);
    return c.json<TriggerResponse>(
      {
        status: 'error',
        message: 'Failed to create initial daily post',
      },
      400
    );
  }
});
