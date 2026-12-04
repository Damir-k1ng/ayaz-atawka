import type * as Phaser from 'phaser';
import { createRng } from '../core/rng';
import type { BlockMaterial } from '../sling/level';
import { ART } from './assetManifest';
import { ellipse, linear, paintTexture, radial, roundRect, starPath, type Ctx } from './canvas';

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
export function paintBlock(
  scene: Phaser.Scene,
  material: BlockMaterial,
  width: number,
  height: number,
): void {
  const paint = material === 'wood' ? paintWood : paintIce;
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

function paintFx(scene: Phaser.Scene): void {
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
