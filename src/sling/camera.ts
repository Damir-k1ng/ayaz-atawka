/** Размер мира уровня, которого достаточно для выбора кадра. */
export interface WorldSize {
  readonly width: number;
  readonly height: number;
  readonly groundY: number;
}

export interface CameraFrame {
  readonly zoom: number;
  /** true — портрет: камера крупнее и ведёт действие; false — весь уровень в кадре. */
  readonly isFollow: boolean;
  readonly visibleWidth: number;
  readonly visibleHeight: number;
  /** Центр камеры по высоте: земля прижата к низу с запасом снега bottomPad. */
  readonly centerY: number;
  readonly bottomPad: number;
}

/** Сколько мира видно по ширине в портрете: крупнее, чем весь уровень, но рогатка и вся крепость в кадре. */
const FOLLOW_VISIBLE_WIDTH = 1420;
const LANDSCAPE_PAD = 80;
/** В портрете земля выше края: палец не упирается в край экрана и жест «назад» Telegram. */
const PORTRAIT_PAD = 300;
const UI_SCALE_MAX = 2;
/** Высота / ширина базового экрана 1280×720. */
const BASE_ASPECT = 720 / 1280;
const UI_GROWTH = 0.5;

/** Кадр камеры для экрана width×height (в пикселях игры). */
export function frameFor(screenWidth: number, screenHeight: number, world: WorldSize): CameraFrame {
  // Нулевой размер (свёрнутый WebView) дал бы зум 0 и NaN в центре камеры.
  const width = Math.max(1, screenWidth);
  const height = Math.max(1, screenHeight);
  const isFollow = height > width;
  const zoom = isFollow
    ? width / FOLLOW_VISIBLE_WIDTH
    : Math.min(width / world.width, height / world.height);
  const bottomPad = isFollow ? PORTRAIT_PAD : LANDSCAPE_PAD;
  const visibleWidth = width / zoom;
  const visibleHeight = height / zoom;
  return {
    zoom,
    isFollow,
    visibleWidth,
    visibleHeight,
    centerY: world.groundY + bottomPad - visibleHeight / 2,
    bottomPad,
  };
}

/** Центр камеры по x, при котором кадр не выходит за края мира. */
export function clampCenterX(x: number, visibleWidth: number, worldWidth: number): number {
  if (visibleWidth >= worldWidth) return worldWidth / 2;
  const half = visibleWidth / 2;
  return Math.min(worldWidth - half, Math.max(half, x));
}

/**
 * Масштаб интерфейса. На альбомном экране 1; на высоком портретном — больше,
 * чтобы кнопки остались размером с палец, а текст читался.
 */
export function uiScaleFor(width: number, height: number): number {
  if (!(width > 0 && height > 0)) return 1;
  const tallness = height / width / BASE_ASPECT;
  return Math.min(UI_SCALE_MAX, Math.max(1, tallness * UI_GROWTH));
}
