import assert from 'node:assert/strict';
import test from 'node:test';
import {
  coordsToMoves,
  getBedPositionAtBeat,
  getCameraFrameBounds,
  inCameraFrame,
  isBetterBestScore,
  movesToCoords,
  simulateTake,
  validateLevel,
} from '../../shared/game/engine.ts';
import type { LevelDefinition, MoveDir } from '../../shared/game/types.ts';
import { LEVELS } from '../../shared/levels/index.ts';

function makeBaseLevel(
  overrides: Partial<LevelDefinition> = {}
): LevelDefinition {
  return {
    id: 'test-level',
    sceneNumber: 99,
    title: 'Test Scene',
    subtitle: 'Unit Test',
    walls: [],
    heroStart: { x: 0, y: 0 },
    cameraStart: { x: 0, y: 0 },
    medicine: { x: 2, y: 0 },
    sweetheart: { x: 4, y: 0 },
    beds: [],
    keyShotBeats: [4, 8],
    ...overrides,
  };
}

void test('scene-01 passes level validation', () => {
  const scene01 = LEVELS[0];
  assert.ok(scene01, 'scene-01 should exist');
  assert.deepEqual(validateLevel(scene01), []);
});

void test('camera 3x3 frame clips cleanly at grid edges', () => {
  assert.deepEqual(getCameraFrameBounds({ x: 0, y: 0 }), {
    minX: 0,
    maxX: 1,
    minY: 0,
    maxY: 1,
  });
  assert.deepEqual(getCameraFrameBounds({ x: 5, y: 5 }), {
    minX: 4,
    maxX: 5,
    minY: 4,
    maxY: 5,
  });
  assert.deepEqual(getCameraFrameBounds({ x: 3, y: 2 }), {
    minX: 2,
    maxX: 4,
    minY: 1,
    maxY: 3,
  });

  assert.equal(inCameraFrame({ x: 1, y: 1 }, { x: 0, y: 0 }), true);
  assert.equal(inCameraFrame({ x: 2, y: 0 }, { x: 0, y: 0 }), false);
  assert.equal(inCameraFrame({ x: 5, y: 4 }, { x: 5, y: 5 }), true);
});

void test('invalid path lengths, out-of-bounds, and wall collisions are rejected', () => {
  const level = makeBaseLevel({
    walls: [{ x: 1, y: 0 }],
  });

  const shortMoves = simulateTake(level, {
    heroMoves: ['R', 'R', 'R'],
    cameraMoves: ['W', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
  });
  assert.equal(shortMoves.valid, false);
  assert.equal(shortMoves.stars, 0);

  const heroOutOfBounds = simulateTake(level, {
    heroMoves: ['U', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
    cameraMoves: ['W', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
  });
  assert.equal(heroOutOfBounds.valid, false);

  const heroIntoWall = simulateTake(level, {
    heroMoves: ['R', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
    cameraMoves: ['W', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
  });
  assert.equal(heroIntoWall.valid, false);

  const cameraIntoWall = simulateTake(level, {
    heroMoves: ['D', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
    cameraMoves: ['R', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
  });
  assert.equal(cameraIntoWall.valid, false);
});

void test('camera can move over rolling beds while hero cannot share or swap', () => {
  const level = makeBaseLevel({
    heroStart: { x: 0, y: 2 },
    cameraStart: { x: 0, y: 2 },
    medicine: { x: 2, y: 2 },
    sweetheart: { x: 5, y: 2 },
    beds: [
      {
        id: 'b1',
        route: [
          { x: 1, y: 2 },
          { x: 2, y: 2 },
        ],
      },
    ],
    keyShotBeats: [1, 8],
  });

  // Beat 1: bed moves (1,2) -> (2,2). Camera moves (0,2) -> (1,2) -> (2,2) right over bed!
  // Hero goes around via y=1: (0,1)->(1,1)->(2,1)->(2,2) [wait, bed at beat 3 is (2,2), beat 4 is (1,2)]
  // At beat 4: hero steps to (2,2) while bed is at (1,2), then (3,2)->(4,2)->(4,2 wait)->(5,2)
  const heroMoves: MoveDir[] = ['U', 'R', 'R', 'D', 'R', 'R', 'W', 'R'];
  const cameraMoves: MoveDir[] = ['R', 'R', 'R', 'R', 'R', 'W', 'W', 'W'];
  const res = simulateTake(level, { heroMoves, cameraMoves });
  assert.equal(res.valid, true);
  assert.equal(res.survived, true);
  assert.equal(res.breakdown.star1MedicineAndSurvived, true);
  assert.equal(res.breakdown.star2SweetheartAtBeat8Only, true);
});

void test('hero and bed sharing a square fails the take with 0 stars', () => {
  const level = makeBaseLevel({
    heroStart: { x: 0, y: 2 },
    cameraStart: { x: 2, y: 2 },
    medicine: { x: 2, y: 2 },
    sweetheart: { x: 4, y: 2 },
    beds: [
      {
        id: 'b1',
        route: [
          { x: 1, y: 1 },
          { x: 1, y: 2 },
        ],
      },
    ],
    keyShotBeats: [8],
  });

  // Beat 1: hero moves right to (1,2), bed moves down to (1,2) -> collision!
  const res = simulateTake(level, {
    heroMoves: ['R', 'R', 'R', 'R', 'W', 'W', 'W', 'W'],
    cameraMoves: ['W', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
  });
  assert.equal(res.valid, true);
  assert.equal(res.survived, false);
  assert.equal(res.failBeat, 1);
  assert.equal(res.failReason, 'bed-collision');
  assert.equal(res.stars, 0);
});

void test('hero and bed swapping squares in a beat fails with bed-swap', () => {
  const level = makeBaseLevel({
    heroStart: { x: 0, y: 2 },
    cameraStart: { x: 2, y: 2 },
    medicine: { x: 3, y: 2 },
    sweetheart: { x: 5, y: 2 },
    beds: [
      {
        id: 'b1',
        route: [
          { x: 1, y: 2 },
          { x: 0, y: 2 },
        ],
      },
    ],
    keyShotBeats: [8],
  });

  // Beat 1: hero moves (0,2) -> (1,2) while bed moves (1,2) -> (0,2)
  const res = simulateTake(level, {
    heroMoves: ['R', 'R', 'R', 'R', 'R', 'W', 'W', 'W'],
    cameraMoves: ['W', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
  });
  assert.equal(res.valid, true);
  assert.equal(res.survived, false);
  assert.equal(res.failBeat, 1);
  assert.equal(res.failReason, 'bed-swap');
  assert.equal(res.stars, 0);
});

void test('chasing behind a moving bed (moving into its vacated square) is allowed', () => {
  const level = makeBaseLevel({
    heroStart: { x: 0, y: 2 },
    cameraStart: { x: 2, y: 2 },
    medicine: { x: 1, y: 2 },
    sweetheart: { x: 5, y: 2 },
    beds: [
      {
        id: 'b1',
        route: [
          { x: 1, y: 2 },
          { x: 1, y: 1 },
        ],
      },
    ],
    keyShotBeats: [8],
  });

  // Beat 1: bed moves (1,2)->(1,1), hero moves (0,2)->(1,2) (vacated square!)
  const res = simulateTake(level, {
    heroMoves: ['R', 'R', 'R', 'R', 'R', 'W', 'W', 'W'],
    cameraMoves: ['R', 'R', 'R', 'W', 'W', 'W', 'W', 'W'],
  });
  assert.equal(res.valid, true);
  assert.equal(res.survived, true);
  assert.equal(res.stars, 2); // Star 1 (med) + Star 3 (keyShot 8), missed Star 2 (arrived beat 5!)
  assert.equal(res.breakdown.star1MedicineAndSurvived, true);
  assert.equal(res.breakdown.star2SweetheartAtBeat8Only, false);
  assert.equal(res.touchedSweetheartEarlyAtBeat, 5);
});

void test('Star 2 fails if hero steps on sweetheart before beat 8, even if ending there on beat 8', () => {
  const level = makeBaseLevel({
    heroStart: { x: 0, y: 0 },
    cameraStart: { x: 3, y: 0 },
    medicine: { x: 1, y: 0 },
    sweetheart: { x: 2, y: 0 },
    keyShotBeats: [8],
  });

  // Hero steps on sweetheart (2,0) at beat 2, steps off at beat 3, steps back at beat 8
  const res = simulateTake(level, {
    heroMoves: ['R', 'R', 'D', 'W', 'W', 'W', 'W', 'U'],
    cameraMoves: ['W', 'W', 'W', 'W', 'W', 'W', 'W', 'W'],
  });
  assert.equal(res.survived, true);
  assert.equal(res.breakdown.star1MedicineAndSurvived, true);
  assert.equal(res.breakdown.star2SweetheartAtBeat8Only, false);
  assert.equal(res.touchedSweetheartEarlyAtBeat, 2);
  assert.equal(res.breakdown.star3AllKeyShotsFramed, true);
  assert.equal(res.stars, 2);
});

void test('Star 3 requires hero inside 3x3 frame on EVERY key-shot beat', () => {
  const level = makeBaseLevel({
    heroStart: { x: 0, y: 0 },
    cameraStart: { x: 0, y: 0 },
    medicine: { x: 2, y: 0 },
    sweetheart: { x: 4, y: 0 },
    keyShotBeats: [2, 8],
  });

  // Hero gets med at beat 2 (2,0), arrives at sweetheart (4,0) on beat 8.
  // Camera stays at (0,0) on beat 2 -> hero at (2,0) is outside 3x3 centered at (0,0)!
  const res = simulateTake(level, {
    heroMoves: ['R', 'R', 'D', 'R', 'R', 'W', 'W', 'U'],
    cameraMoves: ['W', 'W', 'R', 'R', 'R', 'W', 'W', 'W'],
  });
  assert.equal(res.survived, true);
  assert.equal(res.breakdown.star1MedicineAndSurvived, true);
  assert.equal(res.breakdown.star2SweetheartAtBeat8Only, true);
  assert.equal(res.breakdown.star3AllKeyShotsFramed, false);
  assert.deepEqual(res.missedKeyShotBeats, [2]);
  assert.equal(res.stars, 2);
});

void test('helper conversions and best-score comparison are deterministic', () => {
  const moves: MoveDir[] = ['R', 'D', 'W', 'L', 'U', 'R', 'R', 'W'];
  const coords = movesToCoords({ x: 1, y: 1 }, moves);
  assert.equal(coords.length, 9);
  const back = coordsToMoves({ x: 1, y: 1 }, coords.slice(1));
  assert.deepEqual(back, moves);

  assert.equal(getBedPositionAtBeat({ id: 'b', route: [{ x: 1, y: 1 }, { x: 2, y: 1 }] }, 5).x, 2);

  assert.equal(isBetterBestScore({ stars: 2, takesUsed: 4 }, null), true);
  assert.equal(
    isBetterBestScore({ stars: 3, takesUsed: 5 }, { stars: 2, takesUsed: 1 }),
    true
  );
  assert.equal(
    isBetterBestScore({ stars: 3, takesUsed: 2 }, { stars: 3, takesUsed: 3 }),
    true
  );
  assert.equal(
    isBetterBestScore({ stars: 2, takesUsed: 1 }, { stars: 3, takesUsed: 5 }),
    false
  );
});
