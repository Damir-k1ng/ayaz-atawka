/**
 * Единственный модуль, который знает про Telegram WebApp.
 * Версии методов сверены с https://core.telegram.org/bots/webapps (Bot API 10.1).
 * Каждый вызов проходит две проверки: версия клиента и наличие самого метода.
 */

export const TELEGRAM_SDK_URL = 'https://telegram.org/js/telegram-web-app.js?65';
/** В обычном браузере SDK не обязателен: ждём недолго, чтобы не задерживать старт. */
export const TELEGRAM_SDK_TIMEOUT_MS = 1500;
/** Внутри Telegram SDK нужен (ready, expand, свайп), поэтому на медленной сети ждём дольше. */
export const TELEGRAM_SDK_TIMEOUT_IN_APP_MS = 6000;

const LAUNCH_PARAM_MARKERS = ['tgWebAppData=', 'tgWebAppVersion=', 'tgWebAppPlatform='] as const;

/** Telegram передаёт параметры запуска в хеше адреса. По ним понятно, что SDK действительно нужен. */
export function isLikelyTelegramLaunch(locationHash: string): boolean {
  return LAUNCH_PARAM_MARKERS.some((marker) => locationHash.includes(marker));
}

/** Минимальная версия Bot API для каждой возможности. */
export const MIN_VERSION = {
  haptics: '6.1',
  verticalSwipes: '7.7',
  safeArea: '8.0',
  activity: '8.0',
} as const;

const FALLBACK_VERSION = '6.0';
const UNKNOWN_PLATFORM = 'unknown';
const BROWSER_PLATFORM = 'browser';
const MAX_NAME_LENGTH = 24;
// Управляющие, невидимые форматирующие, разделители строк и символы частного использования:
// в имени игрока им не место (данные запуска можно подделать через адресную строку).
const INVISIBLE_CHARS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Co}]/gu;
// Больше двух комбинируемых знаков подряд — это «залго», которое ломает вёрстку.
const EXCESS_MARKS = /(\p{M}{2})\p{M}+/gu;

export type HapticKind =
  'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection';

export interface SafeInsets {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

export interface TelegramEnv {
  readonly isInsideTelegram: boolean;
  readonly version: string;
  readonly platform: string;
  /** Язык пользователя из Telegram. Данные не проверены подписью: только для выбора языка. */
  readonly languageCode: string | null;
  /** Имя для таблицы рекордов, уже очищенное и обрезанное. Только для показа. */
  readonly userName: string | null;
  ready(): void;
  expand(): void;
  /** Возвращает true, если клиент поддерживает метод и вызов прошёл. */
  disableVerticalSwipes(): boolean;
  haptic(kind: HapticKind): boolean;
  safeInsets(): SafeInsets;
  /** Подписка на сворачивание и возврат Mini App. Возвращает функцию отписки. */
  onActiveChange(listener: (isActive: boolean) => void): () => void;
}

type UnknownRecord = Readonly<Record<string, unknown>>;

const ZERO_INSETS: SafeInsets = { top: 0, bottom: 0, left: 0, right: 0 };

function noop(): void {
  // Намеренно пусто: отписка, когда подписываться было не на что.
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null;
}

function readString(record: UnknownRecord, key: string): string | null {
  const value = record[key];
  return typeof value === 'string' ? value : null;
}

function readInset(record: UnknownRecord, key: string): number {
  const value = record[key];
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function readInsets(webApp: UnknownRecord, key: string): SafeInsets {
  const raw = webApp[key];
  if (!isRecord(raw)) return ZERO_INSETS;
  return {
    top: readInset(raw, 'top'),
    bottom: readInset(raw, 'bottom'),
    left: readInset(raw, 'left'),
    right: readInset(raw, 'right'),
  };
}

/** Вызывает метод, если он есть. Исключение клиента не должно ронять игру. */
function callMethod(target: UnknownRecord, name: string, args: readonly unknown[] = []): boolean {
  const method = target[name];
  if (typeof method !== 'function') return false;
  try {
    Reflect.apply(method, target, args);
    return true;
  } catch (error: unknown) {
    console.warn(`[telegram] ${name} failed`, error);
    return false;
  }
}

function parseVersion(version: string): number[] {
  return version.split('.').map((part) => {
    const value = Number.parseInt(part, 10);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  });
}

/** Сравнивает версии вида «7.10» по частям: -1, 0 или 1. Нечисловые части считаются нулём. */
export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return Math.sign(diff);
  }
  return 0;
}

/** Готовит имя из Telegram к показу: без невидимых символов, не длиннее 24 знаков. */
export function sanitizeDisplayName(raw: string | null): string | null {
  if (raw === null) return null;
  const cleaned = raw.replace(INVISIBLE_CHARS, '').replace(EXCESS_MARKS, '$1').trim();
  if (cleaned === '') return null;
  // Array.from режет по символам Юникода, а не по половинкам суррогатных пар.
  return Array.from(cleaned).slice(0, MAX_NAME_LENGTH).join('');
}

function triggerHaptic(feedback: UnknownRecord, kind: HapticKind): boolean {
  switch (kind) {
    case 'light':
    case 'medium':
    case 'heavy':
      return callMethod(feedback, 'impactOccurred', [kind]);
    case 'success':
    case 'warning':
    case 'error':
      return callMethod(feedback, 'notificationOccurred', [kind]);
    case 'selection':
      return callMethod(feedback, 'selectionChanged');
  }
}

function sumInsets(a: SafeInsets, b: SafeInsets): SafeInsets {
  return {
    top: a.top + b.top,
    bottom: a.bottom + b.bottom,
    left: a.left + b.left,
    right: a.right + b.right,
  };
}

/** Заглушка для обычного браузера и для случая, когда SDK не загрузился. */
export function createFallbackTelegramEnv(): TelegramEnv {
  return {
    isInsideTelegram: false,
    version: FALLBACK_VERSION,
    platform: BROWSER_PLATFORM,
    languageCode: null,
    userName: null,
    ready: noop,
    expand: noop,
    disableVerticalSwipes: () => false,
    haptic: () => false,
    safeInsets: () => ZERO_INSETS,
    onActiveChange: () => noop,
  };
}

/**
 * Строит обёртку из `window.Telegram`. Источник приходит как unknown и проверяется по полям:
 * типам из сети и из чужого скрипта не доверяем.
 */
export function createTelegramEnv(source: unknown): TelegramEnv {
  const webApp = isRecord(source) && isRecord(source.WebApp) ? source.WebApp : null;
  if (webApp === null) return createFallbackTelegramEnv();

  const version = readString(webApp, 'version') ?? FALLBACK_VERSION;
  const platform = readString(webApp, 'platform') ?? UNKNOWN_PLATFORM;
  const initData = readString(webApp, 'initData') ?? '';
  // В обычном браузере скрипт тоже создаёт WebApp, но без данных запуска и с platform «unknown».
  const isInsideTelegram = initData !== '' || platform !== UNKNOWN_PLATFORM;
  if (!isInsideTelegram) return createFallbackTelegramEnv();

  const supports = (minVersion: string): boolean => compareVersions(version, minVersion) >= 0;
  const unsafeData = isRecord(webApp.initDataUnsafe) ? webApp.initDataUnsafe : null;
  const user = unsafeData !== null && isRecord(unsafeData.user) ? unsafeData.user : null;

  return {
    isInsideTelegram,
    version,
    platform,
    languageCode: user === null ? null : readString(user, 'language_code'),
    userName: user === null ? null : sanitizeDisplayName(readString(user, 'first_name')),
    ready: () => {
      callMethod(webApp, 'ready');
    },
    expand: () => {
      callMethod(webApp, 'expand');
    },
    disableVerticalSwipes: () =>
      supports(MIN_VERSION.verticalSwipes) && callMethod(webApp, 'disableVerticalSwipes'),
    haptic: (kind) => {
      if (!supports(MIN_VERSION.haptics)) return false;
      const feedback = webApp.HapticFeedback;
      return isRecord(feedback) && triggerHaptic(feedback, kind);
    },
    safeInsets: () =>
      supports(MIN_VERSION.safeArea)
        ? sumInsets(readInsets(webApp, 'safeAreaInset'), readInsets(webApp, 'contentSafeAreaInset'))
        : ZERO_INSETS,
    onActiveChange: (listener) => {
      if (!supports(MIN_VERSION.activity)) return noop;
      const onActivated = (): void => {
        listener(true);
      };
      const onDeactivated = (): void => {
        listener(false);
      };
      callMethod(webApp, 'onEvent', ['activated', onActivated]);
      callMethod(webApp, 'onEvent', ['deactivated', onDeactivated]);
      return () => {
        callMethod(webApp, 'offEvent', ['activated', onActivated]);
        callMethod(webApp, 'offEvent', ['deactivated', onDeactivated]);
      };
    },
  };
}
