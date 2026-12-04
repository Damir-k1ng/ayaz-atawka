import { describe, expect, it } from 'vitest';
import { nextScene, SCENES } from './SceneFlow';

describe('nextScene', () => {
  it('walks the main loop from boot to the result and back into battle', () => {
    expect(nextScene(SCENES.boot, 'booted')).toBe(SCENES.menu);
    expect(nextScene(SCENES.menu, 'play')).toBe(SCENES.battle);
    expect(nextScene(SCENES.battle, 'battleEnded')).toBe(SCENES.result);
    expect(nextScene(SCENES.result, 'again')).toBe(SCENES.battle);
  });

  it('returns to the menu from the result and from the battle', () => {
    expect(nextScene(SCENES.result, 'toMenu')).toBe(SCENES.menu);
    expect(nextScene(SCENES.battle, 'toMenu')).toBe(SCENES.menu);
  });

  it('returns null for an event the scene does not expect', () => {
    expect(nextScene(SCENES.menu, 'again')).toBeNull();
    expect(nextScene(SCENES.boot, 'play')).toBeNull();
    expect(nextScene(SCENES.result, 'battleEnded')).toBeNull();
  });
});
