import { describe, expect, it } from 'vitest';
import { clampCenterX, frameFor, uiScaleFor } from './camera';

const WORLD = { width: 1600, height: 900, groundY: 800 };

describe('frameFor', () => {
  it('fits the whole level on a landscape screen', () => {
    const frame = frameFor(1280, 720, WORLD);
    expect(frame.isFollow).toBe(false);
    expect(frame.zoom).toBeCloseTo(0.8);
    expect(frame.visibleWidth).toBeCloseTo(1600);
  });

  it('fits the whole level on a 4:3 screen too', () => {
    const frame = frameFor(1280, 960, WORLD);
    expect(frame.isFollow).toBe(false);
    expect(frame.visibleWidth).toBeCloseTo(1600);
  });

  it('zooms in and follows the action on a portrait screen', () => {
    const frame = frameFor(1280, 2770, WORLD);
    expect(frame.isFollow).toBe(true);
    expect(frame.visibleWidth).toBeLessThan(WORLD.width);
    // Крупнее, чем «весь уровень в кадре» на том же экране.
    expect(frame.zoom).toBeGreaterThan(1280 / WORLD.width);
  });

  it('keeps more snow under the ground on portrait than on landscape', () => {
    const landscape = frameFor(1280, 720, WORLD);
    const portrait = frameFor(1280, 2770, WORLD);
    expect(portrait.bottomPad).toBeGreaterThan(landscape.bottomPad);
  });

  it('places the camera so the bottom pad of snow shows below the ground', () => {
    for (const [width, height] of [
      [1280, 720],
      [1280, 2770],
    ] as const) {
      const frame = frameFor(width, height, WORLD);
      expect(frame.centerY + frame.visibleHeight / 2).toBeCloseTo(WORLD.groundY + frame.bottomPad);
    }
  });
});

describe('zero-size screens', () => {
  it('never produce a zero zoom or NaN', () => {
    const frame = frameFor(0, 0, WORLD);
    expect(frame.zoom).toBeGreaterThan(0);
    expect(Number.isFinite(frame.centerY)).toBe(true);
    expect(uiScaleFor(0, 500)).toBe(1);
    expect(uiScaleFor(500, Number.NaN)).toBe(1);
  });
});

describe('clampCenterX', () => {
  it('keeps the view inside the world', () => {
    expect(clampCenterX(0, 1000, 1600)).toBe(500);
    expect(clampCenterX(2000, 1000, 1600)).toBe(1100);
    expect(clampCenterX(800, 1000, 1600)).toBe(800);
  });

  it('centers the world when the view is wider than it', () => {
    expect(clampCenterX(100, 2000, 1600)).toBe(800);
  });
});

describe('uiScaleFor', () => {
  it('is 1 on landscape and square-ish screens', () => {
    expect(uiScaleFor(1280, 720)).toBe(1);
    expect(uiScaleFor(1280, 960)).toBe(1);
  });

  it('grows on tall portrait screens, within a limit', () => {
    expect(uiScaleFor(1280, 2770)).toBeGreaterThan(1.6);
    expect(uiScaleFor(1280, 2770)).toBeLessThanOrEqual(2);
    expect(uiScaleFor(1280, 10000)).toBe(2);
  });
});
