import type * as Phaser from 'phaser';
import type { BlockMaterial, MouseKind } from '../sling/level';

/**
 * Ключи всех картинок уровня. Каждую можно заменить файлом (например, спрайтом из
 * Higgsfield): положить PNG/WebP с прозрачностью в public/assets/sprites и вписать путь
 * в ART_FILES. Ключи без файла рисуются кодом (src/art/*), поэтому игра работает и без них.
 * Список картинок и промпты для Higgsfield: docs/ASSETS.md.
 */
export const ART = {
  snowball: 'art-snowball',
  ayaz: 'art-ayaz',
  sling: 'art-sling',
  mouse: {
    soldier: 'art-mouse-soldier',
    helmet: 'art-mouse-helmet',
    king: 'art-mouse-king',
  } satisfies Readonly<Record<MouseKind, string>>,
  mouseHurt: {
    soldier: 'art-mouse-soldier-hurt',
    helmet: 'art-mouse-helmet-hurt',
    king: 'art-mouse-king-hurt',
  } satisfies Readonly<Record<MouseKind, string>>,
  /** Образцы материала (только файлы): из них собираются блоки любого размера. */
  material: {
    wood: 'art-material-wood',
    ice: 'art-material-ice',
  } satisfies Readonly<Record<BlockMaterial, string>>,
  sky: 'art-sky',
  stars: 'art-stars',
  aurora: 'art-aurora',
  moon: 'art-moon',
  mountains: 'art-mountains',
  hills: 'art-hills',
  ground: 'art-ground',
  fx: {
    flake: 'fx-flake',
    puff: 'fx-puff',
    spark: 'fx-spark',
    woodChip: 'fx-wood-chip',
    iceShard: 'fx-ice-shard',
    shadow: 'fx-shadow',
    ring: 'fx-ring',
    vignette: 'fx-vignette',
    fog: 'fx-fog',
    moonRays: 'fx-moon-rays',
  },
  ui: {
    starFull: 'ui-star-full',
    starEmpty: 'ui-star-empty',
  },
} as const;

const SPRITES = 'assets/sprites';

/**
 * Файлы, которые заменяют нарисованные кодом картинки. Пути — от корня сайта
 * (public/), без ведущего слэша: сборка работает в подпапке GitHub Pages.
 * Спрайты нарезаны из листа Higgsfield art-source/sheet-cast.png скриптом
 * scripts/slice-sheet.mjs (см. docs/ART_DIRECTION.md).
 */
export const ART_FILES: Readonly<Record<string, string>> = {
  [ART.ayaz]: `${SPRITES}/ayaz.png`,
  [ART.mouse.king]: `${SPRITES}/mouse-king.png`,
  [ART.mouse.soldier]: `${SPRITES}/mouse-soldier.png`,
  [ART.mouse.helmet]: `${SPRITES}/mouse-helmet.png`,
  [ART.sling]: `${SPRITES}/sling.png`,
  [ART.snowball]: `${SPRITES}/snowball.png`,
  [ART.material.wood]: `${SPRITES}/plank-wood.png`,
  [ART.material.ice]: `${SPRITES}/block-ice.png`,
};

/** Точки на картинке-файле в долях её ширины и высоты. */
export interface RelativePoint {
  readonly x: number;
  readonly y: number;
}

/** Концы рогов рогатки на спрайте из файла: к ним крепится резинка. */
export const SLING_FILE_TIPS: { readonly left: RelativePoint; readonly right: RelativePoint } = {
  left: { x: 0.18, y: 0.13 },
  right: { x: 0.82, y: 0.13 },
};

/** Кристалл на посохе героя (спрайт из файла): здесь горит тёплый ореол. */
export const AYAZ_FILE_CRYSTAL: RelativePoint = { x: 0.867, y: 0.13 };

/**
 * Картинка пришла из файла (спрайт), а не нарисована кодом. Нарисованные кодом
 * текстуры — это canvas, файлы — img.
 */
export function isFileTexture(scene: Phaser.Scene, key: string): boolean {
  return (
    scene.textures.exists(key) &&
    scene.textures.get(key).getSourceImage() instanceof HTMLImageElement
  );
}
