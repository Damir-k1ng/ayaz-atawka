import { describe, expect, it } from 'vitest';
import { toCssColor } from './gameConfig';

describe('toCssColor', () => {
  it('pads short values to six hex digits', () => {
    expect(toCssColor(0x0b1026)).toBe('#0b1026');
    expect(toCssColor(0xff)).toBe('#0000ff');
    expect(toCssColor(0)).toBe('#000000');
  });

  it('drops bits above 24 and the fractional part', () => {
    expect(toCssColor(0x1ffffff)).toBe('#ffffff');
    expect(toCssColor(255.9)).toBe('#0000ff');
  });

  it('falls back to black for non-finite input', () => {
    expect(toCssColor(Number.NaN)).toBe('#000000');
    expect(toCssColor(Number.POSITIVE_INFINITY)).toBe('#000000');
  });
});
