import type { EnemyKind } from '../sim/types';
import type { SpawnDef, WaveDef } from '../sim/waves';

function spawn(atSec: number, kind: EnemyKind, lane: number): SpawnDef {
  return { atSec, kind, lane };
}

/**
 * Волны первой карты. Дорожки нумеруются слева направо с нуля.
 * Сложность растёт числом и разнообразием мышей, новых правил по ходу не появляется.
 */
export const WAVES: readonly WaveDef[] = [
  // Волна 1 — обучение: три солдата по одному, с большими паузами.
  {
    spawns: [spawn(0, 'soldier', 2), spawn(9, 'soldier', 1), spawn(18, 'soldier', 3)],
  },
  // Волна 2 — солдаты по всем дорожкам.
  {
    spawns: [
      spawn(0, 'soldier', 0),
      spawn(4, 'soldier', 4),
      spawn(8, 'soldier', 2),
      spawn(12, 'soldier', 1),
      spawn(16, 'soldier', 3),
      spawn(20, 'soldier', 2),
      spawn(24, 'soldier', 0),
    ],
  },
  // Волна 3 — первые факельщики: постройки рядом начинают таять быстрее.
  {
    spawns: [
      spawn(0, 'soldier', 1),
      spawn(3, 'torch', 2),
      spawn(7, 'soldier', 3),
      spawn(11, 'soldier', 0),
      spawn(15, 'torch', 4),
      spawn(19, 'soldier', 2),
      spawn(23, 'soldier', 4),
      spawn(27, 'soldier', 1),
      spawn(30, 'soldier', 3),
    ],
  },
  // Волна 4 — тараны ломают стены.
  {
    spawns: [
      spawn(0, 'ram', 2),
      spawn(4, 'soldier', 0),
      spawn(7, 'soldier', 4),
      spawn(10, 'torch', 1),
      spawn(14, 'soldier', 3),
      spawn(18, 'ram', 0),
      spawn(22, 'soldier', 2),
      spawn(25, 'torch', 3),
      spawn(28, 'soldier', 1),
      spawn(31, 'soldier', 4),
      spawn(34, 'ram', 3),
    ],
  },
  // Волна 5 — всё сразу и плотнее.
  {
    spawns: [
      spawn(0, 'soldier', 0),
      spawn(2, 'soldier', 4),
      spawn(4, 'ram', 2),
      spawn(7, 'torch', 1),
      spawn(9, 'soldier', 3),
      spawn(12, 'soldier', 2),
      spawn(14, 'ram', 4),
      spawn(17, 'torch', 0),
      spawn(19, 'soldier', 1),
      spawn(22, 'soldier', 3),
      spawn(24, 'ram', 1),
      spawn(27, 'soldier', 0),
      spawn(29, 'torch', 3),
      spawn(32, 'soldier', 4),
      spawn(34, 'soldier', 2),
      spawn(37, 'ram', 3),
    ],
  },
];
