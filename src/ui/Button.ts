import * as Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { labelStyle } from './textStyle';

export interface ButtonOptions {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly label: string;
  readonly onPress: () => void;
  readonly fontSizePx?: number;
  readonly depth?: number;
}

const FILL = 0x1b2550;
const FILL_HOVER = 0x2a3a78;
const STROKE_WIDTH = 3;
const DEFAULT_FONT_SIZE = 28;
const PRESS_SCALE = 0.95;
const PRESS_DURATION_MS = 70;

/** Кнопка с состояниями «наведена», «нажата» и «выбрана». Работает от тача, мыши и клавиатуры. */
export class Button {
  private readonly scene: Phaser.Scene;
  private readonly background: Phaser.GameObjects.Rectangle;
  private readonly labelText: Phaser.GameObjects.Text;
  private readonly onPress: () => void;
  private isSelected = false;
  private isHovered = false;

  constructor(scene: Phaser.Scene, options: ButtonOptions) {
    const depth = options.depth ?? 0;
    this.scene = scene;
    this.onPress = options.onPress;
    this.background = scene.add
      .rectangle(options.x, options.y, options.width, options.height, FILL)
      .setStrokeStyle(STROKE_WIDTH, PALETTE.gold, 0.9)
      .setDepth(depth)
      .setInteractive({ useHandCursor: true });
    this.labelText = scene.add
      .text(
        options.x,
        options.y,
        options.label,
        labelStyle({ fontSizePx: options.fontSizePx ?? DEFAULT_FONT_SIZE, isBold: true }),
      )
      .setOrigin(0.5)
      .setDepth(depth + 1);

    this.background.on(Phaser.Input.Events.POINTER_DOWN, this.handleDown);
    this.background.on(Phaser.Input.Events.POINTER_OVER, this.handleOver);
    this.background.on(Phaser.Input.Events.POINTER_OUT, this.handleOut);
  }

  /** Нажатие с клавиатуры: то же действие и та же анимация, что и от указателя. */
  press(): void {
    if (!this.background.visible) return;
    const targets = [this.background, this.labelText];
    // Прошлая анимация могла не закончиться: без сброса быстрые нажатия оставляют кнопку сжатой.
    this.scene.tweens.killTweensOf(targets);
    for (const target of targets) target.setScale(1);
    this.scene.tweens.add({
      targets,
      scaleX: PRESS_SCALE,
      scaleY: PRESS_SCALE,
      duration: PRESS_DURATION_MS,
      yoyo: true,
    });
    this.onPress();
  }

  setSelected(isSelected: boolean): void {
    this.isSelected = isSelected;
    this.refresh();
  }

  setLabel(label: string): void {
    this.labelText.setText(label);
  }

  /** Скрытая кнопка не отрисовывается и не получает нажатий. */
  setVisible(isVisible: boolean): void {
    this.background.setVisible(isVisible);
    this.labelText.setVisible(isVisible);
  }

  destroy(): void {
    this.background.off(Phaser.Input.Events.POINTER_DOWN, this.handleDown);
    this.background.off(Phaser.Input.Events.POINTER_OVER, this.handleOver);
    this.background.off(Phaser.Input.Events.POINTER_OUT, this.handleOut);
    this.background.destroy();
    this.labelText.destroy();
  }

  private refresh(): void {
    const fill = this.isSelected ? PALETTE.red : this.isHovered ? FILL_HOVER : FILL;
    this.background.setFillStyle(fill);
    this.background.setStrokeStyle(
      STROKE_WIDTH,
      this.isSelected ? PALETTE.snow : PALETTE.gold,
      this.isSelected ? 1 : 0.9,
    );
  }

  private readonly handleDown = (): void => {
    this.press();
  };

  private readonly handleOver = (): void => {
    this.isHovered = true;
    this.refresh();
  };

  private readonly handleOut = (): void => {
    this.isHovered = false;
    this.refresh();
  };
}
