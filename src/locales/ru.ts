/** Русский — эталонная таблица: набор её ключей задаёт тип LocaleKey для всех языков. */
export const ru = {
  'game.title': 'Ayaz Atawka: Ночь Щелкунчика',
  'menu.play': 'Играть',
  'twist.theme': 'Щелкунчик и Мышиный король',
  'twist.name': 'Всё решает снег',
  'player.defaultName': 'Игрок',
  'error.boot': 'Не удалось запустить игру. Обновите страницу.',
  'hello.tapHint': 'Тапни по экрану: проверим звук и вибро',
  'hello.telegramOn': 'Telegram Mini App, версия {version}',
  'hello.telegramOff': 'Обычный браузер',
  'hello.soundOk': 'Звук работает',
  'hello.soundFail': 'Звук не загрузился',
} as const;

export type LocaleKey = keyof typeof ru;
export type LocaleTable = Readonly<Record<LocaleKey, string>>;
