import { describe, expect, it } from 'vitest';
import {
  cellCenter,
  fieldYToPixel,
  GRID,
  laneCenterX,
  moveCursor,
  pixelToCell,
  type GridMetrics,
} from './layout';

const TEST_GRID: GridMetrics = { cols: 5, rows: 8, cellSize: 120, originX: 60, originY: 130 };

describe('GRID', () => {
  it('fits the 720×1280 screen with room for the HUD and the toolbar', () => {
    expect(GRID.originX + GRID.cols * GRID.cellSize).toBeLessThanOrEqual(720);
    expect(GRID.originX).toBeGreaterThanOrEqual(0);
    expect(GRID.originY + GRID.rows * GRID.cellSize).toBeLessThan(1280 - 100);
  });
});

describe('cell to pixel', () => {
  it('returns the centre of a cell', () => {
    expect(cellCenter(TEST_GRID, 0, 0)).toEqual({ x: 120, y: 190 });
    expect(cellCenter(TEST_GRID, 4, 7)).toEqual({ x: 600, y: 1030 });
  });

  it('returns the centre of a lane', () => {
    expect(laneCenterX(TEST_GRID, 2)).toBe(360);
  });

  it('maps positions along the lane, including above the field', () => {
    expect(fieldYToPixel(TEST_GRID, 0)).toBe(130);
    expect(fieldYToPixel(TEST_GRID, 8)).toBe(1090);
    expect(fieldYToPixel(TEST_GRID, -0.5)).toBe(70);
  });
});

describe('pixelToCell', () => {
  it('finds the cell under a point', () => {
    expect(pixelToCell(TEST_GRID, 61, 131)).toEqual({ col: 0, row: 0 });
    expect(pixelToCell(TEST_GRID, 360, 600)).toEqual({ col: 2, row: 3 });
  });

  it('includes the top-left edge and excludes the bottom-right edge', () => {
    expect(pixelToCell(TEST_GRID, 60, 130)).toEqual({ col: 0, row: 0 });
    expect(pixelToCell(TEST_GRID, 659.9, 1089.9)).toEqual({ col: 4, row: 7 });
    expect(pixelToCell(TEST_GRID, 660, 600)).toBeNull();
    expect(pixelToCell(TEST_GRID, 360, 1090)).toBeNull();
  });

  it('returns null just outside the field', () => {
    expect(pixelToCell(TEST_GRID, 59.9, 600)).toBeNull();
    expect(pixelToCell(TEST_GRID, 360, 129.9)).toBeNull();
    expect(pixelToCell(TEST_GRID, 360, 1200)).toBeNull();
  });

  it('returns null for non-finite coordinates', () => {
    expect(pixelToCell(TEST_GRID, Number.NaN, 600)).toBeNull();
    expect(pixelToCell(TEST_GRID, 360, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('round-trips every cell centre', () => {
    for (let col = 0; col < TEST_GRID.cols; col += 1) {
      for (let row = 0; row < TEST_GRID.rows; row += 1) {
        const center = cellCenter(TEST_GRID, col, row);
        expect(pixelToCell(TEST_GRID, center.x, center.y)).toEqual({ col, row });
      }
    }
  });
});

describe('moveCursor', () => {
  it('moves by one cell', () => {
    expect(moveCursor(TEST_GRID, { col: 2, row: 3 }, 1, 0)).toEqual({ col: 3, row: 3 });
    expect(moveCursor(TEST_GRID, { col: 2, row: 3 }, 0, -1)).toEqual({ col: 2, row: 2 });
  });

  it('stops at every edge of the field', () => {
    expect(moveCursor(TEST_GRID, { col: 0, row: 0 }, -1, 0)).toEqual({ col: 0, row: 0 });
    expect(moveCursor(TEST_GRID, { col: 0, row: 0 }, 0, -1)).toEqual({ col: 0, row: 0 });
    expect(moveCursor(TEST_GRID, { col: 4, row: 7 }, 1, 0)).toEqual({ col: 4, row: 7 });
    expect(moveCursor(TEST_GRID, { col: 4, row: 7 }, 0, 1)).toEqual({ col: 4, row: 7 });
  });
});
