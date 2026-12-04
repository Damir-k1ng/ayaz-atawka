import type * as Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { BUILDING_TEXTURE, ENEMY_TEXTURE, SNOWBALL_TEXTURE } from './textureKeys';

/**
 * Вся графика игры рисуется кодом при загрузке: это свои ассеты, без файлов и лицензий.
 * Мыши идут сверху вниз, поэтому нарисованы носом вниз.
 */

const UNIT_SIZE = 96;
const KING_SIZE = 132;
const SNOWBALL_SIZE = 28;

const COLORS = {
  mouse: 0x9aa0b4,
  mouseKing: 0x6b6f86,
  ram: 0x86644c,
  ear: 0xe0a7ad,
  flame: 0xff8a2a,
  flameCore: 0xffd166,
  ice: 0xbfe3ff,
  iceLine: 0x86b6e0,
  coal: 0x151a2e,
  wood: 0x8a5a33,
  face: 0xf1c9a5,
  carrot: 0xf08a24,
} as const;

type Graphics = Phaser.GameObjects.Graphics;
type Draw = (graphics: Graphics, size: number) => void;

function makeTexture(scene: Phaser.Scene, key: string, size: number, draw: Draw): void {
  if (scene.textures.exists(key)) return;
  const graphics = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(graphics, size);
  graphics.generateTexture(key, size, size);
  graphics.destroy();
}

function drawMouse(graphics: Graphics, size: number, bodyColor: number): void {
  const centerX = size / 2;
  const earOffset = size * 0.22;
  const earY = size * 0.34;

  graphics.lineStyle(size * 0.05, COLORS.ear, 1);
  graphics.lineBetween(centerX, size * 0.2, centerX + size * 0.14, size * 0.04);

  graphics.fillStyle(bodyColor, 1);
  graphics.fillCircle(centerX - earOffset, earY, size * 0.13);
  graphics.fillCircle(centerX + earOffset, earY, size * 0.13);
  graphics.fillStyle(COLORS.ear, 1);
  graphics.fillCircle(centerX - earOffset, earY, size * 0.07);
  graphics.fillCircle(centerX + earOffset, earY, size * 0.07);

  graphics.fillStyle(bodyColor, 1);
  graphics.fillEllipse(centerX, size * 0.56, size * 0.56, size * 0.66);

  graphics.fillStyle(COLORS.coal, 1);
  graphics.fillCircle(centerX - size * 0.1, size * 0.68, size * 0.04);
  graphics.fillCircle(centerX + size * 0.1, size * 0.68, size * 0.04);
  graphics.fillStyle(COLORS.ear, 1);
  graphics.fillCircle(centerX, size * 0.87, size * 0.05);
}

const drawSoldier: Draw = (graphics, size) => {
  drawMouse(graphics, size, COLORS.mouse);
};

const drawTorchBearer: Draw = (graphics, size) => {
  drawMouse(graphics, size, COLORS.mouse);
  const torchX = size * 0.86;
  graphics.lineStyle(size * 0.05, COLORS.wood, 1);
  graphics.lineBetween(torchX, size * 0.78, torchX, size * 0.42);
  graphics.fillStyle(COLORS.flame, 1);
  graphics.fillCircle(torchX, size * 0.34, size * 0.11);
  graphics.fillStyle(COLORS.flameCore, 1);
  graphics.fillCircle(torchX, size * 0.37, size * 0.06);
};

const drawRam: Draw = (graphics, size) => {
  drawMouse(graphics, size, COLORS.ram);
  // Таранная пластина у носа.
  graphics.fillStyle(COLORS.coal, 1);
  graphics.fillRoundedRect(size * 0.26, size * 0.78, size * 0.48, size * 0.14, size * 0.05);
  graphics.fillStyle(PALETTE.gold, 1);
  graphics.fillCircle(size * 0.34, size * 0.85, size * 0.025);
  graphics.fillCircle(size * 0.66, size * 0.85, size * 0.025);
};

const drawKing: Draw = (graphics, size) => {
  drawMouse(graphics, size, COLORS.mouseKing);
  const centerX = size / 2;
  const crownTop = size * 0.2;
  const crownBase = size * 0.32;
  graphics.fillStyle(PALETTE.gold, 1);
  graphics.fillRect(centerX - size * 0.2, crownBase, size * 0.4, size * 0.07);
  for (const offset of [-0.14, 0, 0.14]) {
    const tipX = centerX + size * offset;
    graphics.fillTriangle(
      tipX - size * 0.06,
      crownBase,
      tipX + size * 0.06,
      crownBase,
      tipX,
      crownTop,
    );
  }
  graphics.fillStyle(PALETTE.red, 1);
  graphics.fillCircle(centerX, crownBase + size * 0.035, size * 0.025);
};

const drawSnowman: Draw = (graphics, size) => {
  const centerX = size / 2;
  graphics.fillStyle(PALETTE.snow, 1);
  graphics.fillCircle(centerX, size * 0.66, size * 0.28);
  graphics.fillCircle(centerX, size * 0.3, size * 0.19);
  graphics.fillStyle(PALETTE.red, 1);
  graphics.fillRoundedRect(
    centerX - size * 0.19,
    size * 0.43,
    size * 0.38,
    size * 0.07,
    size * 0.03,
  );
  graphics.fillStyle(COLORS.coal, 1);
  graphics.fillCircle(centerX - size * 0.07, size * 0.26, size * 0.025);
  graphics.fillCircle(centerX + size * 0.07, size * 0.26, size * 0.025);
  graphics.fillCircle(centerX, size * 0.6, size * 0.025);
  graphics.fillCircle(centerX, size * 0.72, size * 0.025);
  graphics.fillStyle(COLORS.carrot, 1);
  graphics.fillTriangle(
    centerX,
    size * 0.3,
    centerX,
    size * 0.36,
    centerX + size * 0.15,
    size * 0.33,
  );
};

const drawWall: Draw = (graphics, size) => {
  graphics.fillStyle(COLORS.ice, 1);
  graphics.fillRoundedRect(size * 0.08, size * 0.24, size * 0.84, size * 0.56, size * 0.08);
  graphics.lineStyle(size * 0.03, COLORS.iceLine, 1);
  graphics.lineBetween(size * 0.08, size * 0.52, size * 0.92, size * 0.52);
  graphics.lineBetween(size * 0.36, size * 0.24, size * 0.36, size * 0.52);
  graphics.lineBetween(size * 0.66, size * 0.24, size * 0.66, size * 0.52);
  graphics.lineBetween(size * 0.5, size * 0.52, size * 0.5, size * 0.8);
  graphics.fillStyle(PALETTE.snow, 1);
  graphics.fillRoundedRect(size * 0.05, size * 0.17, size * 0.9, size * 0.13, size * 0.06);
};

const drawNutcracker: Draw = (graphics, size) => {
  const centerX = size / 2;
  graphics.fillStyle(COLORS.coal, 1);
  graphics.fillRect(centerX - size * 0.14, size * 0.05, size * 0.28, size * 0.2);
  graphics.fillRect(centerX - size * 0.15, size * 0.76, size * 0.12, size * 0.19);
  graphics.fillRect(centerX + size * 0.03, size * 0.76, size * 0.12, size * 0.19);
  graphics.fillStyle(PALETTE.gold, 1);
  graphics.fillRect(centerX - size * 0.14, size * 0.21, size * 0.28, size * 0.04);
  graphics.fillStyle(COLORS.face, 1);
  graphics.fillRect(centerX - size * 0.12, size * 0.25, size * 0.24, size * 0.17);
  graphics.fillStyle(PALETTE.red, 1);
  graphics.fillRect(centerX - size * 0.19, size * 0.42, size * 0.38, size * 0.34);
  graphics.fillStyle(PALETTE.gold, 1);
  graphics.fillRect(centerX - size * 0.19, size * 0.57, size * 0.38, size * 0.05);
  graphics.fillCircle(centerX, size * 0.49, size * 0.025);
  graphics.fillStyle(COLORS.coal, 1);
  graphics.fillCircle(centerX - size * 0.05, size * 0.31, size * 0.02);
  graphics.fillCircle(centerX + size * 0.05, size * 0.31, size * 0.02);
  graphics.fillStyle(PALETTE.snow, 1);
  graphics.fillRect(centerX - size * 0.07, size * 0.36, size * 0.14, size * 0.04);
};

const drawSnowball: Draw = (graphics, size) => {
  graphics.fillStyle(PALETTE.snow, 1);
  graphics.fillCircle(size / 2, size / 2, size * 0.42);
};

/** Создаёт все текстуры игры. Повторный вызов безопасен: готовые текстуры не пересоздаются. */
export function generateTextures(scene: Phaser.Scene): void {
  makeTexture(scene, ENEMY_TEXTURE.soldier, UNIT_SIZE, drawSoldier);
  makeTexture(scene, ENEMY_TEXTURE.torch, UNIT_SIZE, drawTorchBearer);
  makeTexture(scene, ENEMY_TEXTURE.ram, UNIT_SIZE, drawRam);
  makeTexture(scene, ENEMY_TEXTURE.king, KING_SIZE, drawKing);
  makeTexture(scene, BUILDING_TEXTURE.snowman, UNIT_SIZE, drawSnowman);
  makeTexture(scene, BUILDING_TEXTURE.wall, UNIT_SIZE, drawWall);
  makeTexture(scene, BUILDING_TEXTURE.nutcracker, UNIT_SIZE, drawNutcracker);
  makeTexture(scene, SNOWBALL_TEXTURE, SNOWBALL_SIZE, drawSnowball);
}
