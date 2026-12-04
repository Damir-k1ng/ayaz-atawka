import type * as Phaser from 'phaser';
import { BOARD_LAYOUT } from '../config/board';
import { GAME_WIDTH, PALETTE } from '../config/gameConfig';
import { i18n } from '../core/I18n';
import type { WavePhase } from '../sim/types';
import { labelStyle } from '../ui/textStyle';
import { DEPTH } from './layout';

/** Что HUD показывает из состояния боя. BattleSim этому интерфейсу соответствует. */
export interface HudSource {
  readonly snow: number;
  readonly lives: number;
  readonly waveNumber: number;
  readonly waveCount: number;
  readonly wavePhase: WavePhase;
  readonly intermissionLeftSec: number;
}

const SIDE_PADDING = 24;
const TOP_ROW_Y = 22;
const STATUS_ROW_Y = 88;
const MAIN_FONT_SIZE = 34;
const STATUS_FONT_SIZE = 26;
const TOAST_FONT_SIZE = 30;
const TOAST_OFFSET_Y = 44;
const TOAST_HOLD_MS = 900;
const TOAST_FADE_MS = 400;
const TOAST_BACKGROUND = '#0b1026cc';

/** Верхняя панель: снег, жизни ёлки, номер волны, отсчёт до волны и короткие сообщения. */
export class Hud {
  private readonly scene: Phaser.Scene;
  private readonly snowText: Phaser.GameObjects.Text;
  private readonly livesText: Phaser.GameObjects.Text;
  private readonly waveText: Phaser.GameObjects.Text;
  private readonly statusText: Phaser.GameObjects.Text;
  private readonly toastText: Phaser.GameObjects.Text;
  private toastTween: Phaser.Tweens.Tween | null = null;

  // Последние показанные значения: строки пересобираются только при изменении.
  private shownSnow = Number.NaN;
  private shownLives = Number.NaN;
  private shownWave = Number.NaN;
  private shownSeconds = Number.NaN;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.add
      .rectangle(0, 0, GAME_WIDTH, BOARD_LAYOUT.hudHeight, PALETTE.night)
      .setOrigin(0)
      .setDepth(DEPTH.hud);

    const mainStyle = labelStyle({ fontSizePx: MAIN_FONT_SIZE, isBold: true });
    this.snowText = scene.add
      .text(SIDE_PADDING, TOP_ROW_Y, '', mainStyle)
      .setOrigin(0, 0)
      .setDepth(DEPTH.hud + 1);
    this.livesText = scene.add
      .text(GAME_WIDTH / 2, TOP_ROW_Y, '', mainStyle)
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud + 1);
    this.waveText = scene.add
      .text(GAME_WIDTH - SIDE_PADDING, TOP_ROW_Y, '', mainStyle)
      .setOrigin(1, 0)
      .setDepth(DEPTH.hud + 1);
    this.statusText = scene.add
      .text(
        GAME_WIDTH / 2,
        STATUS_ROW_Y,
        '',
        labelStyle({ fontSizePx: STATUS_FONT_SIZE, color: PALETTE.gold }),
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 1);
    this.toastText = scene.add
      .text(GAME_WIDTH / 2, BOARD_LAYOUT.originY + TOAST_OFFSET_Y, '', {
        ...labelStyle({ fontSizePx: TOAST_FONT_SIZE, isBold: true }),
        backgroundColor: TOAST_BACKGROUND,
        padding: { x: 18, y: 10 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.toast)
      .setAlpha(0);
  }

  update(source: HudSource): void {
    if (source.snow !== this.shownSnow) {
      this.shownSnow = source.snow;
      this.snowText.setText(i18n.t('hud.snow', { amount: source.snow }));
    }
    if (source.lives !== this.shownLives) {
      this.shownLives = source.lives;
      this.livesText.setText(i18n.t('hud.lives', { lives: source.lives }));
    }
    if (source.waveNumber !== this.shownWave) {
      this.shownWave = source.waveNumber;
      this.waveText.setText(
        i18n.t('hud.wave', { current: source.waveNumber, total: source.waveCount }),
      );
    }
    const seconds = source.wavePhase === 'intermission' ? Math.ceil(source.intermissionLeftSec) : 0;
    if (seconds !== this.shownSeconds) {
      this.shownSeconds = seconds;
      this.statusText.setText(seconds > 0 ? i18n.t('hud.nextWaveIn', { seconds }) : '');
    }
  }

  /** Короткое сообщение поверх поля, например причина, почему команда не прошла. */
  showToast(message: string): void {
    this.toastTween?.stop();
    this.toastText.setText(message).setAlpha(1);
    this.toastTween = this.scene.tweens.add({
      targets: this.toastText,
      alpha: 0,
      delay: TOAST_HOLD_MS,
      duration: TOAST_FADE_MS,
    });
  }
}
