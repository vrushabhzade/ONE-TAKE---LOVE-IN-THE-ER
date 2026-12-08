import {
  GRID_SIZE,
  MAX_BEATS,
  type BeatTrace,
  type BedRoute,
  type BestScore,
  type Coord,
  type FailReason,
  type LevelDefinition,
  type MoveDir,
  type TakeResult,
  type TakeSubmission,
} from './types.ts';

export const MOVE_DELTAS: Readonly<Record<MoveDir, Coord>> = {
  U: { x: 0, y: -1 },
  D: { x: 0, y: 1 },
  L: { x: -1, y: 0 },
  R: { x: 1, y: 0 },
  W: { x: 0, y: 0 },
};

export const ALL_MOVES: readonly MoveDir[] = ['U', 'D', 'L', 'R', 'W'];

export function isMoveDir(value: unknown): value is MoveDir {
  return (
    value === 'U' ||
    value === 'D' ||
    value === 'L' ||
    value === 'R' ||
    value === 'W'
  );
}

export function sameCoord(a: Coord, b: Coord): boolean {
  return a.x === b.x && a.y === b.y;
}

export function coordKey(c: Coord): string {
  return `${c.x},${c.y}`;
}

export function inBounds(c: Coord): boolean {
  return (
    Number.isInteger(c.x) &&
    Number.isInteger(c.y) &&
    c.x >= 0 &&
    c.x < GRID_SIZE &&
    c.y >= 0 &&
    c.y < GRID_SIZE
  );
}

export function manhattan(a: Coord, b: Coord): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function stepCoord(c: Coord, dir: MoveDir): Coord {
  const delta = MOVE_DELTAS[dir];
  return { x: c.x + delta.x, y: c.y + delta.y };
}

export function directionBetween(from: Coord, to: Coord): MoveDir | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return 'W';
  if (dx === 0 && dy === -1) return 'U';
  if (dx === 0 && dy === 1) return 'D';
  if (dx === -1 && dy === 0) return 'L';
  if (dx === 1 && dy === 0) return 'R';
  return null;
}

export function movesToCoords(
  start: Coord,
  moves: readonly MoveDir[]
): Coord[] {
  const coords: Coord[] = [start];
  let current = start;
  for (const move of moves) {
    current = stepCoord(current, move);
    coords.push(current);
  }
  return coords;
}

export function coordsToMoves(
  start: Coord,
  steps: readonly Coord[]
): MoveDir[] | null {
  const moves: MoveDir[] = [];
  let prev = start;
  for (const step of steps) {
    const dir = directionBetween(prev, step);
    if (!dir) return null;
    moves.push(dir);
    prev = step;
  }
  return moves;
}

export function inCameraFrame(hero: Coord, camera: Coord): boolean {
  return Math.abs(hero.x - camera.x) <= 1 && Math.abs(hero.y - camera.y) <= 1;
}

export function getCameraFrameBounds(camera: Coord): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  return {
    minX: Math.max(0, camera.x - 1),
    maxX: Math.min(GRID_SIZE - 1, camera.x + 1),
    minY: Math.max(0, camera.y - 1),
    maxY: Math.min(GRID_SIZE - 1, camera.y + 1),
  };
}

export function getBedPositionAtBeat(bed: BedRoute, beat: number): Coord {
  if (bed.route.length === 0) {
    throw new Error(`Bed "${bed.id}" has an empty route`);
  }
  const idx = ((beat % bed.route.length) + bed.route.length) % bed.route.length;
  const pos = bed.route[idx];
  if (!pos) {
    throw new Error(`Bed "${bed.id}" missing position at index ${idx}`);
  }
  return pos;
}

export function getWallSet(level: LevelDefinition): Set<string> {
  const walls = new Set<string>();
  for (const w of level.walls) {
    walls.add(coordKey(w));
  }
  return walls;
}

export function validateLevel(level: LevelDefinition): string[] {
  const errors: string[] = [];
  const walls = new Set<string>();

  for (const w of level.walls) {
    if (!inBounds(w)) {
      errors.push(`Wall (${w.x},${w.y}) is out of bounds`);
    }
    const key = coordKey(w);
    if (walls.has(key)) {
      errors.push(`Duplicate wall at (${w.x},${w.y})`);
    }
    walls.add(key);
  }

  const checkOpen = (name: string, c: Coord) => {
    if (!inBounds(c)) {
      errors.push(`${name} (${c.x},${c.y}) is out of bounds`);
    }
    if (walls.has(coordKey(c))) {
      errors.push(`${name} (${c.x},${c.y}) cannot be on a wall`);
    }
  };

  checkOpen('heroStart', level.heroStart);
  checkOpen('cameraStart', level.cameraStart);
  checkOpen('medicine', level.medicine);
  checkOpen('sweetheart', level.sweetheart);

  if (sameCoord(level.heroStart, level.medicine)) {
    errors.push('heroStart and medicine cannot be on the same square');
  }
  if (sameCoord(level.heroStart, level.sweetheart)) {
    errors.push('heroStart and sweetheart cannot be on the same square');
  }
  if (sameCoord(level.medicine, level.sweetheart)) {
    errors.push('medicine and sweetheart cannot be on the same square');
  }

  if (level.keyShotBeats.length === 0) {
    errors.push('keyShotBeats must have at least one beat');
  }
  const seenKeyShots = new Set<number>();
  for (const beat of level.keyShotBeats) {
    if (!Number.isInteger(beat) || beat < 1 || beat > MAX_BEATS) {
      errors.push(`Invalid keyShotBeat: ${beat}`);
    }
    if (seenKeyShots.has(beat)) {
      errors.push(`Duplicate keyShotBeat: ${beat}`);
    }
    seenKeyShots.add(beat);
  }

  const seenBedIds = new Set<string>();
  for (const bed of level.beds) {
    if (seenBedIds.has(bed.id)) {
      errors.push(`Duplicate bed id: ${bed.id}`);
    }
    seenBedIds.add(bed.id);
    if (bed.route.length === 0) {
      errors.push(`Bed ${bed.id} has an empty route`);
      continue;
    }
    for (let i = 0; i < bed.route.length; i++) {
      const curr = bed.route[i];
      if (!curr) continue;
      if (!inBounds(curr)) {
        errors.push(`Bed ${bed.id} step ${i} (${curr.x},${curr.y}) out of bounds`);
      }
      if (walls.has(coordKey(curr))) {
        errors.push(`Bed ${bed.id} step ${i} (${curr.x},${curr.y}) overlaps a wall`);
      }
      const next = bed.route[(i + 1) % bed.route.length];
      if (next && manhattan(curr, next) > 1) {
        errors.push(
          `Bed ${bed.id} route jumps > 1 square between index ${i} and ${(i + 1) % bed.route.length}`
        );
      }
    }
    const bedStart = bed.route[0];
    if (bedStart && sameCoord(bedStart, level.heroStart)) {
      errors.push(`Bed ${bed.id} starts on heroStart at beat 0`);
    }
  }

  return errors;
}

export function validateMoves(
  level: LevelDefinition,
  heroMoves: readonly MoveDir[],
  cameraMoves: readonly MoveDir[]
): string | null {
  if (heroMoves.length !== MAX_BEATS) {
    return `Hero path must have exactly ${MAX_BEATS} beats (got ${heroMoves.length})`;
  }
  if (cameraMoves.length !== MAX_BEATS) {
    return `Camera path must have exactly ${MAX_BEATS} beats (got ${cameraMoves.length})`;
  }

  const walls = getWallSet(level);

  let hero = level.heroStart;
  let camera = level.cameraStart;

  if (!inBounds(hero) || walls.has(coordKey(hero))) {
    return 'Invalid level heroStart';
  }
  if (!inBounds(camera) || walls.has(coordKey(camera))) {
    return 'Invalid level cameraStart';
  }

  for (let i = 0; i < MAX_BEATS; i++) {
    const hMove = heroMoves[i];
    const cMove = cameraMoves[i];
    if (!isMoveDir(hMove)) {
      return `Invalid hero move at beat ${i + 1}`;
    }
    if (!isMoveDir(cMove)) {
      return `Invalid camera move at beat ${i + 1}`;
    }

    hero = stepCoord(hero, hMove);
    if (!inBounds(hero)) {
      return `Hero leaves the 6x6 set at beat ${i + 1}`;
    }
    if (walls.has(coordKey(hero))) {
      return `Hero hits a wall at (${hero.x},${hero.y}) on beat ${i + 1}`;
    }

    camera = stepCoord(camera, cMove);
    if (!inBounds(camera)) {
      return `Camera leaves the 6x6 set at beat ${i + 1}`;
    }
    if (walls.has(coordKey(camera))) {
      return `Camera hits a wall at (${camera.x},${camera.y}) on beat ${i + 1}`;
    }
  }

  return null;
}

function invalidTakeResult(validationError: string): TakeResult {
  return {
    valid: false,
    validationError,
    survived: false,
    failBeat: null,
    failReason: null,
    stars: 0,
    breakdown: {
      star1MedicineAndSurvived: false,
      star2SweetheartAtBeat8Only: false,
      star3AllKeyShotsFramed: false,
    },
    medicinePickedAtBeat: null,
    touchedSweetheartEarlyAtBeat: null,
    missedKeyShotBeats: [],
    trace: [],
  };
}

export function simulateTake(
  level: LevelDefinition,
  submission: TakeSubmission
): TakeResult {
  const validationError = validateMoves(
    level,
    submission.heroMoves,
    submission.cameraMoves
  );
  if (validationError !== null) {
    return invalidTakeResult(validationError);
  }

  const keyShotSet = new Set(level.keyShotBeats);

  let hero = level.heroStart;
  let camera = level.cameraStart;
  let beds = level.beds.map((b) => getBedPositionAtBeat(b, 0));

  // Check beat 0 bed collision just in case a custom level puts a bed on heroStart
  for (const bedPos of beds) {
    if (sameCoord(hero, bedPos)) {
      return {
        valid: true,
        validationError: null,
        survived: false,
        failBeat: 0,
        failReason: 'bed-collision',
        stars: 0,
        breakdown: {
          star1MedicineAndSurvived: false,
          star2SweetheartAtBeat8Only: false,
          star3AllKeyShotsFramed: false,
        },
        medicinePickedAtBeat: null,
        touchedSweetheartEarlyAtBeat: null,
        missedKeyShotBeats: [...level.keyShotBeats],
        trace: [
          {
            beat: 0,
            hero,
            camera,
            beds,
            inFrame: inCameraFrame(hero, camera),
            isKeyShot: false,
            keyShotSuccess: null,
            pickedMedicineThisBeat: false,
            failedHere: true,
            failReason: 'bed-collision',
          },
        ],
      };
    }
  }

  const trace: BeatTrace[] = [
    {
      beat: 0,
      hero,
      camera,
      beds,
      inFrame: inCameraFrame(hero, camera),
      isKeyShot: false,
      keyShotSuccess: null,
      pickedMedicineThisBeat: false,
      failedHere: false,
      failReason: null,
    },
  ];

  let medicinePickedAtBeat: number | null = null;
  let touchedSweetheartEarlyAtBeat: number | null = null;
  const missedKeyShotBeats: number[] = [];

  for (let beat = 1; beat <= MAX_BEATS; beat++) {
    const hMove = submission.heroMoves[beat - 1];
    const cMove = submission.cameraMoves[beat - 1];
    if (!hMove || !cMove) {
      return invalidTakeResult(`Missing move at beat ${beat}`);
    }

    const nextHero = stepCoord(hero, hMove);
    const nextCamera = stepCoord(camera, cMove);
    const nextBeds = level.beds.map((b) => getBedPositionAtBeat(b, beat));

    let failReason: FailReason | null = null;
    for (let i = 0; i < level.beds.length; i++) {
      const prevBed = beds[i];
      const nextBed = nextBeds[i];
      if (!prevBed || !nextBed) continue;

      if (sameCoord(nextHero, nextBed)) {
        failReason = 'bed-collision';
        break;
      }
      if (sameCoord(nextHero, prevBed) && sameCoord(hero, nextBed)) {
        failReason = 'bed-swap';
        break;
      }
    }

    const isKeyShot = keyShotSet.has(beat);
    const framed = inCameraFrame(nextHero, nextCamera);

    if (failReason !== null) {
      trace.push({
        beat,
        hero: nextHero,
        camera: nextCamera,
        beds: nextBeds,
        inFrame: framed,
        isKeyShot,
        keyShotSuccess: isKeyShot ? false : null,
        pickedMedicineThisBeat: false,
        failedHere: true,
        failReason,
      });

      return {
        valid: true,
        validationError: null,
        survived: false,
        failBeat: beat,
        failReason,
        stars: 0,
        breakdown: {
          star1MedicineAndSurvived: false,
          star2SweetheartAtBeat8Only: false,
          star3AllKeyShotsFramed: false,
        },
        medicinePickedAtBeat,
        touchedSweetheartEarlyAtBeat,
        missedKeyShotBeats: level.keyShotBeats.filter(
          (b) => b >= beat || missedKeyShotBeats.includes(b)
        ),
        trace,
      };
    }

    let pickedMedicineThisBeat = false;
    if (medicinePickedAtBeat === null && sameCoord(nextHero, level.medicine)) {
      medicinePickedAtBeat = beat;
      pickedMedicineThisBeat = true;
    }

    if (
      beat < MAX_BEATS &&
      sameCoord(nextHero, level.sweetheart) &&
      touchedSweetheartEarlyAtBeat === null
    ) {
      touchedSweetheartEarlyAtBeat = beat;
    }

    let keyShotSuccess: boolean | null = null;
    if (isKeyShot) {
      keyShotSuccess = framed;
      if (!framed) {
        missedKeyShotBeats.push(beat);
      }
    }

    trace.push({
      beat,
      hero: nextHero,
      camera: nextCamera,
      beds: nextBeds,
      inFrame: framed,
      isKeyShot,
      keyShotSuccess,
      pickedMedicineThisBeat,
      failedHere: false,
      failReason: null,
    });

    hero = nextHero;
    camera = nextCamera;
    beds = nextBeds;
  }

  const star1 = medicinePickedAtBeat !== null;
  const star2 =
    sameCoord(hero, level.sweetheart) && touchedSweetheartEarlyAtBeat === null;
  const star3 = missedKeyShotBeats.length === 0;

  const starCount = (star1 ? 1 : 0) + (star2 ? 1 : 0) + (star3 ? 1 : 0);
  const stars: 0 | 1 | 2 | 3 =
    starCount === 3 ? 3 : starCount === 2 ? 2 : starCount === 1 ? 1 : 0;

  return {
    valid: true,
    validationError: null,
    survived: true,
    failBeat: null,
    failReason: null,
    stars,
    breakdown: {
      star1MedicineAndSurvived: star1,
      star2SweetheartAtBeat8Only: star2,
      star3AllKeyShotsFramed: star3,
    },
    medicinePickedAtBeat,
    touchedSweetheartEarlyAtBeat,
    missedKeyShotBeats,
    trace,
  };
}

export function isBetterBestScore(
  candidate: BestScore,
  current: BestScore | null
): boolean {
  if (!current) return true;
  if (candidate.stars !== current.stars) {
    return candidate.stars > current.stars;
  }
  return candidate.takesUsed < current.takesUsed;
}
