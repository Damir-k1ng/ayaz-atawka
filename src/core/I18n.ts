import { DEFAULT_LANGUAGE, LANGUAGES, TABLES, type Language } from '../locales';
import type { LocaleKey } from '../locales/ru';

export type TemplateParams = Readonly<Record<string, string | number>>;

/** Источники языка в порядке приоритета: сохранённый выбор, Telegram, браузер. */
export interface LanguageSources {
  readonly stored?: string | null | undefined;
  readonly telegram?: string | null | undefined;
  readonly browser?: readonly string[] | undefined;
}

const PLACEHOLDER_PATTERN = /\{(\w+)\}/g;
const TAG_SEPARATOR = /[-_]/;

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((language) => language === value);
}

/** «ru-RU», «kk_KZ», « EN » → код языка игры. Неизвестный язык → null. */
export function normalizeLanguageTag(tag: string | null | undefined): Language | null {
  if (tag === null || tag === undefined) return null;
  const primary = tag.trim().toLowerCase().split(TAG_SEPARATOR)[0];
  return isLanguage(primary) ? primary : null;
}

export function detectLanguage(sources: LanguageSources): Language {
  const candidates = [sources.stored, sources.telegram, ...(sources.browser ?? [])];
  for (const candidate of candidates) {
    const language = normalizeLanguageTag(candidate);
    if (language !== null) return language;
  }
  return DEFAULT_LANGUAGE;
}

/** Подставляет `{name}` из params. Неизвестный параметр остаётся в тексте как есть. */
export function formatTemplate(template: string, params: TemplateParams = {}): string {
  return template.replace(PLACEHOLDER_PATTERN, (match: string, name: string) => {
    // hasOwn: имя вроде «constructor» не должно подтянуть свойство прототипа.
    const value = Object.hasOwn(params, name) ? params[name] : undefined;
    return value === undefined ? match : String(value);
  });
}

export class I18n {
  private language: Language;

  constructor(language: Language = DEFAULT_LANGUAGE) {
    this.language = language;
  }

  getLanguage(): Language {
    return this.language;
  }

  setLanguage(language: Language): void {
    this.language = language;
  }

  t(key: LocaleKey, params?: TemplateParams): string {
    return formatTemplate(TABLES[this.language][key], params);
  }
}

/** Общий экземпляр для сцен и UI. */
export const i18n = new I18n();
