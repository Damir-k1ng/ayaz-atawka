import { BOARD, BOARD_LAYOUT } from '../config/board';
import type { CellRef } from '../sim/types';

/** Геометрия сетки на экране: всё, что нужно для перевода клеток в пиксели и обратно. */
export interface GridMetrics {
  readonly cols: number;
  readonly rows: number;
  readonly cellSize: number;
  readonly originX: number;
  readonly originY: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const GRID: GridMetrics = {
  cols: BOARD.cols,
  rows: BOARD.rows,
  cellSize: BOARD_LAYOUT.cellSize,
  originX: BOARD_LAYOUT.originX,
  originY: BOARD_LAYOUT.originY,
};

/** Порядок слоёв отрисовки в бою: больше значит выше. */
export const DEPTH = {
  field: 0,
  snow: 1,
  buildings: 2,
  enemies: 3,
  projectiles: 4,
  cursor: 5,
  hud: 10,
  toast: 12,
} as const;

export function cellCenter(grid: GridMetrics, col: number, row: number): Point {
  return {
    x: grid.originX + (col + 0.5) * grid.cellSize,
    y: grid.originY + (row + 0.5) * grid.cellSize,
  };
}

export function laneCenterX(grid: GridMetrics, lane: number): number {
  return grid.originX + (lane + 0.5) * grid.cellSize;
}

/** Координата вдоль дорожки (в клетках, 0 — верх поля) → пиксели экрана. */
export function fieldYToPixel(grid: GridMetrics, y: number): number {
  return grid.originY + y * grid.cellSize;
}

/** Клетка под точкой экрана или null, если точка вне поля. */
export function pixelToCell(grid: GridMetrics, x: number, y: number): CellRef | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const col = Math.floor((x - grid.originX) / grid.cellSize);
  const row = Math.floor((y - grid.originY) / grid.cellSize);
  if (col < 0 || col >= grid.cols || row < 0 || row >= grid.rows) return null;
  return { col, row };
}

/** Сдвигает курсор клавиатуры и не выпускает его за края поля. */
export function moveCursor(
  grid: GridMetrics,
  cell: CellRef,
  deltaCol: number,
  deltaRow: number,
): CellRef {
  return {
    col: Math.min(Math.max(cell.col + deltaCol, 0), grid.cols - 1),
    row: Math.min(Math.max(cell.row + deltaRow, 0), grid.rows - 1),
  };
}
