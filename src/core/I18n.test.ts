import { describe, expect, it } from 'vitest';
import { detectLanguage, formatTemplate, I18n, isLanguage, normalizeLanguageTag } from './I18n';

describe('normalizeLanguageTag', () => {
  it('reduces regional tags to a supported language', () => {
    expect(normalizeLanguageTag('ru-RU')).toBe('ru');
    expect(normalizeLanguageTag('kk_KZ')).toBe('kk');
    expect(normalizeLanguageTag('  EN  ')).toBe('en');
  });

  it('returns null for unsupported, empty and missing tags', () => {
    expect(normalizeLanguageTag('de-DE')).toBeNull();
    expect(normalizeLanguageTag('')).toBeNull();
    expect(normalizeLanguageTag(null)).toBeNull();
    expect(normalizeLanguageTag(undefined)).toBeNull();
  });
});

describe('isLanguage', () => {
  it('accepts only the three game languages', () => {
    expect(isLanguage('kk')).toBe(true);
    expect(isLanguage('uk')).toBe(false);
    expect(isLanguage(42)).toBe(false);
  });
});

describe('detectLanguage', () => {
  it('prefers the stored choice over Telegram and the browser', () => {
    expect(detectLanguage({ stored: 'en', telegram: 'kk', browser: ['ru-RU'] })).toBe('en');
  });

  it('prefers Telegram over the browser', () => {
    expect(detectLanguage({ telegram: 'kk', browser: ['en-US'] })).toBe('kk');
  });

  it('takes the first supported browser language', () => {
    expect(detectLanguage({ telegram: null, browser: ['de-DE', 'en-GB', 'ru'] })).toBe('en');
  });

  it('skips an unsupported stored value instead of trusting it', () => {
    expect(detectLanguage({ stored: 'xx', telegram: 'kk' })).toBe('kk');
  });

  it('falls back to Russian when nothing matches', () => {
    expect(detectLanguage({})).toBe('ru');
    expect(detectLanguage({ telegram: 'de', browser: [] })).toBe('ru');
  });
});

describe('formatTemplate', () => {
  it('substitutes strings and numbers', () => {
    expect(formatTemplate('Волна {wave} из {total}', { wave: 2, total: '5' })).toBe('Волна 2 из 5');
  });

  it('leaves unknown placeholders untouched', () => {
    expect(formatTemplate('Привет, {name}!')).toBe('Привет, {name}!');
  });

  it('does not read inherited properties', () => {
    expect(formatTemplate('{constructor}', {})).toBe('{constructor}');
  });
});

describe('I18n', () => {
  it('starts in Russian and switches language', () => {
    const i18n = new I18n();

    expect(i18n.getLanguage()).toBe('ru');
    expect(i18n.t('menu.play')).toBe('Играть');

    i18n.setLanguage('kk');

    expect(i18n.t('menu.play')).toBe('Ойнау');
  });

  it('formats parameters in the active language', () => {
    const i18n = new I18n('en');

    expect(i18n.t('hello.telegramOn', { version: '8.0' })).toBe('Telegram Mini App, version 8.0');
  });
});
