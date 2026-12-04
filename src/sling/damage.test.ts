import { describe, expect, it } from 'vitest';
import { impactDamage } from './damage';

const RULES = { minSpeed: 2, referenceMass: 10, minMassRatio: 0.5, maxMassRatio: 3 };

describe('impactDamage', () => {
  it('ignores soft touches below minSpeed', () => {
    expect(impactDamage(1.5, 10, RULES)).toBe(0);
    expect(impactDamage(2, 10, RULES)).toBe(0);
  });

  it('grows with speed above the threshold', () => {
    expect(impactDamage(7, 10, RULES)).toBe(5);
    expect(impactDamage(12, 10, RULES)).toBe(10);
  });

  it('scales with the mass of the other body, within limits', () => {
    expect(impactDamage(7, 20, RULES)).toBe(10);
    expect(impactDamage(7, 1, RULES)).toBe(2.5);
    expect(impactDamage(7, 1000, RULES)).toBe(15);
  });

  it('treats a static body (infinite mass) as the heaviest', () => {
    expect(impactDamage(7, Number.POSITIVE_INFINITY, RULES)).toBe(15);
  });

  it('returns zero for broken input', () => {
    expect(impactDamage(Number.NaN, 10, RULES)).toBe(0);
    expect(impactDamage(10, Number.NaN, RULES)).toBe(0);
    expect(impactDamage(-10, 10, RULES)).toBe(0);
  });
});
