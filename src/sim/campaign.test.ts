import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { BOARD } from '../config/board';
import { TWIST } from '../config/twist';
import { WAVES } from '../config/waves';
import { BattleSim, type BattleConfig } from './BattleSim';

/**
 * Проверка баланса на настоящих данных игры. Бот не «идеальный игрок», а грубая модель
 * разумного поведения: если она не побеждает, новичку будет слишком тяжело.
 */

const DT = 1 / 60;
const DECISION_INTERVAL_SEC = 0.5;
const TIME_LIMIT_SEC = 600;
const SNOWMAN_ROW = 6;
const BACKUP_ROW = 7;
const LOW_HEAT_RATIO = 0.5;
const SEEDS = [1, 2, 3, 4, 5];

type Bot = (sim: BattleSim) => void;

function makeConfig(seed: number): BattleConfig {
  return { board: BOARD, twist: TWIST, balance: BALANCE, waves: WAVES, seed };
}

function play(seed: number, bot: Bot): BattleSim {
  const sim = new BattleSim(makeConfig(seed));
  const stepsPerDecision = Math.round(DECISION_INTERVAL_SEC / DT);
  const maxSteps = Math.round(TIME_LIMIT_SEC / DT);
  for (let step = 0; step < maxSteps && sim.phase === 'playing'; step += 1) {
    if (step % stepsPerDecision === 0) bot(sim);
    sim.step(DT);
    sim.drainEvents();
  }
  return sim;
}

const idleBot: Bot = () => undefined;

/** Дорожки, в которых сейчас есть мыши, идут первыми. */
function lanesByThreat(sim: BattleSim): number[] {
  const lanes = Array.from({ length: sim.cols }, (_, lane) => lane);
  const hasEnemy = (lane: number): boolean => sim.enemies.some((enemy) => enemy.lane === lane);
  return lanes.sort((a, b) => Number(hasEnemy(b)) - Number(hasEnemy(a)));
}

function shovelWhereFree(sim: BattleSim): void {
  for (let row = sim.rows - 1; row >= 0; row -= 1) {
    for (let col = 0; col < sim.cols; col += 1) {
      if (sim.depthAt(col, row) > 0) sim.dispatch({ type: 'shovel', col, row });
    }
  }
}

/** Чинит ослабшие постройки, ставит по снеговику на дорожку, а на лишний снег — второй ряд. */
const sensibleBot: Bot = (sim) => {
  for (const building of sim.buildings) {
    if (building.heat < building.maxHeat * LOW_HEAT_RATIO) {
      sim.dispatch({ type: 'repair', col: building.col, row: building.row });
    }
  }
  const snowmanCost = BALANCE.buildings.snowman.cost;
  if (sim.snow < snowmanCost) shovelWhereFree(sim);
  for (const lane of lanesByThreat(sim)) {
    if (sim.buildingAt(lane, SNOWMAN_ROW) === null) {
      sim.dispatch({ type: 'build', kind: 'snowman', col: lane, row: SNOWMAN_ROW });
    }
  }
  for (const lane of lanesByThreat(sim)) {
    if (sim.snow >= snowmanCost * 2 && sim.buildingAt(lane, BACKUP_ROW) === null) {
      sim.dispatch({ type: 'build', kind: 'snowman', col: lane, row: BACKUP_ROW });
    }
  }
};

describe('campaign balance on the real config', () => {
  it.each(SEEDS)('is lost by a player who does nothing (seed %i)', (seed) => {
    const sim = play(seed, idleBot);

    expect(sim.phase).toBe('lost');
    expect(sim.lives).toBe(0);
  });

  it.each(SEEDS)('is won by a simple sensible strategy (seed %i)', (seed) => {
    const sim = play(seed, sensibleBot);

    expect(sim.phase).toBe('won');
    expect(sim.lives).toBeGreaterThanOrEqual(3);
  });

  it.each(SEEDS)('fits the 4–7 minute session with pauses played out (seed %i)', (seed) => {
    const sim = play(seed, sensibleBot);

    expect(sim.elapsedSec).toBeGreaterThan(150);
    expect(sim.elapsedSec).toBeLessThan(420);
  });
});
