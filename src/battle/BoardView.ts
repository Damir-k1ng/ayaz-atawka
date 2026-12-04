import type * as Phaser from 'phaser';
import { BOARD_LAYOUT } from '../config/board';
import { PALETTE } from '../config/gameConfig';
import type { CellRef } from '../sim/types';
import { cellCenter, DEPTH, type GridMetrics } from './layout';

/** Что поле показывает из состояния боя. BattleSim этому интерфейсу соответствует. */
export interface BoardSource {
  readonly lives: number;
  depthAt(col: number, row: number): number;
}

const LANE_COLOR = 0x121a3d;
const LANE_ALT_COLOR = 0x172150;
const GRID_LINE_COLOR = 0x2c3a78;
const SNOW_ALPHA_PER_LAYER = 0.27;
const SNOW_INSET = 7;
const CURSOR_INSET = 4;
const LIFE_DOT_RADIUS = 13;
const LIFE_DOT_GAP = 44;
const LOST_LIFE_ALPHA = 0.18;

/** Поле боя: дорожки, слои снега на клетках, полоса ёлки с жизнями и курсор клетки. */
export class BoardView {
  private readonly grid: GridMetrics;
  private readonly snowCells: Phaser.GameObjects.Rectangle[] = [];
  private readonly lifeDots: Phaser.GameObjects.Arc[] = [];
  private readonly cursor: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, grid: GridMetrics, treeLives: number) {
    this.grid = grid;
    const { cols, rows, cellSize, originX, originY } = grid;
    const fieldHeight = rows * cellSize;

    for (let lane = 0; lane < cols; lane += 1) {
      scene.add
        .rectangle(
          originX + lane * cellSize,
          originY,
          cellSize,
          fieldHeight,
          lane % 2 === 0 ? LANE_COLOR : LANE_ALT_COLOR,
        )
        .setOrigin(0)
        .setDepth(DEPTH.field);
    }

    const lines = scene.add.graphics().setDepth(DEPTH.field);
    lines.lineStyle(2, GRID_LINE_COLOR, 0.8);
    for (let row = 0; row <= rows; row += 1) {
      const y = originY + row * cellSize;
      lines.lineBetween(originX, y, originX + cols * cellSize, y);
    }

    // Слои снега: по одному прямоугольнику на клетку, меняется только прозрачность.
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        this.snowCells.push(
          scene.add
            .rectangle(
              originX + col * cellSize + SNOW_INSET,
              originY + row * cellSize + SNOW_INSET,
              cellSize - SNOW_INSET * 2,
              cellSize - SNOW_INSET * 2,
              PALETTE.snow,
            )
            .setOrigin(0)
            .setAlpha(0)
            .setDepth(DEPTH.snow),
        );
      }
    }

    const stripY = originY + fieldHeight;
    scene.add
      .rectangle(originX, stripY, cols * cellSize, BOARD_LAYOUT.treeStripHeight, PALETTE.pine)
      .setOrigin(0)
      .setDepth(DEPTH.field);
    const dotsStartX = originX + (cols * cellSize - (treeLives - 1) * LIFE_DOT_GAP) / 2;
    for (let life = 0; life < treeLives; life += 1) {
      this.lifeDots.push(
        scene.add
          .circle(
            dotsStartX + life * LIFE_DOT_GAP,
            stripY + BOARD_LAYOUT.treeStripHeight / 2,
            LIFE_DOT_RADIUS,
            PALETTE.gold,
          )
          .setDepth(DEPTH.field + 1),
      );
    }

    this.cursor = scene.add
      .rectangle(0, 0, cellSize - CURSOR_INSET * 2, cellSize - CURSOR_INSET * 2, PALETTE.gold, 0.1)
      .setStrokeStyle(4, PALETTE.gold, 1)
      .setDepth(DEPTH.cursor)
      .setVisible(false);
  }

  update(source: BoardSource): void {
    const { cols, rows } = this.grid;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        this.snowCells[row * cols + col]?.setAlpha(source.depthAt(col, row) * SNOW_ALPHA_PER_LAYER);
      }
    }
    this.lifeDots.forEach((dot, index) => {
      dot.setAlpha(index < source.lives ? 1 : LOST_LIFE_ALPHA);
    });
  }

  setCursor(cell: CellRef | null): void {
    if (cell === null) {
      this.cursor.setVisible(false);
      return;
    }
    const center = cellCenter(this.grid, cell.col, cell.row);
    this.cursor.setPosition(center.x, center.y).setVisible(true);
  }
}
