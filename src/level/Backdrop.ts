import * as Phaser from 'phaser';
import { ART, isFileTexture, SCENE_PHOTO } from '../art/assetManifest';
import { BACKDROP_WIDTH } from '../art/environment';
import { fitToView, photoPoint, placeInWorld } from '../art/photoLayout';
import { addWindowLights, placeWindowLights } from '../art/photoLights';
import type { CameraFrame } from '../sling/camera';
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
): Backdrop {
  layer.add(addSnowfall(scene, level));
  if (isFileTexture(scene, ART.scenePhoto)) return buildPhotoBackdrop(scene, layer, level);
  buildPaintedBackdrop(scene, layer, level);
  return STATIC_BACKDROP;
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
const MOON_RAYS_SIZE = 900;

/** Фон уровня. layout — подстроиться под кадр камеры (поворот экрана, смена размера). */
export interface Backdrop {
  layout(frame: CameraFrame): void;
}

const STATIC_BACKDROP: Backdrop = {
  layout: () => undefined,
};

/**
 * Фон из CGI-пейзажа: картинка без искажения стоит так, что её снежное поле совпадает
 * с землёй. По бокам — зеркальные копии (сверхширокий экран), выше — ночное небо
 * её верхнего цвета, ниже — снег её нижнего цвета. В портрете картинка крупнее и закрывает
 * высокий кадр (fitToView). Поверх — живые детали: мерцают окна юрт, дышат лучи луны,
 * ползёт туман.
 */
function buildPhotoBackdrop(
  scene: Phaser.Scene,
  layer: Phaser.GameObjects.Layer,
  level: LevelDef,
): Backdrop {
  const texture = scene.textures.getFrame(ART.scenePhoto);
  const image = { width: texture.realWidth, height: texture.realHeight };
  const centerX = level.world.width / 2;
  const skyTop = -SKY_ABOVE;
  const sides = [-1, 0, 1] as const;

  const sky = scene.add.rectangle(0, skyTop, 1, 1, SCENE_PHOTO.topColor).setOrigin(0.5, 0);
  const skyShade = scene.add.image(0, skyTop, ART.fx.skyShade).setOrigin(0.5, 0);
  const stars = scene.add.image(0, skyTop, ART.stars).setOrigin(0.5, 0).setAlpha(0.8);
  // Соседние копии отражены: на стыке картинка продолжает саму себя.
  const photos = sides.map((side) =>
    scene.add
      .image(0, 0, ART.scenePhoto)
      .setOrigin(0.5, 0)
      .setFlipX(side !== 0)
      .setDepth(-90),
  );
  const topFade = scene.add.image(0, 0, ART.fx.skyFade).setOrigin(0.5, 0);
  const bottomFade = scene.add.image(0, 0, ART.fx.snowFade).setOrigin(0.5, 1);
  const deepSnow = scene.add.rectangle(0, 0, 1, 1, SCENE_PHOTO.bottomColor).setOrigin(0.5, 0);
  const moonRays = scene.add
    .image(0, 0, ART.fx.moonRays)
    .setOrigin(0.5, 0)
    .setRotation(0.35)
    .setAlpha(0.08)
    .setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({
    targets: moonRays,
    alpha: { from: 0.04, to: 0.1 },
    duration: 5200,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  sky.setDepth(-100);
  skyShade.setDepth(-99);
  stars.setDepth(-98);
  for (const edge of [topFade, bottomFade, deepSnow]) edge.setDepth(-89);
  moonRays.setDepth(-88);

  // Окна мерцают и на отражённых копиях: на широком экране видны и они.
  const base = placeInWorld(image, level.world, SCENE_PHOTO);
  const windows = sides.map((side) => addWindowLights(scene, base, -88, side !== 0));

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
    ...windows.flat(),
    fog,
  ]);

  return {
    layout(frame: CameraFrame): void {
      const view = {
        isFollow: frame.isFollow,
        top: frame.centerY - frame.visibleHeight / 2,
        height: frame.visibleHeight,
      };
      const placed = fitToView(image, level.world, SCENE_PHOTO, SCENE_PHOTO.portrait, view);
      const middle = placed.left + placed.displayWidth / 2;
      const span = placed.displayWidth * 3;
      const skyHeight = placed.top - skyTop + 2;
      sky.setPosition(middle, skyTop).setSize(span, skyHeight);
      skyShade.setPosition(middle, skyTop).setDisplaySize(span, skyHeight * 0.85);
      stars.setPosition(middle, skyTop).setDisplaySize(span, skyHeight + PHOTO_TOP_FADE);
      sides.forEach((side, index) => {
        const left = placed.left + side * placed.displayWidth;
        photos[index]
          ?.setPosition(left + placed.displayWidth / 2, placed.top)
          .setDisplaySize(placed.displayWidth, placed.displayHeight);
        placeWindowLights(windows[index] ?? [], { ...placed, left }, side !== 0);
      });
      topFade.setPosition(middle, placed.top - 1).setDisplaySize(span, PHOTO_TOP_FADE);
      bottomFade.setPosition(middle, placed.bottom + 1).setDisplaySize(span, PHOTO_BOTTOM_FADE);
      deepSnow.setPosition(middle, placed.bottom).setSize(span, DEEP_SNOW_HEIGHT);
      const moon = photoPoint(placed, SCENE_PHOTO.moon);
      const raysSize = MOON_RAYS_SIZE * (placed.displayHeight / SCENE_PHOTO.displayHeight);
      moonRays.setPosition(moon.x - 60, moon.y).setDisplaySize(raysSize, raysSize);
    },
  };
}
