import type { LocaleTable } from './ru';

/** Қазақша. Тексты требуют вычитки носителем языка (отмечено в README). */
export const kk: LocaleTable = {
  'game.title': 'Ayaz Atawka: Щелкунчик түні',
  'twist.theme': 'Щелкунчик және Тышқан патшасы',
  'twist.name': 'Бәрін қар шешеді',
  'player.defaultName': 'Ойыншы',
  'error.boot': 'Ойынды іске қосу мүмкін болмады. Бетті жаңартыңыз.',

  'menu.play': 'Ойнау',
  'menu.goal': 'Шыршаны Тышқан патшасының әскерінен қорға. Жалғыз қаруың — қар.',

  'hud.snow': 'Қар: {amount}',
  'hud.lives': 'Шырша: {lives}',
  'hud.wave': 'Толқын {current} / {total}',
  'hud.nextWaveIn': 'Тышқандар {seconds} с кейін келеді',

  'tool.shovel': 'Күрек',
  'tool.snowman': 'Аққала',
  'tool.wall': 'Қабырға',
  'battle.nextWave': 'Толқынды\nжіберу',

  'reject.notEnoughSnow': 'Қар жетпейді',
  'reject.cellOccupied': 'Ұяшық бос емес',
  'reject.noSnowOnCell': 'Мұнда қар жоқ',
  'reject.alreadyFull': 'Жөндеуге әлі ерте',
  'reject.notRepairable': 'Мұны қармен жөндеу мүмкін емес',
  'reject.waveInProgress': 'Толқын жүріп жатыр',
  'reject.generic': 'Бұлай болмайды',

  'result.won': 'Шырша аман қалды!',
  'result.lost': 'Тышқандар ойыншықтарды алып кетті',
  'result.score': 'Ұпай: {score}',
  'result.kills': 'Тышқандар үшін: {points}',
  'result.snow': 'Қар үшін: {points}',
  'result.lives': 'Шырша үшін: {points}',
  'result.speed': 'Жылдамдық үшін: {points}',
  'result.again': 'Қайтадан',
  'result.menu': 'Мәзірге',
};
