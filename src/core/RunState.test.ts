import { afterEach, describe, expect, it } from 'vitest';
import type { ScoreRules } from '../sim/score';
import {
  buildBattleResult,
  getBattleResult,
  setBattleResult,
  type BattleSnapshot,
} from './RunState';

const RULES: ScoreRules = {
  perKill: 10,
  perSnow: 1,
  perLife: 100,
  speedBonusPerSec: 2,
  parTimeSec: 300,
};

function snapshot(overrides: Partial<BattleSnapshot> = {}): BattleSnapshot {
  return { phase: 'won', kills: 8, snow: 40, lives: 3, elapsedSec: 200, ...overrides };
}

afterEach(() => {
  setBattleResult(null);
});

describe('buildBattleResult', () => {
  it('returns null while the battle is still going', () => {
    expect(buildBattleResult(snapshot({ phase: 'playing' }), RULES)).toBeNull();
  });

  it('scores a victory with the speed bonus', () => {
    const result = buildBattleResult(snapshot(), RULES);

    expect(result).toEqual({
      outcome: 'won',
      score: { kills: 80, snow: 40, lives: 300, speed: 200, total: 620 },
      kills: 8,
      livesLeft: 3,
      elapsedSec: 200,
    });
  });

  it('scores a defeat without the speed bonus', () => {
    const result = buildBattleResult(snapshot({ phase: 'lost', lives: 0 }), RULES);

    expect(result?.outcome).toBe('lost');
    expect(result?.score).toEqual({ kills: 80, snow: 40, lives: 0, speed: 0, total: 120 });
  });
});

describe('battle result store', () => {
  it('is empty before any battle', () => {
    expect(getBattleResult()).toBeNull();
  });

  it('keeps the last result until it is replaced or cleared', () => {
    const result = buildBattleResult(snapshot(), RULES);

    setBattleResult(result);
    expect(getBattleResult()).toBe(result);

    setBattleResult(null);
    expect(getBattleResult()).toBeNull();
  });
});
