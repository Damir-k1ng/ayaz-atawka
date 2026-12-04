import * as Phaser from 'phaser';
import './styles.css';
import { GAME_HEIGHT, GAME_WIDTH, PALETTE } from './config/gameConfig';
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
import { HelloScene } from './scenes/HelloScene';

const GAME_PARENT_ID = 'game';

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

async function boot(): Promise<void> {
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

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: GAME_PARENT_ID,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: PALETTE.night,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [HelloScene],
  });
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
