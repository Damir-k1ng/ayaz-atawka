import { describe, expect, it } from 'vitest';
import { BALANCE, type Balance } from '../config/balance';
import { BOARD } from '../config/board';
import { TWIST, type TwistConfig } from '../config/twist';
import { BattleSim, type BattleConfig } from './BattleSim';
import type { BattleEvent, EnemyKind } from './types';
import type { SpawnDef, WaveDef } from './waves';

const DT = 1 / 60;

/** Твист без случайностей и фоновых процессов: каждый тест включает только то, что проверяет. */
const QUIET_TWIST: TwistConfig = {
  ...TWIST,
  snow: { ...TWIST.snow, passivePerSec: 0, snowfallLayersPerSec: 0 },
  melt: { ...TWIST.melt, baseRatePerSec: 0 },
};

const MELTING_TWIST: TwistConfig = { ...QUIET_TWIST, melt: { ...TWIST.melt } };

const INSTANT_WAVES: Balance = { ...BALANCE, waves: { firstDelaySec: 0, intermissionSec: 5 } };

function spawn(kind: EnemyKind, lane: number, atSec = 0): SpawnDef {
  return { atSec, kind, lane };
}

function wave(...spawns: SpawnDef[]): WaveDef {
  return { spawns };
}

/** Волна, в которой мышь появится очень нескоро: бой идёт, а врагов на поле нет. */
const QUIET_WAVE = wave(spawn('soldier', 0, 10_000));

function makeConfig(overrides: Partial<BattleConfig> = {}): BattleConfig {
  return {
    board: { ...BOARD, initialDepth: 0, initialExtraLayers: 0, torches: [] },
    twist: QUIET_TWIST,
    balance: INSTANT_WAVES,
    waves: [wave(spawn('soldier', 2))],
    seed: 1,
    ...overrides,
  };
}

/** Прогоняет бой на заданное число секунд и возвращает все события за это время. */
function run(sim: BattleSim, seconds: number): BattleEvent[] {
  const events: BattleEvent[] = [];
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    sim.step(DT);
    events.push(...sim.drainEvents());
  }
  return events;
}

function totalDepth(sim: BattleSim): number {
  let total = 0;
  for (let col = 0; col < sim.cols; col += 1) {
    for (let row = 0; row < sim.rows; row += 1) total += sim.depthAt(col, row);
  }
  return total;
}

function typesOf(events: readonly BattleEvent[]): string[] {
  return events.map((event) => event.type);
}

describe('BattleSim: start', () => {
  it('starts with the configured snow, lives and an intermission before wave one', () => {
    const sim = new BattleSim(makeConfig());

    expect(sim.snow).toBe(50);
    expect(sim.lives).toBe(5);
    expect(sim.phase).toBe('playing');
    expect(sim.wavePhase).toBe('intermission');
    expect(sim.waveNumber).toBe(1);
    expect(sim.waveCount).toBe(1);
    expect([sim.cols, sim.rows]).toEqual([5, 8]);
  });

  it('refuses to start without waves', () => {
    expect(() => new BattleSim(makeConfig({ waves: [] }))).toThrow(RangeError);
  });

  it('lays the initial snow from the board config', () => {
    const uniform = new BattleSim(
      makeConfig({ board: { ...BOARD, initialDepth: 2, initialExtraLayers: 0 } }),
    );
    const scattered = new BattleSim(
      makeConfig({ board: { ...BOARD, initialDepth: 0, initialExtraLayers: 7 } }),
    );

    expect(uniform.depthAt(3, 5)).toBe(2);
    expect(totalDepth(uniform)).toBe(80);
    expect(totalDepth(scattered)).toBe(7);
  });
});

describe('BattleSim: shovel', () => {
  const snowyBoard = { ...BOARD, initialDepth: 2, initialExtraLayers: 0 };

  it('turns every layer into ten snow and clears the cell', () => {
    const sim = new BattleSim(makeConfig({ board: snowyBoard }));

    expect(sim.dispatch({ type: 'shovel', col: 1, row: 1 })).toEqual({ ok: true });
    expect(sim.snow).toBe(70);
    expect(sim.depthAt(1, 1)).toBe(0);
    expect(sim.drainEvents()).toEqual([{ type: 'snowGained', amount: 20, col: 1, row: 1 }]);
  });

  it('rejects an empty cell, a cell outside the board and a cell under a building', () => {
    const sim = new BattleSim(makeConfig({ board: snowyBoard }));
    sim.dispatch({ type: 'shovel', col: 1, row: 1 });
    sim.dispatch({ type: 'build', kind: 'wall', col: 3, row: 3 });

    expect(sim.dispatch({ type: 'shovel', col: 1, row: 1 })).toEqual({
      ok: false,
      reason: 'no_snow_on_cell',
    });
    expect(sim.dispatch({ type: 'shovel', col: 9, row: 0 })).toEqual({
      ok: false,
      reason: 'out_of_bounds',
    });
    expect(sim.dispatch({ type: 'shovel', col: 3, row: 3 })).toEqual({
      ok: false,
      reason: 'cell_occupied',
    });
    expect(sim.depthAt(3, 3)).toBe(2);
  });
});

describe('BattleSim: build', () => {
  it('spends snow and places the building at full heat', () => {
    const sim = new BattleSim(makeConfig());

    expect(sim.dispatch({ type: 'build', kind: 'snowman', col: 2, row: 6 })).toEqual({ ok: true });
    expect(sim.snow).toBe(25);
    expect(sim.buildingAt(2, 6)).toMatchObject({ kind: 'snowman', heat: 60, maxHeat: 60 });
    expect(typesOf(sim.drainEvents())).toEqual(['built']);
  });

  it('rejects a build without enough snow', () => {
    const poor: TwistConfig = { ...QUIET_TWIST, snow: { ...QUIET_TWIST.snow, startAmount: 10 } };
    const sim = new BattleSim(makeConfig({ twist: poor }));

    expect(sim.dispatch({ type: 'build', kind: 'wall', col: 0, row: 0 })).toEqual({
      ok: false,
      reason: 'not_enough_snow',
    });
    expect(sim.snow).toBe(10);
    expect(sim.buildings).toHaveLength(0);
  });

  it('rejects an occupied cell, a cell outside the board and a non-buildable kind', () => {
    const sim = new BattleSim(makeConfig());
    sim.dispatch({ type: 'build', kind: 'wall', col: 1, row: 1 });

    expect(sim.dispatch({ type: 'build', kind: 'wall', col: 1, row: 1 })).toEqual({
      ok: false,
      reason: 'cell_occupied',
    });
    expect(sim.dispatch({ type: 'build', kind: 'wall', col: 0, row: 8 })).toEqual({
      ok: false,
      reason: 'out_of_bounds',
    });
    expect(sim.dispatch({ type: 'build', kind: 'nutcracker', col: 0, row: 0 })).toEqual({
      ok: false,
      reason: 'not_buildable',
    });
  });

  it('rejects a cell that a mouse has already entered', () => {
    const sim = new BattleSim(makeConfig());
    run(sim, 2.5);

    expect(sim.enemies[0]?.y).toBeGreaterThan(0);
    expect(sim.dispatch({ type: 'build', kind: 'wall', col: 2, row: 0 })).toEqual({
      ok: false,
      reason: 'cell_occupied',
    });
    expect(sim.dispatch({ type: 'build', kind: 'wall', col: 2, row: 1 })).toEqual({ ok: true });
  });
});

describe('BattleSim: mice', () => {
  it('moves a soldier down its lane at the configured speed', () => {
    const sim = new BattleSim(makeConfig());

    run(sim, 5);

    expect(sim.enemies[0]).toMatchObject({ kind: 'soldier', lane: 2, isBlocked: false });
    expect(sim.enemies[0]?.y).toBeCloseTo(-0.6 + 0.42 * 5, 1);
  });

  it('slows mice down on snow', () => {
    const clear = new BattleSim(makeConfig());
    const snowy = new BattleSim(
      makeConfig({ board: { ...BOARD, initialDepth: 3, initialExtraLayers: 0 } }),
    );

    run(clear, 5);
    run(snowy, 5);

    const clearY = clear.enemies[0]?.y ?? 0;
    const snowyY = snowy.enemies[0]?.y ?? 0;
    expect(snowyY).toBeLessThan(clearY - 0.3);
    expect(snowyY).toBeGreaterThan(0.9);
  });

  it('takes a life when a mouse reaches the tree and does not count it as a kill', () => {
    const sim = new BattleSim(makeConfig());

    const events = run(sim, 21);

    expect(sim.lives).toBe(4);
    expect(sim.kills).toBe(0);
    expect(sim.enemies).toHaveLength(0);
    expect(events).toContainEqual({ type: 'lifeLost', livesLeft: 4 });
    expect(sim.phase).toBe('won');
  });

  it('loses the battle when the last life is taken', () => {
    const sim = new BattleSim(
      makeConfig({ board: { ...BOARD, treeLives: 1, initialExtraLayers: 0 } }),
    );

    const events = run(sim, 21);
    const elapsedAtDefeat = sim.elapsedSec;
    sim.step(DT);

    expect(sim.phase).toBe('lost');
    expect(sim.lives).toBe(0);
    expect(typesOf(events)).toContain('lost');
    expect(typesOf(events)).not.toContain('won');
    expect(sim.elapsedSec).toBe(elapsedAtDefeat);
    expect(sim.dispatch({ type: 'build', kind: 'wall', col: 0, row: 0 })).toEqual({
      ok: false,
      reason: 'game_over',
    });
  });

  it('lets a strong mouse take several lives at once without going below zero', () => {
    const greedy: Balance = {
      ...INSTANT_WAVES,
      enemies: {
        ...INSTANT_WAVES.enemies,
        soldier: { ...INSTANT_WAVES.enemies.soldier, livesStolen: 9 },
      },
    };
    const sim = new BattleSim(makeConfig({ balance: greedy }));

    run(sim, 21);

    expect(sim.lives).toBe(0);
    expect(sim.phase).toBe('lost');
  });
});

describe('BattleSim: gnawing', () => {
  it('stops a mouse at a building and gnaws it', () => {
    const sim = new BattleSim(makeConfig());
    sim.dispatch({ type: 'build', kind: 'wall', col: 2, row: 3 });

    run(sim, 10);

    const mouse = sim.enemies[0];
    expect(mouse?.isBlocked).toBe(true);
    expect(mouse?.y).toBeGreaterThanOrEqual(2.9);
    expect(mouse?.y).toBeLessThanOrEqual(3);
    // Мышь дошла примерно за 8.3 с и грызла около 1.7 с по 6 урона в секунду.
    const heat = sim.buildingAt(2, 3)?.heat ?? 0;
    expect(heat).toBeGreaterThan(138);
    expect(heat).toBeLessThan(142);
  });

  it('lets the mouse walk on once the building is destroyed', () => {
    const fragile: Balance = {
      ...INSTANT_WAVES,
      buildings: {
        ...INSTANT_WAVES.buildings,
        wall: { ...INSTANT_WAVES.buildings.wall, maxHeat: 6 },
      },
    };
    const sim = new BattleSim(makeConfig({ balance: fragile }));
    sim.dispatch({ type: 'build', kind: 'wall', col: 2, row: 3 });

    const events = run(sim, 12);

    expect(sim.buildings).toHaveLength(0);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'buildingDestroyed', cause: 'gnaw' }),
    );
    expect(sim.enemies[0]?.isBlocked).toBe(false);
    expect(sim.enemies[0]?.y).toBeGreaterThan(3.5);
  });

  it('adds up the damage of two mice on one building', () => {
    const sim = new BattleSim(
      makeConfig({ waves: [wave(spawn('soldier', 2, 0), spawn('soldier', 2, 0.2))] }),
    );
    sim.dispatch({ type: 'build', kind: 'wall', col: 2, row: 3 });

    run(sim, 10);

    expect(sim.enemies.every((enemy) => enemy.isBlocked)).toBe(true);
    // Первая грызёт около 1.67 с, вторая около 1.47 с: всего примерно 18.8 урона.
    const heat = sim.buildingAt(2, 3)?.heat ?? 0;
    expect(heat).toBeGreaterThan(129);
    expect(heat).toBeLessThan(133);
  });

  it('frees the second mouse in the same step in which the first destroys the building', () => {
    const paper: Balance = {
      ...INSTANT_WAVES,
      buildings: {
        ...INSTANT_WAVES.buildings,
        wall: { ...INSTANT_WAVES.buildings.wall, maxHeat: 0.05 },
      },
    };
    const sim = new BattleSim(
      makeConfig({ balance: paper, waves: [wave(spawn('soldier', 2), spawn('soldier', 2))] }),
    );
    sim.dispatch({ type: 'build', kind: 'wall', col: 2, row: 3 });

    for (let i = 0; i < 1200 && sim.buildings.length > 0; i += 1) sim.step(DT);

    const [first, second] = sim.enemies;
    expect(sim.buildings).toHaveLength(0);
    expect(first?.isBlocked).toBe(true);
    expect(second?.isBlocked).toBe(false);
    expect(second?.y).toBeGreaterThan(first?.y ?? Number.POSITIVE_INFINITY);
  });
});

describe('BattleSim: snowman', () => {
  it('kills a soldier in its lane with three snowballs', () => {
    const sim = new BattleSim(makeConfig());
    sim.dispatch({ type: 'build', kind: 'snowman', col: 2, row: 6 });

    const events = run(sim, 8);

    expect(sim.kills).toBe(1);
    expect(sim.enemies).toHaveLength(0);
    expect(events.filter((event) => event.type === 'enemyHit')).toHaveLength(3);
    expect(typesOf(events)).toContain('enemyKilled');
    expect(sim.phase).toBe('won');
  });

  it('ignores mice in other lanes', () => {
    const sim = new BattleSim(makeConfig());
    sim.dispatch({ type: 'build', kind: 'snowman', col: 0, row: 6 });

    const events = run(sim, 8);

    expect(sim.kills).toBe(0);
    expect(typesOf(events)).not.toContain('shot');
  });

  it('holds fire until the mouse is on the field', () => {
    const sim = new BattleSim(makeConfig());
    sim.dispatch({ type: 'build', kind: 'snowman', col: 2, row: 6 });

    const events = run(sim, 1);

    expect(sim.enemies[0]?.y).toBeLessThan(0);
    expect(typesOf(events)).not.toContain('shot');
    expect(sim.projectiles).toHaveLength(0);
  });

  it('defends itself in the top row against the mouse gnawing it', () => {
    const sim = new BattleSim(makeConfig());
    sim.dispatch({ type: 'build', kind: 'snowman', col: 2, row: 0 });

    const events = run(sim, 8);

    // Мышь упирается в верхний край поля на y ≈ −0.1: снеговик обязан её видеть.
    expect(sim.kills).toBe(1);
    expect(sim.buildingAt(2, 0)).not.toBeNull();
    expect(events.filter((event) => event.type === 'enemyHit')).toHaveLength(3);
  });

  it('never lets the snow reserve go negative after spending', () => {
    const exact: TwistConfig = { ...QUIET_TWIST, snow: { ...QUIET_TWIST.snow, startAmount: 25 } };
    const sim = new BattleSim(makeConfig({ twist: exact, waves: [QUIET_WAVE] }));

    expect(sim.dispatch({ type: 'build', kind: 'snowman', col: 2, row: 6 })).toEqual({ ok: true });
    expect(sim.snow).toBe(0);
    expect(sim.dispatch({ type: 'build', kind: 'wall', col: 0, row: 0 })).toEqual({
      ok: false,
      reason: 'not_enough_snow',
    });
  });

  it('does not shoot at a mouse that has already passed it', () => {
    const sim = new BattleSim(makeConfig());
    run(sim, 6);
    sim.dispatch({ type: 'build', kind: 'snowman', col: 2, row: 0 });

    const events = run(sim, 3);

    expect(sim.enemies[0]?.y).toBeGreaterThan(1);
    expect(typesOf(events)).not.toContain('shot');
  });
});

describe('BattleSim: melting', () => {
  it('melts one percent of the maximum heat per second', () => {
    const sim = new BattleSim(makeConfig({ twist: MELTING_TWIST, waves: [QUIET_WAVE] }));
    sim.dispatch({ type: 'build', kind: 'snowman', col: 2, row: 6 });

    run(sim, 10);

    expect(sim.buildingAt(2, 6)?.heat).toBeCloseTo(54, 0);
  });

  it('removes a building that melts away', () => {
    const sim = new BattleSim(makeConfig({ twist: MELTING_TWIST, waves: [QUIET_WAVE] }));
    sim.dispatch({ type: 'build', kind: 'snowman', col: 2, row: 6 });

    const events = run(sim, 101);

    expect(sim.buildings).toHaveLength(0);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'buildingDestroyed', cause: 'melt' }),
    );
  });

  it('melts buildings near a torch bearer much faster than distant ones', () => {
    const sim = new BattleSim(
      makeConfig({ twist: MELTING_TWIST, waves: [wave(spawn('torch', 2))] }),
    );
    sim.dispatch({ type: 'build', kind: 'wall', col: 2, row: 4 });
    sim.dispatch({ type: 'build', kind: 'wall', col: 0, row: 4 });

    run(sim, 20);

    // Дальняя стена: только базовое таяние, 1.5 в секунду.
    expect(sim.buildingAt(0, 4)?.heat).toBeCloseTo(120, 0);
    // Ближняя: ещё около 8 секунд в ауре по 12 в секунду.
    expect(sim.buildingAt(2, 4)?.heat ?? 0).toBeLessThan(60);
    expect(sim.enemies[0]?.isBlocked).toBe(true);
  });

  it('heats buildings next to a static torch from the board', () => {
    const board = {
      ...BOARD,
      initialDepth: 0,
      initialExtraLayers: 0,
      torches: [{ col: 2, row: 4 }],
    };
    const sim = new BattleSim(makeConfig({ board, twist: MELTING_TWIST, waves: [QUIET_WAVE] }));
    sim.dispatch({ type: 'build', kind: 'wall', col: 2, row: 5 });
    sim.dispatch({ type: 'build', kind: 'wall', col: 0, row: 5 });

    run(sim, 5);

    expect(sim.buildingAt(2, 5)?.heat).toBeCloseTo(150 - 5 * 13.5, 0);
    expect(sim.buildingAt(0, 5)?.heat).toBeCloseTo(150 - 5 * 1.5, 0);
  });

  it('burns a snow layer on each cell a torch bearer enters', () => {
    const sim = new BattleSim(
      makeConfig({
        board: { ...BOARD, initialDepth: 2, initialExtraLayers: 0 },
        waves: [wave(spawn('torch', 2))],
      }),
    );

    const events = run(sim, 5);

    expect(sim.depthAt(2, 0)).toBe(1);
    expect(sim.depthAt(1, 0)).toBe(2);
    expect(events).toContainEqual({ type: 'layerBurned', col: 2, row: 0 });
  });
});

describe('BattleSim: repair', () => {
  it('restores half of the maximum heat for ten snow', () => {
    const sim = new BattleSim(makeConfig({ twist: MELTING_TWIST, waves: [QUIET_WAVE] }));
    sim.dispatch({ type: 'build', kind: 'wall', col: 1, row: 1 });
    run(sim, 60);

    expect(sim.buildingAt(1, 1)?.heat).toBeCloseTo(60, 0);
    expect(sim.dispatch({ type: 'repair', col: 1, row: 1 })).toEqual({ ok: true });
    expect(sim.buildingAt(1, 1)?.heat).toBeCloseTo(135, 0);
    expect(sim.snow).toBe(50 - 15 - 10);
  });

  it('never repairs above the maximum and rejects a full building', () => {
    const sim = new BattleSim(makeConfig({ twist: MELTING_TWIST, waves: [QUIET_WAVE] }));
    sim.dispatch({ type: 'build', kind: 'wall', col: 1, row: 1 });
    run(sim, 30);

    expect(sim.dispatch({ type: 'repair', col: 1, row: 1 })).toEqual({ ok: true });
    expect(sim.buildingAt(1, 1)?.heat).toBe(150);
    expect(sim.dispatch({ type: 'repair', col: 1, row: 1 })).toEqual({
      ok: false,
      reason: 'already_full',
    });
  });

  it('refuses to repair a nearly intact building, so a stray tap does not waste snow', () => {
    const sim = new BattleSim(makeConfig({ twist: MELTING_TWIST, waves: [QUIET_WAVE] }));
    sim.dispatch({ type: 'build', kind: 'wall', col: 1, row: 1 });
    run(sim, 10);
    const snowBefore = sim.snow;

    // Не хватает 10% тепла, а порог починки — четверть.
    expect(sim.dispatch({ type: 'repair', col: 1, row: 1 })).toEqual({
      ok: false,
      reason: 'already_full',
    });
    expect(sim.snow).toBe(snowBefore);
    expect(sim.buildingAt(1, 1)?.heat).toBeCloseTo(135, 0);
  });

  it('allows a repair exactly at the deficit threshold', () => {
    const sim = new BattleSim(makeConfig({ twist: MELTING_TWIST, waves: [QUIET_WAVE] }));
    sim.dispatch({ type: 'build', kind: 'wall', col: 1, row: 1 });
    run(sim, 25.2);

    expect(sim.dispatch({ type: 'repair', col: 1, row: 1 })).toEqual({ ok: true });
    expect(sim.buildingAt(1, 1)?.heat).toBe(150);
  });

  it('rejects a repair without a building or without snow', () => {
    const exact: TwistConfig = {
      ...MELTING_TWIST,
      snow: { ...MELTING_TWIST.snow, startAmount: 15 },
    };
    const sim = new BattleSim(makeConfig({ twist: exact, waves: [QUIET_WAVE] }));
    sim.dispatch({ type: 'build', kind: 'wall', col: 1, row: 1 });
    run(sim, 40);

    expect(sim.dispatch({ type: 'repair', col: 4, row: 4 })).toEqual({
      ok: false,
      reason: 'no_building',
    });
    expect(sim.dispatch({ type: 'repair', col: 1, row: 1 })).toEqual({
      ok: false,
      reason: 'not_enough_snow',
    });
  });
});

describe('BattleSim: waves', () => {
  it('waits for the first delay before the first wave', () => {
    const delayed: Balance = { ...BALANCE, waves: { firstDelaySec: 3, intermissionSec: 5 } };
    const sim = new BattleSim(makeConfig({ balance: delayed }));

    run(sim, 1);
    expect(sim.wavePhase).toBe('intermission');
    expect(sim.intermissionLeftSec).toBeCloseTo(2, 1);
    expect(sim.enemies).toHaveLength(0);

    const events = run(sim, 2.2);
    expect(sim.wavePhase).toBe('active');
    expect(sim.intermissionLeftSec).toBe(0);
    expect(events).toContainEqual({ type: 'waveStarted', wave: 1 });
    expect(sim.enemies).toHaveLength(1);
  });

  it('starts the wave at once on the next-wave command', () => {
    const delayed: Balance = { ...BALANCE, waves: { firstDelaySec: 30, intermissionSec: 5 } };
    const sim = new BattleSim(makeConfig({ balance: delayed }));

    expect(sim.dispatch({ type: 'nextWave' })).toEqual({ ok: true });
    sim.step(DT);

    expect(sim.wavePhase).toBe('active');
    expect(sim.dispatch({ type: 'nextWave' })).toEqual({ ok: false, reason: 'wave_in_progress' });
  });

  it('plays the waves in order with a pause between them and then wins', () => {
    const sim = new BattleSim(
      makeConfig({ waves: [wave(spawn('soldier', 2)), wave(spawn('soldier', 2))] }),
    );
    sim.dispatch({ type: 'build', kind: 'snowman', col: 2, row: 6 });

    const firstWave = run(sim, 8);
    expect(firstWave).toContainEqual({ type: 'waveCleared', wave: 1 });
    expect(sim.wavePhase).toBe('intermission');
    expect(sim.waveNumber).toBe(2);
    expect(sim.phase).toBe('playing');

    const rest = run(sim, 14);
    expect(typesOf(rest).filter((type) => type.startsWith('wave') || type === 'won')).toEqual([
      'waveStarted',
      'waveCleared',
      'won',
    ]);
    expect(sim.phase).toBe('won');
    expect(sim.kills).toBe(2);
  });

  it('delays spawns instead of exceeding the enemy limit', () => {
    const capped: Balance = { ...INSTANT_WAVES, maxEnemies: 2 };
    const sim = new BattleSim(
      makeConfig({
        balance: capped,
        waves: [
          wave(spawn('soldier', 0), spawn('soldier', 1), spawn('soldier', 2), spawn('soldier', 3)),
        ],
      }),
    );

    run(sim, 1);
    expect(sim.enemies).toHaveLength(2);

    // Первые две мыши уходят с поля, и отложенные появляются: всего проходят все четыре.
    const events = run(sim, 45);
    expect(events.filter((event) => event.type === 'enemySpawned')).toHaveLength(2);
    expect(sim.lives).toBe(1);
  });
});

describe('BattleSim: economy and snowfall', () => {
  it('adds the passive income over time', () => {
    const income: TwistConfig = { ...QUIET_TWIST, snow: { ...QUIET_TWIST.snow, passivePerSec: 1 } };
    const sim = new BattleSim(makeConfig({ twist: income, waves: [QUIET_WAVE] }));

    run(sim, 10);

    expect(sim.snow).toBe(60);
  });

  it('drops snow layers at the configured rate', () => {
    const snowing: TwistConfig = {
      ...QUIET_TWIST,
      snow: { ...QUIET_TWIST.snow, snowfallLayersPerSec: 0.5 },
    };
    const sim = new BattleSim(makeConfig({ twist: snowing, waves: [QUIET_WAVE] }));

    const events = run(sim, 10.1);

    expect(totalDepth(sim)).toBe(5);
    expect(events.filter((event) => event.type === 'snowfall')).toHaveLength(5);
  });

  it('repeats the same snowfall for the same seed', () => {
    const snowing: TwistConfig = {
      ...QUIET_TWIST,
      snow: { ...QUIET_TWIST.snow, snowfallLayersPerSec: 2 },
    };
    const config = makeConfig({ twist: snowing, waves: [QUIET_WAVE], seed: 77 });
    const first = new BattleSim(config);
    const second = new BattleSim(config);

    const firstEvents = run(first, 10);
    const secondEvents = run(second, 10);

    expect(firstEvents).toEqual(secondEvents);
    expect(firstEvents.length).toBeGreaterThan(10);
  });
});

describe('BattleSim: time step', () => {
  it('caps a long step at the configured maximum', () => {
    const sim = new BattleSim(makeConfig());

    sim.step(5);

    expect(sim.elapsedSec).toBeCloseTo(0.1);
  });

  it('ignores zero, negative and non-finite steps', () => {
    const sim = new BattleSim(makeConfig());

    sim.step(0);
    sim.step(-1);
    sim.step(Number.NaN);

    expect(sim.elapsedSec).toBe(0);
    expect(sim.wavePhase).toBe('intermission');
  });

  it('hands out each event once', () => {
    const sim = new BattleSim(makeConfig());
    sim.dispatch({ type: 'build', kind: 'wall', col: 0, row: 0 });

    expect(sim.drainEvents()).toHaveLength(1);
    expect(sim.drainEvents()).toHaveLength(0);
  });
});
