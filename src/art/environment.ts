import type * as Phaser from 'phaser';
import { createRng, type Rng } from '../core/rng';
import { ART } from './assetManifest';
import { ellipse, linear, paintTexture, radial, type Ctx, type Painter } from './canvas';

/** Ширина слоёв фона: с запасом на широкие экраны по бокам мира. */
export const BACKDROP_WIDTH = 2400;
export const SKY_TOP = '#05081c';

const SEED = 20261205;

function paintSky(ctx: Ctx, width: number, height: number): void {
  ctx.fillStyle = linear(ctx, 0, 0, 0, height, [
    [0, SKY_TOP],
    [0.35, '#0f1a48'],
    [0.62, '#283a7e'],
    [0.82, '#5a4f93'],
    [1, '#a07aa6'],
  ]);
  ctx.fillRect(0, 0, width, height);
}

function paintStars(ctx: Ctx, width: number, height: number): void {
  const rng = createRng(SEED);
  for (let i = 0; i < 260; i += 1) {
    const x = rng() * width;
    const y = rng() * height;
    const size = rng() < 0.08 ? 2.4 : 0.6 + rng() * 1.1;
    const alpha = 0.35 + rng() * 0.65;
    if (size > 2) {
      ellipse(
        ctx,
        x,
        y,
        7,
        7,
        radial(ctx, x, y, 7, [
          [0, `rgba(220,235,255,${alpha * 0.6})`],
          [1, 'rgba(220,235,255,0)'],
        ]),
      );
    }
    ellipse(ctx, x, y, size, size, `rgba(235,242,255,${alpha})`);
  }
}

function auroraRibbon(
  ctx: Ctx,
  width: number,
  baseY: number,
  amplitude: number,
  color: string,
  rng: Rng,
): void {
  const phase = rng() * Math.PI * 2;
  for (let x = 0; x < width; x += 3) {
    const wave =
      Math.sin(x / 140 + phase) * amplitude + Math.sin(x / 47 + phase * 2) * amplitude * 0.3;
    const top = baseY + wave;
    const curtain = 60 + Math.sin(x / 90 + phase) * 30;
    ctx.fillStyle = linear(ctx, 0, top - curtain, 0, top + 20, [
      [0, 'rgba(0,0,0,0)'],
      [0.7, color],
      [1, 'rgba(0,0,0,0)'],
    ]);
    ctx.fillRect(x, top - curtain, 3, curtain + 20);
  }
}

function paintAurora(ctx: Ctx, width: number): void {
  const rng = createRng(SEED + 1);
  auroraRibbon(ctx, width, 150, 50, 'rgba(70, 255, 190, 0.22)', rng);
  auroraRibbon(ctx, width, 210, 40, 'rgba(90, 200, 255, 0.16)', rng);
  auroraRibbon(ctx, width, 120, 30, 'rgba(190, 120, 255, 0.12)', rng);
}

function paintMoon(ctx: Ctx, width: number, height: number): void {
  const c = width / 2;
  ellipse(
    ctx,
    c,
    c,
    c,
    c,
    radial(ctx, c, c, c, [
      [0, 'rgba(255,248,220,0.55)'],
      [0.35, 'rgba(200,220,255,0.18)'],
      [1, 'rgba(200,220,255,0)'],
    ]),
  );
  const r = height * 0.2;
  ellipse(
    ctx,
    c,
    c,
    r,
    r,
    radial(ctx, c - r * 0.3, c - r * 0.3, r * 1.3, [
      [0, '#fffdf2'],
      [0.7, '#f1e8cf'],
      [1, '#d4c7a8'],
    ]),
  );
  for (const [dx, dy, s] of [
    [-0.3, 0.1, 0.18],
    [0.25, -0.2, 0.12],
    [0.1, 0.35, 0.1],
  ] as const) {
    ellipse(ctx, c + dx * r, c + dy * r, s * r, s * r, 'rgba(180,168,140,0.35)');
  }
}

function paintMountains(ctx: Ctx, width: number, height: number): void {
  const rng = createRng(SEED + 2);
  const layers = [
    { base: height * 0.55, peak: height * 0.0, color: ['#4a5c9e', '#2c3a72'] },
    { base: height * 0.75, peak: height * 0.3, color: ['#34457f', '#1c2753'] },
  ] as const;
  for (const layer of layers) {
    const points: [number, number][] = [];
    for (let x = -100; x <= width + 200; x += 160 + rng() * 140) {
      points.push([x, layer.peak + rng() * (layer.base - layer.peak) * 0.8]);
    }
    ctx.fillStyle = linear(ctx, 0, layer.peak, 0, height, [
      [0, layer.color[0]],
      [1, layer.color[1]],
    ]);
    ctx.beginPath();
    ctx.moveTo(-100, height);
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineTo(width + 200, height);
    ctx.closePath();
    ctx.fill();
    // Снежные шапки с лунным светом слева.
    for (const [x, y] of points) {
      ctx.fillStyle = 'rgba(210, 228, 255, 0.75)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 38, y + 46);
      ctx.lineTo(x - 12, y + 36);
      ctx.lineTo(x + 6, y + 50);
      ctx.lineTo(x + 26, y + 34);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function pine(ctx: Ctx, x: number, baseY: number, size: number): void {
  ctx.fillStyle = '#4a2f22';
  ctx.fillRect(x - size * 0.06, baseY - size * 0.18, size * 0.12, size * 0.2);
  for (let tier = 0; tier < 3; tier += 1) {
    const w = size * (0.5 - tier * 0.12);
    const top = baseY - size * (0.45 + tier * 0.27);
    const bottom = baseY - size * (0.12 + tier * 0.25);
    ctx.fillStyle = linear(ctx, x - w, 0, x + w, 0, [
      [0, '#1d5a48'],
      [0.5, '#123d36'],
      [1, '#0a2624'],
    ]);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x - w, bottom);
    ctx.lineTo(x + w, bottom);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(235, 245, 255, 0.9)';
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x - w * 0.8, bottom - 2);
    ctx.quadraticCurveTo(x - w * 0.2, bottom - size * 0.1, x + w * 0.3, bottom - size * 0.05);
    ctx.closePath();
    ctx.fill();
  }
}

function yurt(ctx: Ctx, x: number, baseY: number, size: number): void {
  ctx.fillStyle = linear(ctx, 0, baseY - size, 0, baseY, [
    [0, '#e9e3d7'],
    [1, '#9c9384'],
  ]);
  ctx.beginPath();
  ctx.moveTo(x - size, baseY);
  ctx.lineTo(x - size, baseY - size * 0.45);
  ctx.quadraticCurveTo(x, baseY - size * 1.05, x + size, baseY - size * 0.45);
  ctx.lineTo(x + size, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b33a2e';
  ctx.fillRect(x - size, baseY - size * 0.5, size * 2, size * 0.08);
  // Тёплый свет из двери.
  ellipse(
    ctx,
    x,
    baseY - size * 0.2,
    size * 0.5,
    size * 0.4,
    radial(ctx, x, baseY - size * 0.2, size * 0.5, [
      [0, 'rgba(255,190,90,0.55)'],
      [1, 'rgba(255,190,90,0)'],
    ]),
  );
  ctx.fillStyle = '#ffcf7a';
  ctx.fillRect(x - size * 0.16, baseY - size * 0.38, size * 0.32, size * 0.38);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(x, baseY - size * 0.74, size * 0.7, size * 0.16, 0, Math.PI, 0);
  ctx.fill();
}

function paintHills(ctx: Ctx, width: number, height: number): void {
  const rng = createRng(SEED + 3);
  ctx.fillStyle = linear(ctx, 0, height * 0.3, 0, height, [
    [0, '#3c5592'],
    [1, '#22356a'],
  ]);
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 20) {
    ctx.lineTo(x, height * 0.55 + Math.sin(x / 260) * 34 + Math.sin(x / 97) * 10);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  for (let x = 30; x < width; x += 40 + rng() * 90) {
    const ground = height * 0.55 + Math.sin(x / 260) * 34 + Math.sin(x / 97) * 10;
    if (rng() < 0.08) yurt(ctx, x, ground + 6, 34 + rng() * 10);
    else pine(ctx, x, ground + 10, 70 + rng() * 80);
  }
}

function paintGround(ctx: Ctx, width: number, height: number): void {
  const rng = createRng(SEED + 4);
  ctx.fillStyle = linear(ctx, 0, 0, 0, height, [
    [0, '#f4f9ff'],
    [0.25, '#d5e5f7'],
    [1, '#7f9cc9'],
  ]);
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, 24);
  for (let x = 0; x <= width; x += 30) ctx.lineTo(x, 22 + Math.sin(x / 120) * 6 + rng() * 3);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  // Сугробы с голубыми тенями.
  for (let x = 0; x < width; x += 80 + rng() * 120) {
    const w = 60 + rng() * 120;
    ellipse(ctx, x, 30, w, 14, 'rgba(255,255,255,0.85)');
    ellipse(ctx, x + w * 0.3, 40, w * 0.8, 8, 'rgba(120,150,210,0.18)');
  }
  // Искры на снегу.
  for (let i = 0; i < 160; i += 1) {
    ellipse(
      ctx,
      rng() * width,
      26 + rng() * height * 0.6,
      1.2,
      1.2,
      `rgba(255,255,255,${0.4 + rng() * 0.6})`,
    );
  }
}

/** Рисует слои окружения, если для них нет файлов. */
/**
 * Глубина резкости: дальние слои размыты и подёрнуты холодной дымкой, поэтому
 * объёмные персонажи и постройки на переднем плане читаются «в фокусе».
 * Размытие делается один раз при отрисовке текстуры, в игре оно ничего не стоит.
 * Где ctx.filter не поддерживается (старый Safari), слой просто останется резким.
 */
function withDepthOfField(painter: Painter, blurPx: number, haze: string): Painter {
  return (ctx, width, height) => {
    ctx.filter = `blur(${blurPx}px)`;
    painter(ctx, width, height);
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
  };
}

export function paintEnvironment(scene: Phaser.Scene): void {
  paintTexture(scene, ART.sky, 8, 512, paintSky);
  paintTexture(scene, ART.stars, 1200, 520, paintStars);
  paintTexture(scene, ART.aurora, 1200, 320, (ctx, w) => {
    paintAurora(ctx, w);
  });
  paintTexture(scene, ART.moon, 260, 260, paintMoon);
  paintTexture(
    scene,
    ART.mountains,
    BACKDROP_WIDTH,
    360,
    withDepthOfField(paintMountains, 4, 'rgba(70, 90, 160, 0.3)'),
  );
  paintTexture(
    scene,
    ART.hills,
    BACKDROP_WIDTH,
    300,
    withDepthOfField(paintHills, 2.5, 'rgba(40, 55, 115, 0.22)'),
  );
  paintTexture(scene, ART.ground, BACKDROP_WIDTH, 240, paintGround);
}
