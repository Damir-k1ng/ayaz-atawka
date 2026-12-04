import { describe, expect, it } from 'vitest';
import { clampPull, gravityPerStep, launchVelocity, predictPath } from './aim';

const RULES = { maxPull: 100, minPull: 20, power: 0.2 };

describe('clampPull', () => {
  it('returns the raw offset when it is shorter than maxPull', () => {
    expect(clampPull({ x: 10, y: 10 }, { x: 40, y: 50 }, 100)).toEqual({ x: 30, y: 40 });
  });

  it('keeps the direction but caps the length at maxPull', () => {
    const pull = clampPull({ x: 0, y: 0 }, { x: 300, y: 400 }, 100);
    expect(pull.x).toBeCloseTo(60);
    expect(pull.y).toBeCloseTo(80);
  });

  it('returns zero for a pointer exactly on the anchor', () => {
    expect(clampPull({ x: 5, y: 5 }, { x: 5, y: 5 }, 100)).toEqual({ x: 0, y: 0 });
  });
});

describe('launchVelocity', () => {
  it('fires opposite to the pull, scaled by power', () => {
    const velocity = launchVelocity({ x: -50, y: 50 }, RULES);
    expect(velocity).toEqual({ x: 10, y: -10 });
  });

  it('cancels a pull shorter than minPull', () => {
    expect(launchVelocity({ x: -10, y: 5 }, RULES)).toBeNull();
  });

  it('cancels a non-finite pull', () => {
    expect(launchVelocity({ x: Number.NaN, y: 50 }, RULES)).toBeNull();
  });
});

describe('gravityPerStep', () => {
  it('matches Matter: gravity × scale × step²', () => {
    expect(gravityPerStep(1, 0.001, 1000 / 60)).toBeCloseTo(0.27778, 4);
  });
});

describe('predictPath', () => {
  const flight = { gravityPerStep: 1, airFriction: 0 };

  it('integrates like Matter: velocity first, then position', () => {
    const path = predictPath({ x: 0, y: 0 }, { x: 2, y: -3 }, flight, 3);
    expect(path).toEqual([
      { x: 2, y: -2 },
      { x: 4, y: -3 },
      { x: 6, y: -3 },
    ]);
  });

  it('slows horizontal speed by air friction', () => {
    const path = predictPath(
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { gravityPerStep: 0, airFriction: 0.5 },
      2,
    );
    expect(path).toEqual([
      { x: 5, y: 0 },
      { x: 7.5, y: 0 },
    ]);
  });

  it('keeps every n-th point when a stride is given', () => {
    const path = predictPath(
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { gravityPerStep: 0, airFriction: 0 },
      6,
      3,
    );
    expect(path).toEqual([
      { x: 3, y: 0 },
      { x: 6, y: 0 },
    ]);
  });

  it('returns nothing for zero steps', () => {
    expect(predictPath({ x: 0, y: 0 }, { x: 1, y: 1 }, flight, 0)).toEqual([]);
  });
});
