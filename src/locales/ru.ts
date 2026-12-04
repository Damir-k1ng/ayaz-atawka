/** Русский — эталонная таблица: набор её ключей задаёт тип LocaleKey для всех языков. */
export const ru = {
  'game.title': 'Ayaz Atawka: Ночь Щелкунчика',
  'twist.theme': 'Щелкунчик и Мышиный король',
  'twist.name': 'Всё решает снег',
  'player.defaultName': 'Игрок',
  'error.boot': 'Не удалось запустить игру. Обновите страницу.',

  'menu.play': 'Играть',
  'menu.goal':
    'Мышиный король захватил ледяную заставу. Натяни рогатку Аяза и сбей мышей снежками!',

  'hud.snow': 'Снег: {amount}',
  'hud.lives': 'Ёлка: {lives}',
  'hud.wave': 'Волна {current} из {total}',
  'hud.nextWaveIn': 'Мыши идут через {seconds} с',

  'tool.shovel': 'Лопата',
  'tool.snowman': 'Снеговик',
  'tool.wall': 'Стена',
  'battle.nextWave': 'Пустить\nволну',

  'reject.notEnoughSnow': 'Не хватает снега',
  'reject.cellOccupied': 'Клетка занята',
  'reject.noSnowOnCell': 'Здесь нет снега',
  'reject.alreadyFull': 'Чинить пока рано',
  'reject.notRepairable': 'Это снегом не починить',
  'reject.waveInProgress': 'Волна уже идёт',
  'reject.generic': 'Так нельзя',

  'level.title': 'Уровень 1 · Ледяная застава',
  'level.won': 'Победа!',
  'level.lost': 'Снежки кончились…',
  'hud.score': 'Очки',
  'hud.hint': 'Потяни снежок назад и отпусти!',
  'result.won': 'Застава освобождена!',
  'result.lost': 'Мыши устояли',
  'result.score': 'Очки: {score}',
  'result.mice': 'За мышей: {points}',
  'result.blocks': 'За постройки: {points}',
  'result.snowballs': 'За снежки: {points}',
  'result.miceCount': 'Мыши: {defeated} из {total}',
  'result.again': 'Заново',
  'result.menu': 'В меню',
} as const;

export type LocaleKey = keyof typeof ru;
export type LocaleTable = Readonly<Record<LocaleKey, string>>;
