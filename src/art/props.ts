import type * as Phaser from 'phaser';
import { createRng } from '../core/rng';
import type { BlockMaterial } from '../sling/level';
import { ART, isFileTexture, SCENE_PHOTO } from './assetManifest';
import {
  ellipse,
  linear,
  paintTexture,
  radial,
  rgba,
  roundRect,
  starPath,
  type Ctx,
} from './canvas';

/** Снежок занимает круг SNOWBALL_TEX_R в квадрате SNOWBALL_TEX (остальное — свечение). */
export const SNOWBALL_TEX = 64;
export const SNOWBALL_TEX_R = 28;

export const SLING_TEX_W = 120;
export const SLING_TEX_H = 220;
/** Концы рогатки внутри текстуры: к ним крепится резинка. */
export const SLING_TIPS = { left: { x: 26, y: 30 }, right: { x: 94, y: 30 } } as const;

function paintSnowball(ctx: Ctx, size: number): void {
  const c = size / 2;
  ellipse(
    ctx,
    c,
    c,
    c,
    c,
    radial(ctx, c, c, c, [
      [0.6, 'rgba(170,220,255,0.35)'],
      [1, 'rgba(170,220,255,0)'],
    ]),
  );
  ellipse(
    ctx,
    c,
    c,
    SNOWBALL_TEX_R,
    SNOWBALL_TEX_R,
    radial(ctx, c - 9, c - 10, SNOWBALL_TEX_R * 1.5, [
      [0, '#ffffff'],
      [0.45, '#e8f3ff'],
      [0.85, '#a9c8ec'],
      [1, '#6f93c9'],
    ]),
  );
  const rng = createRng(7);
  for (let i = 0; i < 26; i += 1) {
    const angle = rng() * Math.PI * 2;
    const dist = rng() * SNOWBALL_TEX_R * 0.9;
    ellipse(
      ctx,
      c + Math.cos(angle) * dist,
      c + Math.sin(angle) * dist,
      1.6,
      1.6,
      `rgba(255,255,255,${0.5 + rng() * 0.5})`,
    );
  }
  ellipse(ctx, c - 9, c - 11, 8, 5, 'rgba(255,255,255,0.95)');
}

function paintSling(ctx: Ctx): void {
  ctx.lineCap = 'round';
  const wood = linear(ctx, 40, 0, 80, 0, [
    [0, '#9b6233'],
    [0.5, '#6e3f1b'],
    [1, '#3e210c'],
  ]);
  ctx.strokeStyle = wood;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(60, 218);
  ctx.lineTo(60, 120);
  ctx.stroke();
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(60, 126);
  ctx.quadraticCurveTo(30, 100, SLING_TIPS.left.x, SLING_TIPS.left.y);
  ctx.moveTo(60, 126);
  ctx.quadraticCurveTo(90, 100, SLING_TIPS.right.x, SLING_TIPS.right.y);
  ctx.stroke();
  // Золотые обмотки с орнаментом.
  for (const y of [132, 150, 186]) {
    ctx.fillStyle = linear(ctx, 0, y - 4, 0, y + 4, [
      [0, '#ffe39a'],
      [1, '#9c6416'],
    ]);
    roundRect(ctx, 47, y - 5, 26, 10, 3);
    ctx.fill();
  }
  // Красная лента.
  ctx.fillStyle = '#c8302c';
  ctx.beginPath();
  ctx.moveTo(60, 140);
  ctx.lineTo(82, 164);
  ctx.lineTo(74, 168);
  ctx.closePath();
  ctx.fill();
  // Снежные шапки на рогах.
  for (const tip of [SLING_TIPS.left, SLING_TIPS.right]) {
    ellipse(
      ctx,
      tip.x,
      tip.y - 6,
      13,
      8,
      radial(ctx, tip.x - 3, tip.y - 9, 14, [
        [0, '#ffffff'],
        [1, '#bcd3ef'],
      ]),
    );
  }
}

export function blockTextureKey(
  material: BlockMaterial,
  width: number,
  height: number,
  isCracked: boolean,
): string {
  return `block-${material}-${Math.round(width)}x${Math.round(height)}${isCracked ? '-cracked' : ''}`;
}

function paintWood(ctx: Ctx, w: number, h: number): void {
  const isVertical = h > w;
  ctx.fillStyle = isVertical
    ? linear(ctx, 0, 0, w, 0, [
        [0, '#c48a50'],
        [0.5, '#a06a38'],
        [1, '#6b3f1c'],
      ])
    : linear(ctx, 0, 0, 0, h, [
        [0, '#c48a50'],
        [0.5, '#a06a38'],
        [1, '#6b3f1c'],
      ]);
  roundRect(ctx, 0, 0, w, h, 4);
  ctx.fill();
  // Волокна дерева вдоль длинной стороны.
  const rng = createRng(Math.round(w * 31 + h));
  ctx.strokeStyle = 'rgba(70, 35, 12, 0.45)';
  ctx.lineWidth = 1.2;
  const lines = Math.max(2, Math.floor((isVertical ? w : h) / 6));
  for (let i = 1; i < lines; i += 1) {
    ctx.beginPath();
    const offset = ((isVertical ? w : h) * i) / lines;
    const length = isVertical ? h : w;
    for (let t = 0; t <= length; t += 8) {
      const wobble = Math.sin(t / 14 + i * 1.7) * 1.4 + (rng() - 0.5);
      if (isVertical) ctx.lineTo(offset + wobble, t);
      else ctx.lineTo(t, offset + wobble);
    }
    ctx.stroke();
  }
  // Фаска: светлый верх-лево, тёмный низ-право.
  ctx.strokeStyle = 'rgba(255, 220, 170, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(2, h - 2);
  ctx.lineTo(2, 2);
  ctx.lineTo(w - 2, 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40, 18, 5, 0.7)';
  ctx.beginPath();
  ctx.moveTo(w - 1, 2);
  ctx.lineTo(w - 1, h - 1);
  ctx.lineTo(2, h - 1);
  ctx.stroke();
  // Гвозди.
  for (const [x, y] of isVertical
    ? [
        [w / 2, 6],
        [w / 2, h - 6],
      ]
    : [
        [6, h / 2],
        [w - 6, h / 2],
      ]) {
    ellipse(ctx, x ?? 0, y ?? 0, 2.4, 2.4, '#3a3a44');
    ellipse(ctx, (x ?? 0) - 0.7, (y ?? 0) - 0.7, 0.9, 0.9, '#c9cbd6');
  }
  // Снег на горизонтальных досках.
  if (!isVertical) {
    ctx.fillStyle = 'rgba(250, 253, 255, 0.95)';
    ctx.beginPath();
    ctx.moveTo(3, 4);
    for (let x = 3; x <= w - 3; x += 10) ctx.lineTo(x, 1 + Math.sin(x / 9) * 1.5);
    ctx.lineTo(w - 3, 5);
    ctx.closePath();
    ctx.fill();
  }
}

function paintIce(ctx: Ctx, w: number, h: number): void {
  ctx.fillStyle = linear(ctx, 0, 0, w, h, [
    [0, 'rgba(225, 248, 255, 0.95)'],
    [0.5, 'rgba(140, 205, 245, 0.85)'],
    [1, 'rgba(70, 140, 215, 0.9)'],
  ]);
  roundRect(ctx, 0, 0, w, h, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  roundRect(ctx, 1.5, 1.5, w - 3, h - 3, 4);
  ctx.stroke();
  // Блики по диагонали.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  const step = Math.max(18, Math.min(w, h) * 1.2);
  for (let d = -Math.max(w, h); d < Math.max(w, h) * 2; d += step) {
    ctx.beginPath();
    ctx.moveTo(d, h);
    ctx.lineTo(d + h * 0.6, 0);
    ctx.stroke();
  }
  // Пузырьки внутри.
  const rng = createRng(Math.round(w * 17 + h * 3));
  for (let i = 0; i < Math.ceil((w * h) / 400); i += 1) {
    ellipse(ctx, 4 + rng() * (w - 8), 4 + rng() * (h - 8), 1.3, 1.3, 'rgba(255,255,255,0.7)');
  }
}

function paintCracks(ctx: Ctx, w: number, h: number, color: string): void {
  const rng = createRng(Math.round(w * 7 + h * 13));
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  for (let crack = 0; crack < 3; crack += 1) {
    let x = rng() * w;
    let y = rng() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < 5; i += 1) {
      x = Math.min(w, Math.max(0, x + (rng() - 0.5) * w * 0.7));
      y = Math.min(h, Math.max(0, y + (rng() - 0.5) * h * 0.7));
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/** Текстура блока под точный размер его тела, обычная и с трещинами. */
/** Поля вокруг фигуры в спрайтах, нарезанных scripts/slice-sheet.mjs. */
const SLICE_PADDING = 4;

/** Картинка-файл для рисования на canvas. Нет файла — null. */
function fileImage(scene: Phaser.Scene, key: string): HTMLImageElement | null {
  if (!isFileTexture(scene, key)) return null;
  const image = scene.textures.get(key).getSourceImage();
  return image instanceof HTMLImageElement ? image : null;
}

/** Размер картинки снежка, при котором видимый шар совпадает с телом радиуса radius. */
export function snowballDisplaySize(scene: Phaser.Scene, radius: number): number {
  const image = fileImage(scene, ART.snowball);
  if (image === null) return (SNOWBALL_TEX * radius) / SNOWBALL_TEX_R;
  return (2 * radius * image.width) / (image.width - SLICE_PADDING * 2);
}

/**
 * Укладывает образец материала вдоль длинной стороны блока без искажения пропорций:
 * по толщине образец масштабируется, по длине повторяется. Дерево обрезается на конце,
 * как распил; лёд делится на целые кубы (они чуть вытягиваются, чтобы не было обрубков).
 */
function tileSwatch(
  ctx: Ctx,
  image: HTMLImageElement,
  width: number,
  height: number,
  isWhole: boolean,
): void {
  const isVertical = height > width;
  const length = isVertical ? height : width;
  const thickness = isVertical ? width : height;
  const scale = thickness / image.height;
  const natural = image.width * scale;
  const segment = isWhole ? length / Math.max(1, Math.round(length / natural)) : natural;
  ctx.save();
  if (isVertical) {
    // Поворот на 90°: рисуем «лёжа», длина блока идёт вдоль оси x.
    ctx.translate(width, 0);
    ctx.rotate(Math.PI / 2);
  }
  for (let x = 0; x < length - 0.5; x += segment) {
    const drawLength = Math.min(segment, length - x);
    const sourceWidth = isWhole ? image.width : drawLength / scale;
    ctx.drawImage(image, 0, 0, sourceWidth, image.height, x, 0, drawLength, thickness);
  }
  ctx.restore();
  // Мягкая тень по краю отделяет блок от соседей и фона.
  ctx.strokeStyle = 'rgba(8, 12, 36, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);
}

export function paintBlock(
  scene: Phaser.Scene,
  material: BlockMaterial,
  width: number,
  height: number,
): void {
  const swatch = fileImage(scene, ART.material[material]);
  const paint =
    swatch === null
      ? material === 'wood'
        ? paintWood
        : paintIce
      : (ctx: Ctx, w: number, h: number): void => {
          tileSwatch(ctx, swatch, w, h, material === 'ice');
        };
  const crackColor = material === 'wood' ? 'rgba(35, 15, 3, 0.85)' : 'rgba(255, 255, 255, 0.95)';
  paintTexture(scene, blockTextureKey(material, width, height, false), width, height, paint);
  paintTexture(
    scene,
    blockTextureKey(material, width, height, true),
    width,
    height,
    (ctx, w, h) => {
      paint(ctx, w, h);
      paintCracks(ctx, w, h, crackColor);
    },
  );
}

/** Вертикальная растушёвка цвета color: сверху непрозрачно, снизу прозрачно (или наоборот). */
function paintFade(scene: Phaser.Scene, key: string, color: number, isOpaqueTop: boolean): void {
  paintTexture(scene, key, 4, 256, (ctx, w, h) => {
    const [top, bottom] = isOpaqueTop ? [1, 0] : [0, 1];
    ctx.fillStyle = linear(ctx, 0, 0, 0, h, [
      [0, rgba(color, top)],
      [1, rgba(color, bottom)],
    ]);
    ctx.fillRect(0, 0, w, h);
  });
}

/** Стыки CGI-пейзажа с небом и снегом и тёплый ореол окон юрт. */
function paintPhotoEdges(scene: Phaser.Scene): void {
  paintFade(scene, ART.fx.skyFade, SCENE_PHOTO.topColor, true);
  paintFade(scene, ART.fx.skyShade, SCENE_PHOTO.skyShadeColor, true);
  paintFade(scene, ART.fx.snowFade, SCENE_PHOTO.bottomColor, false);
  paintTexture(scene, ART.fx.windowGlow, 64, 64, (ctx) => {
    const light = SCENE_PHOTO.windowColor;
    ellipse(
      ctx,
      32,
      32,
      32,
      32,
      radial(ctx, 32, 32, 32, [
        [0, rgba(light, 0.9)],
        [0.35, rgba(light, 0.4)],
        [1, rgba(light, 0)],
      ]),
    );
  });
}

function paintFx(scene: Phaser.Scene): void {
  paintTexture(scene, ART.fx.shadow, 128, 32, (ctx) => {
    ctx.save();
    ctx.scale(1, 0.25);
    ellipse(
      ctx,
      64,
      64,
      64,
      64,
      radial(ctx, 64, 64, 64, [
        [0, 'rgba(6, 10, 34, 0.55)'],
        [0.6, 'rgba(6, 10, 34, 0.25)'],
        [1, 'rgba(6, 10, 34, 0)'],
      ]),
    );
    ctx.restore();
  });
  paintTexture(scene, ART.fx.vignette, 256, 256, (ctx) => {
    ctx.fillStyle = radial(ctx, 128, 128, 182, [
      [0.45, 'rgba(4, 6, 24, 0)'],
      [0.8, 'rgba(4, 6, 24, 0.35)'],
      [1, 'rgba(4, 6, 24, 0.75)'],
    ]);
    ctx.fillRect(0, 0, 256, 256);
  });
  paintTexture(scene, ART.fx.fog, 512, 128, (ctx) => {
    ctx.save();
    ctx.scale(1, 0.25);
    for (const [x, r] of [
      [90, 120],
      [250, 160],
      [420, 130],
    ] as const) {
      ellipse(
        ctx,
        x,
        256,
        r,
        r,
        radial(ctx, x, 256, r, [
          [0, 'rgba(215, 230, 255, 0.55)'],
          [1, 'rgba(215, 230, 255, 0)'],
        ]),
      );
    }
    ctx.restore();
  });
  paintTexture(scene, ART.fx.moonRays, 512, 512, (ctx) => {
    // Конус света от луны вниз-влево: несколько полупрозрачных лучей, размытых как в дымке.
    ctx.filter = 'blur(14px)';
    ctx.translate(256, 0);
    for (const [angle, width] of [
      [-0.18, 0.1],
      [-0.02, 0.06],
      [0.14, 0.09],
      [0.3, 0.05],
    ] as const) {
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = linear(ctx, 0, 0, 0, 512, [
        [0, 'rgba(210, 228, 255, 0.5)'],
        [1, 'rgba(210, 228, 255, 0)'],
      ]);
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.lineTo(512 * width, 512);
      ctx.lineTo(-512 * width, 512);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  });
  paintPhotoEdges(scene);
  paintTexture(scene, ART.fx.ring, 128, 128, (ctx) => {
    ctx.strokeStyle = 'rgba(235, 248, 255, 0.9)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.stroke();
  });
  paintTexture(scene, ART.fx.flake, 16, 16, (ctx) => {
    ellipse(
      ctx,
      8,
      8,
      8,
      8,
      radial(ctx, 8, 8, 8, [
        [0, 'rgba(255,255,255,1)'],
        [0.5, 'rgba(235,245,255,0.6)'],
        [1, 'rgba(235,245,255,0)'],
      ]),
    );
  });
  paintTexture(scene, ART.fx.puff, 64, 64, (ctx) => {
    for (const [x, y, r] of [
      [32, 34, 22],
      [20, 30, 14],
      [44, 28, 15],
      [32, 22, 14],
    ] as const) {
      ellipse(
        ctx,
        x,
        y,
        r,
        r,
        radial(ctx, x - 4, y - 4, r, [
          [0, 'rgba(255,255,255,0.95)'],
          [1, 'rgba(200,220,245,0)'],
        ]),
      );
    }
  });
  paintTexture(scene, ART.fx.spark, 24, 24, (ctx) => {
    ellipse(
      ctx,
      12,
      12,
      12,
      12,
      radial(ctx, 12, 12, 12, [
        [0, 'rgba(255,240,180,0.9)'],
        [1, 'rgba(255,200,80,0)'],
      ]),
    );
    ctx.fillStyle = '#fff6cf';
    starPath(ctx, 12, 12, 10, 2.5);
    ctx.fill();
  });
  paintTexture(scene, ART.fx.woodChip, 18, 8, (ctx) => {
    ctx.fillStyle = linear(ctx, 0, 0, 0, 8, [
      [0, '#c48a50'],
      [1, '#6b3f1c'],
    ]);
    roundRect(ctx, 0, 0, 18, 8, 2);
    ctx.fill();
  });
  paintTexture(scene, ART.fx.iceShard, 16, 16, (ctx) => {
    ctx.fillStyle = linear(ctx, 0, 0, 16, 16, [
      [0, '#ffffff'],
      [1, '#6fb6ef'],
    ]);
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(16, 12);
    ctx.lineTo(3, 16);
    ctx.closePath();
    ctx.fill();
  });
}

function paintUiStar(ctx: Ctx, size: number, isFull: boolean): void {
  const c = size / 2;
  if (isFull) {
    ellipse(
      ctx,
      c,
      c,
      c,
      c,
      radial(ctx, c, c, c, [
        [0, 'rgba(255,220,120,0.5)'],
        [1, 'rgba(255,200,80,0)'],
      ]),
    );
  }
  starPath(ctx, c, c + 2, c * 0.82, c * 0.38);
  ctx.fillStyle = isFull
    ? linear(ctx, 0, 0, 0, size, [
        [0, '#fff3b0'],
        [0.45, '#f6c343'],
        [1, '#b87510'],
      ])
    : 'rgba(20, 28, 70, 0.75)';
  ctx.fill();
  ctx.strokeStyle = isFull ? '#7a4a06' : 'rgba(160, 180, 230, 0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

/** Рисует снежок, рогатку, эффекты и элементы интерфейса, если для них нет файлов. */
export function paintProps(scene: Phaser.Scene): void {
  paintTexture(scene, ART.snowball, SNOWBALL_TEX, SNOWBALL_TEX, (ctx, w) => {
    paintSnowball(ctx, w);
  });
  paintTexture(scene, ART.sling, SLING_TEX_W, SLING_TEX_H, paintSling);
  paintFx(scene);
  paintTexture(scene, ART.ui.starFull, 96, 96, (ctx, w) => {
    paintUiStar(ctx, w, true);
  });
  paintTexture(scene, ART.ui.starEmpty, 96, 96, (ctx, w) => {
    paintUiStar(ctx, w, false);
  });
}
