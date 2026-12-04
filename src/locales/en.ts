import type { LocaleTable } from './ru';

export const en: LocaleTable = {
  'game.title': 'Ayaz Atawka: Night of the Nutcracker',
  'twist.theme': 'The Nutcracker and the Mouse King',
  'twist.name': 'Snow decides everything',
  'player.defaultName': 'Player',
  'error.boot': 'The game failed to start. Please reload the page.',

  'menu.play': 'Play',
  'menu.goal':
    "The Mouse King has seized the ice outpost. Pull Ayaz's slingshot and knock the mice down with snowballs!",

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

  'level.title': 'Level 1 · Ice Outpost',
  'level.won': 'Victory!',
  'level.lost': 'Out of snowballs…',
  'hud.score': 'Score',
  'hud.hint': 'Pull the snowball back and let go!',
  'result.won': 'Outpost freed!',
  'result.lost': 'The mice held on',
  'result.score': 'Score: {score}',
  'result.mice': 'Mice: {points}',
  'result.blocks': 'Structures: {points}',
  'result.snowballs': 'Spare snowballs: {points}',
  'result.miceCount': 'Mice defeated: {defeated} of {total}',
  'result.again': 'Play again',
  'result.menu': 'Menu',
};
