import { describe, expect, it } from 'vitest';
import { SNOW_VERBS, TWIST, validateTwistConfig, type TwistConfig } from './twist';

describe('TWIST', () => {
  it('passes its own validation', () => {
    expect(validateTwistConfig(TWIST)).toEqual([]);
  });

  it('names the hackathon theme and twist', () => {
    expect(TWIST.theme.id).toBe(11);
    expect(TWIST.twist.id).toBe(7);
    expect([...TWIST.twist.verbs].sort()).toEqual([...SNOW_VERBS].sort());
  });

  it('keeps the snowball values agreed with the designer', () => {
    expect(TWIST.roll).toMatchObject({
      startMass: 20,
      baseGain: 4,
      gainPerLayer: 6,
      damageCost: 0.5,
      torchPenalty: 15,
      refundRatio: 0.25,
      minMass: 1,
      bossDamageMul: 3,
    });
  });
});

describe('validateTwistConfig', () => {
  it('rejects a slowdown that would stop mice completely', () => {
    const broken: TwistConfig = { ...TWIST, snow: { ...TWIST.snow, slowPerLayer: 0.5 } };

    expect(validateTwistConfig(broken)).toContain(
      'snow.slowPerLayer * maxDepth must stay below 1, otherwise mice stop forever',
    );
  });

  it('rejects a snowball that starts below its minimum mass', () => {
    const broken: TwistConfig = { ...TWIST, roll: { ...TWIST.roll, startMass: 0.5 } };

    expect(validateTwistConfig(broken)).toContain('roll.startMass must be >= roll.minMass');
  });

  it('rejects a repair threshold larger than one repair restores', () => {
    const broken: TwistConfig = { ...TWIST, build: { ...TWIST.build, minRepairDeficitRatio: 0.8 } };

    expect(validateTwistConfig(broken)).toContain(
      'build.minRepairDeficitRatio must be within 0..repairRatio, otherwise a repair overshoots',
    );
  });

  it('rejects a missing snow verb', () => {
    const broken: TwistConfig = { ...TWIST, twist: { ...TWIST.twist, verbs: ['build', 'melt'] } };

    expect(validateTwistConfig(broken)).toContain('twist.verbs must list all four snow verbs');
  });

  it('rejects non-finite and negative numbers in every section', () => {
    const broken: TwistConfig = {
      ...TWIST,
      snow: { ...TWIST.snow, startAmount: -1, maxDepth: 2.5, yieldPerLayer: Number.NaN },
      build: { repairCost: 0, repairRatio: 1.5, minRepairDeficitRatio: 0.25 },
      melt: { ...TWIST.melt, baseRatePerSec: 2, torchRadiusCells: -1 },
      roll: { ...TWIST.roll, damageCost: 0, refundRatio: Number.POSITIVE_INFINITY },
      slide: { ...TWIST.slide, iceCells: 0, speedMul: -1 },
    };

    const problems = validateTwistConfig(broken);

    expect(problems).toEqual(
      expect.arrayContaining([
        'snow.startAmount must be >= 0',
        'snow.maxDepth must be a positive integer',
        'snow.yieldPerLayer must be > 0',
        'build.repairCost must be > 0',
        'build.repairRatio must be within (0, 1]',
        'melt.baseRatePerSec must be within 0..1',
        'melt.torchRadiusCells must be a non-negative integer',
        'roll.damageCost must be > 0, otherwise the ball never wears out',
        'roll.refundRatio must be within 0..1',
        'slide.iceCells must be a positive integer',
        'slide.speedMul must be > 0',
      ]),
    );
  });
});
