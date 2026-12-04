import { describe, expect, it } from 'vitest';
import { BALANCE, ENEMY_KINDS } from '../config/balance';
import { BOARD } from '../config/board';
import { WAVES } from '../config/waves';
import { validateWaves, waveSpawnSpanSec, type WaveDef, type WaveLimits } from './waves';

const LIMITS: WaveLimits = {
  lanes: BOARD.cols,
  maxEnemies: BALANCE.maxEnemies,
  knownKinds: ENEMY_KINDS,
};

/** Бюджет длительности партии из ТЗ: 4–7 минут вместе с паузами между волнами. */
const MAX_SPAWN_SPAN_TOTAL_SEC = 240;

describe('WAVES config', () => {
  it('passes validation', () => {
    expect(validateWaves(WAVES, LIMITS)).toEqual([]);
  });

  it('has five regular waves', () => {
    expect(WAVES).toHaveLength(5);
  });

  it('starts with a gentle tutorial wave of three soldiers', () => {
    const first = WAVES[0];

    expect(first?.spawns).toHaveLength(3);
    expect(first?.spawns.every((spawn) => spawn.kind === 'soldier')).toBe(true);
  });

  it('grows in size from wave to wave', () => {
    const sizes = WAVES.map((wave) => wave.spawns.length);

    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  });

  it('uses every lane across the campaign', () => {
    const lanes = new Set(WAVES.flatMap((wave) => wave.spawns.map((spawn) => spawn.lane)));

    expect(lanes.size).toBe(BOARD.cols);
  });

  it('fits the session length budget', () => {
    const total = WAVES.reduce((sum, wave) => sum + waveSpawnSpanSec(wave), 0);

    expect(total).toBeLessThanOrEqual(MAX_SPAWN_SPAN_TOTAL_SEC);
  });
});

describe('waveSpawnSpanSec', () => {
  it('returns the time of the last spawn', () => {
    const wave: WaveDef = {
      spawns: [
        { atSec: 0, kind: 'soldier', lane: 0 },
        { atSec: 12.5, kind: 'ram', lane: 1 },
      ],
    };

    expect(waveSpawnSpanSec(wave)).toBe(12.5);
  });

  it('is zero for an empty wave', () => {
    expect(waveSpawnSpanSec({ spawns: [] })).toBe(0);
  });
});

describe('validateWaves', () => {
  it('requires at least one wave', () => {
    expect(validateWaves([], LIMITS)).toContain('there must be at least one wave');
  });

  it('reports an empty wave', () => {
    expect(validateWaves([{ spawns: [] }], LIMITS)).toContain('wave 1: has no spawns');
  });

  it('reports a lane outside the board', () => {
    const waves: WaveDef[] = [{ spawns: [{ atSec: 0, kind: 'soldier', lane: 5 }] }];

    expect(validateWaves(waves, LIMITS)).toContain('wave 1, spawn 1: lane 5 is outside 0..4');
  });

  it('reports a fractional lane', () => {
    const waves: WaveDef[] = [{ spawns: [{ atSec: 0, kind: 'soldier', lane: 1.5 }] }];

    expect(validateWaves(waves, LIMITS)).toHaveLength(1);
  });

  it('reports negative and non-finite spawn times', () => {
    const waves: WaveDef[] = [
      {
        spawns: [
          { atSec: -1, kind: 'soldier', lane: 0 },
          { atSec: Number.NaN, kind: 'soldier', lane: 0 },
        ],
      },
    ];

    expect(validateWaves(waves, LIMITS)).toEqual([
      'wave 1, spawn 1: atSec must be a non-negative number',
      'wave 1, spawn 2: atSec must be a non-negative number',
    ]);
  });

  it('reports spawns that go back in time', () => {
    const waves: WaveDef[] = [
      {
        spawns: [
          { atSec: 5, kind: 'soldier', lane: 0 },
          { atSec: 3, kind: 'soldier', lane: 1 },
        ],
      },
    ];

    expect(validateWaves(waves, LIMITS)).toContain(
      'wave 1, spawn 2: atSec must not go back in time',
    );
  });

  it('reports an enemy kind that is not allowed', () => {
    const waves: WaveDef[] = [{ spawns: [{ atSec: 0, kind: 'king', lane: 0 }] }];

    expect(validateWaves(waves, { ...LIMITS, knownKinds: ['soldier'] })).toContain(
      'wave 1, spawn 1: unknown enemy kind "king"',
    );
  });

  it('reports a wave larger than the enemy limit', () => {
    const waves: WaveDef[] = [
      {
        spawns: [
          { atSec: 0, kind: 'soldier', lane: 0 },
          { atSec: 1, kind: 'soldier', lane: 1 },
          { atSec: 2, kind: 'soldier', lane: 2 },
        ],
      },
    ];

    expect(validateWaves(waves, { ...LIMITS, maxEnemies: 2 })).toContain(
      'wave 1: 3 spawns exceed the limit of 2',
    );
  });
});
