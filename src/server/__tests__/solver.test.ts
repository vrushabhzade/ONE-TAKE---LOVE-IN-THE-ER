import assert from 'node:assert/strict';
import test from 'node:test';
import { simulateTake } from '../../shared/game/engine.ts';
import { solveLevel } from '../../shared/game/solver.ts';
import type { LevelDefinition } from '../../shared/game/types.ts';
import { LEVELS } from '../../shared/levels/index.ts';

void test('all 7 configured levels are valid and solver-verified for 3 stars', () => {
  assert.equal(LEVELS.length, 7);

  for (const level of LEVELS) {
    const solved = solveLevel(level);
    assert.equal(
      solved.validLevel,
      true,
      `Level ${level.id} validation errors: ${solved.levelErrors.join('; ')}`
    );
    assert.deepEqual(solved.levelErrors, []);
    assert.equal(
      solved.solvable3Stars,
      true,
      `Level ${level.id} must have a 3-star solution`
    );
    assert.ok(solved.solution, `Level ${level.id} missing solution`);
    assert.ok(solved.validHero3StarPathCount >= 1);

    const replay = simulateTake(level, solved.solution);
    assert.equal(replay.valid, true);
    assert.equal(replay.survived, true);
    assert.equal(replay.stars, 3, `Level ${level.id} replay must earn 3 stars`);
    assert.equal(replay.breakdown.star1MedicineAndSurvived, true);
    assert.equal(replay.breakdown.star2SweetheartAtBeat8Only, true);
    assert.equal(replay.breakdown.star3AllKeyShotsFramed, true);
  }
});

void test('solver detects unsolvable level when medicine is unreachable within 8 beats', () => {
  const impossible: LevelDefinition = {
    id: 'impossible-distance',
    sceneNumber: 90,
    title: 'Too Far',
    subtitle: 'Impossible',
    walls: [],
    heroStart: { x: 0, y: 0 },
    cameraStart: { x: 0, y: 0 },
    medicine: { x: 5, y: 5 },
    sweetheart: { x: 5, y: 4 },
    beds: [],
    keyShotBeats: [8],
  };

  const solved = solveLevel(impossible);
  assert.equal(solved.validLevel, true);
  assert.equal(solved.solvable3Stars, false);
  assert.equal(solved.solution, null);
});

void test('solver detects unsolvable level when camera is blocked by walls from key-shot', () => {
  const walledCamera: LevelDefinition = {
    id: 'walled-cam',
    sceneNumber: 91,
    title: 'Boxed Camera',
    subtitle: 'Impossible Camera',
    walls: [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
    heroStart: { x: 2, y: 0 },
    cameraStart: { x: 0, y: 0 },
    medicine: { x: 4, y: 0 },
    sweetheart: { x: 5, y: 0 },
    beds: [],
    keyShotBeats: [8],
  };

  const solved = solveLevel(walledCamera);
  assert.equal(solved.validLevel, true);
  assert.equal(solved.solvable3Stars, false);
  assert.equal(solved.solution, null);
});
