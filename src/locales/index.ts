import { en } from './en';
import { kk } from './kk';
import { ru, type LocaleTable } from './ru';

export const LANGUAGES = ['kk', 'ru', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'ru';

export const TABLES: Readonly<Record<Language, LocaleTable>> = { kk, ru, en };

/** Названия языков на самих языках, для переключателя в меню. Не переводятся. */
export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = {
  kk: 'Қазақша',
  ru: 'Русский',
  en: 'English',
};
