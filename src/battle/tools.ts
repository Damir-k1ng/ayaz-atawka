import type { LocaleKey } from '../locales/ru';
import type { BattleCommand, CellRef, RejectReason } from '../sim/types';

/** Инструмент в нижней панели. Лопата сгребает снег, остальные строят. */
export type Tool = 'shovel' | 'snowman' | 'wall';

export const TOOLS: readonly Tool[] = ['shovel', 'snowman', 'wall'];

export const TOOL_NAME_KEY: Readonly<Record<Tool, LocaleKey>> = {
  shovel: 'tool.shovel',
  snowman: 'tool.snowman',
  wall: 'tool.wall',
};

/**
 * Команда для тапа по клетке. Тап по постройке всегда чинит её, каким бы ни был инструмент:
 * так игроку не нужен отдельный инструмент «починка».
 */
export function commandForTap(tool: Tool, cell: CellRef, hasBuilding: boolean): BattleCommand {
  if (hasBuilding) return { type: 'repair', col: cell.col, row: cell.row };
  if (tool === 'shovel') return { type: 'shovel', col: cell.col, row: cell.row };
  return { type: 'build', kind: tool, col: cell.col, row: cell.row };
}

/** Ключ сообщения для отклонённой команды. null значит, что сообщать игроку нечего. */
export function rejectMessageKey(reason: RejectReason): LocaleKey | null {
  switch (reason) {
    case 'not_enough_snow':
      return 'reject.notEnoughSnow';
    case 'cell_occupied':
      return 'reject.cellOccupied';
    case 'no_snow_on_cell':
      return 'reject.noSnowOnCell';
    case 'already_full':
      return 'reject.alreadyFull';
    case 'not_repairable':
      return 'reject.notRepairable';
    case 'wave_in_progress':
      return 'reject.waveInProgress';
    case 'not_buildable':
    case 'no_building':
      return 'reject.generic';
    // Тап мимо поля и тап после конца боя — не ошибки игрока, молчим.
    case 'out_of_bounds':
    case 'game_over':
      return null;
  }
}

export type KeyAction =
  | { readonly type: 'move'; readonly deltaCol: number; readonly deltaRow: number }
  | { readonly type: 'tool'; readonly tool: Tool }
  | { readonly type: 'act' }
  | { readonly type: 'nextWave' };

const KEY_ACTIONS: Readonly<Record<string, KeyAction>> = {
  ArrowLeft: { type: 'move', deltaCol: -1, deltaRow: 0 },
  KeyA: { type: 'move', deltaCol: -1, deltaRow: 0 },
  ArrowRight: { type: 'move', deltaCol: 1, deltaRow: 0 },
  KeyD: { type: 'move', deltaCol: 1, deltaRow: 0 },
  ArrowUp: { type: 'move', deltaCol: 0, deltaRow: -1 },
  KeyW: { type: 'move', deltaCol: 0, deltaRow: -1 },
  ArrowDown: { type: 'move', deltaCol: 0, deltaRow: 1 },
  KeyS: { type: 'move', deltaCol: 0, deltaRow: 1 },
  Digit1: { type: 'tool', tool: 'shovel' },
  Digit2: { type: 'tool', tool: 'snowman' },
  Digit3: { type: 'tool', tool: 'wall' },
  Space: { type: 'act' },
  Enter: { type: 'act' },
  NumpadEnter: { type: 'act' },
  KeyN: { type: 'nextWave' },
};

/** Действие для физической клавиши (KeyboardEvent.code), не зависит от раскладки. */
export function keyToAction(code: string): KeyAction | null {
  return Object.hasOwn(KEY_ACTIONS, code) ? (KEY_ACTIONS[code] ?? null) : null;
}
