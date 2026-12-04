import type { Balance, EnemyStats } from '../config/balance';
import type { BoardConfig } from '../config/board';
import type { TwistConfig } from '../config/twist';
import { createRng, type Rng } from '../core/rng';
import {
  applyHeatDamage,
  auraDamage,
  baseMeltDamage,
  findBlocker,
  findNearestAhead,
  isWithinAura,
  meleeDamage,
} from './combat';
import {
  burnLayer,
  createSnowGrid,
  getDepth,
  isInBounds,
  shovel,
  snowfall,
  speedMultiplier,
  type SnowGrid,
} from './snowGrid';
import type {
  BattleCommand,
  BattleEvent,
  BattlePhase,
  Building,
  BuildingKind,
  CommandResult,
  DestroyCause,
  Enemy,
  Projectile,
  RejectReason,
  WavePhase,
} from './types';
import type { WaveDef } from './waves';

export interface BattleConfig {
  readonly board: BoardConfig;
  readonly twist: TwistConfig;
  readonly balance: Balance;
  readonly waves: readonly WaveDef[];
  /** Зерно генератора: одинаковое зерно даёт одинаковый снегопад. */
  readonly seed: number;
}

const OK: CommandResult = { ok: true };
/**
 * Допуск при округлении запаса снега. Приток копится дробями по 1/60, и без допуска
 * 600 таких шагов дают 9.99999 вместо 10: игрок видел бы 59 снега вместо 60.
 */
const SNOW_EPSILON = 1e-6;
/** Снеговик стреляет из центра своей клетки. */
const PROJECTILE_START_OFFSET = 0.5;
/** Допуск попадания: мышь могла шагнуть навстречу снежку в этом же шаге. */
const HIT_TOLERANCE_CELLS = 0.1;
/** Снежок, улетевший выше поля, удаляется. */
const PROJECTILE_MIN_Y = -1;
/** Задержка первого выстрела после постройки. */
const FIRST_SHOT_DELAY_SEC = 0.3;

function reject(reason: RejectReason): CommandResult {
  return { ok: false, reason };
}

/** Удаляет элементы на месте, без нового массива: вызывается каждый шаг симуляции. */
function removeWhere<T>(items: T[], shouldRemove: (item: T) => boolean): void {
  let write = 0;
  for (const item of items) {
    if (shouldRemove(item)) continue;
    items[write] = item;
    write += 1;
  }
  items.length = write;
}

/**
 * Ядро боя. Не знает про Phaser: принимает команды, шагает по времени и копит события.
 *
 * Состояние изменяется на месте. Это осознанное исключение из правила иммутабельности:
 * step() вызывается 60 раз в секунду, и новые объекты на каждом шаге нагружали бы сборщик мусора.
 * Наружу состояние отдаётся только через readonly-геттеры.
 */
export class BattleSim {
  private readonly config: BattleConfig;
  private readonly rng: Rng;
  private readonly grid: SnowGrid;
  private readonly enemyList: Enemy[] = [];
  private readonly buildingList: Building[] = [];
  private readonly projectileList: Projectile[] = [];
  private eventQueue: BattleEvent[] = [];

  private snowAmount: number;
  private livesLeft: number;
  private currentPhase: BattlePhase = 'playing';
  private currentWavePhase: WavePhase = 'intermission';
  private waveIndex = 0;
  private waveTimeSec = 0;
  private nextSpawnIndex = 0;
  private intermissionSec: number;
  private elapsed = 0;
  private killCount = 0;
  private nextId = 1;
  private snowfallBudget = 0;

  constructor(config: BattleConfig) {
    if (config.waves.length === 0) throw new RangeError('BattleSim needs at least one wave');
    this.config = config;
    this.rng = createRng(config.seed);
    this.grid = createSnowGrid(
      config.board.cols,
      config.board.rows,
      config.twist.snow.maxDepth,
      config.board.initialDepth,
    );
    for (let i = 0; i < config.board.initialExtraLayers; i += 1) snowfall(this.grid, this.rng);
    this.snowAmount = config.twist.snow.startAmount;
    this.livesLeft = config.board.treeLives;
    this.intermissionSec = config.balance.waves.firstDelaySec;
  }

  // ---- Чтение состояния ----

  get phase(): BattlePhase {
    return this.currentPhase;
  }

  get wavePhase(): WavePhase {
    return this.currentWavePhase;
  }

  /** Запас снега целым числом, как его видит игрок. */
  get snow(): number {
    return Math.floor(this.snowAmount + SNOW_EPSILON);
  }

  get lives(): number {
    return this.livesLeft;
  }

  /** Номер текущей или ближайшей волны, с единицы. */
  get waveNumber(): number {
    return this.waveIndex + 1;
  }

  get waveCount(): number {
    return this.config.waves.length;
  }

  get intermissionLeftSec(): number {
    return this.currentWavePhase === 'intermission' ? Math.max(this.intermissionSec, 0) : 0;
  }

  get elapsedSec(): number {
    return this.elapsed;
  }

  get kills(): number {
    return this.killCount;
  }

  get cols(): number {
    return this.grid.cols;
  }

  get rows(): number {
    return this.grid.rows;
  }

  get enemies(): readonly Readonly<Enemy>[] {
    return this.enemyList;
  }

  get buildings(): readonly Readonly<Building>[] {
    return this.buildingList;
  }

  get projectiles(): readonly Readonly<Projectile>[] {
    return this.projectileList;
  }

  depthAt(col: number, row: number): number {
    return getDepth(this.grid, col, row);
  }

  buildingAt(col: number, row: number): Readonly<Building> | null {
    return this.findBuilding(col, row);
  }

  /** Отдаёт накопленные события и очищает очередь. */
  drainEvents(): readonly BattleEvent[] {
    const events = this.eventQueue;
    this.eventQueue = [];
    return events;
  }

  // ---- Команды игрока ----

  dispatch(command: BattleCommand): CommandResult {
    if (this.currentPhase !== 'playing') return reject('game_over');
    switch (command.type) {
      case 'shovel':
        return this.shovelCell(command.col, command.row);
      case 'build':
        return this.build(command.kind, command.col, command.row);
      case 'repair':
        return this.repair(command.col, command.row);
      case 'nextWave':
        return this.skipIntermission();
    }
  }

  private shovelCell(col: number, row: number): CommandResult {
    if (!isInBounds(this.grid, col, row)) return reject('out_of_bounds');
    // Снег под постройкой её утепляет, сгребать его нельзя.
    if (this.findBuilding(col, row) !== null) return reject('cell_occupied');
    const layers = shovel(this.grid, col, row);
    if (layers === 0) return reject('no_snow_on_cell');
    const amount = layers * this.config.twist.snow.yieldPerLayer;
    this.snowAmount += amount;
    this.eventQueue.push({ type: 'snowGained', amount, col, row });
    return OK;
  }

  private build(kind: BuildingKind, col: number, row: number): CommandResult {
    const stats = this.config.balance.buildings[kind];
    if (!stats.isBuildable) return reject('not_buildable');
    if (!isInBounds(this.grid, col, row)) return reject('out_of_bounds');
    if (this.findBuilding(col, row) !== null) return reject('cell_occupied');
    // Мышь, уже вошедшая в клетку, не даёт на ней строить: иначе она оказалась бы внутри постройки.
    const isEnemyInside = this.enemyList.some(
      (enemy) => enemy.lane === col && enemy.y > row && enemy.y < row + 1,
    );
    if (isEnemyInside) return reject('cell_occupied');
    if (this.snow < stats.cost) return reject('not_enough_snow');

    this.spendSnow(stats.cost);
    const building: Building = {
      id: this.takeId(),
      kind,
      col,
      row,
      maxHeat: stats.maxHeat,
      heat: stats.maxHeat,
      cooldownSec: FIRST_SHOT_DELAY_SEC,
    };
    this.buildingList.push(building);
    this.eventQueue.push({ type: 'built', id: building.id, kind });
    return OK;
  }

  private repair(col: number, row: number): CommandResult {
    const building = this.findBuilding(col, row);
    if (building === null) return reject('no_building');
    if (!this.config.balance.buildings[building.kind].isRepairable) return reject('not_repairable');
    const { repairCost, repairRatio, minRepairDeficitRatio } = this.config.twist.build;
    // Почти целую постройку чинить нельзя: случайный тап по ней не должен тратить снег впустую.
    const deficit = building.maxHeat - building.heat;
    if (deficit <= 0 || deficit < building.maxHeat * minRepairDeficitRatio) {
      return reject('already_full');
    }
    if (this.snow < repairCost) return reject('not_enough_snow');

    this.spendSnow(repairCost);
    building.heat = Math.min(building.heat + building.maxHeat * repairRatio, building.maxHeat);
    this.eventQueue.push({ type: 'repaired', id: building.id });
    return OK;
  }

  private skipIntermission(): CommandResult {
    if (this.currentWavePhase !== 'intermission') return reject('wave_in_progress');
    this.intermissionSec = 0;
    return OK;
  }

  // ---- Шаг симуляции ----

  /** Продвигает бой на dtSec секунд. Шаг ограничен balance.maxStepSec. */
  step(dtSec: number): void {
    if (this.currentPhase !== 'playing') return;
    if (!Number.isFinite(dtSec) || dtSec <= 0) return;
    const dt = Math.min(dtSec, this.config.balance.maxStepSec);

    this.elapsed += dt;
    this.snowAmount += this.config.twist.snow.passivePerSec * dt;
    this.stepSnowfall(dt);
    this.stepWaves(dt);
    this.stepEnemies(dt);
    // Через геттер: мышь могла дойти до ёлки и сменить фазу внутри stepEnemies.
    if (this.phase !== 'playing') return;
    this.stepMelt(dt);
    this.stepShooting(dt);
    this.stepProjectiles(dt);
    this.stepWaveEnd();
  }

  private stepSnowfall(dt: number): void {
    this.snowfallBudget += this.config.twist.snow.snowfallLayersPerSec * dt;
    while (this.snowfallBudget >= 1) {
      this.snowfallBudget -= 1;
      const cell = snowfall(this.grid, this.rng);
      if (cell !== null) this.eventQueue.push({ type: 'snowfall', col: cell.col, row: cell.row });
    }
  }

  private stepWaves(dt: number): void {
    if (this.currentWavePhase === 'intermission') {
      this.intermissionSec -= dt;
      if (this.intermissionSec > 0) return;
      this.currentWavePhase = 'active';
      this.waveTimeSec = 0;
      this.nextSpawnIndex = 0;
      this.eventQueue.push({ type: 'waveStarted', wave: this.waveNumber });
    } else {
      this.waveTimeSec += dt;
    }
    this.spawnDueEnemies();
  }

  private spawnDueEnemies(): void {
    const wave = this.config.waves[this.waveIndex];
    if (wave === undefined) return;
    for (;;) {
      const spawn = wave.spawns[this.nextSpawnIndex];
      if (spawn === undefined || spawn.atSec > this.waveTimeSec) return;
      // На пределе числа врагов появление откладывается, а не пропускается.
      if (this.enemyList.length >= this.config.balance.maxEnemies) return;
      const enemy: Enemy = {
        id: this.takeId(),
        kind: spawn.kind,
        lane: spawn.lane,
        y: this.config.balance.spawnY,
        hp: this.config.balance.enemies[spawn.kind].hp,
        isBlocked: false,
      };
      this.enemyList.push(enemy);
      this.eventQueue.push({ type: 'enemySpawned', id: enemy.id, kind: enemy.kind });
      this.nextSpawnIndex += 1;
    }
  }

  private stepEnemies(dt: number): void {
    const { balance } = this.config;
    for (const enemy of this.enemyList) {
      if (enemy.hp <= 0) continue;
      const stats = balance.enemies[enemy.kind];
      // Постройка, разрушенная в этом же шаге другой мышью, уже удалена из списка:
      // следующая мышь её не найдёт и пойдёт дальше.
      const blocker = findBlocker(
        enemy.lane,
        enemy.y,
        this.buildingList,
        balance.blockDistanceCells,
      );
      if (blocker !== null) {
        enemy.isBlocked = true;
        this.damageBuilding(blocker, meleeDamage(stats, blocker.kind, dt), 'gnaw');
        continue;
      }
      enemy.isBlocked = false;
      this.moveEnemy(enemy, stats, dt);
      if (this.phase !== 'playing') break;
    }
    removeWhere(this.enemyList, (enemy) => enemy.hp <= 0);
  }

  private moveEnemy(enemy: Enemy, stats: EnemyStats, dt: number): void {
    const { snow } = this.config.twist;
    const rowBefore = Math.floor(enemy.y);
    const depth = getDepth(this.grid, enemy.lane, rowBefore);
    const speed = stats.speedCellsPerSec * speedMultiplier(depth, snow.slowPerLayer, snow.maxDepth);
    let nextY = enemy.y + speed * dt;

    // Мышь не проходит сквозь постройку: она упирается в её верхний край.
    const ahead = findNearestAhead(enemy.lane, enemy.y, this.buildingList);
    if (ahead !== null && enemy.y <= ahead.row) nextY = Math.min(nextY, ahead.row);
    enemy.y = nextY;

    const rowAfter = Math.floor(nextY);
    if (stats.hasTorch && rowAfter !== rowBefore && burnLayer(this.grid, enemy.lane, rowAfter)) {
      this.eventQueue.push({ type: 'layerBurned', col: enemy.lane, row: rowAfter });
    }
    if (nextY >= this.grid.rows) this.reachTree(enemy, stats);
  }

  private reachTree(enemy: Enemy, stats: EnemyStats): void {
    // hp = 0 помечает мышь на удаление. Это не убийство: очки за неё не идут.
    enemy.hp = 0;
    this.livesLeft = Math.max(this.livesLeft - stats.livesStolen, 0);
    this.eventQueue.push({ type: 'lifeLost', livesLeft: this.livesLeft });
    if (this.livesLeft > 0) return;
    this.currentPhase = 'lost';
    this.eventQueue.push({ type: 'lost' });
  }

  private stepMelt(dt: number): void {
    const { melt } = this.config.twist;
    // Обратный обход: растаявшая постройка удаляется из списка прямо в цикле.
    for (let index = this.buildingList.length - 1; index >= 0; index -= 1) {
      const building = this.buildingList[index];
      if (building === undefined) continue;
      if (!this.config.balance.buildings[building.kind].melts) continue;
      let damage = baseMeltDamage(building.maxHeat, melt.baseRatePerSec, dt);
      if (this.isHeated(building)) {
        damage += auraDamage(building.maxHeat, melt.torchRatePerSec, dt);
      }
      this.damageBuilding(building, damage, 'melt');
    }
  }

  private isHeated(building: Building): boolean {
    const radius = this.config.twist.melt.torchRadiusCells;
    for (const torch of this.config.board.torches) {
      if (isWithinAura(torch, building, radius)) return true;
    }
    for (const enemy of this.enemyList) {
      if (!this.config.balance.enemies[enemy.kind].hasTorch) continue;
      if (isWithinAura({ col: enemy.lane, row: Math.floor(enemy.y) }, building, radius))
        return true;
    }
    return false;
  }

  private stepShooting(dt: number): void {
    const { snowman } = this.config.balance;
    for (const building of this.buildingList) {
      if (building.kind !== 'snowman') continue;
      building.cooldownSec = Math.max(building.cooldownSec - dt, 0);
      if (building.cooldownSec > 0 || !this.hasTargetAbove(building)) continue;
      this.projectileList.push({
        id: this.takeId(),
        lane: building.col,
        damage: snowman.damage,
        y: building.row + PROJECTILE_START_OFFSET,
      });
      building.cooldownSec = snowman.cooldownSec;
      this.eventQueue.push({ type: 'shot', lane: building.col });
    }
  }

  /** Есть ли на дорожке снеговика мышь, которая подошла к полю и ещё не прошла его. */
  private hasTargetAbove(building: Building): boolean {
    const lowestY = building.row + PROJECTILE_START_OFFSET;
    return this.enemyList.some(
      (enemy) => enemy.lane === building.col && this.isTargetable(enemy) && enemy.y <= lowestY,
    );
  }

  private stepProjectiles(dt: number): void {
    const speed = this.config.balance.snowman.projectileSpeedCellsPerSec;
    for (const projectile of this.projectileList) {
      const previousY = projectile.y;
      projectile.y = previousY - speed * dt;
      const target = this.findProjectileTarget(projectile.lane, projectile.y, previousY);
      if (target === null) continue;
      this.damageEnemy(target, projectile.damage);
      // Потраченный снежок уводится за пределы поля и удаляется ниже.
      projectile.y = Number.NEGATIVE_INFINITY;
    }
    removeWhere(this.projectileList, (projectile) => projectile.y < PROJECTILE_MIN_Y);
    removeWhere(this.enemyList, (enemy) => enemy.hp <= 0);
  }

  /** Самая нижняя мышь на дорожке, через которую снежок пролетел за этот шаг. */
  private findProjectileTarget(lane: number, newY: number, previousY: number): Enemy | null {
    let target: Enemy | null = null;
    for (const enemy of this.enemyList) {
      if (enemy.lane !== lane || !this.isTargetable(enemy)) continue;
      if (enemy.y < newY || enemy.y > previousY + HIT_TOLERANCE_CELLS) continue;
      if (target === null || enemy.y > target.y) target = enemy;
    }
    return target;
  }

  private stepWaveEnd(): void {
    if (this.currentWavePhase !== 'active') return;
    const wave = this.config.waves[this.waveIndex];
    if (wave === undefined) return;
    if (this.nextSpawnIndex < wave.spawns.length || this.enemyList.length > 0) return;

    this.eventQueue.push({ type: 'waveCleared', wave: this.waveNumber });
    if (this.waveIndex + 1 >= this.config.waves.length) {
      this.currentPhase = 'won';
      this.eventQueue.push({ type: 'won' });
      return;
    }
    this.waveIndex += 1;
    this.currentWavePhase = 'intermission';
    this.intermissionSec = this.config.balance.waves.intermissionSec;
  }

  // ---- Общие помощники ----

  private damageBuilding(building: Building, amount: number, cause: DestroyCause): void {
    const result = applyHeatDamage(building.heat, amount);
    building.heat = result.heat;
    if (!result.isDestroyed) return;
    const index = this.buildingList.indexOf(building);
    if (index >= 0) this.buildingList.splice(index, 1);
    this.eventQueue.push({ type: 'buildingDestroyed', id: building.id, cause });
  }

  private damageEnemy(enemy: Enemy, amount: number): void {
    enemy.hp = Math.max(enemy.hp - amount, 0);
    this.eventQueue.push({ type: 'enemyHit', id: enemy.id });
    if (enemy.hp > 0) return;
    this.killCount += 1;
    this.eventQueue.push({ type: 'enemyKilled', id: enemy.id, kind: enemy.kind });
  }

  private findBuilding(col: number, row: number): Building | null {
    return (
      this.buildingList.find((building) => building.col === col && building.row === row) ?? null
    );
  }

  /**
   * Можно ли стрелять по мыши. Она должна дойти до дистанции остановки у верхнего края поля:
   * иначе снеговик в верхнем ряду не видел бы мышь, которая его уже грызёт.
   */
  private isTargetable(enemy: Enemy): boolean {
    return enemy.hp > 0 && enemy.y >= -this.config.balance.blockDistanceCells;
  }

  /** Списывает снег. Допуск округления не должен увести запас в отрицательные доли. */
  private spendSnow(amount: number): void {
    this.snowAmount = Math.max(this.snowAmount - amount, 0);
  }

  private takeId(): number {
    const id = this.nextId;
    this.nextId += 1;
    return id;
  }
}
