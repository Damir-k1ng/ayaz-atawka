import { computeScore, type ScoreBreakdown, type ScoreRules } from '../sim/score';
import type { LevelResult } from '../sling/LevelRun';
import type { BattlePhase } from '../sim/types';

export type BattleOutcome = 'won' | 'lost';

/** Итог боя, который сцена боя передаёт сцене результата. */
export interface BattleResult {
  readonly outcome: BattleOutcome;
  readonly score: ScoreBreakdown;
  readonly kills: number;
  readonly livesLeft: number;
  readonly elapsedSec: number;
}

/** То, что нужно от ядра боя для подсчёта итога. BattleSim этому интерфейсу соответствует. */
export interface BattleSnapshot {
  readonly phase: BattlePhase;
  readonly kills: number;
  readonly snow: number;
  readonly lives: number;
  readonly elapsedSec: number;
}

/** Собирает итог законченного боя. Для боя, который ещё идёт, возвращает null. */
export function buildBattleResult(
  snapshot: BattleSnapshot,
  rules: ScoreRules,
): BattleResult | null {
  if (snapshot.phase === 'playing') return null;
  const isVictory = snapshot.phase === 'won';
  return {
    outcome: isVictory ? 'won' : 'lost',
    score: computeScore(
      {
        kills: snapshot.kills,
        snowLeft: snapshot.snow,
        livesLeft: snapshot.lives,
        elapsedSec: snapshot.elapsedSec,
        isVictory,
      },
      rules,
    ),
    kills: snapshot.kills,
    livesLeft: snapshot.lives,
    elapsedSec: snapshot.elapsedSec,
  };
}

// Состояние между сценами. Сцены общаются через него, а не напрямую.
let lastResult: BattleResult | null = null;

export function setBattleResult(result: BattleResult | null): void {
  lastResult = result;
}

export function getBattleResult(): BattleResult | null {
  return lastResult;
}

// Итог уровня с рогаткой: сцена уровня пишет, сцена результата читает.
let lastLevelResult: LevelResult | null = null;

export function setLevelResult(result: LevelResult | null): void {
  lastLevelResult = result;
}

export function getLevelResult(): LevelResult | null {
  return lastLevelResult;
}
