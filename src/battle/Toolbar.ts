import type * as Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { BOARD_LAYOUT } from '../config/board';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE } from '../config/gameConfig';
import { i18n } from '../core/I18n';
import { Button } from '../ui/Button';
import { DEPTH } from './layout';
import { TOOL_NAME_KEY, TOOLS, type Tool } from './tools';

export interface ToolbarCallbacks {
  readonly onToolSelected: (tool: Tool) => void;
  readonly onNextWave: () => void;
}

const BUTTON_HEIGHT = 100;
const TOOL_BUTTON_WIDTH = 150;
const TOOL_BUTTON_GAP = 15;
const NEXT_WAVE_WIDTH = 180;
const SIDE_PADDING = 20;
const FONT_SIZE = 24;

function toolLabel(tool: Tool): string {
  const name = i18n.t(TOOL_NAME_KEY[tool]);
  // Лопата бесплатна, у построек под названием показана цена в снеге.
  return tool === 'shovel' ? name : `${name}\n${BALANCE.buildings[tool].cost}`;
}

/** Нижняя панель: выбор инструмента и кнопка «пустить волну» в паузе между волнами. */
export class Toolbar {
  private readonly toolButtons = new Map<Tool, Button>();
  private readonly nextWaveButton: Button;

  constructor(scene: Phaser.Scene, callbacks: ToolbarCallbacks) {
    const height = BOARD_LAYOUT.toolbarHeight;
    const top = GAME_HEIGHT - height;
    const centerY = top + height / 2;
    scene.add.rectangle(0, top, GAME_WIDTH, height, PALETTE.night).setOrigin(0).setDepth(DEPTH.hud);

    TOOLS.forEach((tool, index) => {
      const x =
        SIDE_PADDING + TOOL_BUTTON_WIDTH / 2 + index * (TOOL_BUTTON_WIDTH + TOOL_BUTTON_GAP);
      this.toolButtons.set(
        tool,
        new Button(scene, {
          x,
          y: centerY,
          width: TOOL_BUTTON_WIDTH,
          height: BUTTON_HEIGHT,
          label: toolLabel(tool),
          fontSizePx: FONT_SIZE,
          depth: DEPTH.hud + 1,
          onPress: () => {
            callbacks.onToolSelected(tool);
          },
        }),
      );
    });

    this.nextWaveButton = new Button(scene, {
      x: GAME_WIDTH - SIDE_PADDING - NEXT_WAVE_WIDTH / 2,
      y: centerY,
      width: NEXT_WAVE_WIDTH,
      height: BUTTON_HEIGHT,
      label: i18n.t('battle.nextWave'),
      fontSizePx: FONT_SIZE,
      depth: DEPTH.hud + 1,
      onPress: callbacks.onNextWave,
    });
  }

  setSelected(selected: Tool): void {
    for (const [tool, button] of this.toolButtons) button.setSelected(tool === selected);
  }

  setNextWaveVisible(isVisible: boolean): void {
    this.nextWaveButton.setVisible(isVisible);
  }

  destroy(): void {
    for (const button of this.toolButtons.values()) button.destroy();
    this.toolButtons.clear();
    this.nextWaveButton.destroy();
  }
}
