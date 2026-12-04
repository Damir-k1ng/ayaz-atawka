import type * as Phaser from 'phaser';
import { ART } from '../art/assetManifest';
import { PALETTE } from '../config/gameConfig';
import { formatPoints } from '../core/formatPoints';
import { i18n } from '../core/I18n';
import type { MouseDef } from '../sling/level';
import { Button } from '../ui/Button';
import { labelStyle } from '../ui/textStyle';

export interface HudCallbacks {
  readonly onRestart: () => void;
  readonly onMenu: () => void;
}

const MARGIN = 28;
const BUTTON_SIZE = 76;
const ICON_SIZE = 54;
const SCORE_TICK_MS = 380;

/**
 * Интерфейс поверх уровня (своя камера без зума): очки, мыши, кнопки,
 * подсказка для новичка и крупные баннеры. Раскладывается заново при смене размера экрана.
 */
export class LevelHud {
  private readonly scene: Phaser.Scene;
  private readonly layer: Phaser.GameObjects.Layer;
  private readonly restartButton: Button;
  private readonly menuButton: Button;
  private readonly scoreLabel: Phaser.GameObjects.Text;
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly mouseIcons: Map<string, Phaser.GameObjects.Image>;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly banner: Phaser.GameObjects.Text;
  private readonly vignette: Phaser.GameObjects.Image;
  private shownScore = 0;
  private width = 0;
  private height = 0;

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Layer,
    mice: readonly MouseDef[],
    callbacks: HudCallbacks,
  ) {
    this.scene = scene;
    this.layer = layer;
    // Виньетка затемняет края кадра и собирает взгляд в центре; лежит под всем интерфейсом.
    this.vignette = scene.add.image(0, 0, ART.fx.vignette).setOrigin(0).setDepth(0);
    layer.add(this.vignette);
    this.restartButton = new Button(scene, {
      x: 0,
      y: 0,
      width: BUTTON_SIZE,
      height: BUTTON_SIZE,
      label: '↻',
      fontSizePx: 44,
      depth: 100,
      onPress: callbacks.onRestart,
    });
    this.menuButton = new Button(scene, {
      x: 0,
      y: 0,
      width: BUTTON_SIZE,
      height: BUTTON_SIZE,
      label: '☰',
      fontSizePx: 40,
      depth: 100,
      onPress: callbacks.onMenu,
    });
    layer.add([...this.restartButton.objects, ...this.menuButton.objects]);

    this.scoreLabel = this.text(i18n.t('hud.score'), 24, PALETTE.gold).setOrigin(1, 0);
    this.scoreText = this.text('0', 52, PALETTE.snow, true).setOrigin(1, 0);
    this.mouseIcons = new Map(
      mice.map((mouse) => {
        const icon = scene.add.image(0, 0, ART.mouse[mouse.kind]).setDepth(100);
        icon.setScale(ICON_SIZE / icon.height);
        layer.add(icon);
        return [mouse.id, icon];
      }),
    );
    this.hint = this.text(i18n.t('hud.hint'), 34, PALETTE.snow, true).setOrigin(0.5);
    this.banner = this.text('', 76, PALETTE.gold, true).setOrigin(0.5).setAlpha(0);
    scene.tweens.add({
      targets: this.hint,
      alpha: { from: 1, to: 0.45 },
      duration: 900,
      yoyo: true,
      repeat: -1,
    });
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.vignette.setDisplaySize(width, height);
    const top = MARGIN + BUTTON_SIZE / 2;
    this.restartButton.setPosition(MARGIN + BUTTON_SIZE / 2, top);
    this.menuButton.setPosition(MARGIN * 1.5 + BUTTON_SIZE * 1.5, top);
    this.scoreLabel.setPosition(width - MARGIN, MARGIN);
    this.scoreText.setPosition(width - MARGIN, MARGIN + 26);
    let index = 0;
    for (const icon of this.mouseIcons.values()) {
      icon.setPosition(
        width / 2 + (index - (this.mouseIcons.size - 1) / 2) * (ICON_SIZE + 12),
        top,
      );
      index += 1;
    }
    this.hint.setPosition(width / 2, MARGIN + BUTTON_SIZE + 50);
    this.banner.setPosition(width / 2, height * 0.32);
  }

  /** Очки «набегают» к новому значению. */
  setScore(score: number): void {
    if (score === this.shownScore) return;
    const counter = { value: this.shownScore };
    this.shownScore = score;
    this.scene.tweens.add({
      targets: counter,
      value: score,
      duration: SCORE_TICK_MS,
      onUpdate: () => {
        this.scoreText.setText(formatPoints(counter.value));
      },
    });
    this.scene.tweens.add({ targets: this.scoreText, scale: { from: 1.18, to: 1 }, duration: 220 });
  }

  markMouseDefeated(id: string): void {
    const icon = this.mouseIcons.get(id);
    if (icon === undefined) return;
    icon.setTint(0x3a4060).setAlpha(0.55);
    this.scene.tweens.add({
      targets: icon,
      scale: { from: icon.scale * 1.5, to: icon.scale },
      duration: 300,
      ease: 'Back.easeOut',
    });
  }

  hideHint(): void {
    if (!this.hint.visible) return;
    this.scene.tweens.killTweensOf(this.hint);
    this.hint.setVisible(false);
  }

  /** Крупная надпись по центру: название уровня, победа, поражение. */
  showBanner(text: string, color: number, holdMs: number): void {
    this.banner.setText(text).setColor(`#${color.toString(16).padStart(6, '0')}`);
    this.scene.tweens.killTweensOf(this.banner);
    this.banner.setAlpha(0).setScale(0.6);
    this.scene.tweens.add({
      targets: this.banner,
      alpha: 1,
      scale: 1,
      duration: 360,
      ease: 'Back.easeOut',
    });
    this.scene.tweens.add({ targets: this.banner, alpha: 0, delay: holdMs, duration: 400 });
  }

  get size(): { readonly width: number; readonly height: number } {
    return { width: this.width, height: this.height };
  }

  destroy(): void {
    this.restartButton.destroy();
    this.menuButton.destroy();
  }

  private text(
    content: string,
    size: number,
    color: number,
    isBold = false,
  ): Phaser.GameObjects.Text {
    const text = this.scene.add
      .text(0, 0, content, {
        ...labelStyle({ fontSizePx: size, color, isBold }),
        stroke: '#0b1026',
        strokeThickness: Math.round(size / 6),
      })
      .setDepth(100);
    this.layer.add(text);
    return text;
  }
}
