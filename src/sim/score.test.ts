import { describe, expect, it } from 'vitest';
import { computeScore, type ScoreRules } from './score';

const RULES: ScoreRules = {
  perKill: 10,
  perSnow: 1,
  perLife: 100,
  speedBonusPerSec: 2,
  parTimeSec: 300,
};

describe('computeScore', () => {
  it('adds up kills, snow, lives and the speed bonus on victory', () => {
    const score = computeScore(
      { kills: 12, snowLeft: 37, livesLeft: 4, elapsedSec: 250, isVictory: true },
      RULES,
    );

    expect(score).toEqual({ kills: 120, snow: 37, lives: 400, speed: 100, total: 657 });
  });

  it('gives no speed bonus on defeat', () => {
    const score = computeScore(
      { kills: 3, snowLeft: 5, livesLeft: 0, elapsedSec: 60, isVictory: false },
      RULES,
    );

    expect(score.speed).toBe(0);
    expect(score.total).toBe(35);
  });

  it('gives no speed bonus when the par time is exceeded', () => {
    const score = computeScore(
      { kills: 0, snowLeft: 0, livesLeft: 1, elapsedSec: 301, isVictory: true },
      RULES,
    );

    expect(score.speed).toBe(0);
  });

  it('floors fractional values and ignores negative or non-finite input', () => {
    const score = computeScore(
      { kills: -2, snowLeft: 9.9, livesLeft: Number.NaN, elapsedSec: Number.NaN, isVictory: true },
      RULES,
    );

    expect(score).toEqual({ kills: 0, snow: 9, lives: 0, speed: 0, total: 9 });
  });

  it('treats negative elapsed time as zero', () => {
    const score = computeScore(
      { kills: 0, snowLeft: 0, livesLeft: 0, elapsedSec: -50, isVictory: true },
      RULES,
    );

    expect(score.speed).toBe(600);
  });
});
