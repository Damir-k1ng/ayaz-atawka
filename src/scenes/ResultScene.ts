import * as Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { ART } from '../art/assetManifest';
import { PALETTE } from '../config/gameConfig';
import { formatPoints } from '../core/formatPoints';
import { i18n } from '../core/I18n';
import { getLevelResult } from '../core/RunState';
import { nextScene, SCENES, type FlowEvent } from '../core/SceneFlow';
import { getTelegram } from '../core/services';
import { uiScaleFor } from '../sling/camera';
import { Button } from '../ui/Button';
import { addPanel, buildScreenBackdrop } from '../ui/ScreenBackdrop';
import { relayoutOnResize } from '../ui/relayoutOnResize';
import { labelStyle } from '../ui/textStyle';

const AGAIN_KEYS: readonly string[] = ['Enter', 'NumpadEnter', 'Space', 'KeyR'];
const MENU_KEYS: readonly string[] = ['Escape', 'KeyM'];
const MAX_STARS = 3;
const STAR_SIZE = 120;
const STAR_GAP = 18;
const STAR_DELAY_MS = 380;
const PANEL_WIDTH = 720;
const LINE_HEIGHT = 40;
/** Вся плашка итогов вместе с кнопками: должна помещаться в экран высотой 720. */
const PANEL_HEIGHT = 640;
const MIN_TOP = 16;
const DEPTH_UI = 70;
const BUTTON = { width: 300, height: 104, gap: 24 } as const;

/** Итог уровня: звёзды, очки по частям, «Заново» и «В меню». */
export class ResultScene extends Phaser.Scene {
  private buttons: Button[] = [];
  private isLeaving = false;

  constructor() {
    super({ key: SCENES.result });
  }

  create(): void {
    this.isLeaving = false;
    const result = getLevelResult();
    // Сцену открыли без сыгранного уровня: показывать нечего, возвращаемся в меню.
    if (result === null) {
      this.leave('toMenu');
      return;
    }

    const uiScale = uiScaleFor(this.scale.width, this.scale.height);
    // Раскладка в «виртуальных» пикселях: в портрете камера увеличивает всё разом, без растяжения.
    const width = this.scale.width / uiScale;
    const height = this.scale.height / uiScale;
    this.cameras.main.setZoom(uiScale).centerOn(width / 2, height / 2);
    const centerX = width / 2;
    buildScreenBackdrop(this, width, height);
    const panelWidth = Math.min(PANEL_WIDTH, width - 48);
    const top = Math.max(MIN_TOP, (height - PANEL_HEIGHT) / 2);
    addPanel(this, centerX, top + PANEL_HEIGHT / 2, panelWidth, PANEL_HEIGHT);

    const isVictory = result.outcome === 'won';
    this.add
      .text(centerX, top + 50, i18n.t(isVictory ? 'result.won' : 'result.lost'), {
        ...labelStyle({
          fontSizePx: 58,
          isBold: true,
          color: isVictory ? PALETTE.gold : PALETTE.snow,
        }),
        stroke: '#0b1026',
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH_UI);

    this.showStars(centerX, top + 160, result.stars);

    this.add
      .text(
        centerX,
        top + 262,
        i18n.t('result.score', { score: formatPoints(result.score.total) }),
        {
          ...labelStyle({ fontSizePx: 56, isBold: true }),
          stroke: '#0b1026',
          strokeThickness: 8,
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH_UI);

    const lines = [
      i18n.t('result.miceCount', { defeated: result.miceDefeated, total: result.miceTotal }),
      i18n.t('result.mice', { points: formatPoints(result.score.mice) }),
      i18n.t('result.blocks', { points: formatPoints(result.score.blocks) }),
      i18n.t('result.snowballs', { points: formatPoints(result.score.snowballs) }),
    ];
    lines.forEach((line, index) => {
      this.add
        .text(
          centerX,
          top + 322 + index * LINE_HEIGHT,
          line,
          labelStyle({ fontSizePx: 28, color: index === 0 ? PALETTE.gold : PALETTE.snow }),
        )
        .setOrigin(0.5)
        .setDepth(DEPTH_UI);
    });

    const buttonY = top + PANEL_HEIGHT - BUTTON.height / 2 - 26;
    // На узком экране кнопки сужаются, чтобы обе поместились в плашку.
    const buttonWidth = Math.min(BUTTON.width, (panelWidth - BUTTON.gap * 3) / 2);
    const offsetX = (buttonWidth + BUTTON.gap) / 2;
    this.buttons = [
      this.makeButton(centerX - offsetX, buttonY, buttonWidth, i18n.t('result.again'), 'again'),
      this.makeButton(centerX + offsetX, buttonY, buttonWidth, i18n.t('result.menu'), 'toMenu'),
    ];

    relayoutOnResize(this, () => this.isLeaving);
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);
  }

  /** Звёзды загораются по одной, с отскоком и звоном. */
  private showStars(centerX: number, y: number, stars: number): void {
    const sfx = new Sfx(this);
    for (let index = 0; index < MAX_STARS; index += 1) {
      const x = centerX + (index - 1) * (STAR_SIZE + STAR_GAP);
      const lift = index === 1 ? -16 : 0;
      this.add
        .image(x, y + lift, ART.ui.starEmpty)
        .setDisplaySize(STAR_SIZE, STAR_SIZE)
        .setDepth(DEPTH_UI);
      if (index >= stars) continue;
      const star = this.add
        .image(x, y + lift, ART.ui.starFull)
        .setDisplaySize(STAR_SIZE, STAR_SIZE)
        .setDepth(DEPTH_UI + 1);
      const fullScale = star.scale;
      star.setScale(0).setAngle(-40);
      this.tweens.add({
        targets: star,
        scale: fullScale,
        angle: 0,
        delay: 300 + index * STAR_DELAY_MS,
        duration: 420,
        ease: 'Back.easeOut',
        onStart: () => {
          sfx.play('win', 0.4);
          getTelegram().haptic('light');
        },
      });
    }
  }

  private makeButton(x: number, y: number, width: number, label: string, event: FlowEvent): Button {
    return new Button(this, {
      x,
      y,
      width,
      height: BUTTON.height,
      label,
      fontSizePx: 36,
      depth: DEPTH_UI,
      onPress: () => {
        this.leave(event);
      },
    });
  }

  private leave(event: FlowEvent): void {
    if (this.isLeaving) return;
    const next = nextScene(SCENES.result, event);
    if (next === null) return;
    this.isLeaving = true;
    getTelegram().haptic('light');
    this.scene.start(next);
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    // Клавишу могли держать ещё на уровне: её автоповтор не должен мгновенно перезапустить игру.
    if (event.repeat) return;
    if (AGAIN_KEYS.includes(event.code)) {
      event.preventDefault();
      this.buttons[0]?.press();
    } else if (MENU_KEYS.includes(event.code)) {
      event.preventDefault();
      this.buttons[1]?.press();
    }
  };

  private readonly handleShutdown = (): void => {
    this.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown);
    for (const button of this.buttons) button.destroy();
    this.buttons = [];
  };
}
