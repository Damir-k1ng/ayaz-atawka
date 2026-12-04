import type { ScoreRules } from '../sim/score';
import type { BuildingKind, EnemyKind } from '../sim/types';
import { MAX_FRAME_DELTA_SEC } from './gameConfig';

export interface EnemyStats {
  readonly hp: number;
  readonly speedCellsPerSec: number;
  /** Урон по теплу постройки в секунду, пока мышь её грызёт. */
  readonly gnawDps: number;
  /** Множитель урона по стенам. */
  readonly wallDamageMul: number;
  /** Мышь с факелом: аура таяния вокруг и сжигание слоя снега под собой. */
  readonly hasTorch: boolean;
  /** Сколько жизней ёлки забирает мышь, дойдя до низа. */
  readonly livesStolen: number;
}

export interface BuildingStats {
  readonly cost: number;
  readonly maxHeat: number;
  /** Тает ли постройка сама и от факелов. Дерево не тает. */
  readonly melts: boolean;
  readonly isRepairable: boolean;
  /** Можно ли поставить командой build. Щелкунчик ставится отдельно, один раз. */
  readonly isBuildable: boolean;
}

export interface Balance {
  readonly enemies: Readonly<Record<EnemyKind, EnemyStats>>;
  readonly buildings: Readonly<Record<BuildingKind, BuildingStats>>;
  readonly snowman: {
    readonly damage: number;
    readonly cooldownSec: number;
    readonly projectileSpeedCellsPerSec: number;
  };
  /** Мышь останавливается и грызёт, когда до постройки остаётся не больше этой доли клетки. */
  readonly blockDistanceCells: number;
  /** Где появляется мышь: чуть выше верхнего края поля. */
  readonly spawnY: number;
  readonly maxEnemies: number;
  /** Предел шага времени ядра: защита от «проскока» сквозь постройки на длинном кадре. */
  readonly maxStepSec: number;
  readonly waves: {
    readonly firstDelaySec: number;
    readonly intermissionSec: number;
  };
  readonly score: ScoreRules;
}

export const ENEMY_KINDS: readonly EnemyKind[] = ['soldier', 'torch', 'ram', 'king'];

/** Стартовые значения из ТЗ. Скорости подбираются плейтестом и тест-ботами. */
export const BALANCE: Balance = {
  enemies: {
    soldier: {
      hp: 30,
      speedCellsPerSec: 0.42,
      gnawDps: 6,
      wallDamageMul: 1,
      hasTorch: false,
      livesStolen: 1,
    },
    torch: {
      hp: 25,
      speedCellsPerSec: 0.3,
      gnawDps: 0,
      wallDamageMul: 1,
      hasTorch: true,
      livesStolen: 1,
    },
    ram: {
      hp: 90,
      speedCellsPerSec: 0.36,
      gnawDps: 12,
      wallDamageMul: 2,
      hasTorch: false,
      livesStolen: 1,
    },
    king: {
      hp: 800,
      speedCellsPerSec: 0.12,
      gnawDps: 20,
      wallDamageMul: 2,
      hasTorch: false,
      livesStolen: 5,
    },
  },
  buildings: {
    snowman: { cost: 25, maxHeat: 60, melts: true, isRepairable: true, isBuildable: true },
    wall: { cost: 15, maxHeat: 150, melts: true, isRepairable: true, isBuildable: true },
    nutcracker: { cost: 0, maxHeat: 200, melts: false, isRepairable: false, isBuildable: false },
  },
  snowman: { damage: 10, cooldownSec: 1, projectileSpeedCellsPerSec: 7 },
  blockDistanceCells: 0.1,
  spawnY: -0.6,
  maxEnemies: 40,
  maxStepSec: MAX_FRAME_DELTA_SEC,
  waves: { firstDelaySec: 4, intermissionSec: 5 },
  score: { perKill: 10, perSnow: 1, perLife: 100, speedBonusPerSec: 2, parTimeSec: 420 },
};
