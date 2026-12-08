import scene01 from './scene-01.json' with { type: 'json' };
import scene02 from './scene-02.json' with { type: 'json' };
import scene03 from './scene-03.json' with { type: 'json' };
import scene04 from './scene-04.json' with { type: 'json' };
import scene05 from './scene-05.json' with { type: 'json' };
import scene06 from './scene-06.json' with { type: 'json' };
import scene07 from './scene-07.json' with { type: 'json' };
import type { LevelDefinition } from '../game/types.ts';

export const LEVELS: readonly LevelDefinition[] = [
  scene01,
  scene02,
  scene03,
  scene04,
  scene05,
  scene06,
  scene07,
];

export function getLevelById(id: string): LevelDefinition | undefined {
  return LEVELS.find((lvl) => lvl.id === id);
}

export function getLevelBySceneNumber(
  sceneNumber: number
): LevelDefinition | undefined {
  return LEVELS.find((lvl) => lvl.sceneNumber === sceneNumber);
}
