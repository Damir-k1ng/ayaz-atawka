import { describe, expect, it } from 'vitest';
import { ru } from '../locales/ru';
import type { RejectReason } from '../sim/types';
import {
  commandForTap,
  keyToAction,
  rejectMessageKey,
  TOOL_NAME_KEY,
  TOOLS,
  type Tool,
} from './tools';

const CELL = { col: 3, row: 5 };

const ALL_REASONS: readonly RejectReason[] = [
  'game_over',
  'out_of_bounds',
  'cell_occupied',
  'no_building',
  'no_snow_on_cell',
  'not_enough_snow',
  'already_full',
  'not_repairable',
  'not_buildable',
  'wave_in_progress',
];

describe('commandForTap', () => {
  it('shovels an empty cell with the shovel', () => {
    expect(commandForTap('shovel', CELL, false)).toEqual({ type: 'shovel', col: 3, row: 5 });
  });

  it('builds on an empty cell with a building tool', () => {
    expect(commandForTap('snowman', CELL, false)).toEqual({
      type: 'build',
      kind: 'snowman',
      col: 3,
      row: 5,
    });
    expect(commandForTap('wall', CELL, false)).toEqual({
      type: 'build',
      kind: 'wall',
      col: 3,
      row: 5,
    });
  });

  it.each(TOOLS)('repairs a building whatever the tool is (%s)', (tool: Tool) => {
    expect(commandForTap(tool, CELL, true)).toEqual({ type: 'repair', col: 3, row: 5 });
  });
});

describe('rejectMessageKey', () => {
  it('stays silent for taps that are not player mistakes', () => {
    expect(rejectMessageKey('out_of_bounds')).toBeNull();
    expect(rejectMessageKey('game_over')).toBeNull();
  });

  it('explains why a command was rejected', () => {
    expect(rejectMessageKey('not_enough_snow')).toBe('reject.notEnoughSnow');
    expect(rejectMessageKey('cell_occupied')).toBe('reject.cellOccupied');
    expect(rejectMessageKey('no_snow_on_cell')).toBe('reject.noSnowOnCell');
  });

  it.each(ALL_REASONS)('maps "%s" to an existing locale key or to silence', (reason) => {
    const key = rejectMessageKey(reason);

    if (key !== null) expect(Object.keys(ru)).toContain(key);
  });
});

describe('tool names', () => {
  it.each(TOOLS)('has a locale key for "%s"', (tool: Tool) => {
    expect(Object.keys(ru)).toContain(TOOL_NAME_KEY[tool]);
  });
});

describe('keyToAction', () => {
  it('moves the cursor with arrows and WASD', () => {
    expect(keyToAction('ArrowLeft')).toEqual({ type: 'move', deltaCol: -1, deltaRow: 0 });
    expect(keyToAction('KeyD')).toEqual({ type: 'move', deltaCol: 1, deltaRow: 0 });
    expect(keyToAction('KeyW')).toEqual({ type: 'move', deltaCol: 0, deltaRow: -1 });
    expect(keyToAction('ArrowDown')).toEqual({ type: 'move', deltaCol: 0, deltaRow: 1 });
  });

  it('selects tools with digits', () => {
    expect(keyToAction('Digit1')).toEqual({ type: 'tool', tool: 'shovel' });
    expect(keyToAction('Digit2')).toEqual({ type: 'tool', tool: 'snowman' });
    expect(keyToAction('Digit3')).toEqual({ type: 'tool', tool: 'wall' });
  });

  it('acts with Space and Enter and sends the wave with N', () => {
    expect(keyToAction('Space')).toEqual({ type: 'act' });
    expect(keyToAction('Enter')).toEqual({ type: 'act' });
    expect(keyToAction('KeyN')).toEqual({ type: 'nextWave' });
  });

  it('ignores other keys and inherited property names', () => {
    expect(keyToAction('KeyZ')).toBeNull();
    expect(keyToAction('')).toBeNull();
    expect(keyToAction('constructor')).toBeNull();
  });
});
