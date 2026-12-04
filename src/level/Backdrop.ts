import * as Phaser from 'phaser';
import { ART, isFileTexture, SCENE_PHOTO } from '../art/assetManifest';
import { BACKDROP_WIDTH } from '../art/environment';
import { photoPoint, placeInWorld } from '../art/photoLayout';
import { addWindowLights } from '../art/photoLights';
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
 * Окружение уровня в слое мира. Если загружен CGI-пейзаж (файл), фоном служит он;
 * иначе — нарисованные кодом слои. Снегопад идёт в обоих случаях.
 */
export function buildBackdrop(
  scene: Phaser.Scene,
  layer: Phaser.GameObjects.Layer,
  level: LevelDef,
): void {
  if (isFileTexture(scene, ART.scenePhoto)) buildPhotoBackdrop(scene, layer, level);
  else buildPaintedBackdrop(scene, layer, level);
  layer.add(addSnowfall(scene, level));
}

/**
 * Многослойное окружение, нарисованное кодом: небо, звёзды, сияние, луна, горы,
 * холмы с елями и юртами, снег под ногами. Глубина задаёт порядок.
 */
function buildPaintedBackdrop(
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
  // Лучи луны пробиваются сквозь морозный воздух.
  const moonRays = scene.add
    .image(moon.x - 120, moon.y, ART.fx.moonRays)
    .setOrigin(0.5, 0)
    .setDisplaySize(900, 900)
    .setRotation(0.35)
    .setAlpha(0.1)
    .setBlendMode('ADD')
    .setDepth(-84);
  // Полосы тумана между лесом и землёй дают глубину.
  const fogFar = scene.add
    .image(centerX, groundY - 70, ART.fx.fog)
    .setDisplaySize(BACKDROP_WIDTH, 200)
    .setAlpha(0.5)
    .setDepth(-75);
  const fogNear = scene.add
    .image(centerX + 200, groundY - 10, ART.fx.fog)
    .setDisplaySize(BACKDROP_WIDTH, 150)
    .setAlpha(0.35)
    .setDepth(-65);
  scene.tweens.add({
    targets: moonRays,
    alpha: { from: 0.06, to: 0.13 },
    duration: 5200,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  scene.tweens.add({
    targets: [fogFar, fogNear],
    x: '+=140',
    duration: 14000,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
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

  layer.add([
    sky,
    stars,
    aurora,
    moon,
    moonRays,
    mountains,
    fogFar,
    hills,
    fogNear,
    ground,
    deepSnow,
  ]);
}

/** Снегопад над всем уровнем. */
function addSnowfall(
  scene: Phaser.Scene,
  level: LevelDef,
): Phaser.GameObjects.Particles.ParticleEmitter {
  const { width, groundY } = level.world;
  const centerX = width / 2;
  const skyTop = -SKY_ABOVE;
  const skyHeight = groundY - skyTop;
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

  return snowfall;
}

/** Сколько картинки по краям растворяется в небе и снегу. */
const PHOTO_TOP_FADE = 170;
const PHOTO_BOTTOM_FADE = 140;

/**
 * Фон из CGI-пейзажа: картинка без искажения стоит так, что её снежное поле совпадает
 * с землёй. По бокам — зеркальные копии (сверхширокий экран), выше — ночное небо
 * её верхнего цвета, ниже — снег её нижнего цвета (портрет). Поверх — живые детали:
 * мерцают окна юрт, дышат лучи луны, ползёт туман.
 */
function buildPhotoBackdrop(
  scene: Phaser.Scene,
  layer: Phaser.GameObjects.Layer,
  level: LevelDef,
): void {
  const frame = scene.textures.getFrame(ART.scenePhoto);
  const placed = placeInWorld(
    { width: frame.realWidth, height: frame.realHeight },
    level.world,
    SCENE_PHOTO,
  );
  const centerX = level.world.width / 2;
  const span = placed.displayWidth * 3;
  const skyTop = -SKY_ABOVE;
  const skyHeight = placed.top - skyTop + 2;

  const sky = scene.add
    .rectangle(centerX, skyTop, span, skyHeight, SCENE_PHOTO.topColor)
    .setOrigin(0.5, 0)
    .setDepth(-100);
  const skyShade = scene.add
    .image(centerX, skyTop, ART.fx.skyShade)
    .setOrigin(0.5, 0)
    .setDisplaySize(span, skyHeight * 0.85)
    .setDepth(-99);
  const stars = scene.add
    .image(centerX, skyTop, ART.stars)
    .setOrigin(0.5, 0)
    .setDisplaySize(span, skyHeight + PHOTO_TOP_FADE)
    .setAlpha(0.8)
    .setDepth(-98);

  const photos = [-1, 0, 1].map((side) =>
    scene.add
      .image(centerX + side * placed.displayWidth, placed.top, ART.scenePhoto)
      .setOrigin(0.5, 0)
      .setDisplaySize(placed.displayWidth, placed.displayHeight)
      // Соседние копии отражены: на стыке картинка продолжает саму себя.
      .setFlipX(side !== 0)
      .setDepth(-90),
  );
  const topFade = scene.add
    .image(centerX, placed.top - 1, ART.fx.skyFade)
    .setOrigin(0.5, 0)
    .setDisplaySize(span, PHOTO_TOP_FADE)
    .setDepth(-89);
  const bottomFade = scene.add
    .image(centerX, placed.bottom + 1, ART.fx.snowFade)
    .setOrigin(0.5, 1)
    .setDisplaySize(span, PHOTO_BOTTOM_FADE)
    .setDepth(-89);
  const deepSnow = scene.add
    .rectangle(centerX, placed.bottom, span, DEEP_SNOW_HEIGHT, SCENE_PHOTO.bottomColor)
    .setOrigin(0.5, 0)
    .setDepth(-89);

  const moon = photoPoint(placed, SCENE_PHOTO.moon);
  const moonRays = scene.add
    .image(moon.x - 60, moon.y, ART.fx.moonRays)
    .setOrigin(0.5, 0)
    .setDisplaySize(900, 900)
    .setRotation(0.35)
    .setAlpha(0.08)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(-88);
  scene.tweens.add({
    targets: moonRays,
    alpha: { from: 0.04, to: 0.1 },
    duration: 5200,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  // Окна мерцают и на отражённых копиях: на широком экране видны и они.
  const windows = [-1, 0, 1].flatMap((side) =>
    addWindowLights(
      scene,
      { ...placed, left: placed.left + side * placed.displayWidth },
      -88,
      side !== 0,
    ),
  );

  // Низкий туман над полем: снег «дышит», а персонажи стоят в дымке, а не на картинке.
  const fog = scene.add
    .image(centerX + 200, level.world.groundY - 20, ART.fx.fog)
    .setDisplaySize(BACKDROP_WIDTH, 160)
    .setAlpha(0.22)
    .setDepth(-80);
  scene.tweens.add({
    targets: fog,
    x: '+=160',
    duration: 16000,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  layer.add([
    sky,
    skyShade,
    stars,
    ...photos,
    topFade,
    bottomFade,
    deepSnow,
    moonRays,
    ...windows,
    fog,
  ]);
}
