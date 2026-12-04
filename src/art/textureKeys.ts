import type { BuildingKind, EnemyKind } from '../sim/types';

/** Ключи текстур. Сами текстуры рисует код в textures.ts, файлов-ассетов для них нет. */
export const ENEMY_TEXTURE: Readonly<Record<EnemyKind, string>> = {
  soldier: 'tex-mouse-soldier',
  torch: 'tex-mouse-torch',
  ram: 'tex-mouse-ram',
  king: 'tex-mouse-king',
};

export const BUILDING_TEXTURE: Readonly<Record<BuildingKind, string>> = {
  snowman: 'tex-snowman',
  wall: 'tex-wall',
  nutcracker: 'tex-nutcracker',
};

export const SNOWBALL_TEXTURE = 'tex-snowball';
