import { describe, expect, it } from 'vitest';
import { LevelRun, type LevelRunConfig } from './LevelRun';

const CONFIG: LevelRunConfig = {
  shots: 2,
  mice: [
    { id: 'a', kind: 'soldier' },
    { id: 'b', kind: 'king' },
  ],
  scoring: {
    mouse: { soldier: 5000, helmet: 6000, king: 10000 },
    block: { wood: 500, ice: 300 },
    perSpareShot: 10000,
    starThresholds: [15000, 25000, 30000],
  },
  timing: { settleSec: 1, maxFlightSec: 5 },
};

function flyUntilCalm(run: LevelRun): void {
  run.update(1, true);
}

describe('LevelRun', () => {
  it('starts aiming with all shots and mice', () => {
    const run = new LevelRun(CONFIG);
    expect(run.phase).toBe('aiming');
    expect(run.shotsLeft).toBe(2);
    expect(run.miceLeft).toBe(2);
  });

  it('spends a shot on launch and refuses to launch while flying', () => {
    const run = new LevelRun(CONFIG);
    expect(run.launch()).toBe(true);
    expect(run.phase).toBe('flying');
    expect(run.shotsLeft).toBe(1);
    expect(run.launch()).toBe(false);
    expect(run.shotsLeft).toBe(1);
  });

  it('returns to aiming once the world is calm long enough', () => {
    const run = new LevelRun(CONFIG);
    run.launch();
    run.update(0.5, true);
    expect(run.phase).toBe('flying');
    run.update(0.4, false);
    run.update(0.6, true);
    expect(run.phase).toBe('flying');
    run.update(0.5, true);
    expect(run.phase).toBe('aiming');
  });

  it('ends a flight after maxFlightSec even if the world never calms', () => {
    const run = new LevelRun(CONFIG);
    run.launch();
    for (let i = 0; i < 50; i += 1) run.update(0.1, false);
    expect(run.phase).toBe('aiming');
  });

  it('awards points for each mouse once and ignores unknown ids', () => {
    const run = new LevelRun(CONFIG);
    run.launch();
    expect(run.defeatMouse('a')).toBe(5000);
    expect(run.defeatMouse('a')).toBe(0);
    expect(run.defeatMouse('zzz')).toBe(0);
    expect(run.miceLeft).toBe(1);
    expect(run.score).toBe(5000);
  });

  it('awards points for broken blocks', () => {
    const run = new LevelRun(CONFIG);
    expect(run.breakBlock('wood')).toBe(500);
    expect(run.breakBlock('ice')).toBe(300);
    expect(run.score).toBe(800);
  });

  it('wins after the flight that defeats the last mouse settles', () => {
    const run = new LevelRun(CONFIG);
    run.launch();
    run.defeatMouse('a');
    run.defeatMouse('b');
    expect(run.phase).toBe('flying');
    flyUntilCalm(run);
    expect(run.phase).toBe('won');
  });

  it('loses when shots run out with mice left', () => {
    const run = new LevelRun(CONFIG);
    run.launch();
    flyUntilCalm(run);
    run.launch();
    flyUntilCalm(run);
    expect(run.phase).toBe('lost');
  });

  it('wins if the last mouse falls while aiming', () => {
    const run = new LevelRun(CONFIG);
    run.defeatMouse('a');
    run.defeatMouse('b');
    run.update(0.1, false);
    expect(run.phase).toBe('won');
  });

  it('ignores everything after the level ended', () => {
    const run = new LevelRun(CONFIG);
    run.launch();
    flyUntilCalm(run);
    run.launch();
    flyUntilCalm(run);
    expect(run.launch()).toBe(false);
    expect(run.defeatMouse('a')).toBe(0);
    expect(run.breakBlock('wood')).toBe(0);
    expect(run.phase).toBe('lost');
  });

  it('builds no result while the level is running', () => {
    expect(new LevelRun(CONFIG).result()).toBeNull();
  });

  it('pays a bonus for spare snowballs on victory and counts stars', () => {
    const run = new LevelRun(CONFIG);
    run.launch();
    run.defeatMouse('a');
    run.defeatMouse('b');
    run.breakBlock('wood');
    flyUntilCalm(run);
    const result = run.result();
    expect(result).toEqual({
      outcome: 'won',
      score: { mice: 15000, blocks: 500, snowballs: 10000, total: 25500 },
      stars: 2,
      miceDefeated: 2,
      miceTotal: 2,
    });
  });

  it('gives no stars and no spare bonus on defeat', () => {
    const run = new LevelRun(CONFIG);
    run.launch();
    run.defeatMouse('b');
    flyUntilCalm(run);
    run.launch();
    flyUntilCalm(run);
    expect(run.result()).toEqual({
      outcome: 'lost',
      score: { mice: 10000, blocks: 0, snowballs: 0, total: 10000 },
      stars: 0,
      miceDefeated: 1,
      miceTotal: 2,
    });
  });

  it('rejects a config without shots or mice', () => {
    expect(() => new LevelRun({ ...CONFIG, shots: 0 })).toThrow(RangeError);
    expect(() => new LevelRun({ ...CONFIG, mice: [] })).toThrow(RangeError);
  });
});
