import { createFallbackTelegramEnv, type TelegramEnv } from './Telegram';

// Единственная точка доступа сцен к Telegram. До загрузки SDK отдаёт безопасную заглушку.
let telegramEnv: TelegramEnv = createFallbackTelegramEnv();

export function getTelegram(): TelegramEnv {
  return telegramEnv;
}

export function setTelegram(env: TelegramEnv): void {
  telegramEnv = env;
}
