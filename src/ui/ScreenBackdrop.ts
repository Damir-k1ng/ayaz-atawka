import * as Phaser from 'phaser';
import { ART } from '../art/assetManifest';
import { BACKDROP_WIDTH, SKY_TOP } from '../art/environment';

const BASE_HEIGHT = 720;
const GROUND_LINE = 0.86;
const GROUND_EDGE_IN_TEXTURE = 22;
/** На узком экране слои не крупнее, чем при такой ширине. */
const NARROW_WIDTH = 700;

export interface ScreenBackdrop {
  /** y линии снега, на которой стоят персонажи. */
  readonly groundY: number;
  /** Во сколько раз фон увеличен относительно базового экрана 1280×720. */
  readonly scale: number;
}

/**
 * Зимний пейзаж на весь экран для меню и итогов: те же слои, что и на уровне,
 * но в координатах экрана.
 */
export function buildScreenBackdrop(
  scene: Phaser.Scene,
  width: number,
  height: number,
): ScreenBackdrop {
  scene.cameras.main.setBackgroundColor(SKY_TOP);
  // По высоте, но не крупнее, чем позволяет ширина (портрет), и не уже экрана (сверхширокий).
  const scale = Math.max(
    Math.min(height / BASE_HEIGHT, width / NARROW_WIDTH),
    width / BACKDROP_WIDTH,
  );
  const centerX = width / 2;
  const groundY = height * GROUND_LINE;
  const span = BACKDROP_WIDTH * scale;

  scene.add.image(centerX, 0, ART.sky).setOrigin(0.5, 0).setDisplaySize(span, groundY);
  scene.add
    .image(centerX, 0, ART.stars)
    .setOrigin(0.5, 0)
    .setDisplaySize(span, groundY * 0.7);
  const aurora = scene.add
    .image(centerX, groundY * 0.22, ART.aurora)
    .setDisplaySize(span, 420 * scale)
    .setBlendMode(Phaser.BlendModes.ADD);
  scene.add.image(width * 0.84, groundY * 0.2, ART.moon).setScale(scale);
  scene.add
    .image(centerX, groundY - 90 * scale, ART.mountains)
    .setOrigin(0.5, 1)
    .setDisplaySize(span, 360 * scale);
  scene.add
    .image(centerX, groundY + 10 * scale, ART.hills)
    .setOrigin(0.5, 1)
    .setDisplaySize(span, 300 * scale);
  scene.add
    .image(centerX, groundY - GROUND_EDGE_IN_TEXTURE * scale, ART.ground)
    .setOrigin(0.5, 0)
    .setDisplaySize(span, Math.max(240 * scale, height - groundY + 40 * scale));

  scene.tweens.add({
    targets: aurora,
    alpha: { from: 0.5, to: 1 },
    duration: 3800,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  const snowfall = scene.add.particles(0, 0, ART.fx.flake, {
    x: { min: 0, max: width },
    y: -20,
    lifespan: (height / 70) * 1000,
    speedY: { min: 50, max: 110 },
    speedX: { min: -25, max: 15 },
    scale: { min: 0.3 * scale, max: 0.9 * scale },
    alpha: { min: 0.35, max: 0.9 },
    frequency: Math.max(20, 60 - width / 60),
  });
  snowfall.setDepth(50);
  snowfall.fastForward(15000);
  return { groundY, scale };
}

/** Тёмная полупрозрачная плашка под текстом, чтобы он читался на любом фоне. */
export function addPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
): Phaser.GameObjects.Graphics {
  const panel = scene.add.graphics().setDepth(60);
  panel.fillStyle(0x060a24, 0.62).fillRoundedRect(x - width / 2, y - height / 2, width, height, 28);
  panel
    .lineStyle(3, 0xf5c95a, 0.7)
    .strokeRoundedRect(x - width / 2, y - height / 2, width, height, 28);
  return panel;
}
