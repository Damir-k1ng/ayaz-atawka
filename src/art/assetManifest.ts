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
  /** Готовый CGI-пейзаж ночи (только файл): если он есть, слои фона выше не нужны. */
  scenePhoto: 'art-scene-photo',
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
    /** Растушёвки на стыках пейзажа с небом и снегом (уже в нужном цвете: Canvas не тонирует). */
    skyFade: 'fx-sky-fade',
    skyShade: 'fx-sky-shade',
    snowFade: 'fx-snow-fade',
    windowGlow: 'fx-window-glow',
  },
  ui: {
    starFull: 'ui-star-full',
    starEmpty: 'ui-star-empty',
  },
} as const;

const SPRITES = 'assets/sprites';
const BACKGROUNDS = 'assets/backgrounds';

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
  [ART.scenePhoto]: `${BACKGROUNDS}/night-steppe.webp`,
};

/**
 * Разметка пейзажа night-steppe.webp (1672×941) в долях картинки:
 * где снежное поле под ногами, где луна и окна юрт, какого цвета края.
 */
export const SCENE_PHOTO = {
  /** Высота картинки в мире уровня (мир 1600×900): горы и луна целиком, поле под крепостью. */
  displayHeight: 1000,
  /** Линия снега, на которую ставится земля физики. */
  groundAt: 0.85,
  /**
   * Портрет: кадр втрое выше картинки. Она растёт, оставляя сверху полосу неба под
   * счётом и кнопками; в центре уровня — юрты и луна. Подобрано на 375×812.
   */
  portrait: { skyShare: 0.22, maxHeight: 2400, focusPart: 0.72 },
  moon: { x: 0.849, y: 0.112 },
  /** Тёплые окна юрт: центр и размер ореола в долях ширины. */
  windows: [
    { x: 0.519, y: 0.519, size: 0.014 },
    { x: 0.586, y: 0.506, size: 0.016 },
    { x: 0.608, y: 0.51, size: 0.011 },
    { x: 0.699, y: 0.489, size: 0.018 },
    { x: 0.727, y: 0.493, size: 0.011 },
    { x: 0.775, y: 0.493, size: 0.014 },
    { x: 0.809, y: 0.495, size: 0.036 },
    { x: 0.883, y: 0.487, size: 0.03 },
  ],
  /** Средний цвет верхнего и нижнего края: в него растворяются стыки с небом и снегом. */
  topColor: 0x0b2c68,
  bottomColor: 0x4462a8,
  /** Ночное небо высоко над пейзажем (портрет). */
  skyShadeColor: 0x05081c,
  windowColor: 0xffc46b,
} as const;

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
