import type { BlockDef, BlockMaterial, LevelDef, MouseDef } from './level';

const GROUND_Y = 800;
const PILLAR_W = 24;
const PLANK_H = 22;
const CUBE = 44;

/** Стойка, стоящая низом на y = bottom. */
function pillar(material: BlockMaterial, x: number, bottom: number, height: number): BlockDef {
  return { material, x, y: bottom - height / 2, width: PILLAR_W, height, angle: 0 };
}

/** Перекладина, лежащая низом на y = bottom. */
function plank(material: BlockMaterial, x: number, bottom: number, width: number): BlockDef {
  return { material, x, y: bottom - PLANK_H / 2, width, height: PLANK_H, angle: 0 };
}

function cube(material: BlockMaterial, x: number, bottom: number): BlockDef {
  return { material, x, y: bottom - CUBE / 2, width: CUBE, height: CUBE, angle: 0 };
}

const FLOOR_1 = GROUND_Y - 150;
const FLOOR_2 = FLOOR_1 - PLANK_H - 110;
const TOP = FLOOR_2 - PLANK_H;

/**
 * Уровень 1 «Ледяная застава». Две башни — деревянная и ледяная — держат
 * верхний ярус, на котором сидит Мышиный король.
 */
export const LEVEL_1: LevelDef = {
  id: 'level-1',
  world: { width: 1600, height: 900, groundY: GROUND_Y },
  sling: { x: 330, y: 628 },
  shots: 4,
  blocks: [
    // Левая башня: дерево.
    pillar('wood', 1068, GROUND_Y, 150),
    pillar('wood', 1192, GROUND_Y, 150),
    plank('wood', 1130, FLOOR_1, 170),
    // Правая башня: лёд.
    pillar('ice', 1258, GROUND_Y, 150),
    pillar('ice', 1382, GROUND_Y, 150),
    plank('ice', 1320, FLOOR_1, 170),
    // Верхний ярус.
    pillar('wood', 1180, FLOOR_1 - PLANK_H, 110),
    pillar('wood', 1270, FLOOR_1 - PLANK_H, 110),
    plank('wood', 1225, FLOOR_2, 200),
    cube('ice', 1074, FLOOR_1 - PLANK_H),
    cube('ice', 1376, FLOOR_1 - PLANK_H),
  ],
  mice: [
    // y — центр тела: половина высоты мыши над опорой (размеры в config/sling.ts).
    { id: 'soldier', kind: 'soldier', x: 1130, y: GROUND_Y - 46 },
    { id: 'helmet', kind: 'helmet', x: 1320, y: GROUND_Y - 44 },
    { id: 'king', kind: 'king', x: 1225, y: TOP - 57 },
  ] satisfies readonly MouseDef[],
};
