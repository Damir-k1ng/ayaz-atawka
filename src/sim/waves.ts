import type { EnemyKind } from './types';

/** Одно появление мыши: когда (секунды от начала волны), кто и на какой дорожке. */
export interface SpawnDef {
  readonly atSec: number;
  readonly kind: EnemyKind;
  readonly lane: number;
}

export interface WaveDef {
  readonly spawns: readonly SpawnDef[];
}

export interface WaveLimits {
  readonly lanes: number;
  readonly maxEnemies: number;
  readonly knownKinds: readonly EnemyKind[];
}

/** Время последнего появления в волне. Пустая волна длится 0 секунд. */
export function waveSpawnSpanSec(wave: WaveDef): number {
  return wave.spawns.reduce((latest, spawn) => Math.max(latest, spawn.atSec), 0);
}

/**
 * Проверяет данные волн. Возвращает список проблем, пустой список значит «всё в порядке».
 * Ядро боя читает появления по порядку, поэтому время в волне обязано не убывать.
 */
export function validateWaves(waves: readonly WaveDef[], limits: WaveLimits): readonly string[] {
  const problems: string[] = [];
  if (waves.length === 0) problems.push('there must be at least one wave');

  waves.forEach((wave, waveIndex) => {
    const label = `wave ${waveIndex + 1}`;
    if (wave.spawns.length === 0) problems.push(`${label}: has no spawns`);
    if (wave.spawns.length > limits.maxEnemies) {
      problems.push(
        `${label}: ${wave.spawns.length} spawns exceed the limit of ${limits.maxEnemies}`,
      );
    }

    let previousAtSec = 0;
    wave.spawns.forEach((spawn, spawnIndex) => {
      const where = `${label}, spawn ${spawnIndex + 1}`;
      if (!Number.isFinite(spawn.atSec) || spawn.atSec < 0) {
        problems.push(`${where}: atSec must be a non-negative number`);
      } else if (spawn.atSec < previousAtSec) {
        problems.push(`${where}: atSec must not go back in time`);
      } else {
        previousAtSec = spawn.atSec;
      }
      if (!Number.isInteger(spawn.lane) || spawn.lane < 0 || spawn.lane >= limits.lanes) {
        problems.push(`${where}: lane ${spawn.lane} is outside 0..${limits.lanes - 1}`);
      }
      if (!limits.knownKinds.includes(spawn.kind)) {
        problems.push(`${where}: unknown enemy kind "${spawn.kind}"`);
      }
    });
  });

  return problems;
}
