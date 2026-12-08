import assert from 'node:assert/strict';
import test from 'node:test';
import { solveLevel } from '../../shared/game/solver.ts';
import { MAX_TAKES } from '../../shared/game/types.ts';
import { LEVELS } from '../../shared/levels/index.ts';
import {
  loadUserSceneState,
  recordUserTake,
  resolvePostMeta,
  savePostMeta,
  type RedisStore,
  type TxLike,
} from '../core/gameStore.ts';

function createInMemoryRedis(): RedisStore {
  const kv = new Map<string, string>();
  return {
    async get(key: string): Promise<string | undefined> {
      return kv.get(key);
    },
    async set(key: string, value: string): Promise<string> {
      kv.set(key, value);
      return 'OK';
    },
    async watch(..._keys: string[]): Promise<TxLike> {
      const writes: Array<{ key: string; value: string }> = [];
      return {
        async multi(): Promise<void> {
          // No-op for single-threaded unit mock
        },
        async set(key: string, value: string): Promise<unknown> {
          writes.push({ key, value });
          return undefined;
        },
        async exec(): Promise<unknown[] | null> {
          for (const w of writes) {
            kv.set(w.key, w.value);
          }
          return writes.map(() => 'OK');
        },
        async unwatch(): Promise<unknown> {
          return undefined;
        },
      };
    },
  };
}

void test('server evaluates take, saves best score, and enforces 5-take limit', async () => {
  const redis = createInMemoryRedis();
  const level = LEVELS[0];
  assert.ok(level);
  const solved = solveLevel(level);
  assert.ok(solved.solution);

  const postId = 't3_testpost1';
  const userId = 't2_director1';
  const dateKey = '2026-12-08';

  // Take 1: hero waits at (0,4) while camera rolls away -> 0 stars
  const take1 = await recordUserTake(redis, postId, userId, level, dateKey, {
    heroMoves: ['W', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
    cameraMoves: ['R', 'R', 'R', 'W', 'W', 'W', 'W', 'W'],
  });
  assert.equal(take1.ok, true);
  if (take1.ok) {
    assert.equal(take1.result.stars, 0);
    assert.equal(take1.progress.takesUsed, 1);
    assert.deepEqual(take1.progress.bestScore, { stars: 0, takesUsed: 1 });
    assert.equal(take1.savedToRedis, true);
  }

  // Take 2: 3-star solution
  const take2 = await recordUserTake(
    redis,
    postId,
    userId,
    level,
    dateKey,
    solved.solution
  );
  assert.equal(take2.ok, true);
  if (take2.ok) {
    assert.equal(take2.result.stars, 3);
    assert.equal(take2.progress.takesUsed, 2);
    assert.deepEqual(take2.progress.bestScore, { stars: 3, takesUsed: 2 });
    assert.equal(take2.streak, 1);
  }

  // Takes 3, 4, 5: worse scores should NOT overwrite better 3-star bestScore
  for (let i = 3; i <= MAX_TAKES; i++) {
    const res = await recordUserTake(redis, postId, userId, level, dateKey, {
      heroMoves: ['W', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
      cameraMoves: ['R', 'R', 'R', 'W', 'W', 'W', 'W', 'W'],
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.progress.takesUsed, i);
      assert.deepEqual(res.progress.bestScore, { stars: 3, takesUsed: 2 });
    }
  }

  // Take 6: rejected with 409
  const take6 = await recordUserTake(
    redis,
    postId,
    userId,
    level,
    dateKey,
    solved.solution
  );
  assert.equal(take6.ok, false);
  if (!take6.ok) {
    assert.equal(take6.status, 409);
  }

  // Reloading state from Redis restores exact progress & recomputed lastResult
  const reloaded = await loadUserSceneState(
    redis,
    postId,
    userId,
    level,
    dateKey
  );
  assert.equal(reloaded.progress.takesUsed, 5);
  assert.deepEqual(reloaded.progress.bestScore, { stars: 3, takesUsed: 2 });
  assert.equal(reloaded.streak, 1);
  assert.ok(reloaded.progress.lastResult);
});

void test('invalid moves return 400 and do not consume a take', async () => {
  const redis = createInMemoryRedis();
  const level = LEVELS[0];
  assert.ok(level);

  const bad = await recordUserTake(
    redis,
    't3_post2',
    't2_user2',
    level,
    '2026-12-08',
    {
      heroMoves: ['D', 'D', 'W', 'W', 'W', 'W', 'W', 'W'], // (0,4) -> D -> (0,5) -> D -> out of bounds!
      cameraMoves: ['W', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
    }
  );
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.equal(bad.status, 400);
  }

  const state = await loadUserSceneState(
    redis,
    't3_post2',
    't2_user2',
    level,
    '2026-12-08'
  );
  assert.equal(state.progress.takesUsed, 0);
});

void test('resolvePostMeta reads postData first, then Redis fallback', async () => {
  const redis = createInMemoryRedis();
  await savePostMeta(redis, 't3_abc', {
    sceneNumber: 1,
    dateKey: '2026-12-07',
  });

  const fromData = await resolvePostMeta(redis, 't3_abc', {
    sceneNumber: 3,
    dateKey: '2026-12-09',
  });
  assert.deepEqual(fromData, { sceneNumber: 3, dateKey: '2026-12-09' });

  const fromRedis = await resolvePostMeta(redis, 't3_abc', undefined);
  assert.deepEqual(fromRedis, { sceneNumber: 1, dateKey: '2026-12-07' });
});
