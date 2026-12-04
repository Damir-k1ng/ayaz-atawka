import { describe, expect, it } from 'vitest';
import { createRng, randomInt } from './rng';

describe('createRng', () => {
  it('repeats the same sequence for the same seed', () => {
    const first = createRng(42);
    const second = createRng(42);

    const a = Array.from({ length: 20 }, () => first());
    const b = Array.from({ length: 20 }, () => second());

    expect(a).toEqual(b);
  });

  it('gives different sequences for different seeds', () => {
    expect(createRng(1)()).not.toBe(createRng(2)());
  });

  it('stays within [0, 1)', () => {
    const rng = createRng(7);

    for (let i = 0; i < 2000; i += 1) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('accepts a non-finite seed without throwing', () => {
    const value = createRng(Number.NaN)();

    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  });
});

describe('randomInt', () => {
  it('returns integers below the limit', () => {
    const rng = createRng(3);

    for (let i = 0; i < 500; i += 1) {
      const value = randomInt(rng, 5);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(5);
    }
  });

  it('never reaches the limit even if the generator returns almost one', () => {
    expect(randomInt(() => 0.9999999999999999, 3)).toBe(2);
  });

  it('returns zero for an empty or invalid range', () => {
    const rng = createRng(1);

    expect(randomInt(rng, 0)).toBe(0);
    expect(randomInt(rng, -4)).toBe(0);
    expect(randomInt(rng, Number.NaN)).toBe(0);
  });
});
