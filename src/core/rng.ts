/** Генератор случайных чисел в диапазоне [0, 1). */
export type Rng = () => number;

const UINT32_RANGE = 4294967296;

/**
 * Детерминированный генератор (mulberry32). Одинаковое зерно даёт одинаковую последовательность,
 * поэтому бой можно воспроизвести в тесте шаг в шаг.
 */
export function createRng(seed: number): Rng {
  let state = (Number.isFinite(seed) ? Math.trunc(seed) : 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / UINT32_RANGE;
  };
}

/** Целое в диапазоне [0, maxExclusive). Для непонятного предела возвращает 0. */
export function randomInt(rng: Rng, maxExclusive: number): number {
  if (!Number.isFinite(maxExclusive) || maxExclusive < 1) return 0;
  const limit = Math.floor(maxExclusive);
  return Math.min(Math.floor(rng() * limit), limit - 1);
}
