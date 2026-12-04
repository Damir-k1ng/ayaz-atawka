import { randomInt, type Rng } from '../core/rng';
import type { CellRef } from './types';

/**
 * Слои снега на поле: у каждой клетки глубина 0..maxDepth.
 * Массив `depth` изменяется на месте: это горячие данные симуляции, владеет ими BattleSim.
 */
export interface SnowGrid {
  readonly cols: number;
  readonly rows: number;
  readonly maxDepth: number;
  readonly depth: Uint8Array;
}

const UINT8_MAX = 255;

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

export function createSnowGrid(
  cols: number,
  rows: number,
  maxDepth: number,
  initialDepth = 0,
): SnowGrid {
  if (!isPositiveInteger(cols) || !isPositiveInteger(rows)) {
    throw new RangeError('Grid size must be positive integers');
  }
  if (!isPositiveInteger(maxDepth) || maxDepth > UINT8_MAX) {
    throw new RangeError('maxDepth must be an integer within 1..255');
  }
  const depth = new Uint8Array(cols * rows);
  const start = Number.isFinite(initialDepth)
    ? Math.min(Math.max(Math.trunc(initialDepth), 0), maxDepth)
    : 0;
  depth.fill(start);
  return { cols, rows, maxDepth, depth };
}

export function isInBounds(grid: SnowGrid, col: number, row: number): boolean {
  return (
    Number.isInteger(col) &&
    Number.isInteger(row) &&
    col >= 0 &&
    col < grid.cols &&
    row >= 0 &&
    row < grid.rows
  );
}

function indexOf(grid: SnowGrid, col: number, row: number): number | null {
  return isInBounds(grid, col, row) ? row * grid.cols + col : null;
}

/** Глубина снега на клетке. За пределами поля снега нет. */
export function getDepth(grid: SnowGrid, col: number, row: number): number {
  const index = indexOf(grid, col, row);
  return index === null ? 0 : (grid.depth[index] ?? 0);
}

/** Сгребает весь снег с клетки и возвращает число снятых слоёв. */
export function shovel(grid: SnowGrid, col: number, row: number): number {
  const index = indexOf(grid, col, row);
  if (index === null) return 0;
  const layers = grid.depth[index] ?? 0;
  grid.depth[index] = 0;
  return layers;
}

/** Добавляет слой. Возвращает false, если клетка полна или вне поля. */
export function addLayer(grid: SnowGrid, col: number, row: number): boolean {
  const index = indexOf(grid, col, row);
  if (index === null) return false;
  const current = grid.depth[index] ?? 0;
  if (current >= grid.maxDepth) return false;
  grid.depth[index] = current + 1;
  return true;
}

/** Снимает один слой (факел). Возвращает false, если снимать нечего. */
export function burnLayer(grid: SnowGrid, col: number, row: number): boolean {
  const index = indexOf(grid, col, row);
  if (index === null) return false;
  const current = grid.depth[index] ?? 0;
  if (current <= 0) return false;
  grid.depth[index] = current - 1;
  return true;
}

/** Снегопад: слой ложится на случайную незаполненную клетку. Если все полны, возвращает null. */
export function snowfall(grid: SnowGrid, rng: Rng): CellRef | null {
  const candidates: number[] = [];
  for (let index = 0; index < grid.depth.length; index += 1) {
    if ((grid.depth[index] ?? 0) < grid.maxDepth) candidates.push(index);
  }
  const picked = candidates[randomInt(rng, candidates.length)];
  if (picked === undefined) return null;
  grid.depth[picked] = (grid.depth[picked] ?? 0) + 1;
  return { col: picked % grid.cols, row: Math.floor(picked / grid.cols) };
}

/** Множитель скорости мыши на клетке со снегом: каждый слой отнимает долю slowPerLayer. */
export function speedMultiplier(depth: number, slowPerLayer: number, maxDepth: number): number {
  if (!Number.isFinite(depth) || !Number.isFinite(slowPerLayer)) return 1;
  const layers = Math.min(Math.max(depth, 0), maxDepth);
  return Math.min(Math.max(1 - slowPerLayer * layers, 0), 1);
}
