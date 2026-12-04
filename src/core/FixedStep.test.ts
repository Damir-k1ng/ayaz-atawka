import { describe, expect, it } from 'vitest';
import { FixedStep } from './FixedStep';

const STEP = 1 / 60;
const MAX_FRAME = 0.1;

function countSteps(fixedStep: FixedStep, frameSec: number): number {
  return fixedStep.advance(frameSec, () => undefined);
}

describe('FixedStep', () => {
  it('runs one step per 60 FPS frame', () => {
    const fixedStep = new FixedStep(STEP, MAX_FRAME);

    expect(countSteps(fixedStep, STEP)).toBe(1);
    expect(countSteps(fixedStep, STEP)).toBe(1);
  });

  it('runs two steps per 30 FPS frame', () => {
    const fixedStep = new FixedStep(STEP, MAX_FRAME);

    expect(countSteps(fixedStep, 1 / 30)).toBe(2);
  });

  it('carries the remainder over for high refresh rates', () => {
    const fixedStep = new FixedStep(STEP, MAX_FRAME);
    let steps = 0;

    for (let frame = 0; frame < 144; frame += 1) steps += countSteps(fixedStep, 1 / 144);

    expect(steps).toBe(60);
  });

  it('passes the fixed step length to the callback', () => {
    const fixedStep = new FixedStep(STEP, MAX_FRAME);
    const seen: number[] = [];

    fixedStep.advance(1 / 30, (stepSec) => seen.push(stepSec));

    expect(seen).toEqual([STEP, STEP]);
  });

  it('caps a very long frame instead of catching up', () => {
    const fixedStep = new FixedStep(STEP, MAX_FRAME);

    expect(countSteps(fixedStep, 5)).toBe(6);
  });

  it('ignores zero, negative and non-finite frames', () => {
    const fixedStep = new FixedStep(STEP, MAX_FRAME);

    expect(countSteps(fixedStep, 0)).toBe(0);
    expect(countSteps(fixedStep, -1)).toBe(0);
    expect(countSteps(fixedStep, Number.NaN)).toBe(0);
  });

  it('drops the remainder on reset', () => {
    const fixedStep = new FixedStep(STEP, MAX_FRAME);
    countSteps(fixedStep, STEP * 0.9);

    fixedStep.reset();

    expect(countSteps(fixedStep, STEP * 0.5)).toBe(0);
  });

  it('rejects invalid configuration', () => {
    expect(() => new FixedStep(0, MAX_FRAME)).toThrow(RangeError);
    expect(() => new FixedStep(Number.NaN, MAX_FRAME)).toThrow(RangeError);
    expect(() => new FixedStep(STEP, STEP / 2)).toThrow(RangeError);
  });
});
