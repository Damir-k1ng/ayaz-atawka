import type * as Phaser from 'phaser';
import { ART } from '../art/assetManifest';
import { blockTextureKey, paintBlock, snowballDisplaySize } from '../art/props';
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
  /** Масштаб картинки в покое: от него считаются «дыхание» и сжатие при ударе. */
  readonly baseScale: number;
  /** Звёздочки над головой оглушённой мыши. */
  readonly dizzy: Image[];
  readonly shadow: Image;
  hp: number;
  isHurt: boolean;
}

interface SnowballEntity {
  readonly kind: 'snowball';
  readonly body: Body;
  readonly view: Image;
  readonly shadow: Image;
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
const DEPTH = { shadow: 11, block: 20, ice: 21, mouse: 25, snowball: 30, dizzy: 32 } as const;
/** На какой высоте над снегом тень пропадает совсем. */
const SHADOW_FADE_HEIGHT = 380;
const SHADOW_ALPHA = 0.85;
/** Картинка мыши чуть выше тела: уши и шапка выступают над прямоугольником. */
const MOUSE_VISUAL_SCALE = 1.1;
/** Скругление углов тела мыши — доля ширины: мышь может и стоять, и катиться. */
const MOUSE_CHAMFER = 0.35;
const HURT_TINT = 0xffb4b4;
const DIZZY_STARS = 3;
const DIZZY_RADIUS = 22;
const DIZZY_SPEED = 5;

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
    const size = snowballDisplaySize(this.scene, rules.radius);
    const view = this.scene.add
      .image(at.x, at.y, ART.snowball)
      .setDisplaySize(size, size)
      .setDepth(DEPTH.snowball);
    this.layer.add(view);
    const shadow = this.addShadow();
    this.placeShadow(shadow, body);
    this.entities.set(body.id, { kind: 'snowball', body, view, shadow });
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
      if (entity.kind !== 'block') this.placeShadow(entity.shadow, entity.body);
      if (entity.kind === 'mouse') this.spinDizzy(entity);
    }
  }

  /** Тень лежит на снегу под телом и бледнеет и сжимается, чем выше тело. */
  private placeShadow(shadow: Image, body: Body): void {
    const groundY = this.level.world.groundY;
    const height = Math.max(0, groundY - body.bounds.max.y);
    const closeness = Math.max(0, 1 - height / SHADOW_FADE_HEIGHT);
    const width = (body.bounds.max.x - body.bounds.min.x) * (0.6 + 0.6 * closeness);
    shadow
      .setPosition(body.position.x, groundY + 4)
      .setDisplaySize(width, width * 0.2)
      .setAlpha(SHADOW_ALPHA * closeness);
  }

  private addShadow(): Image {
    const shadow = this.scene.add.image(0, 0, ART.fx.shadow).setDepth(DEPTH.shadow);
    this.layer.add(shadow);
    return shadow;
  }

  /** Звёздочки кружат над головой оглушённой мыши. */
  private spinDizzy(entity: MouseEntity): void {
    if (entity.dizzy.length === 0) return;
    const top = entity.body.position.y - SLING.mice[entity.def.kind].height * 0.62;
    entity.dizzy.forEach((star, index) => {
      const angle = this.elapsedSec * DIZZY_SPEED + (index * Math.PI * 2) / entity.dizzy.length;
      star.setPosition(
        entity.body.position.x + Math.cos(angle) * DIZZY_RADIUS,
        top + Math.sin(angle) * DIZZY_RADIUS * 0.35,
      );
    });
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
    this.squash(entity);
    if (!entity.isHurt) {
      entity.isHurt = true;
      this.showHurt(entity);
    }
    this.events.push({
      type: 'mouseHurt',
      at: { x: entity.body.position.x, y: entity.body.position.y },
    });
  }

  /** Короткое сжатие от удара: картинка «проседает» и пружинит обратно. */
  private squash(entity: MouseEntity): void {
    const { view, baseScale } = entity;
    this.scene.tweens.add({
      targets: view,
      scaleX: baseScale * 1.25,
      scaleY: baseScale * 0.78,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  /**
   * Ранение. У нарисованных кодом мышей есть своя «раненая» картинка; спрайт из файла
   * остаётся тем же персонажем, а ранение видно по румянцу и звёздочкам над головой.
   */
  private showHurt(entity: MouseEntity): void {
    const hurtKey = ART.mouseHurt[entity.def.kind];
    if (this.scene.textures.exists(hurtKey)) {
      entity.view.setTexture(hurtKey);
      return;
    }
    entity.view.setTint(HURT_TINT);
    for (let i = 0; i < DIZZY_STARS; i += 1) {
      const star = this.scene.add.image(0, 0, ART.fx.spark).setDepth(DEPTH.dizzy).setScale(0.8);
      this.layer.add(star);
      entity.dizzy.push(star);
    }
    this.spinDizzy(entity);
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
    if (entity.kind !== 'block') entity.shadow.destroy();
    if (entity.kind === 'mouse') for (const star of entity.dizzy) star.destroy();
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
    const body = this.scene.matter.add.rectangle(def.x, def.y, rules.width, rules.height, {
      label: `mouse-${def.id}`,
      chamfer: { radius: rules.width * MOUSE_CHAMFER },
      // Плотность из массы: сколько бы ни весила форма тела, мышь весит как задано в балансе.
      density: rules.mass / (rules.width * rules.height),
      friction: 0.8,
      restitution: 0.15,
    });
    const view = this.scene.add.image(def.x, def.y, ART.mouse[def.kind]).setDepth(DEPTH.mouse);
    // Картинка любого размера (код или файл Higgsfield) подгоняется по высоте тела.
    const baseScale = (rules.height * MOUSE_VISUAL_SCALE) / view.height;
    view.setScale(baseScale);
    this.layer.add(view);
    // Мыши «дышат»: сцена живая даже в покое.
    this.scene.tweens.add({
      targets: view,
      scaleY: baseScale * 1.04,
      scaleX: baseScale * 0.98,
      duration: 700 + Math.random() * 300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.entities.set(body.id, {
      kind: 'mouse',
      def,
      body,
      view,
      baseScale,
      dizzy: [],
      shadow: this.addShadow(),
      hp: rules.hp,
      isHurt: false,
    });
  }
}
