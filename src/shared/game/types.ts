export const GRID_SIZE = 6;
export const MAX_BEATS = 8;
export const MAX_TAKES = 5;

export type Coord = {
  readonly x: number;
  readonly y: number;
};

export type MoveDir = 'U' | 'D' | 'L' | 'R' | 'W';

export type BedRoute = {
  readonly id: string;
  readonly label?: string;
  readonly route: readonly Coord[];
};

export type LevelDefinition = {
  readonly id: string;
  readonly sceneNumber: number;
  readonly title: string;
  readonly subtitle: string;
  readonly hint?: string;
  readonly walls: readonly Coord[];
  readonly heroStart: Coord;
  readonly cameraStart: Coord;
  readonly medicine: Coord;
  readonly sweetheart: Coord;
  readonly beds: readonly BedRoute[];
  readonly keyShotBeats: readonly number[];
};

export type TakeSubmission = {
  readonly heroMoves: readonly MoveDir[];
  readonly cameraMoves: readonly MoveDir[];
};

export type FailReason = 'bed-collision' | 'bed-swap';

export type BeatTrace = {
  readonly beat: number;
  readonly hero: Coord;
  readonly camera: Coord;
  readonly beds: readonly Coord[];
  readonly inFrame: boolean;
  readonly isKeyShot: boolean;
  readonly keyShotSuccess: boolean | null;
  readonly pickedMedicineThisBeat: boolean;
  readonly failedHere: boolean;
  readonly failReason: FailReason | null;
};

export type StarBreakdown = {
  readonly star1MedicineAndSurvived: boolean;
  readonly star2SweetheartAtBeat8Only: boolean;
  readonly star3AllKeyShotsFramed: boolean;
};

export type TakeResult = {
  readonly valid: boolean;
  readonly validationError: string | null;
  readonly survived: boolean;
  readonly failBeat: number | null;
  readonly failReason: FailReason | null;
  readonly stars: 0 | 1 | 2 | 3;
  readonly breakdown: StarBreakdown;
  readonly medicinePickedAtBeat: number | null;
  readonly touchedSweetheartEarlyAtBeat: number | null;
  readonly missedKeyShotBeats: readonly number[];
  readonly trace: readonly BeatTrace[];
};

export type BestScore = {
  readonly stars: 0 | 1 | 2 | 3;
  readonly takesUsed: number;
};
