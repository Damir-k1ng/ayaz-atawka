import * as Phaser from 'phaser';
import { ART } from '../art/assetManifest';
import { BACKDROP_WIDTH } from '../art/environment';
import type { LevelDef } from '../sling/level';

/** Насколько высоко над миром тянется небо: на портретном экране виден верх. */
const SKY_ABOVE = 1800;
const GROUND_EDGE_IN_TEXTURE = 22;
const MOUNTAINS_HEIGHT = 360;
const HILLS_HEIGHT = 300;
const GROUND_HEIGHT = 240;
const DEEP_SNOW_HEIGHT = 1200;
/** Нижний цвет градиента снега в art/environment.ts. */
const DEEP_SNOW_COLOR = 0x7f9cc9;

/**
 * Многослойное окружение: небо, звёзды, сияние, луна, горы, холмы с елями и юртами,
 * снег под ногами и снегопад. Всё лежит в слое мира, глубина задаёт порядок.
 */
export function buildBackdrop(
  scene: Phaser.Scene,
  layer: Phaser.GameObjects.Layer,
  level: LevelDef,
): void {
  const { width, groundY } = level.world;
  const centerX = width / 2;
  const skyTop = -SKY_ABOVE;
  const skyHeight = groundY - skyTop;

  const sky = scene.add
    .image(centerX, skyTop, ART.sky)
    .setOrigin(0.5, 0)
    .setDisplaySize(BACKDROP_WIDTH, skyHeight)
    .setDepth(-100);
  const stars = scene.add
    .image(centerX, skyTop, ART.stars)
    .setOrigin(0.5, 0)
    .setDisplaySize(BACKDROP_WIDTH, SKY_ABOVE + groundY * 0.45)
    .setDepth(-95);
  const aurora = scene.add
    .image(centerX, 40, ART.aurora)
    .setDisplaySize(BACKDROP_WIDTH, 420)
    .setDepth(-90)
    .setBlendMode('ADD');
  const moon = scene.add.image(width * 0.8, 150, ART.moon).setDepth(-85);
  const mountains = scene.add
    .image(centerX, groundY - 90, ART.mountains)
    .setOrigin(0.5, 1)
    .setDisplaySize(BACKDROP_WIDTH, MOUNTAINS_HEIGHT)
    .setDepth(-80);
  const hills = scene.add
    .image(centerX, groundY + 10, ART.hills)
    .setOrigin(0.5, 1)
    .setDisplaySize(BACKDROP_WIDTH, HILLS_HEIGHT)
    .setDepth(-70);
  const ground = scene.add
    .image(centerX, groundY - GROUND_EDGE_IN_TEXTURE, ART.ground)
    .setOrigin(0.5, 0)
    .setDisplaySize(BACKDROP_WIDTH, GROUND_HEIGHT)
    .setDepth(10);
  // Под текстурой снега — сплошной снег её нижнего цвета: в портрете кадр опущен ниже земли.
  const deepSnow = scene.add
    .rectangle(
      centerX,
      groundY - GROUND_EDGE_IN_TEXTURE + GROUND_HEIGHT - 2,
      BACKDROP_WIDTH,
      DEEP_SNOW_HEIGHT,
      DEEP_SNOW_COLOR,
    )
    .setOrigin(0.5, 0)
    .setDepth(10);

  // Сияние медленно дышит.
  scene.tweens.add({
    targets: aurora,
    alpha: { from: 0.55, to: 1 },
    duration: 3800,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  const snowfall = scene.add.particles(0, 0, ART.fx.flake, {
    x: { min: centerX - BACKDROP_WIDTH / 2, max: centerX + BACKDROP_WIDTH / 2 },
    y: skyTop,
    lifespan: 26000,
    speedY: { min: 60, max: 120 },
    speedX: { min: -25, max: 15 },
    scale: { min: 0.25, max: 0.8 },
    alpha: { min: 0.35, max: 0.9 },
    frequency: 45,
    maxParticles: 360,
    deathZone: {
      type: 'onLeave',
      source: new Phaser.Geom.Rectangle(
        centerX - BACKDROP_WIDTH,
        skyTop - 10,
        BACKDROP_WIDTH * 2,
        skyHeight + 60,
      ),
    },
  });
  snowfall.setDepth(60);
  // Снегопад уже идёт, когда игрок впервые видит сцену.
  snowfall.fastForward(20000);

  layer.add([sky, stars, aurora, moon, mountains, hills, ground, deepSnow, snowfall]);
}
