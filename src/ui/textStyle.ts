import type * as Phaser from 'phaser';
import { FONT_FAMILY, PALETTE, toCssColor } from '../config/gameConfig';

export interface LabelOptions {
  readonly fontSizePx: number;
  readonly color?: number;
  readonly wrapWidth?: number;
  readonly isBold?: boolean;
}

/** Единый стиль текста для всех сцен: один шрифт, палитра игры, выравнивание по центру. */
export function labelStyle(options: LabelOptions): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT_FAMILY,
    fontSize: `${options.fontSizePx}px`,
    fontStyle: options.isBold === true ? 'bold' : 'normal',
    color: toCssColor(options.color ?? PALETTE.snow),
    align: 'center',
    ...(options.wrapWidth === undefined ? {} : { wordWrap: { width: options.wrapWidth } }),
  };
}
