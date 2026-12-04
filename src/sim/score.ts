export interface ScoreRules {
  readonly perKill: number;
  readonly perSnow: number;
  readonly perLife: number;
  /** Очки за каждую секунду быстрее parTimeSec. Начисляются только за победу. */
  readonly speedBonusPerSec: number;
  readonly parTimeSec: number;
}

export interface ScoreInput {
  readonly kills: number;
  readonly snowLeft: number;
  readonly livesLeft: number;
  readonly elapsedSec: number;
  readonly isVictory: boolean;
}

export interface ScoreBreakdown {
  readonly kills: number;
  readonly snow: number;
  readonly lives: number;
  readonly speed: number;
  readonly total: number;
}

function wholeNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/** Итоговые очки партии: за мышей, за сохранённый снег, за жизни ёлки и за скорость победы. */
export function computeScore(input: ScoreInput, rules: ScoreRules): ScoreBreakdown {
  const kills = wholeNonNegative(input.kills) * rules.perKill;
  const snow = wholeNonNegative(input.snowLeft) * rules.perSnow;
  const lives = wholeNonNegative(input.livesLeft) * rules.perLife;
  const secondsSaved = Number.isFinite(input.elapsedSec)
    ? wholeNonNegative(rules.parTimeSec - Math.max(input.elapsedSec, 0))
    : 0;
  const speed = input.isVictory ? secondsSaved * rules.speedBonusPerSec : 0;
  return { kills, snow, lives, speed, total: kills + snow + lives + speed };
}
