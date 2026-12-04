import * as Phaser from 'phaser';
import { BUILDING_TEXTURE, ENEMY_TEXTURE, SNOWBALL_TEXTURE } from '../art/textureKeys';
import { BoardView } from '../battle/BoardView';
import { EntityLayer } from '../battle/EntityLayer';
import { Hud } from '../battle/Hud';
import {
  cellCenter,
  DEPTH,
  fieldYToPixel,
  GRID,
  laneCenterX,
  moveCursor,
  pixelToCell,
} from '../battle/layout';
import { Toolbar } from '../battle/Toolbar';
import { commandForTap, keyToAction, rejectMessageKey, type Tool } from '../battle/tools';
import { BALANCE } from '../config/balance';
import { BOARD } from '../config/board';
import { FIXED_STEP_SEC, MAX_FRAME_DELTA_SEC } from '../config/gameConfig';
import { TWIST } from '../config/twist';
import { WAVES } from '../config/waves';
import { FixedStep } from '../core/FixedStep';
import { i18n } from '../core/I18n';
import { buildBattleResult, setBattleResult } from '../core/RunState';
import { nextScene, SCENES } from '../core/SceneFlow';
import { getTelegram } from '../core/services';
import { BattleSim } from '../sim/BattleSim';
import type {
  BattleCommand,
  BattleEvent,
  Building,
  CellRef,
  Enemy,
  Projectile,
} from '../sim/types';

const MS_PER_SEC = 1000;
const RESULT_DELAY_MS = 900;
const UINT32_RANGE = 4294967296;
const START_CURSOR: CellRef = { col: 2, row: 6 };
const UNIT_SCALE = 1.1;
/** Центр картинки мыши выше её носа: ядро хранит положение носа. */
const ENEMY_NOSE_OFFSET_CELLS = 0.35;
const MIN_HP_ALPHA = 0.45;
/** Тающая постройка уменьшается до половины размера. */
const MIN_HEAT_SCALE = 0.5;

/** Всё, что живёт ровно один бой. Создаётся в create(), обнуляется при выходе со сцены. */
interface BattleRun {
  readonly sim: BattleSim;
  readonly fixedStep: FixedStep;
  readonly stepSim: (stepSec: number) => void;
  readonly board: BoardView;
  readonly hud: Hud;
  readonly toolbar: Toolbar;
  readonly enemies: EntityLayer<Readonly<Enemy>>;
  readonly buildings: EntityLayer<Readonly<Building>>;
  readonly projectiles: EntityLayer<Readonly<Projectile>>;
  tool: Tool;
  cursor: CellRef;
  isFinished: boolean;
}

/** Сцена боя. Правил здесь нет: она передаёт команды в BattleSim и рисует его состояние. */
export class BattleScene extends Phaser.Scene {
  private run: BattleRun | null = null;

  constructor() {
    super({ key: SCENES.battle });
  }

  create(): void {
    const sim = new BattleSim({
      board: BOARD,
      twist: TWIST,
      balance: BALANCE,
      waves: WAVES,
      seed: Math.floor(Math.random() * UINT32_RANGE),
    });

    const run: BattleRun = {
      sim,
      fixedStep: new FixedStep(FIXED_STEP_SEC, MAX_FRAME_DELTA_SEC),
      stepSim: (stepSec) => {
        sim.step(stepSec);
      },
      board: new BoardView(this, GRID, BOARD.treeLives),
      hud: new Hud(this),
      toolbar: new Toolbar(this, {
        onToolSelected: this.selectTool,
        onNextWave: this.requestNextWave,
      }),
      enemies: this.createEnemyLayer(),
      buildings: this.createBuildingLayer(),
      projectiles: this.createProjectileLayer(),
      tool: 'shovel',
      cursor: START_CURSOR,
      isFinished: false,
    };
    this.run = run;
    run.toolbar.setSelected(run.tool);
    run.board.setCursor(run.cursor);

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.handlePointerDown);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.handlePointerMove);
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);
  }

  override update(_timeMs: number, deltaMs: number): void {
    const run = this.run;
    if (run === null) return;
    const { sim } = run;

    run.fixedStep.advance(deltaMs / MS_PER_SEC, run.stepSim);
    this.handleEvents(sim.drainEvents());

    run.board.update(sim);
    run.enemies.sync(sim.enemies);
    run.buildings.sync(sim.buildings);
    run.projectiles.sync(sim.projectiles);
    run.hud.update(sim);
    run.toolbar.setNextWaveVisible(sim.phase === 'playing' && sim.wavePhase === 'intermission');

    if (sim.phase !== 'playing' && !run.isFinished) this.finish(run);
  }

  // ---- Отображение сущностей ----

  private createEnemyLayer(): EntityLayer<Readonly<Enemy>> {
    return new EntityLayer<Readonly<Enemy>>(
      () =>
        this.add.image(0, 0, ENEMY_TEXTURE.soldier).setScale(UNIT_SCALE).setDepth(DEPTH.enemies),
      (view, enemy, isNew) => {
        if (isNew) view.setTexture(ENEMY_TEXTURE[enemy.kind]);
        const hpRatio = enemy.hp / BALANCE.enemies[enemy.kind].hp;
        view
          .setPosition(
            laneCenterX(GRID, enemy.lane),
            fieldYToPixel(GRID, enemy.y - ENEMY_NOSE_OFFSET_CELLS),
          )
          .setAlpha(MIN_HP_ALPHA + (1 - MIN_HP_ALPHA) * hpRatio);
      },
    );
  }

  private createBuildingLayer(): EntityLayer<Readonly<Building>> {
    return new EntityLayer<Readonly<Building>>(
      () => this.add.image(0, 0, BUILDING_TEXTURE.snowman).setDepth(DEPTH.buildings),
      (view, building, isNew) => {
        if (isNew) {
          const center = cellCenter(GRID, building.col, building.row);
          view.setTexture(BUILDING_TEXTURE[building.kind]).setPosition(center.x, center.y);
        }
        // Таяние видно по размеру: чем меньше тепла, тем меньше постройка.
        const heatRatio = building.heat / building.maxHeat;
        view.setScale(UNIT_SCALE * (MIN_HEAT_SCALE + (1 - MIN_HEAT_SCALE) * heatRatio));
      },
    );
  }

  private createProjectileLayer(): EntityLayer<Readonly<Projectile>> {
    return new EntityLayer<Readonly<Projectile>>(
      () => this.add.image(0, 0, SNOWBALL_TEXTURE).setDepth(DEPTH.projectiles),
      (view, projectile) => {
        view.setPosition(laneCenterX(GRID, projectile.lane), fieldYToPixel(GRID, projectile.y));
      },
    );
  }

  // ---- События ядра ----

  private handleEvents(events: readonly BattleEvent[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'lifeLost':
          getTelegram().haptic('warning');
          break;
        case 'won':
          getTelegram().haptic('success');
          break;
        case 'lost':
          getTelegram().haptic('error');
          break;
        default:
          break;
      }
    }
  }

  private finish(run: BattleRun): void {
    run.isFinished = true;
    run.board.setCursor(null);
    setBattleResult(buildBattleResult(run.sim, BALANCE.score));
    // Короткая пауза, чтобы игрок увидел последний момент боя. Таймер сцены снимается при выходе.
    this.time.delayedCall(RESULT_DELAY_MS, () => {
      const next = nextScene(SCENES.battle, 'battleEnded');
      if (next !== null) this.scene.start(next);
    });
  }

  // ---- Ввод ----

  private dispatch(run: BattleRun, command: BattleCommand): void {
    const result = run.sim.dispatch(command);
    if (result.ok) {
      getTelegram().haptic('light');
      return;
    }
    const messageKey = rejectMessageKey(result.reason);
    if (messageKey === null) return;
    run.hud.showToast(i18n.t(messageKey));
    getTelegram().haptic('warning');
  }

  private actOnCell(run: BattleRun, cell: CellRef): void {
    const hasBuilding = run.sim.buildingAt(cell.col, cell.row) !== null;
    this.dispatch(run, commandForTap(run.tool, cell, hasBuilding));
  }

  private moveCursorTo(run: BattleRun, cell: CellRef): void {
    run.cursor = cell;
    run.board.setCursor(cell);
  }

  private readonly selectTool = (tool: Tool): void => {
    const run = this.run;
    if (run === null || run.isFinished) return;
    run.tool = tool;
    run.toolbar.setSelected(tool);
    getTelegram().haptic('selection');
  };

  private readonly requestNextWave = (): void => {
    const run = this.run;
    if (run === null || run.isFinished) return;
    this.dispatch(run, { type: 'nextWave' });
  };

  private readonly handlePointerDown = (pointer: Phaser.Input.Pointer): void => {
    const run = this.run;
    if (run === null || run.isFinished) return;
    const cell = pixelToCell(GRID, pointer.worldX, pointer.worldY);
    if (cell === null) return;
    this.moveCursorTo(run, cell);
    this.actOnCell(run, cell);
  };

  private readonly handlePointerMove = (pointer: Phaser.Input.Pointer): void => {
    const run = this.run;
    // На тач-экране курсор двигает только тап: палец не «наводится».
    if (run === null || run.isFinished || pointer.wasTouch) return;
    const cell = pixelToCell(GRID, pointer.worldX, pointer.worldY);
    if (cell !== null) this.moveCursorTo(run, cell);
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const run = this.run;
    if (run === null || run.isFinished) return;
    const action = keyToAction(event.code);
    if (action === null) return;
    event.preventDefault();
    // Зажатая стрелка двигает курсор дальше, но действия на автоповторе не срабатывают:
    // иначе удержание пробела тратило бы снег без ведома игрока.
    if (event.repeat && action.type !== 'move') return;
    switch (action.type) {
      case 'move':
        this.moveCursorTo(run, moveCursor(GRID, run.cursor, action.deltaCol, action.deltaRow));
        break;
      case 'tool':
        this.selectTool(action.tool);
        break;
      case 'act':
        this.actOnCell(run, run.cursor);
        break;
      case 'nextWave':
        this.requestNextWave();
        break;
    }
  };

  private readonly handleShutdown = (): void => {
    this.input.off(Phaser.Input.Events.POINTER_DOWN, this.handlePointerDown);
    this.input.off(Phaser.Input.Events.POINTER_MOVE, this.handlePointerMove);
    this.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown);
    const run = this.run;
    if (run !== null) {
      run.enemies.destroy();
      run.buildings.destroy();
      run.projectiles.destroy();
      run.toolbar.destroy();
    }
    this.run = null;
  };
}
