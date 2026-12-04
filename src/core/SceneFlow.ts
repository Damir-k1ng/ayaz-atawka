/** Ключи сцен Phaser. */
export const SCENES = {
  boot: 'Boot',
  menu: 'Menu',
  battle: 'Battle',
  result: 'Result',
} as const;

export type SceneKey = (typeof SCENES)[keyof typeof SCENES];

/** Что произошло в сцене. Куда идти дальше, решает nextScene, а не сама сцена. */
export type FlowEvent = 'booted' | 'play' | 'battleEnded' | 'again' | 'toMenu';

const TRANSITIONS: Readonly<Record<SceneKey, Partial<Record<FlowEvent, SceneKey>>>> = {
  [SCENES.boot]: { booted: SCENES.menu },
  [SCENES.menu]: { play: SCENES.battle },
  [SCENES.battle]: { battleEnded: SCENES.result, toMenu: SCENES.menu },
  [SCENES.result]: { again: SCENES.battle, toMenu: SCENES.menu },
};

/**
 * Следующая сцена для события. Сцены не знают друг о друге: порядок игры описан только здесь.
 * Для события, которого сцена не ждёт, возвращает null.
 */
export function nextScene(current: SceneKey, event: FlowEvent): SceneKey | null {
  return TRANSITIONS[current][event] ?? null;
}
