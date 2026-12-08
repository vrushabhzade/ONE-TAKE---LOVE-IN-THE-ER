import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { getTodayUtcDateKey } from '../core/gameStore.ts';
import { ensureTodayDailyPost } from '../core/post.ts';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const dateKey = getTodayUtcDateKey();
    const outcome = await ensureTodayDailyPost(dateKey);

    if (outcome.status === 'locked') {
      return c.json<UiResponse>(
        {
          showToast: `Daily post for ${dateKey} is currently being created...`,
        },
        200
      );
    }

    const postUrl = `https://reddit.com/r/${context.subredditName}/comments/${outcome.record.postId}`;
    return c.json<UiResponse>(
      {
        showToast:
          outcome.status === 'existing'
            ? `Today's scene (${dateKey}) is already live — opening it!`
            : `Posted Scene #${outcome.record.sceneNumber} for ${dateKey}!`,
        navigateTo: postUrl,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating daily post: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to create daily post',
      },
      400
    );
  }
});
