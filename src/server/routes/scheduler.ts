import { Hono } from 'hono';
import type { TaskRequest, TaskResponse } from '@devvit/web/server';
import { getTodayUtcDateKey } from '../core/gameStore.ts';
import { ensureTodayDailyPost } from '../core/post.ts';

export const schedulerRoutes = new Hono();

schedulerRoutes.post('/daily-post', async (c) => {
  try {
    await c.req.json<TaskRequest>().catch(() => undefined);
    const dateKey = getTodayUtcDateKey();
    const outcome = await ensureTodayDailyPost(dateKey);

    if (outcome.status === 'created') {
      console.log(
        `[Scheduler] Created daily post ${outcome.record.postId} for ${dateKey} (Scene #${outcome.record.sceneNumber})`
      );
      return c.json<TaskResponse>({ status: 'ok' }, 200);
    }

    if (outcome.status === 'existing') {
      console.log(
        `[Scheduler] Daily post already exists for ${dateKey} (${outcome.record.postId}), skipping.`
      );
      return c.json<TaskResponse>({ status: 'skipped' }, 200);
    }

    console.log(
      `[Scheduler] Daily post lock active for ${dateKey}, skipping duplicate.`
    );
    return c.json<TaskResponse>({ status: 'skipped' }, 200);
  } catch (error) {
    console.error('[Scheduler] Failed to create daily post:', error);
    return c.json<TaskResponse>({ status: 'error' }, 500);
  }
});
