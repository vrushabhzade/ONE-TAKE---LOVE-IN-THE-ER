import {
  coordKey,
  getBedPositionAtBeat,
  getCameraFrameBounds,
  inCameraFrame,
  manhattan,
  sameCoord,
} from '../../shared/game/engine.ts';
import {
  GRID_SIZE,
  MAX_BEATS,
  type BeatTrace,
  type Coord,
  type LevelDefinition,
} from '../../shared/game/types.ts';
import {
  BedCutout,
  CameraCutout,
  HeroCutout,
  MedicineCutout,
  SweetheartCutout,
} from './PaperIcons.tsx';

export type ActiveActor = 'hero' | 'camera';

type StageGridProps = {
  readonly level: LevelDefinition;
  readonly activeActor: ActiveActor;
  readonly heroCoords: readonly Coord[];
  readonly cameraCoords: readonly Coord[];
  readonly isReplaying: boolean;
  readonly replayStep: BeatTrace | null;
  readonly previewBeat: number | null;
  readonly onCellTap: (coord: Coord) => void;
};

function buildPolylinePoints(coords: readonly Coord[]): string {
  return coords.map((c) => `${c.x * 100 + 50},${c.y * 100 + 50}`).join(' ');
}

export function StageGrid({
  level,
  activeActor,
  heroCoords,
  cameraCoords,
  isReplaying,
  replayStep,
  previewBeat,
  onCellTap,
}: StageGridProps) {
  const wallSet = new Set(level.walls.map(coordKey));

  const heroTip = heroCoords[heroCoords.length - 1] ?? level.heroStart;
  const cameraTip = cameraCoords[cameraCoords.length - 1] ?? level.cameraStart;

  const shownHero: Coord = isReplaying && replayStep
    ? replayStep.hero
    : previewBeat !== null
      ? (heroCoords[Math.min(previewBeat, heroCoords.length - 1)] ?? heroTip)
      : heroTip;

  const shownCamera: Coord = isReplaying && replayStep
    ? replayStep.camera
    : previewBeat !== null
      ? (cameraCoords[Math.min(previewBeat, cameraCoords.length - 1)] ??
        cameraTip)
      : cameraTip;

  const shownBeds: readonly Coord[] = isReplaying && replayStep
    ? replayStep.beds
    : level.beds.map((bed) =>
        getBedPositionAtBeat(bed, previewBeat ?? 0)
      );

  const medicineCollected = isReplaying && replayStep
    ? replayStep.pickedMedicineThisBeat ||
      heroCoords
        .slice(1, replayStep.beat + 1)
        .some((c) => sameCoord(c, level.medicine))
    : previewBeat !== null
      ? heroCoords
          .slice(1, Math.min(previewBeat, heroCoords.length - 1) + 1)
          .some((c) => sameCoord(c, level.medicine))
      : heroCoords.slice(1).some((c) => sameCoord(c, level.medicine));

  const frameBounds = getCameraFrameBounds(shownCamera);
  const frameLeftPct = (frameBounds.minX / GRID_SIZE) * 100;
  const frameTopPct = (frameBounds.minY / GRID_SIZE) * 100;
  const frameWidthPct =
    ((frameBounds.maxX - frameBounds.minX + 1) / GRID_SIZE) * 100;
  const frameHeightPct =
    ((frameBounds.maxY - frameBounds.minY + 1) / GRID_SIZE) * 100;

  const isCurrentKeyShot =
    (isReplaying && replayStep?.isKeyShot) ||
    (previewBeat !== null && level.keyShotBeats.includes(previewBeat));

  const heroInFrameNow = inCameraFrame(shownHero, shownCamera);

  // Beat numbers map per square (beats 1..8)
  const heroBeatBadges = new Map<string, number[]>();
  for (let b = 1; b < heroCoords.length; b++) {
    const c = heroCoords[b];
    if (!c) continue;
    const k = coordKey(c);
    const list = heroBeatBadges.get(k);
    if (list) list.push(b);
    else heroBeatBadges.set(k, [b]);
  }

  const cameraBeatBadges = new Map<string, number[]>();
  for (let b = 1; b < cameraCoords.length; b++) {
    const c = cameraCoords[b];
    if (!c) continue;
    const k = coordKey(c);
    const list = cameraBeatBadges.get(k);
    if (list) list.push(b);
    else cameraBeatBadges.set(k, [b]);
  }

  // Planning tap targets
  const activeCoords = activeActor === 'hero' ? heroCoords : cameraCoords;
  const activeLen = activeCoords.length - 1; // beats planned so far (0..8)
  const activeTip = activeCoords[activeLen] ?? level.heroStart;
  const canPlanMore = !isReplaying && activeLen < MAX_BEATS;

  const cells: Coord[] = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      cells.push({ x, y });
    }
  }

  return (
    <div className="relative w-[min(92vw,44dvh,384px)] aspect-square rounded-xl bg-[#FAF2E4] border-2 border-[#C8B392] stage-spotlight overflow-hidden shrink-0">
      {/* 6x6 Tile Floor + Interactive Buttons */}
      <div className="grid grid-cols-6 grid-rows-6 w-full h-full">
        {cells.map((cell) => {
          const key = coordKey(cell);
          const isWall = wallSet.has(key);
          const isCheckerLight = (cell.x + cell.y) % 2 === 0;
          const isMed = sameCoord(cell, level.medicine);
          const isSweetheart = sameCoord(cell, level.sweetheart);

          const distFromTip = manhattan(cell, activeTip);
          const isAdjacentTarget =
            canPlanMore && !isWall && distFromTip === 1;
          const isWaitTarget =
            canPlanMore && !isWall && distFromTip === 0;

          const hBadges = heroBeatBadges.get(key) ?? [];
          const cBadges = cameraBeatBadges.get(key) ?? [];

          const isFailedCell =
            isReplaying &&
            replayStep?.failedHere &&
            sameCoord(cell, replayStep.hero);

          const bedIdx = shownBeds.findIndex((b) => sameCoord(b, cell));
          const hasHeroHere = sameCoord(shownHero, cell);
          const hasCamHere = sameCoord(shownCamera, cell);

          return (
            <button
              key={key}
              type="button"
              onClick={() => onCellTap(cell)}
              disabled={isReplaying}
              aria-label={`Row ${cell.y + 1} Column ${cell.x + 1}${
                isWall ? ', wall' : ''
              }${isMed ? ', medicine' : ''}${
                isSweetheart ? ', sweetheart' : ''
              }${bedIdx >= 0 ? ', rolling bed' : ''}`}
              className={`relative min-h-[44px] min-w-[44px] border-[0.5px] border-[#DFCFAF] flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                isWall
                  ? 'cardboard-wall cursor-not-allowed'
                  : isCheckerLight
                    ? 'bg-[#FAF2E4]'
                    : 'bg-[#F2E5CE]'
              } ${
                isAdjacentTarget
                  ? activeActor === 'hero'
                    ? 'hover:bg-[#CCFBF1]/70 active:bg-[#99F6E4] cursor-pointer'
                    : 'hover:bg-[#FEF3C7]/80 active:bg-[#FDE68A] cursor-pointer'
                  : isWaitTarget
                    ? 'cursor-pointer'
                    : ''
              } ${isFailedCell ? 'bg-[#FECACA] ring-2 ring-inset ring-[#DC2626]' : ''}`}
            >
              {/* Static Props: Medicine & Sweetheart */}
              {isMed && !isWall ? (
                <div className="pointer-events-none z-10">
                  <MedicineCutout
                    className="w-6 h-6 sm:w-7 sm:h-7"
                    collected={medicineCollected}
                  />
                </div>
              ) : null}

              {isSweetheart && !isWall ? (
                <div className="pointer-events-none z-10 flex flex-col items-center">
                  <SweetheartCutout className="w-7 h-7 sm:w-8 sm:h-8" />
                </div>
              ) : null}

              {/* Adjacent / Wait interactive affordance */}
              {isAdjacentTarget ? (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-1.5 rounded-lg border-2 border-dashed ${
                    activeActor === 'hero'
                      ? 'border-[#0F766E]/45'
                      : 'border-[#D97706]/55'
                  }`}
                />
              ) : null}

              {isWaitTarget ? (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0.5 left-0.5 text-[9px] font-black px-1 rounded ${
                    activeActor === 'hero'
                      ? 'bg-[#0F766E] text-[#FAF2E4]'
                      : 'bg-[#D97706] text-[#FAF2E4]'
                  }`}
                >
                  WAIT
                </span>
              ) : null}

              {/* Hero Beat Numbers (bottom-left teal circles) */}
              {hBadges.length > 0 ? (
                <span
                  className={`pointer-events-none absolute bottom-0.5 left-0.5 z-20 px-1 min-w-[16px] h-[16px] rounded-full text-[9px] leading-[16px] font-black text-center shadow ${
                    activeActor === 'hero' || isReplaying
                      ? 'bg-[#0F766E] text-[#FAF2E4]'
                      : 'bg-[#0F766E]/55 text-[#FAF2E4]'
                  }`}
                >
                  {hBadges.join(',')}
                </span>
              ) : null}

              {/* Camera Beat Numbers (top-right amber squares) */}
              {cBadges.length > 0 ? (
                <span
                  className={`pointer-events-none absolute top-0.5 right-0.5 z-20 px-1 min-w-[16px] h-[16px] rounded-sm text-[9px] leading-[16px] font-black text-center shadow ${
                    activeActor === 'camera' || isReplaying
                      ? 'bg-[#D97706] text-[#FAF2E4]'
                      : 'bg-[#D97706]/55 text-[#FAF2E4]'
                  }`}
                >
                  {cBadges.join(',')}
                </span>
              ) : null}

              {/* Rolling Bed */}
              {bedIdx >= 0 ? (
                <div className="pointer-events-none z-20">
                  <BedCutout className="w-7 h-7 sm:w-8 sm:h-8" />
                </div>
              ) : null}

              {/* Hero Cutout (offset slightly if sharing square with Camera) */}
              {hasHeroHere ? (
                <div
                  className={`pointer-events-none z-30 transition-transform motion-safe-animate ${
                    hasCamHere ? '-translate-x-1.5 translate-y-1 scale-90' : ''
                  }`}
                >
                  <HeroCutout className="w-7 h-7 sm:w-8 sm:h-8" />
                </div>
              ) : null}

              {/* Camera Cutout */}
              {hasCamHere ? (
                <div
                  className={`pointer-events-none z-30 transition-transform motion-safe-animate ${
                    hasHeroHere ? 'translate-x-1.5 -translate-y-1.5 scale-90' : ''
                  }`}
                >
                  <CameraCutout className="w-7 h-7 sm:w-8 sm:h-8" />
                </div>
              ) : null}

              {/* Crash marker on failed beat */}
              {isFailedCell ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center text-lg font-black text-[#DC2626] drop-shadow"
                >
                  💥
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* SVG Overlay: Bed Routes + Hero & Camera Path Lines */}
      <svg
        viewBox="0 0 600 600"
        className="pointer-events-none absolute inset-0 w-full h-full z-10"
        aria-hidden="true"
      >
        {/* Rolling Bed visible routes */}
        {level.beds.map((bed) => {
          const closedRoute =
            bed.route.length > 1
              ? [...bed.route, bed.route[0]].filter(
                  (c): c is Coord => c !== undefined
                )
              : bed.route;
          return (
            <g key={bed.id}>
              <polyline
                points={buildPolylinePoints(closedRoute)}
                fill="none"
                stroke="#64748B"
                strokeWidth="5"
                strokeDasharray="8 7"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.55"
              />
              {bed.route.map((pt, idx) => (
                <circle
                  key={`${bed.id}-${idx}`}
                  cx={pt.x * 100 + 50}
                  cy={pt.y * 100 + 50}
                  r="4"
                  fill="#475569"
                  opacity="0.6"
                />
              ))}
            </g>
          );
        })}

        {/* Hero Planned Path */}
        {heroCoords.length > 1 ? (
          <polyline
            points={buildPolylinePoints(heroCoords)}
            fill="none"
            stroke="#0F766E"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={activeActor === 'hero' || isReplaying ? 0.85 : 0.35}
          />
        ) : null}

        {/* Camera Planned Path */}
        {cameraCoords.length > 1 ? (
          <polyline
            points={buildPolylinePoints(cameraCoords)}
            fill="none"
            stroke="#D97706"
            strokeWidth="5"
            strokeDasharray="10 7"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={activeActor === 'camera' || isReplaying ? 0.9 : 0.38}
          />
        ) : null}
      </svg>

      {/* Camera 3x3 Warm Spotlight Frame (clipped at grid edges) */}
      <div
        aria-hidden="true"
        style={{
          left: `${frameLeftPct}%`,
          top: `${frameTopPct}%`,
          width: `${frameWidthPct}%`,
          height: `${frameHeightPct}%`,
        }}
        className={`pointer-events-none absolute z-20 transition-all duration-300 ease-out motion-safe-animate rounded-lg ${
          isCurrentKeyShot
            ? heroInFrameNow
              ? 'bg-[#F59E0B]/25 border-[3px] border-[#059669] shadow-[inset_0_0_16px_rgba(16,185,129,0.35)]'
              : 'bg-[#DC2626]/20 border-[3px] border-[#DC2626]'
            : activeActor === 'camera' || isReplaying || previewBeat !== null
              ? 'bg-[#F59E0B]/18 border-2 border-[#D97706]'
              : 'bg-[#F59E0B]/8 border border-dashed border-[#D97706]/55'
        }`}
      >
        {/* Viewfinder corner brackets */}
        <span className="absolute top-1 left-1 w-2.5 h-2.5 border-t-2 border-l-2 border-[#B45309]" />
        <span className="absolute top-1 right-1 w-2.5 h-2.5 border-t-2 border-r-2 border-[#B45309]" />
        <span className="absolute bottom-1 left-1 w-2.5 h-2.5 border-b-2 border-l-2 border-[#B45309]" />
        <span className="absolute bottom-1 right-1 w-2.5 h-2.5 border-b-2 border-r-2 border-[#B45309]" />
      </div>
    </div>
  );
}
