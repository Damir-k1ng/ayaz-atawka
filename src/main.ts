import * as Phaser from 'phaser';
import './styles.css';

import { PALETTE } from './config/gameConfig';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './config/sling';
import { detectLanguage, i18n } from './core/I18n';
import { domScriptHost, loadScript } from './core/loadScript';
import { getTelegram, setTelegram } from './core/services';
import {
  TELEGRAM_SDK_TIMEOUT_IN_APP_MS,
  TELEGRAM_SDK_TIMEOUT_MS,
  TELEGRAM_SDK_URL,
  createTelegramEnv,
  isLikelyTelegramLaunch,
  type TelegramEnv,
} from './core/Telegram';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { ResultScene } from './scenes/ResultScene';
import { SlingScene } from './scenes/SlingScene';
import { validateLevel } from './sling/level';
import { LEVEL_1 } from './sling/level1';

const GAME_PARENT_ID = 'game';
const DEBUG_GAME_KEY = '__AYAZ_GAME__';

/** Ошибка в данных уровня должна остановить запуск, а не превратиться в странный геймплей. */
function assertConfigValid(): void {
  const problems = validateLevel(LEVEL_1);
  if (problems.length > 0) throw new Error(`Invalid level config: ${problems.join('; ')}`);
}

/** Читает window.Telegram, готовит обёртку и сообщает клиенту, что приложение запущено. */
function connectTelegram(): TelegramEnv {
  // window.Telegram не описан в типах DOM: читаем как unknown, проверку делает обёртка.
  const telegramGlobal: unknown = Reflect.get(window, 'Telegram');
  const telegram = createTelegramEnv(telegramGlobal);
  setTelegram(telegram);
  telegram.ready();
  telegram.expand();
  telegram.disableVerticalSwipes();
  return telegram;
}

/**
 * Пересчитывает размер игры при любом изменении контейнера: поворот телефона, Telegram
 * развернул окно, сменился viewport. Событие resize окна приходит не во всех этих случаях.
 */
function watchContainerSize(game: Phaser.Game): void {
  const parent = document.getElementById(GAME_PARENT_ID);
  if (parent === null || typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver(() => {
    game.scale.refresh();
  });
  observer.observe(parent);
}

async function boot(): Promise<void> {
  assertConfigValid();

  // SDK грузится динамически с таймаутом: если telegram.org недоступен, игра стартует без него.
  // Если скрипт придёт уже после таймаута, Telegram подключится на лету.
  const isSdkLoaded = await loadScript(domScriptHost(document), {
    src: TELEGRAM_SDK_URL,
    timeoutMs: isLikelyTelegramLaunch(window.location.hash)
      ? TELEGRAM_SDK_TIMEOUT_IN_APP_MS
      : TELEGRAM_SDK_TIMEOUT_MS,
    onLateLoad: () => {
      connectTelegram();
    },
  });
  const telegram = isSdkLoaded ? connectTelegram() : getTelegram();

  i18n.setLanguage(
    detectLanguage({ telegram: telegram.languageCode, browser: navigator.languages }),
  );
  document.documentElement.lang = i18n.getLanguage();
  document.title = i18n.t('game.title');

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: GAME_PARENT_ID,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: PALETTE.night,
    // EXPAND: логический экран 1280×720 растягивается до формы окна, лишнее место занимает небо.
    // Так игра заполняет и альбомный монитор, и портретный телефон в Telegram без чёрных полос.
    scale: { mode: Phaser.Scale.EXPAND, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [BootScene, MenuScene, SlingScene, ResultScene],
  });

  // Только в dev-режиме: доступ к игре из консоли для отладки и ручных проверок.
  // В продакшен-сборке условие ложно на этапе сборки, и строка вырезается.
  watchContainerSize(game);
  if (import.meta.env.DEV) Reflect.set(window, DEBUG_GAME_KEY, game);
}

function showFatalError(): void {
  const parent = document.getElementById(GAME_PARENT_ID);
  if (!parent) return;
  const message = document.createElement('p');
  message.className = 'fatal-error';
  message.textContent = i18n.t('error.boot');
  parent.replaceChildren(message);
}

boot().catch((error: unknown) => {
  console.error('[boot] failed', error);
  showFatalError();
});
