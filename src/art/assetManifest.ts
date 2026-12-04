import type { MouseKind } from '../sling/level';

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
  },
  ui: {
    starFull: 'ui-star-full',
    starEmpty: 'ui-star-empty',
  },
} as const;

/**
 * Файлы, которые заменяют нарисованные кодом картинки. Пути — от корня сайта
 * (public/), без ведущего слэша: сборка работает в подпапке GitHub Pages.
 * Пример: [ART.ayaz]: 'assets/sprites/ayaz.webp'.
 */
export const ART_FILES: Readonly<Record<string, string>> = {};
