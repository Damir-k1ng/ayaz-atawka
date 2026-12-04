import * as Phaser from 'phaser';
import { FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH, PALETTE, toCssColor } from '../config/gameConfig';
import { i18n } from '../core/I18n';
import { getTelegram } from '../core/services';

const SCENE_KEY = 'Hello';
const SNOW_TEXTURE_KEY = 'hello-snow';
const BLIP_KEY = 'blip';
const BLIP_PATH = 'audio/blip.wav';
const SNOW_TEXTURE_SIZE = 48;
const FLAKE_COUNT = 28;
const TEXT_WRAP_WIDTH = GAME_WIDTH - 96;

/**
 * Временная сцена этапа 0. Проверяет всю цепочку деплоя и CSP:
 * скрипт Telegram, текстуру, нарисованную кодом, и звук после первого тапа.
 */
export class HelloScene extends Phaser.Scene {
  private statusText: Phaser.GameObjects.Text | null = null;

  constructor() {
    super({ key: SCENE_KEY });
  }

  preload(): void {
    this.load.audio(BLIP_KEY, BLIP_PATH);
  }

  create(): void {
    this.createSnowTexture();
    this.createSnowfall();

    const centerX = GAME_WIDTH / 2;
    const telegram = getTelegram();

    this.addLabel(centerX, 380, i18n.t('game.title'), 56, PALETTE.snow);
    this.addLabel(centerX, 520, i18n.t('twist.theme'), 30, PALETTE.gold);
    this.addLabel(centerX, 570, i18n.t('twist.name'), 30, PALETTE.gold);
    this.addLabel(
      centerX,
      700,
      telegram.isInsideTelegram
        ? i18n.t('hello.telegramOn', { version: telegram.version })
        : i18n.t('hello.telegramOff'),
      28,
      PALETTE.snow,
    );
    this.statusText = this.addLabel(centerX, 860, i18n.t('hello.tapHint'), 30, PALETTE.snow);

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.handleTap);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);
  }

  private createSnowTexture(): void {
    if (this.textures.exists(SNOW_TEXTURE_KEY)) return;
    const half = SNOW_TEXTURE_SIZE / 2;
    const graphics = this.make.graphics({ x: 0, y: 0 }, false);
    graphics.fillStyle(PALETTE.snow, 0.35);
    graphics.fillCircle(half, half, half);
    graphics.fillStyle(PALETTE.snow, 1);
    graphics.fillCircle(half, half, half * 0.55);
    graphics.generateTexture(SNOW_TEXTURE_KEY, SNOW_TEXTURE_SIZE, SNOW_TEXTURE_SIZE);
    graphics.destroy();
  }

  private createSnowfall(): void {
    for (let i = 0; i < FLAKE_COUNT; i += 1) {
      const flake = this.add
        .image(
          Phaser.Math.Between(0, GAME_WIDTH),
          Phaser.Math.Between(0, GAME_HEIGHT),
          SNOW_TEXTURE_KEY,
        )
        .setAlpha(Phaser.Math.FloatBetween(0.35, 0.9))
        .setScale(Phaser.Math.FloatBetween(0.25, 0.9));
      // Твины принадлежат сцене и уничтожаются вместе с ней.
      this.tweens.add({
        targets: flake,
        y: flake.y + Phaser.Math.Between(60, 140),
        alpha: 0.15,
        duration: Phaser.Math.Between(1800, 3400),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private addLabel(
    x: number,
    y: number,
    text: string,
    fontSizePx: number,
    color: number,
  ): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, text, {
        fontFamily: FONT_FAMILY,
        fontSize: `${fontSizePx}px`,
        color: toCssColor(color),
        align: 'center',
        wordWrap: { width: TEXT_WRAP_WIDTH },
      })
      .setOrigin(0.5);
  }

  // Обработчики — стрелочные поля: `this` привязан, а одну и ту же ссылку можно снять через off().
  private readonly handleTap = (): void => {
    getTelegram().haptic('light');
    // Файл мог не загрузиться (сеть, CSP): тогда не играем, а сообщаем об этом.
    const isSoundReady = this.cache.audio.exists(BLIP_KEY);
    if (isSoundReady) this.sound.play(BLIP_KEY);
    this.statusText?.setText(i18n.t(isSoundReady ? 'hello.soundOk' : 'hello.soundFail'));
  };

  private readonly handleShutdown = (): void => {
    this.input.off(Phaser.Input.Events.POINTER_DOWN, this.handleTap);
    this.statusText = null;
  };
}
