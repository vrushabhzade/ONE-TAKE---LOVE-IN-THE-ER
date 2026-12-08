import { simulateTake } from '../src/shared/game/engine.ts';
import { solveLevel } from '../src/shared/game/solver.ts';
import { LEVELS } from '../src/shared/levels/index.ts';

let allPassed = true;

console.log(`Verifying ${LEVELS.length} level(s)...\n`);

for (const level of LEVELS) {
  const res = solveLevel(level);
  if (!res.validLevel || !res.solvable3Stars || !res.solution) {
    allPassed = false;
    console.error(
      `[FAIL] Scene ${level.sceneNumber} (${level.id}): ${level.title}`
    );
    if (res.levelErrors.length > 0) {
      console.error(`  Level errors: ${res.levelErrors.join('; ')}`);
    } else {
      console.error('  No 3-star solution found.');
    }
    continue;
  }

  const check = simulateTake(level, res.solution);
  if (check.stars !== 3) {
    allPassed = false;
    console.error(
      `[FAIL] Scene ${level.sceneNumber} (${level.id}) re-simulation got ${check.stars} stars`
    );
    continue;
  }

  console.log(
    `[PASS] Scene ${level.sceneNumber} (${level.id}) "${level.title}"`
  );
  console.log(
    `  Hero moves:   ${res.solution.heroMoves.join(' ')}`
  );
  console.log(
    `  Camera moves: ${res.solution.cameraMoves.join(' ')}`
  );
  console.log(
    `  3-star hero paths: ${res.validHero3StarPathCount} | Visited states: ${res.visitedStates} | Time: ${res.durationMs.toFixed(2)}ms\n`
  );
}

if (!allPassed) {
  process.exit(1);
}
