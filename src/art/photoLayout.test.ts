import { describe, expect, it } from 'vitest';
import { coverScreen, photoPoint, placeInWorld } from './photoLayout';

const IMAGE = { width: 1672, height: 941 };
const WORLD = { width: 1600, height: 900, groundY: 800 };
const SPEC = { displayHeight: 1000, groundAt: 0.85 };

describe('placeInWorld', () => {
  it('scales the picture uniformly to the requested height', () => {
    const placed = placeInWorld(IMAGE, WORLD, SPEC);
    expect(placed.displayHeight).toBeCloseTo(1000);
    expect(placed.displayWidth / placed.displayHeight).toBeCloseTo(IMAGE.width / IMAGE.height);
    expect(placed.scale).toBeCloseTo(1000 / 941);
  });

  it('centres the picture on the level', () => {
    const placed = placeInWorld(IMAGE, WORLD, SPEC);
    expect(placed.left + placed.displayWidth / 2).toBeCloseTo(WORLD.width / 2);
  });

  it('puts the snow field line of the picture on the physics ground', () => {
    const placed = placeInWorld(IMAGE, WORLD, SPEC);
    expect(placed.top + SPEC.groundAt * placed.displayHeight).toBeCloseTo(WORLD.groundY);
    expect(placed.bottom - placed.top).toBeCloseTo(placed.displayHeight);
  });

  it('covers the whole level width', () => {
    const placed = placeInWorld(IMAGE, WORLD, SPEC);
    expect(placed.left).toBeLessThanOrEqual(0);
    expect(placed.left + placed.displayWidth).toBeGreaterThanOrEqual(WORLD.width);
  });
});

describe('photoPoint', () => {
  it('maps a point given in parts of the picture to world coordinates', () => {
    const placed = placeInWorld(IMAGE, WORLD, SPEC);
    const centre = photoPoint(placed, { x: 0.5, y: 0.5 });
    expect(centre.x).toBeCloseTo(WORLD.width / 2);
    expect(centre.y).toBeCloseTo(placed.top + placed.displayHeight / 2);
    const corner = photoPoint(placed, { x: 1, y: 1 });
    expect(corner.x).toBeCloseTo(placed.left + placed.displayWidth);
    expect(corner.y).toBeCloseTo(placed.bottom);
  });
});

describe('coverScreen', () => {
  it('fills a landscape screen wider than the picture without distortion', () => {
    const cover = coverScreen(IMAGE, 2400, 900);
    expect(cover.displayWidth).toBeCloseTo(2400);
    expect(cover.displayHeight).toBeGreaterThanOrEqual(900);
    expect(cover.displayWidth / cover.displayHeight).toBeCloseTo(IMAGE.width / IMAGE.height);
  });

  it('fills a portrait screen by height and crops the sides evenly', () => {
    const cover = coverScreen(IMAGE, 375, 812);
    expect(cover.displayHeight).toBeCloseTo(812);
    expect(cover.displayWidth).toBeGreaterThan(375);
    expect(cover.centerX).toBeCloseTo(375 / 2);
  });

  it('keeps the bottom of the picture (the snow) on the bottom edge of the screen', () => {
    const cover = coverScreen(IMAGE, 2400, 900);
    expect(cover.bottom).toBeCloseTo(900);
  });

  it('places picture points on screen, e.g. the yurt windows in the menu', () => {
    const cover = coverScreen(IMAGE, 375, 812);
    const centre = photoPoint(cover, { x: 0.5, y: 1 });
    expect(centre.x).toBeCloseTo(375 / 2);
    expect(centre.y).toBeCloseTo(812);
    expect(cover.left).toBeCloseTo(375 / 2 - cover.displayWidth / 2);
    expect(cover.top).toBeCloseTo(812 - cover.displayHeight);
  });

  it('does not break on a zero-sized screen', () => {
    const cover = coverScreen(IMAGE, 0, 0);
    expect(Number.isFinite(cover.scale)).toBe(true);
    expect(cover.scale).toBeGreaterThan(0);
  });
});
