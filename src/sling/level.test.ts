import { describe, expect, it } from 'vitest';
import { LEVEL_1 } from './level1';
import { validateLevel, type LevelDef } from './level';

describe('LEVEL_1', () => {
  it('is valid', () => {
    expect(validateLevel(LEVEL_1)).toEqual([]);
  });

  it('has three mice, the Mouse King among them', () => {
    expect(LEVEL_1.mice).toHaveLength(3);
    expect(LEVEL_1.mice.some((mouse) => mouse.kind === 'king')).toBe(true);
  });

  it('builds the fortress right of the slingshot', () => {
    for (const block of LEVEL_1.blocks) expect(block.x).toBeGreaterThan(LEVEL_1.sling.x + 400);
  });
});

describe('validateLevel', () => {
  const base: LevelDef = {
    id: 'test',
    world: { width: 1000, height: 600, groundY: 500 },
    sling: { x: 100, y: 400 },
    shots: 3,
    blocks: [{ material: 'wood', x: 600, y: 450, width: 20, height: 100, angle: 0 }],
    mice: [{ id: 'm1', kind: 'soldier', x: 650, y: 470 }],
  };

  it('accepts a minimal level', () => {
    expect(validateLevel(base)).toEqual([]);
  });

  it('requires shots and mice', () => {
    expect(validateLevel({ ...base, shots: 0 })).toContain('shots must be a positive integer');
    expect(validateLevel({ ...base, mice: [] })).toContain('level needs at least one mouse');
  });

  it('rejects duplicate mouse ids', () => {
    const mouse = { id: 'm1', kind: 'soldier', x: 650, y: 470 } as const;
    expect(validateLevel({ ...base, mice: [mouse, mouse] })).toContain('duplicate mouse id "m1"');
  });

  it('rejects blocks outside the world or with bad sizes', () => {
    const problems = validateLevel({
      ...base,
      blocks: [
        { material: 'ice', x: 2000, y: 450, width: 20, height: 100, angle: 0 },
        { material: 'wood', x: 600, y: 450, width: 0, height: 100, angle: 0 },
      ],
    });
    expect(problems).toContain('block 0 is outside the world');
    expect(problems).toContain('block 1 has a bad size');
  });

  it('rejects a slingshot below the ground and a mouse outside the world', () => {
    const problems = validateLevel({
      ...base,
      sling: { x: 100, y: 550 },
      mice: [{ id: 'm1', kind: 'king', x: -5, y: 470 }],
    });
    expect(problems).toContain('slingshot must stand above the ground');
    expect(problems).toContain('mouse "m1" is outside the world');
  });
});
