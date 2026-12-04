import type * as Phaser from 'phaser';
import { ART } from '../art/assetManifest';
import { FONT_FAMILY, toCssColor } from '../config/gameConfig';
import { formatPoints } from '../core/formatPoints';
import type { Vec2 } from '../sling/aim';

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;

const DEPTH_PARTICLES = 45;
const DEPTH_TEXT = 50;
const GRAVITY = 900;

/** Частицы разрушения, облачка снега, искры и всплывающие очки. */
export class Fx {
  private readonly scene: Phaser.Scene;
  private readonly layer: Phaser.GameObjects.Layer;
  private readonly woodChips: Emitter;
  private readonly iceShards: Emitter;
  private readonly puffs: Emitter;
  private readonly sparks: Emitter;
  private readonly flakes: Emitter;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer) {
    this.scene = scene;
    this.layer = layer;
    const debris = {
      emitting: false,
      lifespan: { min: 700, max: 1300 },
      speed: { min: 180, max: 520 },
      angle: { min: 200, max: 340 },
      gravityY: GRAVITY,
      rotate: { min: 0, max: 360 },
      scale: { start: 1.1, end: 0.6 },
      alpha: { start: 1, end: 0 },
    };
    this.woodChips = this.emitter(ART.fx.woodChip, debris);
    this.iceShards = this.emitter(ART.fx.iceShard, { ...debris, speed: { min: 220, max: 620 } });
    this.puffs = this.emitter(ART.fx.puff, {
      emitting: false,
      lifespan: { min: 500, max: 900 },
      speed: { min: 40, max: 160 },
      scale: { start: 0.6, end: 1.6 },
      alpha: { start: 0.9, end: 0 },
    });
    this.sparks = this.emitter(ART.fx.spark, {
      emitting: false,
      lifespan: { min: 400, max: 900 },
      speed: { min: 120, max: 380 },
      scale: { start: 1.2, end: 0 },
      rotate: { min: 0, max: 360 },
      blendMode: 'ADD',
    });
    this.flakes = this.emitter(ART.fx.flake, {
      emitting: false,
      lifespan: { min: 400, max: 800 },
      speed: { min: 60, max: 260 },
      gravityY: GRAVITY * 0.4,
      scale: { start: 1, end: 0.2 },
      alpha: { start: 1, end: 0 },
    });
  }

  blockBroken(at: Vec2, material: 'wood' | 'ice'): void {
    if (material === 'wood') this.woodChips.explode(14, at.x, at.y);
    else {
      this.iceShards.explode(18, at.x, at.y);
      this.sparks.explode(6, at.x, at.y);
    }
    this.flakes.explode(10, at.x, at.y);
  }

  snowHit(at: Vec2, strength: number): void {
    this.flakes.explode(Math.min(24, Math.round(4 + strength * 1.5)), at.x, at.y);
  }

  mouseDefeated(at: Vec2): void {
    this.puffs.explode(8, at.x, at.y);
    this.sparks.explode(14, at.x, at.y);
    this.flakes.explode(16, at.x, at.y);
  }

  poof(at: Vec2): void {
    this.puffs.explode(5, at.x, at.y);
  }

  /** Всплывающая надпись очков над местом события. */
  score(at: Vec2, points: number, color: number): void {
    const text = this.scene.add
      .text(at.x, at.y - 20, formatPoints(points), {
        fontFamily: FONT_FAMILY,
        fontSize: points >= 5000 ? '44px' : '30px',
        fontStyle: 'bold',
        color: toCssColor(color),
        stroke: '#0b1026',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH_TEXT);
    this.layer.add(text);
    this.scene.tweens.add({
      targets: text,
      y: at.y - 110,
      alpha: { from: 1, to: 0 },
      scale: { from: 0.6, to: 1.15 },
      duration: 1200,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        text.destroy();
      },
    });
  }

  shake(strength: number): void {
    this.scene.cameras.main.shake(180, Math.min(0.012, 0.002 + strength * 0.0006));
  }

  private emitter(
    texture: string,
    config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig,
  ): Emitter {
    const emitter = this.scene.add.particles(0, 0, texture, config).setDepth(DEPTH_PARTICLES);
    this.layer.add(emitter);
    return emitter;
  }
}
