import {
  ALL_MOVES,
  coordKey,
  getBedPositionAtBeat,
  getWallSet,
  inBounds,
  inCameraFrame,
  manhattan,
  sameCoord,
  simulateTake,
  stepCoord,
  validateLevel,
} from './engine.ts';
import {
  MAX_BEATS,
  type Coord,
  type LevelDefinition,
  type MoveDir,
  type TakeSubmission,
} from './types.ts';

export type SolverResult = {
  readonly levelId: string;
  readonly validLevel: boolean;
  readonly levelErrors: readonly string[];
  readonly solvable3Stars: boolean;
  readonly solution: TakeSubmission | null;
  readonly validHero3StarPathCount: number;
  readonly visitedStates: number;
  readonly durationMs: number;
};

type HeroStep = {
  readonly hero: Coord;
  readonly gotMed: boolean;
};

type JointNode = {
  readonly beat: number;
  readonly hero: Coord;
  readonly gotMed: boolean;
  readonly camera: Coord;
  readonly parentIdx: number;
  readonly hMove: MoveDir | null;
  readonly cMove: MoveDir | null;
};

function countValidHeroPaths(level: LevelDefinition, walls: Set<string>): number {
  const key = (c: Coord, gotMed: boolean) => `${c.x},${c.y},${gotMed ? 1 : 0}`;
  let dp = new Map<string, { hero: Coord; gotMed: boolean; count: number }>();

  const startGotMed = sameCoord(level.heroStart, level.medicine);
  dp.set(key(level.heroStart, startGotMed), {
    hero: level.heroStart,
    gotMed: startGotMed,
    count: 1,
  });

  for (let beat = 1; beat <= MAX_BEATS; beat++) {
    const nextDp = new Map<
      string,
      { hero: Coord; gotMed: boolean; count: number }
    >();

    for (const entry of dp.values()) {
      for (const move of ALL_MOVES) {
        const nextHero = stepCoord(entry.hero, move);
        if (!inBounds(nextHero)) continue;
        if (walls.has(coordKey(nextHero))) continue;

        if (beat < MAX_BEATS && sameCoord(nextHero, level.sweetheart)) continue;
        if (beat === MAX_BEATS && !sameCoord(nextHero, level.sweetheart)) continue;

        let collided = false;
        for (const bed of level.beds) {
          const prevBed = getBedPositionAtBeat(bed, beat - 1);
          const nextBed = getBedPositionAtBeat(bed, beat);
          if (
            sameCoord(nextHero, nextBed) ||
            (sameCoord(nextHero, prevBed) && sameCoord(entry.hero, nextBed))
          ) {
            collided = true;
            break;
          }
        }
        if (collided) continue;

        const nextGotMed = entry.gotMed || sameCoord(nextHero, level.medicine);
        if (beat === MAX_BEATS && !nextGotMed) continue;

        const k = key(nextHero, nextGotMed);
        const existing = nextDp.get(k);
        if (existing) {
          existing.count += entry.count;
        } else {
          nextDp.set(k, {
            hero: nextHero,
            gotMed: nextGotMed,
            count: entry.count,
          });
        }
      }
    }

    dp = nextDp;
  }

  let total = 0;
  for (const entry of dp.values()) {
    total += entry.count;
  }
  return total;
}

export function solveLevel(level: LevelDefinition): SolverResult {
  const startTime = performance.now();
  const levelErrors = validateLevel(level);
  if (levelErrors.length > 0) {
    return {
      levelId: level.id,
      validLevel: false,
      levelErrors,
      solvable3Stars: false,
      solution: null,
      validHero3StarPathCount: 0,
      visitedStates: 0,
      durationMs: performance.now() - startTime,
    };
  }

  const walls = getWallSet(level);
  const keyShotSet = new Set(level.keyShotBeats);
  const validHero3StarPathCount = countValidHeroPaths(level, walls);

  if (validHero3StarPathCount === 0) {
    return {
      levelId: level.id,
      validLevel: true,
      levelErrors: [],
      solvable3Stars: false,
      solution: null,
      validHero3StarPathCount: 0,
      visitedStates: 0,
      durationMs: performance.now() - startTime,
    };
  }

  // Precompute valid hero transitions per beat (reachable + pruned to sweetheart)
  const bedsAtBeat: Coord[][] = [];
  for (let b = 0; b <= MAX_BEATS; b++) {
    bedsAtBeat.push(level.beds.map((bed) => getBedPositionAtBeat(bed, b)));
  }

  const nodes: JointNode[] = [
    {
      beat: 0,
      hero: level.heroStart,
      gotMed: sameCoord(level.heroStart, level.medicine),
      camera: level.cameraStart,
      parentIdx: -1,
      hMove: null,
      cMove: null,
    },
  ];

  let frontier: number[] = [0];
  let visitedStates = 1;

  for (let beat = 1; beat <= MAX_BEATS; beat++) {
    const remainingBeats = MAX_BEATS - beat;
    const isKeyShot = keyShotSet.has(beat);
    const prevBeds = bedsAtBeat[beat - 1] ?? [];
    const nextBeds = bedsAtBeat[beat] ?? [];

    const seen = new Set<string>();
    const nextFrontier: number[] = [];

    for (const parentIdx of frontier) {
      const parent = nodes[parentIdx];
      if (!parent) continue;

      // Compute legal hero steps from parent
      const legalHeroSteps: { move: MoveDir; step: HeroStep }[] = [];
      for (const hMove of ALL_MOVES) {
        const nextHero = stepCoord(parent.hero, hMove);
        if (!inBounds(nextHero)) continue;
        if (walls.has(coordKey(nextHero))) continue;
        if (beat < MAX_BEATS && sameCoord(nextHero, level.sweetheart)) continue;
        if (beat === MAX_BEATS && !sameCoord(nextHero, level.sweetheart)) {
          continue;
        }

        let hitBed = false;
        for (let i = 0; i < level.beds.length; i++) {
          const prevBed = prevBeds[i];
          const nextBed = nextBeds[i];
          if (!prevBed || !nextBed) continue;
          if (
            sameCoord(nextHero, nextBed) ||
            (sameCoord(nextHero, prevBed) && sameCoord(parent.hero, nextBed))
          ) {
            hitBed = true;
            break;
          }
        }
        if (hitBed) continue;

        const nextGotMed = parent.gotMed || sameCoord(nextHero, level.medicine);
        if (!nextGotMed) {
          const minNeeded =
            manhattan(nextHero, level.medicine) +
            manhattan(level.medicine, level.sweetheart);
          if (minNeeded > remainingBeats) continue;
        } else {
          if (manhattan(nextHero, level.sweetheart) > remainingBeats) continue;
        }

        legalHeroSteps.push({
          move: hMove,
          step: { hero: nextHero, gotMed: nextGotMed },
        });
      }

      if (legalHeroSteps.length === 0) continue;

      // Compute legal camera steps from parent
      const legalCamSteps: { move: MoveDir; camera: Coord }[] = [];
      for (const cMove of ALL_MOVES) {
        const nextCamera = stepCoord(parent.camera, cMove);
        if (!inBounds(nextCamera)) continue;
        if (walls.has(coordKey(nextCamera))) continue;
        legalCamSteps.push({ move: cMove, camera: nextCamera });
      }

      for (const hChoice of legalHeroSteps) {
        for (const cChoice of legalCamSteps) {
          if (isKeyShot && !inCameraFrame(hChoice.step.hero, cChoice.camera)) {
            continue;
          }

          const stateKey = `${hChoice.step.hero.x},${hChoice.step.hero.y},${hChoice.step.gotMed ? 1 : 0},${cChoice.camera.x},${cChoice.camera.y}`;
          if (seen.has(stateKey)) continue;
          seen.add(stateKey);
          visitedStates++;

          const newIdx = nodes.length;
          nodes.push({
            beat,
            hero: hChoice.step.hero,
            gotMed: hChoice.step.gotMed,
            camera: cChoice.camera,
            parentIdx,
            hMove: hChoice.move,
            cMove: cChoice.move,
          });
          nextFrontier.push(newIdx);
        }
      }
    }

    frontier = nextFrontier;
    if (frontier.length === 0) break;
  }

  for (const idx of frontier) {
    const goal = nodes[idx];
    if (!goal || !goal.gotMed || !sameCoord(goal.hero, level.sweetheart)) {
      continue;
    }

    const heroMoves: MoveDir[] = [];
    const cameraMoves: MoveDir[] = [];
    let cursor: JointNode | undefined = goal;
    while (cursor && cursor.parentIdx !== -1) {
      if (!cursor.hMove || !cursor.cMove) break;
      heroMoves.push(cursor.hMove);
      cameraMoves.push(cursor.cMove);
      cursor = nodes[cursor.parentIdx];
    }
    heroMoves.reverse();
    cameraMoves.reverse();

    const candidate: TakeSubmission = { heroMoves, cameraMoves };
    const verification = simulateTake(level, candidate);
    if (verification.valid && verification.stars === 3) {
      return {
        levelId: level.id,
        validLevel: true,
        levelErrors: [],
        solvable3Stars: true,
        solution: candidate,
        validHero3StarPathCount,
        visitedStates,
        durationMs: performance.now() - startTime,
      };
    }
  }

  return {
    levelId: level.id,
    validLevel: true,
    levelErrors: [],
    solvable3Stars: false,
    solution: null,
    validHero3StarPathCount,
    visitedStates,
    durationMs: performance.now() - startTime,
  };
}
