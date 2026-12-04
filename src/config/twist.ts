import type { LocaleKey } from '../locales/ru';

/** Четыре глагола твиста «Всё решает снег». */
export type SnowVerb = 'build' | 'roll' | 'melt' | 'slide';

export const SNOW_VERBS: readonly SnowVerb[] = ['build', 'roll', 'melt', 'slide'];

/**
 * Тема и твист хакатона. Игровая логика читает правила снега только отсюда,
 * характеристики юнитов лежат в balance.ts.
 */
export interface TwistConfig {
  readonly theme: { readonly id: number; readonly nameKey: LocaleKey };
  readonly twist: {
    readonly id: number;
    readonly nameKey: LocaleKey;
    readonly verbs: readonly SnowVerb[];
  };
  /** Снег как ресурс и как слой на клетке. */
  readonly snow: {
    readonly startAmount: number;
    readonly passivePerSec: number;
    readonly maxDepth: number;
    readonly yieldPerLayer: number;
    readonly snowfallLayersPerSec: number;
    /** Доля скорости, которую мышь теряет за каждый слой снега на клетке. */
    readonly slowPerLayer: number;
  };
  readonly build: {
    readonly repairCost: number;
    /** Доля максимального тепла, которую возвращает одна починка. */
    readonly repairRatio: number;
    /** Чинить можно, когда не хватает хотя бы такой доли максимального тепла. */
    readonly minRepairDeficitRatio: number;
  };
  /** Таяние в долях максимального тепла постройки в секунду. */
  readonly melt: {
    readonly baseRatePerSec: number;
    readonly torchRatePerSec: number;
    readonly torchRadiusCells: number;
    /** Доля базового таяния, которую снимает каждый слой снега под постройкой (P1). */
    readonly insulationPerLayer: number;
  };
  /** Снежный ком: линейный рост, масса тратится на попадания. */
  readonly roll: {
    readonly cost: number;
    readonly cooldownSec: number;
    readonly startMass: number;
    readonly baseGain: number;
    readonly gainPerLayer: number;
    /** Сколько массы стоит единица нанесённого урона. */
    readonly damageCost: number;
    readonly torchPenalty: number;
    /** Доля массы, которая возвращается снегом, если ком дошёл до низа дорожки. */
    readonly refundRatio: number;
    readonly minMass: number;
    readonly bossDamageMul: number;
  };
  /** Лёд и сани (P1). */
  readonly slide: {
    readonly iceCost: number;
    readonly iceCells: number;
    readonly iceDurationSec: number;
    readonly speedMul: number;
    readonly damageTakenMul: number;
    readonly sleighCooldownSec: number;
    readonly sleighKillHpMax: number;
  };
}

export const TWIST: TwistConfig = {
  theme: { id: 11, nameKey: 'twist.theme' },
  twist: { id: 7, nameKey: 'twist.name', verbs: SNOW_VERBS },
  snow: {
    startAmount: 50,
    passivePerSec: 1,
    maxDepth: 3,
    yieldPerLayer: 10,
    snowfallLayersPerSec: 0.4,
    slowPerLayer: 0.1,
  },
  build: { repairCost: 10, repairRatio: 0.5, minRepairDeficitRatio: 0.25 },
  melt: {
    baseRatePerSec: 0.01,
    torchRatePerSec: 0.08,
    torchRadiusCells: 1,
    insulationPerLayer: 0.15,
  },
  roll: {
    cost: 30,
    cooldownSec: 15,
    startMass: 20,
    baseGain: 4,
    gainPerLayer: 6,
    damageCost: 0.5,
    torchPenalty: 15,
    refundRatio: 0.25,
    minMass: 1,
    bossDamageMul: 3,
  },
  slide: {
    iceCost: 20,
    iceCells: 3,
    iceDurationSec: 8,
    speedMul: 1.6,
    damageTakenMul: 1.5,
    sleighCooldownSec: 20,
    sleighKillHpMax: 30,
  },
};

/**
 * Проверяет конфиг твиста. Возвращает список проблем, пустой список значит «всё в порядке».
 * Вызывается в тестах и при старте игры, чтобы опечатка в балансе не превратилась в баг геймплея.
 */
export function validateTwistConfig(config: TwistConfig): readonly string[] {
  const problems: string[] = [];
  const check = (isValid: boolean, message: string): void => {
    if (!isValid) problems.push(message);
  };
  const isPositive = (value: number): boolean => Number.isFinite(value) && value > 0;
  const isNonNegative = (value: number): boolean => Number.isFinite(value) && value >= 0;
  const isRatio = (value: number): boolean => Number.isFinite(value) && value >= 0 && value <= 1;

  const { snow, build, melt, roll, slide, twist } = config;

  check(
    SNOW_VERBS.every((verb) => twist.verbs.includes(verb)),
    'twist.verbs must list all four snow verbs',
  );

  check(isNonNegative(snow.startAmount), 'snow.startAmount must be >= 0');
  check(isNonNegative(snow.passivePerSec), 'snow.passivePerSec must be >= 0');
  check(
    Number.isInteger(snow.maxDepth) && snow.maxDepth > 0,
    'snow.maxDepth must be a positive integer',
  );
  check(isPositive(snow.yieldPerLayer), 'snow.yieldPerLayer must be > 0');
  check(isNonNegative(snow.snowfallLayersPerSec), 'snow.snowfallLayersPerSec must be >= 0');
  check(
    isNonNegative(snow.slowPerLayer) && snow.slowPerLayer * snow.maxDepth < 1,
    'snow.slowPerLayer * maxDepth must stay below 1, otherwise mice stop forever',
  );

  check(isPositive(build.repairCost), 'build.repairCost must be > 0');
  check(
    isRatio(build.repairRatio) && build.repairRatio > 0,
    'build.repairRatio must be within (0, 1]',
  );
  check(
    isRatio(build.minRepairDeficitRatio) && build.minRepairDeficitRatio <= build.repairRatio,
    'build.minRepairDeficitRatio must be within 0..repairRatio, otherwise a repair overshoots',
  );

  check(isRatio(melt.baseRatePerSec), 'melt.baseRatePerSec must be within 0..1');
  check(isRatio(melt.torchRatePerSec), 'melt.torchRatePerSec must be within 0..1');
  check(
    Number.isInteger(melt.torchRadiusCells) && melt.torchRadiusCells >= 0,
    'melt.torchRadiusCells must be a non-negative integer',
  );
  check(
    isNonNegative(melt.insulationPerLayer) && melt.insulationPerLayer * snow.maxDepth <= 1,
    'melt.insulationPerLayer * maxDepth must not exceed 1',
  );

  check(isPositive(roll.cost), 'roll.cost must be > 0');
  check(isNonNegative(roll.cooldownSec), 'roll.cooldownSec must be >= 0');
  check(isPositive(roll.minMass), 'roll.minMass must be > 0');
  check(
    Number.isFinite(roll.startMass) && roll.startMass >= roll.minMass,
    'roll.startMass must be >= roll.minMass',
  );
  check(isNonNegative(roll.baseGain), 'roll.baseGain must be >= 0');
  check(isNonNegative(roll.gainPerLayer), 'roll.gainPerLayer must be >= 0');
  check(
    isPositive(roll.damageCost),
    'roll.damageCost must be > 0, otherwise the ball never wears out',
  );
  check(isNonNegative(roll.torchPenalty), 'roll.torchPenalty must be >= 0');
  check(isRatio(roll.refundRatio), 'roll.refundRatio must be within 0..1');
  check(isPositive(roll.bossDamageMul), 'roll.bossDamageMul must be > 0');

  check(isPositive(slide.iceCost), 'slide.iceCost must be > 0');
  check(
    Number.isInteger(slide.iceCells) && slide.iceCells > 0,
    'slide.iceCells must be a positive integer',
  );
  check(isPositive(slide.iceDurationSec), 'slide.iceDurationSec must be > 0');
  check(isPositive(slide.speedMul), 'slide.speedMul must be > 0');
  check(isPositive(slide.damageTakenMul), 'slide.damageTakenMul must be > 0');
  check(isNonNegative(slide.sleighCooldownSec), 'slide.sleighCooldownSec must be >= 0');
  check(isPositive(slide.sleighKillHpMax), 'slide.sleighKillHpMax must be > 0');

  return problems;
}
