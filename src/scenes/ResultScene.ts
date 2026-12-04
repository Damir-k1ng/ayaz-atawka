import * as Phaser from 'phaser';
import { GAME_WIDTH, PALETTE } from '../config/gameConfig';
import { i18n } from '../core/I18n';
import { getBattleResult } from '../core/RunState';
import { nextScene, SCENES, type FlowEvent } from '../core/SceneFlow';
import { getTelegram } from '../core/services';
import { Button } from '../ui/Button';
import { labelStyle } from '../ui/textStyle';

const TEXT_WRAP_WIDTH = GAME_WIDTH - 96;
const AGAIN_KEYS: readonly string[] = ['Enter', 'NumpadEnter', 'Space', 'KeyR'];
const MENU_KEYS: readonly string[] = ['Escape', 'KeyM'];
const BREAKDOWN_START_Y = 620;
const BREAKDOWN_LINE_HEIGHT = 50;
const BUTTON_Y = 980;
const BUTTON_WIDTH = 280;
const BUTTON_HEIGHT = 112;
const BUTTON_OFFSET_X = 160;

/** Экран результата: победа или поражение, очки по частям, «Заново» и «В меню». */
export class ResultScene extends Phaser.Scene {
  private buttons: Button[] = [];
  private isLeaving = false;

  constructor() {
    super({ key: SCENES.result });
  }

  create(): void {
    this.isLeaving = false;
    const result = getBattleResult();
    // Сцену открыли без сыгранного боя: показывать нечего, возвращаемся в меню.
    if (result === null) {
      this.leave('toMenu');
      return;
    }

    const centerX = GAME_WIDTH / 2;
    const isVictory = result.outcome === 'won';
    this.add
      .text(
        centerX,
        330,
        i18n.t(isVictory ? 'result.won' : 'result.lost'),
        labelStyle({
          fontSizePx: 58,
          isBold: true,
          color: isVictory ? PALETTE.gold : PALETTE.red,
          wrapWidth: TEXT_WRAP_WIDTH,
        }),
      )
      .setOrigin(0.5);
    this.add
      .text(
        centerX,
        490,
        i18n.t('result.score', { score: result.score.total }),
        labelStyle({ fontSizePx: 64, isBold: true }),
      )
      .setOrigin(0.5);

    const lines = [
      i18n.t('result.kills', { points: result.score.kills }),
      i18n.t('result.snow', { points: result.score.snow }),
      i18n.t('result.lives', { points: result.score.lives }),
      i18n.t('result.speed', { points: result.score.speed }),
    ];
    lines.forEach((line, index) => {
      this.add
        .text(
          centerX,
          BREAKDOWN_START_Y + index * BREAKDOWN_LINE_HEIGHT,
          line,
          labelStyle({ fontSizePx: 30 }),
        )
        .setOrigin(0.5);
    });

    this.buttons = [
      new Button(this, {
        x: centerX - BUTTON_OFFSET_X,
        y: BUTTON_Y,
        width: BUTTON_WIDTH,
        height: BUTTON_HEIGHT,
        label: i18n.t('result.again'),
        fontSizePx: 36,
        onPress: () => {
          this.leave('again');
        },
      }),
      new Button(this, {
        x: centerX + BUTTON_OFFSET_X,
        y: BUTTON_Y,
        width: BUTTON_WIDTH,
        height: BUTTON_HEIGHT,
        label: i18n.t('result.menu'),
        fontSizePx: 36,
        onPress: () => {
          this.leave('toMenu');
        },
      }),
    ];

    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);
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
    // Клавишу могли держать ещё в бою: её автоповтор не должен мгновенно перезапустить игру.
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
