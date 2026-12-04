import type { CellRef } from '../sim/types';
import { GAME_HEIGHT, GAME_WIDTH } from './gameConfig';

/** Данные карты для ядра боя: размеры, жизни ёлки, стартовый снег, статические факелы. */
export interface BoardConfig {
  /** Число дорожек. */
  readonly cols: number;
  readonly rows: number;
  readonly treeLives: number;
  /** Слой снега на каждой клетке в начале боя. */
  readonly initialDepth: number;
  /** Сколько дополнительных слоёв разбросать по случайным клеткам в начале боя. */
  readonly initialExtraLayers: number;
  /** Неподвижные источники тепла: постройки рядом с ними тают быстрее. */
  readonly torches: readonly CellRef[];
}

export const BOARD: BoardConfig = {
  cols: 5,
  rows: 8,
  treeLives: 5,
  initialDepth: 0,
  initialExtraLayers: 12,
  torches: [],
};

/** Раскладка поля на экране 720×1280, в пикселях логического разрешения. */
export interface BoardLayout {
  readonly cellSize: number;
  readonly originX: number;
  readonly originY: number;
  readonly hudHeight: number;
  readonly treeStripHeight: number;
  readonly toolbarHeight: number;
}

const CELL_SIZE = 120;
const HUD_HEIGHT = 130;
const TREE_STRIP_HEIGHT = 50;
const GRID_WIDTH = BOARD.cols * CELL_SIZE;
const GRID_HEIGHT = BOARD.rows * CELL_SIZE;

export const BOARD_LAYOUT: BoardLayout = {
  cellSize: CELL_SIZE,
  originX: (GAME_WIDTH - GRID_WIDTH) / 2,
  originY: HUD_HEIGHT,
  hudHeight: HUD_HEIGHT,
  treeStripHeight: TREE_STRIP_HEIGHT,
  toolbarHeight: GAME_HEIGHT - HUD_HEIGHT - GRID_HEIGHT - TREE_STRIP_HEIGHT,
};
