import { MAX_TAKES, type LevelDefinition, type TakeResult } from '../../shared/game/types.ts';

export function buildSpoilerFreeShareText(
  level: LevelDefinition,
  dateKey: string,
  result: TakeResult,
  takesUsed: number
): string {
  const starRow = [1, 2, 3]
    .map((i) => (i <= result.stars ? '★' : '☆'))
    .join('');

  const medBadge = result.breakdown.star1MedicineAndSurvived ? '✅' : '❌';
  const heartBadge = result.breakdown.star2SweetheartAtBeat8Only ? '✅' : '❌';
  const camBadge = result.breakdown.star3AllKeyShotsFramed ? '✅' : '❌';

  const keyBeatChips = level.keyShotBeats
    .map((beat) => {
      const hit =
        result.survived && !result.missedKeyShotBeats.includes(beat);
      return `B${beat}${hit ? '●' : '○'}`;
    })
    .join(' ');

  return [
    `🎬 One Take: Love in the ER — Scene #${level.sceneNumber} (${dateKey})`,
    `"${level.title}"`,
    `${starRow} (${result.stars}/3) · Take ${takesUsed}/${MAX_TAKES}`,
    `🩺 ${medBadge}  💘 ${heartBadge}  🎥 ${camBadge}  [${keyBeatChips}]`,
  ].join('\n');
}
