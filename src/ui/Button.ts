import * as Phaser from 'phaser';
import { linear, paintTexture, roundRect } from '../art/canvas';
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

const DEFAULT_FONT_SIZE = 28;
const PRESS_SCALE = 0.93;
const HOVER_SCALE = 1.05;
const PRESS_DURATION_MS = 70;
const SHADOW = 8;
const SELECTED_TINT = 0xffe2a0;

/** Текстура кнопки под размер: красная глазурь, золотая кайма, блик и тень. */
function buttonTexture(scene: Phaser.Scene, width: number, height: number): string {
  const key = `ui-button-${Math.round(width)}x${Math.round(height)}`;
  paintTexture(scene, key, width, height + SHADOW, (ctx) => {
    const radius = height * 0.32;
    ctx.fillStyle = 'rgba(5, 8, 28, 0.45)';
    roundRect(ctx, 2, SHADOW, width - 4, height, radius);
    ctx.fill();
    ctx.fillStyle = linear(ctx, 0, 0, 0, height, [
      [0, '#f0574c'],
      [0.5, '#c8302c'],
      [1, '#7d1418'],
    ]);
    roundRect(ctx, 2, 2, width - 4, height - 4, radius);
    ctx.fill();
    ctx.strokeStyle = '#f5c95a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    roundRect(ctx, 10, 7, width - 20, height * 0.38, radius * 0.7);
    ctx.fill();
  });
  return key;
}

/** Кнопка с состояниями «наведена», «нажата» и «выбрана». Работает от тача, мыши и клавиатуры. */
export class Button {
  private readonly scene: Phaser.Scene;
  private readonly background: Phaser.GameObjects.Image;
  private readonly labelText: Phaser.GameObjects.Text;
  private readonly onPress: () => void;

  constructor(scene: Phaser.Scene, options: ButtonOptions) {
    const depth = options.depth ?? 0;
    this.scene = scene;
    this.onPress = options.onPress;
    this.background = scene.add
      .image(options.x, options.y, buttonTexture(scene, options.width, options.height))
      .setOrigin(0.5, options.height / 2 / (options.height + SHADOW))
      .setDepth(depth)
      .setInteractive({ useHandCursor: true });
    this.labelText = scene.add
      .text(options.x, options.y, options.label, {
        ...labelStyle({ fontSizePx: options.fontSizePx ?? DEFAULT_FONT_SIZE, isBold: true }),
        stroke: '#5a0c10',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(depth + 1);

    this.background.on(Phaser.Input.Events.POINTER_DOWN, this.handleDown);
    this.background.on(Phaser.Input.Events.POINTER_OVER, this.handleOver);
    this.background.on(Phaser.Input.Events.POINTER_OUT, this.handleOut);
  }

  /** Объекты кнопки — чтобы положить их в слой нужной камеры. */
  get objects(): readonly Phaser.GameObjects.GameObject[] {
    return [this.background, this.labelText];
  }

  setPosition(x: number, y: number): void {
    this.background.setPosition(x, y);
    this.labelText.setPosition(x, y);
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
    if (isSelected) this.background.setTint(SELECTED_TINT);
    else this.background.clearTint();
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
    this.scene.tweens.killTweensOf([this.background, this.labelText]);
    this.background.destroy();
    this.labelText.destroy();
  }

  private setHover(isHovered: boolean): void {
    const scale = isHovered ? HOVER_SCALE : 1;
    this.background.setScale(scale);
    this.labelText.setScale(scale);
  }

  private readonly handleDown = (): void => {
    this.press();
  };

  private readonly handleOver = (): void => {
    this.setHover(true);
  };

  private readonly handleOut = (): void => {
    this.setHover(false);
  };
}
