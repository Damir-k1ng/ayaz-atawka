import { describe, expect, it } from 'vitest';
import { LANGUAGE_NAMES, LANGUAGES, TABLES } from './index';
import { ru } from './ru';

const PLACEHOLDER_PATTERN = /\{(\w+)\}/g;

function placeholdersOf(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER_PATTERN)].map((match) => match[1] ?? '').sort();
}

describe.each(LANGUAGES)('locale "%s"', (language) => {
  const table: Readonly<Record<string, string>> = TABLES[language];

  it('has exactly the keys of the reference table', () => {
    expect(Object.keys(table).sort()).toEqual(Object.keys(ru).sort());
  });

  it('has no empty or whitespace-only strings', () => {
    const emptyKeys = Object.entries(table)
      .filter(([, text]) => text.trim() === '')
      .map(([key]) => key);

    expect(emptyKeys).toEqual([]);
  });

  it('uses the same placeholders as the reference table', () => {
    for (const [key, referenceText] of Object.entries(ru)) {
      expect(placeholdersOf(table[key] ?? ''), key).toEqual(placeholdersOf(referenceText));
    }
  });

  it('has a display name for the language switch', () => {
    expect(LANGUAGE_NAMES[language].trim()).not.toBe('');
  });
});
