/** Общие типы ядра боя. Здесь нет Phaser: всё в клетках и секундах. */

export type EnemyKind = 'soldier' | 'torch' | 'ram' | 'king';
export type BuildingKind = 'snowman' | 'wall' | 'nutcracker';

export interface CellRef {
  readonly col: number;
  readonly row: number;
}

/** Мышь. `y` — положение её носа по дорожке в клетках: 0 — верх поля, растёт вниз к ёлке. */
export interface Enemy {
  readonly id: number;
  readonly kind: EnemyKind;
  readonly lane: number;
  y: number;
  hp: number;
  isBlocked: boolean;
}

/** Постройка занимает клетку целиком. `heat` — тепло (здоровье снега), 0 значит растаяла. */
export interface Building {
  readonly id: number;
  readonly kind: BuildingKind;
  readonly col: number;
  readonly row: number;
  readonly maxHeat: number;
  heat: number;
  cooldownSec: number;
}

/** Снежок летит вверх по дорожке. */
export interface Projectile {
  readonly id: number;
  readonly lane: number;
  readonly damage: number;
  y: number;
}

export type BattlePhase = 'playing' | 'won' | 'lost';
export type WavePhase = 'intermission' | 'active';

export type BattleCommand =
  | { readonly type: 'shovel'; readonly col: number; readonly row: number }
  | {
      readonly type: 'build';
      readonly kind: BuildingKind;
      readonly col: number;
      readonly row: number;
    }
  | { readonly type: 'repair'; readonly col: number; readonly row: number }
  | { readonly type: 'nextWave' };

export type RejectReason =
  | 'game_over'
  | 'out_of_bounds'
  | 'cell_occupied'
  | 'no_building'
  | 'no_snow_on_cell'
  | 'not_enough_snow'
  | 'already_full'
  | 'not_repairable'
  | 'not_buildable'
  | 'wave_in_progress';

export type CommandResult =
  { readonly ok: true } | { readonly ok: false; readonly reason: RejectReason };

export type DestroyCause = 'melt' | 'gnaw';

/** События для сцены: звук, эффекты, вибро. Ядро их только копит, сцена забирает через drainEvents(). */
export type BattleEvent =
  | {
      readonly type: 'snowGained';
      readonly amount: number;
      readonly col: number;
      readonly row: number;
    }
  | { readonly type: 'snowfall'; readonly col: number; readonly row: number }
  | { readonly type: 'layerBurned'; readonly col: number; readonly row: number }
  | { readonly type: 'built'; readonly id: number; readonly kind: BuildingKind }
  | { readonly type: 'repaired'; readonly id: number }
  | { readonly type: 'buildingDestroyed'; readonly id: number; readonly cause: DestroyCause }
  | { readonly type: 'shot'; readonly lane: number }
  | { readonly type: 'enemySpawned'; readonly id: number; readonly kind: EnemyKind }
  | { readonly type: 'enemyHit'; readonly id: number }
  | { readonly type: 'enemyKilled'; readonly id: number; readonly kind: EnemyKind }
  | { readonly type: 'lifeLost'; readonly livesLeft: number }
  | { readonly type: 'waveStarted'; readonly wave: number }
  | { readonly type: 'waveCleared'; readonly wave: number }
  | { readonly type: 'won' }
  | { readonly type: 'lost' };
