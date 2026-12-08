import assert from 'node:assert/strict';
import test from 'node:test';
import {
  daysBetweenUtcDateKeys,
  formatUtcCountdown,
  getPreviousUtcDateKey,
  getSceneIndexForDateKey,
  getUtcDateKey,
} from '../../shared/game/daily.ts';
import { solveLevel } from '../../shared/game/solver.ts';
import { LEVELS } from '../../shared/levels/index.ts';
import {
  computeEffectiveStreak,
  ensureDailyPost,
  loadUserSceneState,
  recordUserTake,
  type RedisStore,
  type SetOptionsLike,
  type TxLike,
} from '../core/gameStore.ts';

function createMockRedis(): RedisStore {
  const kv = new Map<string, string>();
  return {
    async get(key: string): Promise<string | undefined> {
      return kv.get(key);
    },
    async set(
      key: string,
      value: string,
      options?: SetOptionsLike
    ): Promise<string> {
      if (options?.nx && kv.has(key)) {
        return '';
      }
      if (options?.xx && !kv.has(key)) {
        return '';
      }
      kv.set(key, value);
      return 'OK';
    },
    async del(...keys: string[]): Promise<void> {
      for (const k of keys) {
        kv.delete(k);
      }
    },
    async watch(..._keys: string[]): Promise<TxLike> {
      const writes: Array<{ key: string; value: string }> = [];
      return {
        async multi(): Promise<void> {},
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

void test('UTC date helpers handle 00:00 UTC rollover and scene mapping', () => {
  assert.equal(
    getUtcDateKey(new Date('2026-12-08T23:59:59.000Z')),
    '2026-12-08'
  );
  assert.equal(
    getUtcDateKey(new Date('2026-12-09T00:00:00.000Z')),
    '2026-12-09'
  );
  assert.equal(getPreviousUtcDateKey('2026-12-09'), '2026-12-08');
  assert.equal(getPreviousUtcDateKey('2026-01-01'), '2025-12-31');
  assert.equal(daysBetweenUtcDateKeys('2026-12-08', '2026-12-15'), 7);

  assert.equal(getSceneIndexForDateKey('2026-12-08', 7), 0);
  assert.equal(getSceneIndexForDateKey('2026-12-09', 7), 1);
  assert.equal(getSceneIndexForDateKey('2026-12-15', 7), 0);

  assert.equal(
    formatUtcCountdown(new Date('2026-12-08T22:45:00.000Z')),
    '1h 15m'
  );
});

void test('ensureDailyPost prevents duplicate posts for the same UTC day', async () => {
  const redis = createMockRedis();
  let createCalls = 0;

  const first = await ensureDailyPost(
    redis,
    '2026-12-08',
    async (_level, dateKey) => {
      createCalls += 1;
      return `t3_daily_${dateKey}`;
    },
    LEVELS
  );
  assert.equal(first.status, 'created');
  assert.equal(createCalls, 1);

  const second = await ensureDailyPost(
    redis,
    '2026-12-08',
    async () => {
      createCalls += 1;
      return 't3_duplicate_should_never_happen';
    },
    LEVELS
  );
  assert.equal(second.status, 'existing');
  assert.equal(createCalls, 1);
  if (second.status === 'existing') {
    assert.equal(second.record.postId, 't3_daily_2026-12-08');
  }
});

void test('streaks increment across consecutive UTC days, reset after missed day, and ignore archive plays', async () => {
  const redis = createMockRedis();
  const level = LEVELS[0];
  assert.ok(level);
  const solved = solveLevel(level);
  assert.ok(solved.solution);

  const userId = 't2_streak_user';

  // Day 1: 2026-12-08
  const day1 = await recordUserTake(
    redis,
    't3_day1',
    userId,
    level,
    '2026-12-08',
    solved.solution,
    new Date('2026-12-08T10:00:00.000Z')
  );
  assert.equal(day1.ok, true);
  if (day1.ok) {
    assert.equal(day1.streak, 1);
    assert.equal(day1.stats.bestStreak, 1);
  }

  // Day 2: 2026-12-09 (00:05 UTC)
  const day2 = await recordUserTake(
    redis,
    't3_day2',
    userId,
    level,
    '2026-12-09',
    solved.solution,
    new Date('2026-12-09T00:05:00.000Z')
  );
  assert.equal(day2.ok, true);
  if (day2.ok) {
    assert.equal(day2.streak, 2);
    assert.equal(day2.stats.bestStreak, 2);
  }

  // Playing an archive post (2026-12-07) on 2026-12-09 should not inflate or break active streak
  const archive = await recordUserTake(
    redis,
    't3_archive',
    userId,
    level,
    '2026-12-07',
    solved.solution,
    new Date('2026-12-09T12:00:00.000Z')
  );
  assert.equal(archive.ok, true);
  if (archive.ok) {
    assert.equal(archive.streak, 2);
    assert.equal(archive.stats.totalSolved, 3);
  }

  // On 2026-12-11 (missed 2026-12-10), active streak has lapsed to 0 before solving
  const lapsed = await loadUserSceneState(
    redis,
    't3_day4',
    userId,
    level,
    '2026-12-11',
    new Date('2026-12-11T01:00:00.000Z')
  );
  assert.equal(lapsed.streak, 0);
  assert.equal(lapsed.stats.bestStreak, 2);

  // Solving on 2026-12-11 restarts streak at 1 while preserving bestStreak=2
  const day4 = await recordUserTake(
    redis,
    't3_day4',
    userId,
    level,
    '2026-12-11',
    solved.solution,
    new Date('2026-12-11T01:05:00.000Z')
  );
  assert.equal(day4.ok, true);
  if (day4.ok) {
    assert.equal(day4.streak, 1);
    assert.equal(day4.stats.bestStreak, 2);
  }

  assert.equal(
    computeEffectiveStreak(
      {
        streak: 5,
        bestStreak: 5,
        totalSolved: 5,
        totalThreeStars: 5,
        lastSolvedDateKey: '2026-12-09',
      },
      '2026-12-10'
    ),
    5
  );
  assert.equal(
    computeEffectiveStreak(
      {
        streak: 5,
        bestStreak: 5,
        totalSolved: 5,
        totalThreeStars: 5,
        lastSolvedDateKey: '2026-12-09',
      },
      '2026-12-11'
    ),
    0
  );
});
