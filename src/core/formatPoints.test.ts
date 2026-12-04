import { afterEach, describe, expect, it } from 'vitest';
import { formatPoints } from './formatPoints';
import { i18n } from './I18n';

describe('formatPoints', () => {
  afterEach(() => {
    i18n.setLanguage('ru');
  });

  it('groups thousands by the player language', () => {
    i18n.setLanguage('en');
    expect(formatPoints(12500)).toBe('12,500');
    i18n.setLanguage('ru');
    expect(formatPoints(12500).replace(/\s/g, ' ')).toBe('12 500');
  });

  it('rounds fractions and turns broken input into zero', () => {
    i18n.setLanguage('en');
    expect(formatPoints(999.6)).toBe('1,000');
    expect(formatPoints(Number.NaN)).toBe('0');
  });
});
