import type { LocaleTable } from './ru';

export const en: LocaleTable = {
  'game.title': 'Ayaz Atawka: Night of the Nutcracker',
  'twist.theme': 'The Nutcracker and the Mouse King',
  'twist.name': 'Snow decides everything',
  'player.defaultName': 'Player',
  'error.boot': 'The game failed to start. Please reload the page.',

  'menu.play': 'Play',
  'menu.goal': "Defend the tree from the Mouse King's army. Snow is your only weapon.",

  'hud.snow': 'Snow: {amount}',
  'hud.lives': 'Tree: {lives}',
  'hud.wave': 'Wave {current} of {total}',
  'hud.nextWaveIn': 'Mice arrive in {seconds} s',

  'tool.shovel': 'Shovel',
  'tool.snowman': 'Snowman',
  'tool.wall': 'Wall',
  'battle.nextWave': 'Send\nwave',

  'reject.notEnoughSnow': 'Not enough snow',
  'reject.cellOccupied': 'Cell is occupied',
  'reject.noSnowOnCell': 'No snow here',
  'reject.alreadyFull': 'Too early to repair',
  'reject.notRepairable': 'Snow cannot fix this',
  'reject.waveInProgress': 'A wave is already running',
  'reject.generic': 'Not allowed',

  'result.won': 'The tree is saved!',
  'result.lost': 'The mice took the toys',
  'result.score': 'Score: {score}',
  'result.kills': 'For mice: {points}',
  'result.snow': 'For snow: {points}',
  'result.lives': 'For the tree: {points}',
  'result.speed': 'For speed: {points}',
  'result.again': 'Play again',
  'result.menu': 'Menu',
};
