import * as Phaser from 'phaser';
import { ART } from '../art/assetManifest';
import { AYAZ_TEX_H } from '../art/characters';
import { SLING_TEX_H, SLING_TEX_W, SLING_TIPS, SNOWBALL_TEX, SNOWBALL_TEX_R } from '../art/props';
import { SLING } from '../config/sling';
import { clampPull, launchVelocity, predictPath, type Vec2 } from '../sling/aim';
import type { LevelDef } from '../sling/level';

export interface SlingshotCallbacks {
  /** Игрок схватил снежок. */
  readonly onGrab: () => void;
  /** Натяжение изменилось заметно: 0..1 от максимума. */
  readonly onStretch: (ratio: number) => void;
  /** Игрок отпустил с достаточным натяжением. false — сцена выстрел не приняла. */
  readonly onRelease: (from: Vec2, velocity: Vec2) => boolean;
}

const DEPTH = {
  backBand: 27,
  pouch: 28,
  frontBand: 31,
  sling: 26,
  ayaz: 24,
  dots: 40,
  queue: 25,
} as const;
const BAND_COLOR = 0x5a2d1a;
const BAND_WIDTH = 7;
const SINK_INTO_SNOW = 14;
const AYAZ_OFFSET_X = -175;
const DOT_COUNT = 16;
const STRETCH_SOUND_STEP = 0.18;
const QUEUE_SPACING = 30;
/** Очередь снежков лежит перед героем, у основания рогатки. */
const QUEUE_OFFSET_X = -62;

/**
 * Рогатка с героем: рисует резинку и пунктир траектории, ловит натяжение мышью и пальцем.
 * Правил выстрела здесь нет — только жест; разрешение стрелять даёт сцена через setReady.
 */
export class Slingshot {
  private readonly scene: Phaser.Scene;
  private readonly callbacks: SlingshotCallbacks;
  private readonly anchor: Vec2;
  private readonly tipLeft: Vec2;
  private readonly tipRight: Vec2;
  private readonly backBand: Phaser.GameObjects.Graphics;
  private readonly frontBand: Phaser.GameObjects.Graphics;
  private readonly pouch: Phaser.GameObjects.Image;
  private readonly ayaz: Phaser.GameObjects.Image;
  private readonly dots: Phaser.GameObjects.Image[] = [];
  private readonly queue: Phaser.GameObjects.Image[] = [];
  private isReady = false;
  private pointerId: number | null = null;
  /** Схватили не за снежок: тянем относительно точки касания. */
  private dragOrigin: Vec2 | null = null;
  private pull: Vec2 = { x: 0, y: 0 };
  private lastStretchStep = 0;

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Layer,
    level: LevelDef,
    callbacks: SlingshotCallbacks,
  ) {
    this.scene = scene;
    this.callbacks = callbacks;
    this.anchor = { x: level.sling.x, y: level.sling.y };
    const groundY = level.world.groundY;
    const slingTop = groundY + SINK_INTO_SNOW - SLING_TEX_H;
    const slingLeft = level.sling.x - SLING_TEX_W / 2;
    this.tipLeft = { x: slingLeft + SLING_TIPS.left.x, y: slingTop + SLING_TIPS.left.y };
    this.tipRight = { x: slingLeft + SLING_TIPS.right.x, y: slingTop + SLING_TIPS.right.y };

    const sling = scene.add
      .image(level.sling.x, groundY + SINK_INTO_SNOW, ART.sling)
      .setOrigin(0.5, 1)
      .setDisplaySize(SLING_TEX_W, SLING_TEX_H)
      .setDepth(DEPTH.sling);
    this.ayaz = scene.add
      .image(level.sling.x + AYAZ_OFFSET_X, groundY + 8, ART.ayaz)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.ayaz);
    // Файл героя может быть любого размера: подгоняем по высоте, пропорции сохраняются.
    this.ayaz.setScale(AYAZ_TEX_H / this.ayaz.height);
    this.backBand = scene.add.graphics().setDepth(DEPTH.backBand);
    this.frontBand = scene.add.graphics().setDepth(DEPTH.frontBand);
    const snowballSize = (SNOWBALL_TEX * SLING.snowball.radius) / SNOWBALL_TEX_R;
    this.pouch = scene.add
      .image(this.anchor.x, this.anchor.y, ART.snowball)
      .setDisplaySize(snowballSize, snowballSize)
      .setDepth(DEPTH.pouch);
    for (let i = 0; i < DOT_COUNT; i += 1) {
      this.dots.push(scene.add.image(0, 0, ART.fx.flake).setDepth(DEPTH.dots).setVisible(false));
    }
    for (let i = 0; i < level.shots; i += 1) {
      this.queue.push(
        scene.add
          .image(level.sling.x + QUEUE_OFFSET_X - i * QUEUE_SPACING, groundY - 12, ART.snowball)
          .setDisplaySize(snowballSize * 0.8, snowballSize * 0.8)
          .setDepth(DEPTH.queue),
      );
    }
    layer.add([
      sling,
      this.ayaz,
      this.backBand,
      this.frontBand,
      this.pouch,
      ...this.dots,
      ...this.queue,
    ]);

    // Герой спокойно дышит.
    scene.tweens.add({
      targets: this.ayaz,
      scaleY: this.ayaz.scaleY * 1.02,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.handleDown);
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.handleMove);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.handleUp);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.handleUp);
    this.redraw();
  }

  get restPoint(): Vec2 {
    return this.anchor;
  }

  /** Сцена разрешает (или запрещает) натягивать. shotsLeft — снежки, включая заряженный. */
  setReady(isReady: boolean, shotsLeft: number): void {
    this.isReady = isReady && shotsLeft > 0;
    // Заряженный снежок лежит в рогатке, остальные — в очереди у ног героя.
    const waiting = this.isReady ? shotsLeft - 1 : shotsLeft;
    this.queue.forEach((ball, index) => ball.setVisible(index < waiting));
    this.pouch.setVisible(this.isReady);
    if (!this.isReady) this.cancelDrag();
    this.redraw();
  }

  destroy(): void {
    this.scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.handleDown);
    this.scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.handleMove);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.handleUp);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.handleUp);
  }

  private toWorld(pointer: Phaser.Input.Pointer): Vec2 {
    const point = pointer.positionToCamera(this.scene.cameras.main);
    if (point instanceof Phaser.Math.Vector2) return { x: point.x, y: point.y };
    return { x: pointer.worldX, y: pointer.worldY };
  }

  private readonly handleDown = (
    pointer: Phaser.Input.Pointer,
    over: readonly Phaser.GameObjects.GameObject[],
  ): void => {
    // Нажатие на кнопку интерфейса — не натяжение.
    if (!this.isReady || this.pointerId !== null || over.length > 0) return;
    const at = this.toWorld(pointer);
    const isOnSnowball =
      Phaser.Math.Distance.Between(at.x, at.y, this.anchor.x, this.anchor.y) <= SLING.grabRadius;
    this.pointerId = pointer.id;
    this.dragOrigin = isOnSnowball ? null : at;
    this.lastStretchStep = 0;
    this.updatePull(at);
    this.callbacks.onGrab();
  };

  private readonly handleMove = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.id !== this.pointerId) return;
    this.updatePull(this.toWorld(pointer));
  };

  private readonly handleUp = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.id !== this.pointerId) return;
    const velocity = launchVelocity(this.pull, SLING.aim);
    const from = { x: this.anchor.x + this.pull.x, y: this.anchor.y + this.pull.y };
    this.cancelDrag();
    if (velocity === null || !this.callbacks.onRelease(from, velocity)) return;
    this.pouch.setVisible(false);
    this.scene.tweens.add({
      targets: this.ayaz,
      angle: { from: -6, to: 0 },
      duration: 260,
      ease: 'Back.easeOut',
    });
  };

  private updatePull(pointer: Vec2): void {
    const target =
      this.dragOrigin === null
        ? pointer
        : {
            x: this.anchor.x + pointer.x - this.dragOrigin.x,
            y: this.anchor.y + pointer.y - this.dragOrigin.y,
          };
    this.pull = clampPull(this.anchor, target, SLING.aim.maxPull);
    const ratio = Math.hypot(this.pull.x, this.pull.y) / SLING.aim.maxPull;
    const step = Math.floor(ratio / STRETCH_SOUND_STEP);
    if (step !== this.lastStretchStep) {
      this.lastStretchStep = step;
      this.callbacks.onStretch(ratio);
    }
    this.redraw();
  }

  private cancelDrag(): void {
    this.pointerId = null;
    this.dragOrigin = null;
    this.pull = { x: 0, y: 0 };
    this.redraw();
  }

  private redraw(): void {
    const pouchAt = { x: this.anchor.x + this.pull.x, y: this.anchor.y + this.pull.y };
    this.pouch.setPosition(pouchAt.x, pouchAt.y);
    const bandEnd = this.isReady ? pouchAt : this.anchor;
    this.backBand
      .clear()
      .lineStyle(BAND_WIDTH, BAND_COLOR, 1)
      .lineBetween(this.tipRight.x, this.tipRight.y, bandEnd.x, bandEnd.y);
    this.frontBand
      .clear()
      .lineStyle(BAND_WIDTH + 1, BAND_COLOR, 1)
      .lineBetween(this.tipLeft.x, this.tipLeft.y, bandEnd.x, bandEnd.y);
    this.drawTrajectory(pouchAt);
  }

  private drawTrajectory(from: Vec2): void {
    const velocity = this.pointerId === null ? null : launchVelocity(this.pull, SLING.aim);
    const points =
      velocity === null
        ? []
        : predictPath(
            from,
            velocity,
            SLING.flight,
            SLING.trajectory.steps,
            SLING.trajectory.stride,
          );
    this.dots.forEach((dot, index) => {
      const point = points[index];
      if (point === undefined) {
        dot.setVisible(false);
        return;
      }
      const fade = 1 - index / this.dots.length;
      dot
        .setVisible(true)
        .setPosition(point.x, point.y)
        .setAlpha(0.35 + 0.65 * fade)
        .setScale(0.5 + 0.6 * fade);
    });
  }
}
