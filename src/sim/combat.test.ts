import { describe, expect, it } from 'vitest';
import {
  applyHeatDamage,
  auraDamage,
  baseMeltDamage,
  findBlocker,
  findNearestAhead,
  isWithinAura,
  meleeDamage,
  type GnawStats,
  type LaneObstacle,
} from './combat';

const BLOCK_DISTANCE = 0.1;
const SOLDIER: GnawStats = { gnawDps: 6, wallDamageMul: 1 };
const RAM: GnawStats = { gnawDps: 12, wallDamageMul: 2 };
const TORCH_BEARER: GnawStats = { gnawDps: 0, wallDamageMul: 1 };

function obstacle(col: number, row: number): LaneObstacle {
  return { col, row };
}

describe('findNearestAhead', () => {
  it('returns the closest building below the mouse in its lane', () => {
    const buildings = [obstacle(2, 6), obstacle(2, 3), obstacle(1, 1)];

    expect(findNearestAhead(2, 0.5, buildings)).toEqual(obstacle(2, 3));
  });

  it('ignores buildings the mouse has already passed', () => {
    const buildings = [obstacle(2, 1), obstacle(2, 5)];

    expect(findNearestAhead(2, 2, buildings)).toEqual(obstacle(2, 5));
    expect(findNearestAhead(2, 6, buildings)).toBeNull();
  });

  it('returns null for an empty lane', () => {
    expect(findNearestAhead(0, 0, [])).toBeNull();
    expect(findNearestAhead(0, 0, [obstacle(1, 3)])).toBeNull();
  });
});

describe('findBlocker', () => {
  const wall = obstacle(2, 4);

  it('does not block while the building is further than the block distance', () => {
    expect(findBlocker(2, 3.5, [wall], BLOCK_DISTANCE)).toBeNull();
    expect(findBlocker(2, 3.89, [wall], BLOCK_DISTANCE)).toBeNull();
  });

  it('blocks within the block distance and at the edge', () => {
    expect(findBlocker(2, 3.95, [wall], BLOCK_DISTANCE)).toBe(wall);
    expect(findBlocker(2, 4, [wall], BLOCK_DISTANCE)).toBe(wall);
  });

  it('blocks a mouse whose nose is inside the building cell', () => {
    expect(findBlocker(2, 4.6, [wall], BLOCK_DISTANCE)).toBe(wall);
  });

  it('lets the mouse go once it is past the building', () => {
    expect(findBlocker(2, 5, [wall], BLOCK_DISTANCE)).toBeNull();
  });

  it('ignores buildings in other lanes', () => {
    expect(findBlocker(1, 3.95, [wall], BLOCK_DISTANCE)).toBeNull();
  });

  it('gives two mice the same blocker', () => {
    const buildings = [wall];

    expect(findBlocker(2, 3.92, buildings, BLOCK_DISTANCE)).toBe(wall);
    expect(findBlocker(2, 3.98, buildings, BLOCK_DISTANCE)).toBe(wall);
  });
});

describe('meleeDamage', () => {
  it('scales damage per second by the time step', () => {
    expect(meleeDamage(SOLDIER, 'snowman', 0.5)).toBeCloseTo(3);
    expect(meleeDamage(RAM, 'snowman', 1)).toBeCloseTo(12);
  });

  it('doubles ram damage against walls only', () => {
    expect(meleeDamage(RAM, 'wall', 1)).toBeCloseTo(24);
    expect(meleeDamage(RAM, 'nutcracker', 1)).toBeCloseTo(12);
    expect(meleeDamage(SOLDIER, 'wall', 1)).toBeCloseTo(6);
  });

  it('is zero for a torch bearer, which only melts with its aura', () => {
    expect(meleeDamage(TORCH_BEARER, 'wall', 1)).toBe(0);
  });

  it('is zero for a zero, negative or non-finite time step', () => {
    expect(meleeDamage(SOLDIER, 'wall', 0)).toBe(0);
    expect(meleeDamage(SOLDIER, 'wall', -1)).toBe(0);
    expect(meleeDamage(SOLDIER, 'wall', Number.NaN)).toBe(0);
  });
});

describe('melting', () => {
  it('melts one percent of the maximum per second at the base rate', () => {
    expect(baseMeltDamage(60, 0.01, 1)).toBeCloseTo(0.6);
    expect(baseMeltDamage(150, 0.01, 10)).toBeCloseTo(15);
  });

  it('melts eight percent of the maximum per second in a torch aura', () => {
    expect(auraDamage(150, 0.08, 1)).toBeCloseTo(12);
    expect(auraDamage(60, 0.08, 1)).toBeCloseTo(4.8);
  });

  it('does not harm an immune building', () => {
    expect(auraDamage(200, 0.08, 1, true)).toBe(0);
  });

  it('ignores negative and non-finite input', () => {
    expect(baseMeltDamage(-60, 0.01, 1)).toBe(0);
    expect(auraDamage(60, Number.NaN, 1)).toBe(0);
    expect(auraDamage(60, 0.08, -1)).toBe(0);
  });
});

describe('applyHeatDamage', () => {
  it('subtracts damage and reports survival', () => {
    expect(applyHeatDamage(60, 12)).toEqual({ heat: 48, isDestroyed: false });
  });

  it('destroys the building exactly at zero heat', () => {
    expect(applyHeatDamage(5, 5)).toEqual({ heat: 0, isDestroyed: true });
  });

  it('never goes below zero', () => {
    expect(applyHeatDamage(5, 500)).toEqual({ heat: 0, isDestroyed: true });
  });

  it('ignores negative and non-finite damage', () => {
    expect(applyHeatDamage(40, -10)).toEqual({ heat: 40, isDestroyed: false });
    expect(applyHeatDamage(40, Number.NaN)).toEqual({ heat: 40, isDestroyed: false });
  });

  it('adds up the damage of two mice gnawing the same building', () => {
    const afterFirst = applyHeatDamage(10, meleeDamage(SOLDIER, 'snowman', 1));
    const afterSecond = applyHeatDamage(afterFirst.heat, meleeDamage(SOLDIER, 'snowman', 1));

    expect(afterFirst).toEqual({ heat: 4, isDestroyed: false });
    expect(afterSecond).toEqual({ heat: 0, isDestroyed: true });
  });
});

describe('isWithinAura', () => {
  const torch = { col: 2, row: 4 };

  it('covers the torch cell and all eight neighbours at radius one', () => {
    expect(isWithinAura(torch, { col: 2, row: 4 }, 1)).toBe(true);
    expect(isWithinAura(torch, { col: 3, row: 5 }, 1)).toBe(true);
    expect(isWithinAura(torch, { col: 1, row: 4 }, 1)).toBe(true);
  });

  it('excludes cells two steps away', () => {
    expect(isWithinAura(torch, { col: 4, row: 4 }, 1)).toBe(false);
    expect(isWithinAura(torch, { col: 2, row: 6 }, 1)).toBe(false);
  });

  it('covers only the torch cell at radius zero', () => {
    expect(isWithinAura(torch, { col: 2, row: 4 }, 0)).toBe(true);
    expect(isWithinAura(torch, { col: 2, row: 5 }, 0)).toBe(false);
  });
});
