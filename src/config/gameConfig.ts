/** Логическое разрешение игры (портрет 9:16). Масштабирование делает Phaser.Scale.FIT. */
export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

/** Фиксированный шаг симуляции и предел времени кадра (защита от «спирали смерти»). */
export const FIXED_STEP_SEC = 1 / 60;
export const MAX_FRAME_DELTA_SEC = 0.1;

/** Новогодняя палитра: ночь, снег, красный, золотой, хвоя. */
export const PALETTE = {
  night: 0x0b1026,
  snow: 0xf4f8ff,
  red: 0xc8302c,
  gold: 0xe9b949,
  pine: 0x1f6b4a,
} as const;

export const FONT_FAMILY = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif";

const COLOR_MASK = 0xffffff;
const HEX_RADIX = 16;
const HEX_DIGITS = 6;

/** Переводит число 0xRRGGBB в CSS-строку. Лишние биты и дробная часть отбрасываются. */
export function toCssColor(color: number): string {
  const safe = Number.isFinite(color) ? Math.trunc(color) & COLOR_MASK : 0;
  return `#${safe.toString(HEX_RADIX).padStart(HEX_DIGITS, '0')}`;
}
