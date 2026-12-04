import type { BuildingKind, CellRef } from './types';

/** Всё, что стоит на клетке дорожки и может остановить мышь. */
export interface LaneObstacle {
  readonly col: number;
  readonly row: number;
}

export interface GnawStats {
  readonly gnawDps: number;
  readonly wallDamageMul: number;
}

export interface HeatResult {
  readonly heat: number;
  readonly isDestroyed: boolean;
}

/**
 * Ближайшая постройка впереди по дорожке. «Впереди» значит, что её нижний край ниже носа мыши.
 * Нос мыши — координата y в клетках, постройка в ряду r занимает отрезок [r, r + 1).
 */
export function findNearestAhead<T extends LaneObstacle>(
  lane: number,
  y: number,
  obstacles: readonly T[],
): T | null {
  let nearest: T | null = null;
  for (const obstacle of obstacles) {
    if (obstacle.col !== lane) continue;
    if (obstacle.row + 1 <= y) continue;
    if (nearest === null || obstacle.row < nearest.row) nearest = obstacle;
  }
  return nearest;
}

/**
 * Постройка, которую мышь грызёт прямо сейчас: ближайшая впереди, если до её верхнего края
 * не больше blockDistance клеток. Иначе null, и мышь идёт дальше.
 */
export function findBlocker<T extends LaneObstacle>(
  lane: number,
  y: number,
  obstacles: readonly T[],
  blockDistance: number,
): T | null {
  const nearest = findNearestAhead(lane, y, obstacles);
  if (nearest === null) return null;
  return nearest.row - y <= blockDistance ? nearest : null;
}

function safeAmount(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/** Урон по теплу от грызения за dtSec. Стены таран ломает быстрее (wallDamageMul). */
export function meleeDamage(stats: GnawStats, target: BuildingKind, dtSec: number): number {
  const multiplier = target === 'wall' ? stats.wallDamageMul : 1;
  return safeAmount(stats.gnawDps) * safeAmount(multiplier) * safeAmount(dtSec);
}

/** Базовое таяние: доля максимального тепла в секунду. */
export function baseMeltDamage(maxHeat: number, ratePerSec: number, dtSec: number): number {
  return safeAmount(maxHeat) * safeAmount(ratePerSec) * safeAmount(dtSec);
}

/**
 * Урон от ауры факела. Несколько факелов рядом не складываются: постройка либо греется, либо нет.
 * Деревянным постройкам (isImmune) аура не вредит.
 */
export function auraDamage(
  maxHeat: number,
  torchRatePerSec: number,
  dtSec: number,
  isImmune = false,
): number {
  if (isImmune) return 0;
  return safeAmount(maxHeat) * safeAmount(torchRatePerSec) * safeAmount(dtSec);
}

/** Вычитает урон из тепла. Тепло не уходит ниже нуля, отрицательный и нечисловой урон игнорируется. */
export function applyHeatDamage(heat: number, damage: number): HeatResult {
  const current = safeAmount(heat);
  const next = Math.max(current - safeAmount(damage), 0);
  return { heat: next, isDestroyed: next <= 0 };
}

/** Попадает ли клетка в ауру факела. Радиус считается «по королю»: диагональ тоже соседняя. */
export function isWithinAura(torch: CellRef, target: CellRef, radiusCells: number): boolean {
  const distance = Math.max(Math.abs(torch.col - target.col), Math.abs(torch.row - target.row));
  return distance <= radiusCells;
}
