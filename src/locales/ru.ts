/** Русский — эталонная таблица: набор её ключей задаёт тип LocaleKey для всех языков. */
export const ru = {
  'game.title': 'Ayaz Atawka: Ночь Щелкунчика',
  'twist.theme': 'Щелкунчик и Мышиный король',
  'twist.name': 'Всё решает снег',
  'player.defaultName': 'Игрок',
  'error.boot': 'Не удалось запустить игру. Обновите страницу.',

  'menu.play': 'Играть',
  'menu.goal': 'Защити ёлку от армии Мышиного короля. Твоё единственное оружие — снег.',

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

  'result.won': 'Ёлка спасена!',
  'result.lost': 'Мыши унесли игрушки',
  'result.score': 'Очки: {score}',
  'result.kills': 'За мышей: {points}',
  'result.snow': 'За снег: {points}',
  'result.lives': 'За ёлку: {points}',
  'result.speed': 'За скорость: {points}',
  'result.again': 'Заново',
  'result.menu': 'В меню',
} as const;

export type LocaleKey = keyof typeof ru;
export type LocaleTable = Readonly<Record<LocaleKey, string>>;
