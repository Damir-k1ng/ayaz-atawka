import type * as Phaser from 'phaser';
import { ART } from '../art/assetManifest';
import { MOUSE_BODY_R, MOUSE_TEX } from '../art/characters';
import { blockTextureKey, paintBlock, SNOWBALL_TEX, SNOWBALL_TEX_R } from '../art/props';
import { SLING } from '../config/sling';
import type { Vec2 } from '../sling/aim';
import { impactDamage } from '../sling/damage';
import type { BlockDef, BlockMaterial, LevelDef, MouseDef, MouseKind } from '../sling/level';

type Body = MatterJS.BodyType;
type Image = Phaser.GameObjects.Image;

/** Что случилось в мире за шаг. Сцена превращает это в очки, эффекты и звук. */
export type WorldEvent =
  | {
      readonly type: 'impact';
      readonly at: Vec2;
      readonly strength: number;
      readonly material: BlockMaterial | 'snow' | 'mouse';
    }
  | {
      readonly type: 'blockBroken';
      readonly at: Vec2;
      readonly material: BlockMaterial;
      readonly angle: number;
    }
  | { readonly type: 'mouseHurt'; readonly at: Vec2 }
  | {
      readonly type: 'mouseDefeated';
      readonly id: string;
      readonly kind: MouseKind;
      readonly at: Vec2;
    };

interface BlockEntity {
  readonly kind: 'block';
  readonly def: BlockDef;
  readonly body: Body;
  readonly view: Image;
  hp: number;
  isCracked: boolean;
}

interface MouseEntity {
  readonly kind: 'mouse';
  readonly def: MouseDef;
  readonly body: Body;
  readonly view: Image;
  hp: number;
  isHurt: boolean;
}

interface SnowballEntity {
  readonly kind: 'snowball';
  readonly body: Body;
  readonly view: Image;
}

type Entity = BlockEntity | MouseEntity | SnowballEntity;

function isPoint(value: unknown): value is Vec2 {
  return (
    typeof value === 'object' &&
    value !== null &&
    Number.isFinite(Reflect.get(value, 'x')) &&
    Number.isFinite(Reflect.get(value, 'y'))
  );
}

/**
 * Точка удара. Типы Phaser описывают pair.contacts как точки, но на деле там объекты
 * Matter.Contact вида { vertex, normalImpulse }: координаты лежат в vertex.
 * Если вершины нет, берём середину между телами.
 */
function contactPoint(
  pair: Phaser.Types.Physics.Matter.MatterCollisionPair,
  a: Body,
  b: Body,
): Vec2 {
  const contact: unknown = pair.contacts[0];
  const vertex: unknown =
    typeof contact === 'object' && contact !== null ? Reflect.get(contact, 'vertex') : null;
  if (isPoint(vertex)) return { x: vertex.x, y: vertex.y };
  return { x: (a.position.x + b.position.x) / 2, y: (a.position.y + b.position.y) / 2 };
}

/** Запас за краями мира: что улетело дальше, выбывает из игры. */
const OUT_MARGIN = 260;
/** Удары медленнее этого не дают ни звука, ни эффекта. */
const IMPACT_EVENT_MIN_SPEED = 3;
const DEPTH = { block: 20, ice: 21, mouse: 25, snowball: 30 } as const;

/**
 * Физический мир уровня: тела Matter и их картинки. Тела и картинки отдельны,
 * поэтому любой спрайт (код или файл из Higgsfield) встаёт на тело нужного размера.
 */
export class LevelWorld {
  private readonly scene: Phaser.Scene;
  private readonly layer: Phaser.GameObjects.Layer;
  private readonly level: LevelDef;
  private readonly entities = new Map<number, Entity>();
  private events: WorldEvent[] = [];
  private elapsedSec = 0;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, level: LevelDef) {
    this.scene = scene;
    this.layer = layer;
    this.level = level;
    const { width, groundY, height } = level.world;
    const depth = height - groundY;
    // Земля шире мира: снежок, упавший за край, катится, а не проваливается.
    scene.matter.add.rectangle(width / 2, groundY + depth, width + OUT_MARGIN * 4, depth * 2, {
      isStatic: true,
      label: 'ground',
      friction: 0.9,
    });
    for (const block of level.blocks) this.addBlock(block);
    for (const mouse of level.mice) this.addMouse(mouse);
  }

  launchSnowball(at: Vec2, velocity: Vec2): void {
    const rules = SLING.snowball;
    const body = this.scene.matter.add.circle(at.x, at.y, rules.radius, {
      label: 'snowball',
      density: rules.density,
      friction: rules.friction,
      restitution: rules.restitution,
      frictionAir: rules.airFriction,
    });
    this.scene.matter.body.setVelocity(
      body,
      this.scene.matter.vector.create(velocity.x, velocity.y),
    );
    const size = (SNOWBALL_TEX * rules.radius) / SNOWBALL_TEX_R;
    const view = this.scene.add
      .image(at.x, at.y, ART.snowball)
      .setDisplaySize(size, size)
      .setDepth(DEPTH.snowball);
    this.layer.add(view);
    this.entities.set(body.id, { kind: 'snowball', body, view });
  }

  /** Убирает снежки перед следующим выстрелом. Возвращает, где они лежали. */
  clearSnowballs(): Vec2[] {
    const removed: Vec2[] = [];
    for (const entity of [...this.entities.values()]) {
      if (entity.kind !== 'snowball') continue;
      removed.push({ x: entity.body.position.x, y: entity.body.position.y });
      this.remove(entity);
    }
    return removed;
  }

  /** Где летит снежок, который ещё движется. Нет такого — null. Камера ведёт его в портрете. */
  activeSnowball(): Vec2 | null {
    for (const entity of this.entities.values()) {
      if (entity.kind === 'snowball' && entity.body.speed > SLING.calmSpeed) {
        return { x: entity.body.position.x, y: entity.body.position.y };
      }
    }
    return null;
  }

  /** Все тела почти остановились (или уснули). */
  isCalm(): boolean {
    for (const entity of this.entities.values()) {
      if (!entity.body.isSleeping && entity.body.speed > SLING.calmSpeed) return false;
    }
    return true;
  }

  /** После шага физики: время, вылеты за край, картинки по телам. */
  afterStep(stepSec: number): void {
    this.elapsedSec += stepSec;
    const { width, height } = this.level.world;
    for (const entity of [...this.entities.values()]) {
      const { x, y } = entity.body.position;
      if (x < -OUT_MARGIN || x > width + OUT_MARGIN || y > height + OUT_MARGIN) {
        if (entity.kind === 'mouse') this.defeatMouse(entity);
        else this.remove(entity);
        continue;
      }
      entity.view.setPosition(x, y).setRotation(entity.body.angle);
    }
  }

  /** Начались столкновения: урон обоим телам каждой пары. */
  handleCollisions(pairs: readonly Phaser.Types.Physics.Matter.MatterCollisionPair[]): void {
    for (const pair of pairs) {
      const a = pair.bodyA.parent;
      const b = pair.bodyB.parent;
      // Полная относительная скорость, а не проекция на нормаль: кувыркающиеся блоки
      // бьют вскользь, и по нормали удар почти всегда выходил бы нулевым.
      const relative = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
      const entityA = this.entities.get(a.id);
      const entityB = this.entities.get(b.id);
      this.reportImpact(entityA ?? entityB, relative, contactPoint(pair, a, b));
      if (this.elapsedSec < SLING.damageGraceSec) continue;
      if (entityA !== undefined) this.damage(entityA, relative, b);
      if (entityB !== undefined) this.damage(entityB, relative, a);
    }
  }

  drainEvents(): WorldEvent[] {
    const drained = this.events;
    this.events = [];
    return drained;
  }

  private reportImpact(entity: Entity | undefined, speed: number, at: Vec2): void {
    if (speed < IMPACT_EVENT_MIN_SPEED || entity === undefined) return;
    const material =
      entity.kind === 'block' ? entity.def.material : entity.kind === 'mouse' ? 'mouse' : 'snow';
    this.events.push({ type: 'impact', at: { x: at.x, y: at.y }, strength: speed, material });
  }

  private damage(entity: Entity, relativeSpeed: number, other: Body): void {
    // Тело могло быть удалено ударом из той же пачки столкновений.
    if (entity.kind === 'snowball' || !this.entities.has(entity.body.id)) return;
    const otherMass = other.isStatic ? Number.POSITIVE_INFINITY : other.mass;
    const amount = impactDamage(relativeSpeed, otherMass, SLING.impact);
    if (amount <= 0) return;
    entity.hp -= amount;
    if (entity.kind === 'block') this.damageBlock(entity);
    else this.damageMouse(entity);
  }

  private damageBlock(entity: BlockEntity): void {
    const { def } = entity;
    if (entity.hp <= 0) {
      const at = { x: entity.body.position.x, y: entity.body.position.y };
      this.events.push({
        type: 'blockBroken',
        at,
        material: def.material,
        angle: entity.body.angle,
      });
      this.remove(entity);
      return;
    }
    if (!entity.isCracked && entity.hp < SLING.materials[def.material].hp / 2) {
      entity.isCracked = true;
      entity.view
        .setTexture(blockTextureKey(def.material, def.width, def.height, true))
        .setDisplaySize(def.width, def.height);
    }
  }

  private damageMouse(entity: MouseEntity): void {
    if (entity.hp <= 0) {
      this.defeatMouse(entity);
      return;
    }
    if (!entity.isHurt) {
      entity.isHurt = true;
      entity.view.setTexture(ART.mouseHurt[entity.def.kind]);
    }
    this.events.push({
      type: 'mouseHurt',
      at: { x: entity.body.position.x, y: entity.body.position.y },
    });
  }

  private defeatMouse(entity: MouseEntity): void {
    this.events.push({
      type: 'mouseDefeated',
      id: entity.def.id,
      kind: entity.def.kind,
      at: { x: entity.body.position.x, y: entity.body.position.y },
    });
    this.remove(entity);
  }

  private remove(entity: Entity): void {
    this.entities.delete(entity.body.id);
    this.scene.matter.world.remove(entity.body);
    this.wakeAll();
    this.scene.tweens.killTweensOf(entity.view);
    entity.view.destroy();
  }

  /**
   * Будит все тела. Matter не будит спящие тела, когда из-под них убирают опору,
   * и доска с мышью осталась бы висеть в воздухе. Делает то же, что Matter.Sleeping.set(body, false):
   * Phaser не отдаёт этот модуль наружу.
   */
  private wakeAll(): void {
    for (const { body } of this.entities.values()) {
      if (!body.isSleeping) continue;
      body.isSleeping = false;
      Reflect.set(body, 'sleepCounter', 0);
    }
  }

  private addBlock(def: BlockDef): void {
    const rules = SLING.materials[def.material];
    const body = this.scene.matter.add.rectangle(def.x, def.y, def.width, def.height, {
      label: `block-${def.material}`,
      angle: def.angle,
      density: rules.density,
      friction: rules.friction,
      restitution: rules.restitution,
    });
    paintBlock(this.scene, def.material, def.width, def.height);
    const view = this.scene.add
      .image(def.x, def.y, blockTextureKey(def.material, def.width, def.height, false))
      .setDisplaySize(def.width, def.height)
      .setRotation(def.angle)
      .setDepth(def.material === 'ice' ? DEPTH.ice : DEPTH.block);
    this.layer.add(view);
    this.entities.set(body.id, { kind: 'block', def, body, view, hp: rules.hp, isCracked: false });
  }

  private addMouse(def: MouseDef): void {
    const rules = SLING.mice[def.kind];
    const body = this.scene.matter.add.circle(def.x, def.y, rules.radius, {
      label: `mouse-${def.id}`,
      density: rules.density,
      friction: 0.8,
      restitution: 0.15,
    });
    const view = this.scene.add.image(def.x, def.y, ART.mouse[def.kind]).setDepth(DEPTH.mouse);
    // Файл из Higgsfield может быть любого размера: масштаб считаем от ширины текстуры.
    const scale = (rules.radius / MOUSE_BODY_R) * (MOUSE_TEX / view.width);
    view.setScale(scale);
    this.layer.add(view);
    // Мыши «дышат»: сцена живая даже в покое.
    this.scene.tweens.add({
      targets: view,
      scaleY: scale * 1.05,
      scaleX: scale * 0.97,
      duration: 700 + Math.random() * 300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.entities.set(body.id, { kind: 'mouse', def, body, view, hp: rules.hp, isHurt: false });
  }
}
