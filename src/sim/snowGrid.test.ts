import { describe, expect, it } from 'vitest';
import { createRng } from '../core/rng';
import {
  addLayer,
  burnLayer,
  createSnowGrid,
  getDepth,
  isInBounds,
  shovel,
  snowfall,
  speedMultiplier,
} from './snowGrid';

const MAX_DEPTH = 3;

describe('createSnowGrid', () => {
  it('fills every cell with the initial depth', () => {
    const grid = createSnowGrid(5, 8, MAX_DEPTH, 2);

    expect(grid.depth).toHaveLength(40);
    expect(getDepth(grid, 0, 0)).toBe(2);
    expect(getDepth(grid, 4, 7)).toBe(2);
  });

  it('clamps the initial depth into 0..maxDepth', () => {
    expect(getDepth(createSnowGrid(2, 2, MAX_DEPTH, 9), 0, 0)).toBe(MAX_DEPTH);
    expect(getDepth(createSnowGrid(2, 2, MAX_DEPTH, -1), 0, 0)).toBe(0);
    expect(getDepth(createSnowGrid(2, 2, MAX_DEPTH, Number.NaN), 0, 0)).toBe(0);
  });

  it('rejects invalid sizes and depths', () => {
    expect(() => createSnowGrid(0, 8, MAX_DEPTH)).toThrow(RangeError);
    expect(() => createSnowGrid(5, 2.5, MAX_DEPTH)).toThrow(RangeError);
    expect(() => createSnowGrid(5, 8, 0)).toThrow(RangeError);
    expect(() => createSnowGrid(5, 8, 300)).toThrow(RangeError);
  });
});

describe('bounds', () => {
  const grid = createSnowGrid(5, 8, MAX_DEPTH, 1);

  it('accepts cells inside the grid only', () => {
    expect(isInBounds(grid, 0, 0)).toBe(true);
    expect(isInBounds(grid, 4, 7)).toBe(true);
    expect(isInBounds(grid, 5, 0)).toBe(false);
    expect(isInBounds(grid, 0, 8)).toBe(false);
    expect(isInBounds(grid, -1, 0)).toBe(false);
    expect(isInBounds(grid, 1.5, 0)).toBe(false);
  });

  it('reports no snow outside the grid', () => {
    expect(getDepth(grid, -1, 0)).toBe(0);
    expect(getDepth(grid, 0, 99)).toBe(0);
  });
});

describe('shovel', () => {
  it('removes all layers and returns how many were removed', () => {
    const grid = createSnowGrid(3, 3, MAX_DEPTH, 3);

    expect(shovel(grid, 1, 1)).toBe(3);
    expect(getDepth(grid, 1, 1)).toBe(0);
    expect(getDepth(grid, 0, 1)).toBe(3);
  });

  it('returns zero for an empty cell and for a cell outside the grid', () => {
    const grid = createSnowGrid(3, 3, MAX_DEPTH, 0);

    expect(shovel(grid, 1, 1)).toBe(0);
    expect(shovel(grid, 9, 9)).toBe(0);
  });
});

describe('addLayer and burnLayer', () => {
  it('adds layers up to the maximum', () => {
    const grid = createSnowGrid(2, 2, MAX_DEPTH, 2);

    expect(addLayer(grid, 0, 0)).toBe(true);
    expect(addLayer(grid, 0, 0)).toBe(false);
    expect(getDepth(grid, 0, 0)).toBe(MAX_DEPTH);
  });

  it('burns one layer at a time down to zero', () => {
    const grid = createSnowGrid(2, 2, MAX_DEPTH, 1);

    expect(burnLayer(grid, 1, 1)).toBe(true);
    expect(burnLayer(grid, 1, 1)).toBe(false);
    expect(getDepth(grid, 1, 1)).toBe(0);
  });

  it('does nothing outside the grid', () => {
    const grid = createSnowGrid(2, 2, MAX_DEPTH, 1);

    expect(addLayer(grid, 5, 5)).toBe(false);
    expect(burnLayer(grid, -1, 0)).toBe(false);
  });
});

describe('snowfall', () => {
  it('adds exactly one layer to a cell that is not full', () => {
    const grid = createSnowGrid(4, 4, MAX_DEPTH, 0);

    const cell = snowfall(grid, createRng(5));

    expect(cell).not.toBeNull();
    const total = grid.depth.reduce((sum, depth) => sum + depth, 0);
    expect(total).toBe(1);
    if (cell !== null) expect(getDepth(grid, cell.col, cell.row)).toBe(1);
  });

  it('only picks cells that still have room', () => {
    const grid = createSnowGrid(2, 1, MAX_DEPTH, MAX_DEPTH);
    shovel(grid, 1, 0);
    const rng = createRng(9);

    for (let i = 0; i < MAX_DEPTH; i += 1) {
      expect(snowfall(grid, rng)).toEqual({ col: 1, row: 0 });
    }
  });

  it('returns null when every cell is full', () => {
    const grid = createSnowGrid(2, 2, MAX_DEPTH, MAX_DEPTH);

    expect(snowfall(grid, createRng(1))).toBeNull();
  });

  it('is deterministic for a given seed', () => {
    const first = createSnowGrid(5, 8, MAX_DEPTH, 0);
    const second = createSnowGrid(5, 8, MAX_DEPTH, 0);
    const rngA = createRng(123);
    const rngB = createRng(123);

    for (let i = 0; i < 30; i += 1) {
      snowfall(first, rngA);
      snowfall(second, rngB);
    }

    expect([...first.depth]).toEqual([...second.depth]);
  });
});

describe('speedMultiplier', () => {
  it('takes ten percent off per layer', () => {
    expect(speedMultiplier(0, 0.1, MAX_DEPTH)).toBe(1);
    expect(speedMultiplier(1, 0.1, MAX_DEPTH)).toBeCloseTo(0.9);
    expect(speedMultiplier(3, 0.1, MAX_DEPTH)).toBeCloseTo(0.7);
  });

  it('clamps the depth and never goes below zero or above one', () => {
    expect(speedMultiplier(10, 0.1, MAX_DEPTH)).toBeCloseTo(0.7);
    expect(speedMultiplier(-2, 0.1, MAX_DEPTH)).toBe(1);
    expect(speedMultiplier(3, 0.9, MAX_DEPTH)).toBe(0);
    expect(speedMultiplier(3, -0.5, MAX_DEPTH)).toBe(1);
  });

  it('falls back to full speed for non-finite input', () => {
    expect(speedMultiplier(Number.NaN, 0.1, MAX_DEPTH)).toBe(1);
    expect(speedMultiplier(1, Number.NaN, MAX_DEPTH)).toBe(1);
  });
});
