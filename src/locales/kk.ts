import type { LocaleTable } from './ru';

/** Қазақша. Тексты требуют вычитки носителем языка (отмечено в README). */
export const kk: LocaleTable = {
  'game.title': 'Ayaz Atawka: Щелкунчик түні',
  'twist.theme': 'Щелкунчик және Тышқан патшасы',
  'twist.name': 'Бәрін қар шешеді',
  'player.defaultName': 'Ойыншы',
  'error.boot': 'Ойынды іске қосу мүмкін болмады. Бетті жаңартыңыз.',

  'menu.play': 'Ойнау',
  'menu.goal':
    'Тышқан патша мұз бекетін басып алды. Аяздың атқышын тартып, тышқандарды қар кесегімен құлат!',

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

  'level.title': '1-деңгей · Мұз бекеті',
  'level.won': 'Жеңіс!',
  'level.lost': 'Қар кесектері таусылды…',
  'hud.score': 'Ұпай',
  'hud.hint': 'Қар кесегін артқа тартып, жібер!',
  'result.won': 'Бекет азат етілді!',
  'result.lost': 'Тышқандар төтеп берді',
  'result.score': 'Ұпай: {score}',
  'result.mice': 'Тышқандар үшін: {points}',
  'result.blocks': 'Құрылыстар үшін: {points}',
  'result.snowballs': 'Қар кесектері үшін: {points}',
  'result.miceCount': 'Тышқандар: {total} ішінен {defeated}',
  'result.again': 'Қайтадан',
  'result.menu': 'Мәзірге',
};
