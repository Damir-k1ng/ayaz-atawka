import * as Phaser from 'phaser';
import { ART } from '../art/assetManifest';
import { PALETTE } from '../config/gameConfig';
import { i18n } from '../core/I18n';
import { nextScene, SCENES } from '../core/SceneFlow';
import { getTelegram } from '../core/services';
import { uiScaleFor } from '../sling/camera';
import { Button } from '../ui/Button';
import { addPanel, buildScreenBackdrop } from '../ui/ScreenBackdrop';
import { relayoutOnResize } from '../ui/relayoutOnResize';
import { labelStyle } from '../ui/textStyle';

const PLAY_KEYS: readonly string[] = ['Enter', 'NumpadEnter', 'Space'];
const PANEL_MAX_WIDTH = 820;
const SIDE_PADDING = 48;
const HERO_HEIGHT = 380;
/** Ширина экрана, при которой герой и мыши в полный размер. */
const CAST_FULL_WIDTH = 1100;
/** Центр группы мышей отстоит от правого края на столько (в полный размер). */
const CAST_RIGHT_OFFSET = 170;
const EDGE_GAP = 16;
const DEPTH = { cast: 40, ui: 70 } as const;
/** Мыши справа: сдвиг по ширине экрана и высота картинки. */
const CAST = [
  { kind: 'soldier', dx: -0.1, height: 120 },
  { kind: 'king', dx: 0, height: 190 },
  { kind: 'helmet', dx: 0.1, height: 125 },
] as const;

/** Стартовый экран: зимняя ночь, герой против армии Мышиного короля, кнопка «Играть». */
export class MenuScene extends Phaser.Scene {
  private playButton: Button | null = null;
  private isStarting = false;

  constructor() {
    super({ key: SCENES.menu });
  }

  create(): void {
    this.isStarting = false;
    const uiScale = uiScaleFor(this.scale.width, this.scale.height);
    // Раскладка в «виртуальных» пикселях: в портрете камера увеличивает всё разом, без растяжения.
    const width = this.scale.width / uiScale;
    const height = this.scale.height / uiScale;
    this.cameras.main.setZoom(uiScale).centerOn(width / 2, height / 2);
    const centerX = width / 2;
    const { groundY } = buildScreenBackdrop(this, width, height);
    this.addCast(width, groundY);

    const [name = '', subtitle = ''] = i18n.t('game.title').split(': ');
    const titleY = height * 0.13;
    this.add
      .text(centerX, titleY, name, {
        ...labelStyle({ fontSizePx: 96, isBold: true, color: PALETTE.gold }),
        stroke: '#2a0a0c',
        strokeThickness: 14,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.ui)
      .setShadow(0, 8, '#000000', 16, true, true);
    this.add
      .text(centerX, titleY + 82, subtitle, {
        ...labelStyle({ fontSizePx: 46, isBold: true }),
        stroke: '#0b1026',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.ui);

    const panelWidth = Math.min(PANEL_MAX_WIDTH, width - SIDE_PADDING * 2);
    const panelY = titleY + 210;
    addPanel(this, centerX, panelY, panelWidth, 150);
    this.add
      .text(
        centerX,
        panelY - 38,
        i18n.t('twist.theme'),
        labelStyle({ fontSizePx: 26, color: PALETTE.gold }),
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.ui);
    this.add
      .text(
        centerX,
        panelY + 20,
        i18n.t('menu.goal'),
        labelStyle({ fontSizePx: 28, wrapWidth: panelWidth - 60 }),
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.ui);

    this.playButton = new Button(this, {
      x: centerX,
      y: panelY + 190,
      width: 360,
      height: 116,
      label: i18n.t('menu.play'),
      fontSizePx: 50,
      depth: DEPTH.ui,
      onPress: this.handlePlay,
    });

    this.cameras.main.fadeIn(300, 5, 8, 28);
    relayoutOnResize(this, () => this.isStarting);
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);
  }

  /** Герой слева, мыши справа — сразу видно, кто против кого. */
  private addCast(width: number, groundY: number): void {
    // На узком экране вся группа уменьшается, чтобы герой и мыши не упирались в края.
    const castScale = Math.min(1, width / CAST_FULL_WIDTH);
    const hero = this.add
      .image(0, groundY + 10, ART.ayaz)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.cast);
    const heroScale = (HERO_HEIGHT * castScale) / hero.height;
    hero.setScale(heroScale);
    hero.setX(Math.max(width * 0.17, hero.displayWidth / 2 + EDGE_GAP));
    this.tweens.add({
      targets: hero,
      scaleY: heroScale * 1.025,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    const anchorX = width - CAST_RIGHT_OFFSET * castScale - EDGE_GAP;
    for (const member of CAST) {
      const mouse = this.add
        .image(
          anchorX + member.dx * CAST_FULL_WIDTH * castScale,
          groundY + 6,
          ART.mouse[member.kind],
        )
        .setOrigin(0.5, 0.92)
        .setDepth(DEPTH.cast);
      mouse.setScale((member.height * castScale) / mouse.height);
      this.tweens.add({
        targets: mouse,
        y: groundY - 10 * castScale,
        duration: 500 + member.height * 2,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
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
