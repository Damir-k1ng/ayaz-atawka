import type * as Phaser from 'phaser';
import type { MouseKind } from '../sling/level';
import { ART, isFileTexture } from './assetManifest';
import { ellipse, linear, paintTexture, radial, starPath, type Ctx } from './canvas';

/** Мышь рисуется в квадрате MOUSE_TEX; круг тела (радиус физики) — MOUSE_BODY_R. */
export const MOUSE_TEX = 128;
export const MOUSE_BODY_R = 40;
const BODY_X = 66;
const BODY_Y = 80;

export const AYAZ_TEX_W = 190;
export const AYAZ_TEX_H = 270;
/** Кристалл посоха на нарисованном кодом герое, в долях картинки. */
export const AYAZ_PAINTED_CRYSTAL = { x: 150 / 190, y: 58 / 270 } as const;

interface MouseLook {
  readonly furLight: string;
  readonly fur: string;
  readonly furDark: string;
}

const LOOKS: Readonly<Record<MouseKind, MouseLook>> = {
  soldier: { furLight: '#c4c6d4', fur: '#8a8ca1', furDark: '#4b4d60' },
  helmet: { furLight: '#c9b8a6', fur: '#8f7a67', furDark: '#4e3f33' },
  king: { furLight: '#b3abc4', fur: '#6f6683', furDark: '#3a3349' },
};

function drawTail(ctx: Ctx, look: MouseLook): void {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d98b9b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(BODY_X + 34, BODY_Y + 22);
  ctx.bezierCurveTo(BODY_X + 70, BODY_Y + 30, BODY_X + 40, BODY_Y - 20, BODY_X + 58, BODY_Y - 34);
  ctx.stroke();
  ctx.strokeStyle = look.furDark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawEar(ctx: Ctx, x: number, y: number, look: MouseLook): void {
  ellipse(
    ctx,
    x,
    y,
    20,
    21,
    radial(ctx, x - 6, y - 8, 26, [
      [0, look.furLight],
      [0.7, look.fur],
      [1, look.furDark],
    ]),
  );
  ellipse(
    ctx,
    x + 1,
    y + 2,
    12,
    13,
    radial(ctx, x, y, 14, [
      [0, '#ffc4cf'],
      [1, '#c96f84'],
    ]),
  );
}

function drawBody(ctx: Ctx, look: MouseLook): void {
  // Мягкая тень снизу придаёт вес.
  ellipse(ctx, BODY_X, BODY_Y + 38, 34, 6, 'rgba(10, 14, 40, 0.35)');
  ellipse(
    ctx,
    BODY_X,
    BODY_Y,
    MOUSE_BODY_R,
    MOUSE_BODY_R - 2,
    radial(ctx, BODY_X - 14, BODY_Y - 16, 58, [
      [0, look.furLight],
      [0.55, look.fur],
      [1, look.furDark],
    ]),
  );
  // Живот.
  ellipse(
    ctx,
    BODY_X - 6,
    BODY_Y + 16,
    24,
    18,
    radial(ctx, BODY_X - 10, BODY_Y + 10, 28, [
      [0, '#f1e9e2'],
      [1, 'rgba(210,198,190,0.2)'],
    ]),
  );
  // Контровой свет луны.
  ctx.strokeStyle = 'rgba(190, 220, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(BODY_X, BODY_Y, MOUSE_BODY_R - 3, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
}

function drawFace(ctx: Ctx, look: MouseLook, isHurt: boolean): void {
  // Мордочка смотрит влево, на рогатку.
  ellipse(
    ctx,
    BODY_X - 30,
    BODY_Y + 2,
    20,
    15,
    radial(ctx, BODY_X - 34, BODY_Y - 4, 24, [
      [0, look.furLight],
      [1, look.fur],
    ]),
  );
  ellipse(
    ctx,
    BODY_X - 48,
    BODY_Y,
    7,
    6,
    radial(ctx, BODY_X - 50, BODY_Y - 2, 8, [
      [0, '#ffb3c1'],
      [1, '#c4506a'],
    ]),
  );
  ellipse(ctx, BODY_X - 50, BODY_Y - 2, 2, 1.6, 'rgba(255,255,255,0.9)');
  // Зубы.
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(BODY_X - 40, BODY_Y + 12, 5, 7);
  ctx.fillRect(BODY_X - 34, BODY_Y + 12, 5, 7);
  // Усы.
  ctx.strokeStyle = 'rgba(30, 30, 45, 0.7)';
  ctx.lineWidth = 1.2;
  for (const dy of [-4, 2, 8]) {
    ctx.beginPath();
    ctx.moveTo(BODY_X - 40, BODY_Y + 4);
    ctx.lineTo(BODY_X - 66, BODY_Y + dy * 1.4);
    ctx.stroke();
  }
  // Румянец.
  ellipse(ctx, BODY_X - 16, BODY_Y + 10, 7, 4, 'rgba(255, 120, 140, 0.35)');

  const eyes: readonly (readonly [number, number])[] = [
    [BODY_X - 30, BODY_Y - 18],
    [BODY_X - 10, BODY_Y - 20],
  ];
  if (isHurt) {
    ctx.strokeStyle = '#1b1b2a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const [x, y] of eyes) {
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 5);
      ctx.lineTo(x + 5, y + 5);
      ctx.moveTo(x + 5, y - 5);
      ctx.lineTo(x - 5, y + 5);
      ctx.stroke();
    }
    // Пластырь на лбу.
    ctx.save();
    ctx.translate(BODY_X + 8, BODY_Y - 30);
    ctx.rotate(-0.5);
    ctx.fillStyle = '#f3d7b0';
    ctx.fillRect(-12, -4, 24, 8);
    ctx.strokeStyle = '#c9a77a';
    ctx.lineWidth = 1;
    ctx.strokeRect(-12, -4, 24, 8);
    ctx.restore();
    return;
  }
  for (const [x, y] of eyes) {
    ellipse(
      ctx,
      x,
      y,
      8.5,
      10.5,
      radial(ctx, x - 2, y - 3, 12, [
        [0, '#ffffff'],
        [1, '#d8def0'],
      ]),
    );
    ellipse(ctx, x - 3, y + 1, 4.6, 5.6, '#16131f');
    ellipse(ctx, x - 4.6, y - 1.5, 1.8, 1.8, '#ffffff');
  }
  // Злые брови.
  ctx.strokeStyle = '#231d2b';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(BODY_X - 38, BODY_Y - 33);
  ctx.lineTo(BODY_X - 24, BODY_Y - 28);
  ctx.moveTo(BODY_X - 16, BODY_Y - 30);
  ctx.lineTo(BODY_X - 2, BODY_Y - 36);
  ctx.stroke();
}

function drawShako(ctx: Ctx): void {
  // Кивер солдата мышиной армии.
  const x = BODY_X - 4;
  const y = BODY_Y - 56;
  ctx.fillStyle = linear(ctx, x - 16, 0, x + 16, 0, [
    [0, '#7a1016'],
    [0.45, '#d63a36'],
    [1, '#6a0c12'],
  ]);
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 18);
  ctx.lineTo(x - 13, y - 12);
  ctx.lineTo(x + 13, y - 12);
  ctx.lineTo(x + 15, y + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = linear(ctx, 0, y + 10, 0, y + 18, [
    [0, '#ffe08a'],
    [1, '#b8862b'],
  ]);
  ctx.fillRect(x - 15, y + 10, 30, 6);
  ellipse(ctx, x - 10, y + 21, 14, 4, '#141016');
  ellipse(ctx, x, y - 13, 13, 3.5, '#a01a1f');
  ellipse(
    ctx,
    x + 2,
    y - 22,
    5,
    9,
    radial(ctx, x, y - 26, 10, [
      [0, '#ffffff'],
      [1, '#c9d6ea'],
    ]),
  );
}

function drawHelmet(ctx: Ctx): void {
  const x = BODY_X - 2;
  const y = BODY_Y - 40;
  ctx.fillStyle = radial(ctx, x - 10, y - 14, 40, [
    [0, '#f4f7fb'],
    [0.4, '#a9b3c2'],
    [1, '#4c5566'],
  ]);
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 34, 26, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = linear(ctx, 0, y, 0, y + 10, [
    [0, '#7e8899'],
    [1, '#3c4352'],
  ]);
  ctx.fillRect(x - 36, y + 2, 72, 8);
  ctx.fillStyle = '#d7dde6';
  for (const dx of [-24, -8, 8, 24]) ellipse(ctx, x + dx, y + 6, 2, 2, '#e8edf3');
  // Шип на макушке.
  ctx.fillStyle = linear(ctx, x - 4, 0, x + 4, 0, [
    [0, '#cfd6df'],
    [1, '#5b6474'],
  ]);
  ctx.beginPath();
  ctx.moveTo(x - 5, y - 20);
  ctx.lineTo(x, y - 36);
  ctx.lineTo(x + 5, y - 20);
  ctx.closePath();
  ctx.fill();
}

function drawCrown(ctx: Ctx): void {
  const x = BODY_X - 2;
  const base = BODY_Y - 34;
  ctx.fillStyle = linear(ctx, 0, base - 30, 0, base, [
    [0, '#fff1a8'],
    [0.5, '#f0b93a'],
    [1, '#9c6512'],
  ]);
  ctx.beginPath();
  ctx.moveTo(x - 28, base);
  ctx.lineTo(x - 30, base - 24);
  ctx.lineTo(x - 16, base - 12);
  ctx.lineTo(x - 8, base - 32);
  ctx.lineTo(x, base - 14);
  ctx.lineTo(x + 8, base - 32);
  ctx.lineTo(x + 16, base - 12);
  ctx.lineTo(x + 30, base - 24);
  ctx.lineTo(x + 28, base);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7a4c0c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (const [dx, color] of [
    [-16, '#e0284f'],
    [0, '#2f7bff'],
    [16, '#e0284f'],
  ] as const) {
    ellipse(ctx, x + dx, base - 6, 4, 4, color);
    ellipse(ctx, x + dx - 1.2, base - 7.2, 1.3, 1.3, '#ffffff');
  }
}

function drawCape(ctx: Ctx): void {
  // Горностаевый воротник короля.
  ctx.fillStyle = linear(ctx, 0, BODY_Y + 10, 0, BODY_Y + 40, [
    [0, '#7c2bbf'],
    [1, '#3d0f69'],
  ]);
  ctx.beginPath();
  ctx.ellipse(BODY_X + 6, BODY_Y + 22, 40, 18, 0, 0, Math.PI);
  ctx.fill();
  ellipse(ctx, BODY_X + 4, BODY_Y + 20, 34, 8, '#f7f3ea');
  for (const dx of [-20, -6, 8, 22]) ellipse(ctx, BODY_X + dx, BODY_Y + 21, 1.6, 2.6, '#14121a');
}

function paintMouse(kind: MouseKind, isHurt: boolean): (ctx: Ctx) => void {
  const look = LOOKS[kind];
  return (ctx) => {
    drawTail(ctx, look);
    drawEar(ctx, BODY_X - 24, BODY_Y - 34, look);
    drawEar(ctx, BODY_X + 18, BODY_Y - 38, look);
    drawBody(ctx, look);
    if (kind === 'king') drawCape(ctx);
    drawFace(ctx, look, isHurt);
    if (kind === 'soldier') drawShako(ctx);
    else if (kind === 'helmet') drawHelmet(ctx);
    else drawCrown(ctx);
  };
}

/** Орнамент «кошкар мюйз» упрощённо: завитки-рога по линии. */
function ornamentLine(ctx: Ctx, x0: number, x1: number, y: number): void {
  ctx.strokeStyle = '#f5c95a';
  ctx.lineWidth = 2;
  for (let x = x0; x < x1; x += 14) {
    ctx.beginPath();
    ctx.arc(x + 4, y, 4, Math.PI * 0.2, Math.PI * 1.3, true);
    ctx.arc(x + 10, y, 4, Math.PI * 1.7, Math.PI * 0.8, false);
    ctx.stroke();
  }
}

function paintAyaz(ctx: Ctx): void {
  const cx = 92;
  // Тень на снегу.
  ellipse(ctx, cx, 262, 70, 8, 'rgba(10, 14, 40, 0.35)');

  // Посох с ледяным кристаллом.
  ctx.strokeStyle = linear(ctx, 150, 0, 160, 0, [
    [0, '#8a5a2e'],
    [1, '#4a2b12'],
  ]);
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(158, 262);
  ctx.lineTo(150, 70);
  ctx.stroke();
  ellipse(
    ctx,
    150,
    58,
    26,
    26,
    radial(ctx, 150, 58, 26, [
      [0, 'rgba(180,240,255,0.9)'],
      [1, 'rgba(120,200,255,0)'],
    ]),
  );
  ctx.fillStyle = linear(ctx, 140, 40, 160, 76, [
    [0, '#ffffff'],
    [0.5, '#9fe2ff'],
    [1, '#3f8fd6'],
  ]);
  ctx.beginPath();
  ctx.moveTo(150, 34);
  ctx.lineTo(162, 58);
  ctx.lineTo(150, 80);
  ctx.lineTo(138, 58);
  ctx.closePath();
  ctx.fill();

  // Чапан.
  ctx.fillStyle = linear(ctx, 40, 0, 150, 0, [
    [0, '#0b2459'],
    [0.4, '#1f57b5'],
    [0.75, '#16439a'],
    [1, '#0a2050'],
  ]);
  ctx.beginPath();
  ctx.moveTo(cx - 34, 112);
  ctx.quadraticCurveTo(cx - 60, 190, cx - 66, 252);
  ctx.lineTo(cx + 64, 252);
  ctx.quadraticCurveTo(cx + 58, 190, cx + 34, 112);
  ctx.closePath();
  ctx.fill();
  // Меховая опушка по подолу.
  ctx.fillStyle = linear(ctx, 0, 240, 0, 260, [
    [0, '#ffffff'],
    [1, '#bcd0ea'],
  ]);
  ctx.beginPath();
  ctx.ellipse(cx - 1, 252, 68, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Золотая кайма и орнамент.
  ctx.fillStyle = '#e2a93b';
  ctx.fillRect(cx - 4, 120, 8, 124);
  ornamentLine(ctx, cx - 58, cx + 56, 232);
  // Пояс.
  ctx.fillStyle = linear(ctx, 0, 168, 0, 180, [
    [0, '#ffe08a'],
    [1, '#a8701d'],
  ]);
  ctx.fillRect(cx - 48, 168, 96, 11);
  ellipse(ctx, cx, 173, 8, 8, '#d23b4b');

  // Рука, тянущаяся к посоху.
  ctx.strokeStyle = '#1a4aa0';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(cx + 26, 126);
  ctx.quadraticCurveTo(cx + 54, 150, 148, 128);
  ctx.stroke();
  ellipse(ctx, 150, 128, 10, 10, '#f2c7a3');

  // Голова.
  ellipse(
    ctx,
    cx,
    84,
    24,
    26,
    radial(ctx, cx - 6, 76, 30, [
      [0, '#ffe0c8'],
      [1, '#d99a79'],
    ]),
  );
  ellipse(ctx, cx - 12, 92, 6, 4, 'rgba(255, 110, 110, 0.45)');
  ellipse(ctx, cx + 12, 92, 6, 4, 'rgba(255, 110, 110, 0.45)');
  // Глаза: добрый прищур.
  ctx.strokeStyle = '#2a1b14';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const dx of [-9, 9]) {
    ctx.beginPath();
    ctx.arc(cx + dx, 82, 5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  // Брови-сугробы.
  ellipse(ctx, cx - 10, 72, 9, 4, '#ffffff');
  ellipse(ctx, cx + 10, 72, 9, 4, '#ffffff');

  // Борода.
  ctx.fillStyle = linear(ctx, 0, 90, 0, 190, [
    [0, '#ffffff'],
    [0.7, '#e4eefb'],
    [1, '#a9c3e6'],
  ]);
  ctx.beginPath();
  ctx.moveTo(cx - 26, 90);
  ctx.bezierCurveTo(cx - 40, 140, cx - 20, 176, cx, 196);
  ctx.bezierCurveTo(cx + 20, 176, cx + 40, 140, cx + 26, 90);
  ctx.quadraticCurveTo(cx, 110, cx - 26, 90);
  ctx.fill();
  // Усы.
  ellipse(ctx, cx - 10, 100, 13, 6, '#f4f8ff');
  ellipse(ctx, cx + 10, 100, 13, 6, '#f4f8ff');
  ellipse(ctx, cx, 95, 5, 4, '#e68d7a');

  // Борик: шапка с меховым околышем и пером филина.
  ctx.fillStyle = linear(ctx, cx - 24, 0, cx + 24, 0, [
    [0, '#0d2a6b'],
    [0.5, '#2a6bd1'],
    [1, '#0d2a6b'],
  ]);
  ctx.beginPath();
  ctx.moveTo(cx - 22, 62);
  ctx.quadraticCurveTo(cx - 20, 24, cx, 18);
  ctx.quadraticCurveTo(cx + 20, 24, cx + 22, 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5c95a';
  starPath(ctx, cx, 40, 7, 3);
  ctx.fill();
  ctx.fillStyle = linear(ctx, 0, 56, 0, 72, [
    [0, '#ffffff'],
    [1, '#c3d3ea'],
  ]);
  ctx.beginPath();
  ctx.ellipse(cx, 64, 30, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = linear(ctx, cx, 0, cx + 20, 0, [
    [0, '#ffffff'],
    [1, '#9fb2cc'],
  ]);
  ctx.beginPath();
  ctx.moveTo(cx + 2, 20);
  ctx.quadraticCurveTo(cx + 26, -4, cx + 18, 10);
  ctx.quadraticCurveTo(cx + 12, 18, cx + 2, 22);
  ctx.fill();
}

/** Рисует героев и мышей, если для них нет файлов. */
export function paintCharacters(scene: Phaser.Scene): void {
  for (const kind of ['soldier', 'helmet', 'king'] as const) {
    // Мышь из файла (Higgsfield) и «раненая» мышь, нарисованная кодом, выглядели бы
    // как два разных персонажа. Для спрайта ранение показывают эффекты (LevelWorld).
    if (isFileTexture(scene, ART.mouse[kind])) continue;
    paintTexture(scene, ART.mouse[kind], MOUSE_TEX, MOUSE_TEX, paintMouse(kind, false));
    paintTexture(scene, ART.mouseHurt[kind], MOUSE_TEX, MOUSE_TEX, paintMouse(kind, true));
  }
  paintTexture(scene, ART.ayaz, AYAZ_TEX_W, AYAZ_TEX_H, paintAyaz);
}
