import * as Phaser from 'phaser';
import { BUILDING_TEXTURE, ENEMY_TEXTURE } from '../art/textureKeys';
import { GAME_WIDTH, PALETTE } from '../config/gameConfig';
import { i18n } from '../core/I18n';
import { nextScene, SCENES } from '../core/SceneFlow';
import { getTelegram } from '../core/services';
import { Button } from '../ui/Button';
import { labelStyle } from '../ui/textStyle';

const TEXT_WRAP_WIDTH = GAME_WIDTH - 96;
const PLAY_KEYS: readonly string[] = ['Enter', 'NumpadEnter', 'Space'];
const CAST_Y = 1040;
const CAST_SCALE = 1.7;

/** Стартовый экран: название, цель игры одной фразой и кнопка «Играть». */
export class MenuScene extends Phaser.Scene {
  private playButton: Button | null = null;
  private isStarting = false;

  constructor() {
    super({ key: SCENES.menu });
  }

  create(): void {
    this.isStarting = false;
    const centerX = GAME_WIDTH / 2;

    this.add
      .text(
        centerX,
        320,
        i18n.t('game.title'),
        labelStyle({ fontSizePx: 62, isBold: true, wrapWidth: TEXT_WRAP_WIDTH }),
      )
      .setOrigin(0.5);
    this.add
      .text(
        centerX,
        470,
        i18n.t('twist.theme'),
        labelStyle({ fontSizePx: 30, color: PALETTE.gold }),
      )
      .setOrigin(0.5);
    this.add
      .text(centerX, 516, i18n.t('twist.name'), labelStyle({ fontSizePx: 30, color: PALETTE.gold }))
      .setOrigin(0.5);
    this.add
      .text(
        centerX,
        640,
        i18n.t('menu.goal'),
        labelStyle({ fontSizePx: 30, wrapWidth: TEXT_WRAP_WIDTH }),
      )
      .setOrigin(0.5);

    this.playButton = new Button(this, {
      x: centerX,
      y: 830,
      width: 340,
      height: 124,
      label: i18n.t('menu.play'),
      fontSizePx: 46,
      onPress: this.handlePlay,
    });

    // Действующие лица: защитники слева, мышиный король справа.
    this.add.image(centerX - 190, CAST_Y, BUILDING_TEXTURE.snowman).setScale(CAST_SCALE);
    this.add.image(centerX - 40, CAST_Y, BUILDING_TEXTURE.nutcracker).setScale(CAST_SCALE);
    this.add.image(centerX + 170, CAST_Y, ENEMY_TEXTURE.king).setScale(CAST_SCALE);

    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);
  }

  private readonly handlePlay = (): void => {
    if (this.isStarting) return;
    const next = nextScene(SCENES.menu, 'play');
    if (next === null) return;
    this.isStarting = true;
    getTelegram().haptic('light');
    this.scene.start(next);
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    // Автоповтор зажатой клавиши не должен запускать игру сам.
    if (event.repeat || !PLAY_KEYS.includes(event.code)) return;
    event.preventDefault();
    this.playButton?.press();
  };

  private readonly handleShutdown = (): void => {
    this.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown);
    this.playButton?.destroy();
    this.playButton = null;
  };
}
