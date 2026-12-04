import * as Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { SKY_TOP } from '../art/environment';
import { PALETTE } from '../config/gameConfig';
import { PHYSICS_STEP_MS, SLING } from '../config/sling';
import { FixedStep } from '../core/FixedStep';
import { i18n } from '../core/I18n';
import { setLevelResult } from '../core/RunState';
import { nextScene, SCENES, type FlowEvent } from '../core/SceneFlow';
import { getTelegram } from '../core/services';
import { buildBackdrop, type Backdrop } from '../level/Backdrop';
import { Fx } from '../level/Fx';
import { LevelHud } from '../level/LevelHud';
import { LevelWorld, type WorldEvent } from '../level/LevelWorld';
import { Slingshot } from '../level/Slingshot';
import type { Vec2 } from '../sling/aim';
import { clampCenterX, frameFor, uiScaleFor, type CameraFrame } from '../sling/camera';
import type { LevelDef } from '../sling/level';
import { LEVEL_1 } from '../sling/level1';
import { LevelRun } from '../sling/LevelRun';

const MS_PER_SEC = 1000;
const MAX_FRAME_SEC = 0.1;
/** В портрете рогатка стоит у левого края кадра с таким отступом (пиксели мира). */
const AIM_MARGIN_LEFT = 300;
/** Камера в полёте смотрит чуть вперёд снежка (доля видимой ширины). */
const FOLLOW_LEAD = 0.15;
/** Скорость, с которой камера догоняет цель (доля пути за секунду). */
const FOLLOW_RATE = 4;
const INTRO_MS = 1500;
const INTRO_ZOOM = 1.55;
const RESULT_DELAY_MS = 2000;
const BANNER_MS = 1400;
const IMPACT_FX_MIN = 5;
const IMPACT_SOUND_SCALE = 14;
const DEFEAT_SHAKE = 8;

/** Всё, что живёт ровно один заход на уровень. */
interface LevelSession {
  readonly level: LevelDef;
  readonly rules: LevelRun;
  readonly world: LevelWorld;
  readonly sling: Slingshot;
  readonly fx: Fx;
  readonly hud: LevelHud;
  readonly sfx: Sfx;
  readonly backdrop: Backdrop;
  readonly uiCamera: Phaser.Cameras.Scene2D.Camera;
  readonly fixedStep: FixedStep;
  frame: CameraFrame;
  isIntroDone: boolean;
  isFinished: boolean;
}

/**
 * Уровень с рогаткой. Правила — в LevelRun, физика — в LevelWorld (Matter),
 * жест — в Slingshot. Сцена связывает их, двигает время и показывает итог.
 */
export class SlingScene extends Phaser.Scene {
  private session: LevelSession | null = null;
  /** Переход уже запрошен: второй (кнопка в тот же кадр, что и таймер итога) игнорируется. */
  private isLeaving = false;

  constructor() {
    super({
      key: SCENES.battle,
      physics: {
        default: 'matter',
        matter: {
          gravity: { x: SLING.gravity.x, y: SLING.gravity.y },
          enableSleeping: true,
          // Шаг мира делает сцена через FixedStep: игра одинакова на 30 и на 144 FPS.
          autoUpdate: false,
          positionIterations: 10,
          velocityIterations: 8,
        },
      },
    });
  }

  create(): void {
    this.isLeaving = false;
    // Данные уровня проверены при запуске игры (main.ts).
    const level = LEVEL_1;

    const worldLayer = this.add.layer();
    const hudLayer = this.add.layer().setDepth(1000);
    const uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    uiCamera.ignore(worldLayer);
    this.cameras.main.setBackgroundColor(SKY_TOP).ignore(hudLayer);

    const backdrop = buildBackdrop(this, worldLayer, level);
    const rules = new LevelRun({
      shots: level.shots,
      mice: level.mice,
      scoring: SLING.scoring,
      timing: SLING.timing,
    });
    const session: LevelSession = {
      level,
      rules,
      world: new LevelWorld(this, worldLayer, level),
      sling: new Slingshot(this, worldLayer, level, {
        onGrab: this.handleGrab,
        onStretch: this.handleStretch,
        onRelease: this.handleRelease,
      }),
      fx: new Fx(this, worldLayer),
      hud: new LevelHud(this, hudLayer, level.mice, {
        onRestart: () => {
          this.restart();
        },
        onMenu: () => {
          this.leave('toMenu');
        },
      }),
      sfx: new Sfx(this),
      backdrop,
      uiCamera,
      fixedStep: new FixedStep(PHYSICS_STEP_MS / MS_PER_SEC, MAX_FRAME_SEC),
      frame: frameFor(this.scale.width, this.scale.height, level.world),
      isIntroDone: false,
      isFinished: false,
    };
    this.session = session;
    // Кнопки лежат в слое интерфейса; камера мира не должна их видеть и ловить по ним нажатия.
    this.cameras.main.ignore(hudLayer.getChildren());
    session.sling.setReady(false, rules.shotsLeft);

    this.matter.world.on(Phaser.Physics.Matter.Events.COLLISION_START, this.handleCollisions);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize);
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);

    this.handleResize();
    this.playIntro(session);
  }

  override update(_timeMs: number, deltaMs: number): void {
    const session = this.session;
    if (session === null) return;
    session.fixedStep.advance(deltaMs / MS_PER_SEC, this.stepWorld);
    this.followAction(session, deltaMs / MS_PER_SEC);
  }

  // ---- Время и мир ----

  private readonly stepWorld = (stepSec: number): void => {
    const session = this.session;
    if (session === null) return;
    const { rules, world } = session;
    this.matter.world.step(PHYSICS_STEP_MS);
    world.afterStep(stepSec);
    for (const event of world.drainEvents()) this.applyWorldEvent(session, event);
    session.hud.setScore(rules.score);

    if (rules.phase === 'flying') {
      const snowball = world.activeSnowball();
      if (snowball !== null) session.fx.trail(snowball);
    }

    const before = rules.phase;
    rules.update(stepSec, world.isCalm());
    if (before === 'flying' && rules.phase === 'aiming') {
      for (const at of world.clearSnowballs()) session.fx.poof(at);
      session.sling.setReady(session.isIntroDone, rules.shotsLeft);
    }
    if (rules.isOver && !session.isFinished) this.finish(session);
  };

  private applyWorldEvent(session: LevelSession, event: WorldEvent): void {
    const { fx, sfx, rules, hud } = session;
    switch (event.type) {
      case 'impact':
        if (event.strength >= IMPACT_FX_MIN) fx.snowHit(event.at, event.strength);
        sfx.play(
          event.material === 'mouse' ? 'squeak' : 'thud',
          event.strength / IMPACT_SOUND_SCALE,
        );
        break;
      case 'blockBroken': {
        const points = rules.breakBlock(event.material);
        fx.blockBroken(event.at, event.material);
        if (points > 0) fx.score(event.at, points, PALETTE.snow);
        sfx.play(event.material === 'wood' ? 'woodBreak' : 'iceBreak');
        getTelegram().haptic('light');
        break;
      }
      case 'mouseHurt':
        sfx.play('squeak');
        break;
      case 'mouseDefeated': {
        const points = rules.defeatMouse(event.id);
        fx.mouseDefeated(event.at);
        fx.shake(DEFEAT_SHAKE);
        if (points > 0) fx.score(event.at, points, PALETTE.gold);
        hud.markMouseDefeated(event.id);
        sfx.play('mousePop');
        getTelegram().haptic('heavy');
        break;
      }
    }
  }

  private finish(session: LevelSession): void {
    session.isFinished = true;
    session.sling.setReady(false, 0);
    const result = session.rules.result();
    setLevelResult(result);
    const isVictory = result?.outcome === 'won';
    session.hud.showBanner(
      i18n.t(isVictory ? 'level.won' : 'level.lost'),
      isVictory ? PALETTE.gold : PALETTE.snow,
      BANNER_MS,
    );
    session.sfx.play(isVictory ? 'win' : 'lose');
    if (isVictory) {
      session.sling.celebrate();
      const { level } = session;
      session.fx.celebrate(
        { x: level.world.width * 0.7, y: level.world.groundY - 320 },
        level.world.width * 0.5,
      );
    } else {
      session.sling.mourn();
    }
    getTelegram().haptic(isVictory ? 'success' : 'error');
    // Таймер сцены снимается при выходе, поэтому «Заново» до конца паузы безопасно.
    this.time.delayedCall(RESULT_DELAY_MS, () => {
      this.leave('battleEnded');
    });
  }

  // ---- Камеры ----

  /** Где стоит камера, пока игрок целится: весь уровень или (в портрете) рогатка у левого края. */
  private aimCenterX(session: LevelSession): number {
    const { frame, level } = session;
    if (!frame.isFollow) return level.world.width / 2;
    const x = level.sling.x - AIM_MARGIN_LEFT + frame.visibleWidth / 2;
    return clampCenterX(x, frame.visibleWidth, level.world.width);
  }

  /**
   * В портрете камера ведёт снежок, а после выстрела плавно возвращается к рогатке.
   * На широком экране весь уровень и так в кадре: камера стоит.
   */
  private followAction(session: LevelSession, deltaSec: number): void {
    if (!session.isIntroDone) return;
    const camera = this.cameras.main;
    const { frame, level } = session;
    let targetX = this.aimCenterX(session);
    if (frame.isFollow && session.rules.phase === 'flying') {
      const snowball = session.world.activeSnowball();
      targetX =
        snowball === null
          ? camera.midPoint.x
          : clampCenterX(
              snowball.x + frame.visibleWidth * FOLLOW_LEAD,
              frame.visibleWidth,
              level.world.width,
            );
    }
    const blend = Math.min(1, deltaSec * FOLLOW_RATE);
    const x = camera.midPoint.x + (targetX - camera.midPoint.x) * blend;
    camera.centerOn(x, frame.centerY);
  }

  /** Пролёт камеры: крупно крепость, затем кадр для прицеливания. Стрелять можно после пролёта. */
  private playIntro(session: LevelSession): void {
    const camera = this.cameras.main;
    const { level, frame } = session;
    const fortressX = level.blocks.reduce((sum, block) => sum + block.x, 0) / level.blocks.length;
    camera.setZoom(frame.zoom * INTRO_ZOOM).centerOn(fortressX, level.world.groundY - 200);
    session.hud.showBanner(i18n.t('level.title'), PALETTE.snow, BANNER_MS);
    camera.zoomTo(frame.zoom, INTRO_MS, 'Sine.easeInOut');
    camera.pan(
      this.aimCenterX(session),
      frame.centerY,
      INTRO_MS,
      'Sine.easeInOut',
      false,
      (_camera, progress) => {
        if (progress < 1 || this.session !== session) return;
        session.isIntroDone = true;
        // Экран мог смениться во время пролёта: берём кадр по текущему размеру.
        this.handleResize();
        if (session.rules.phase === 'aiming') session.sling.setReady(true, session.rules.shotsLeft);
      },
    );
  }

  private readonly handleResize = (): void => {
    const session = this.session;
    if (session === null) return;
    const { width, height } = this.scale;
    // Свёрнутый WebView даёт нулевой размер: зум 0 сломал бы камеру до следующего resize.
    if (width <= 0 || height <= 0) return;
    session.frame = frameFor(width, height, session.level.world);
    session.backdrop.layout(session.frame);
    const camera = this.cameras.main;
    camera.setSize(width, height);
    if (session.isIntroDone) {
      camera.setZoom(session.frame.zoom).centerOn(this.aimCenterX(session), session.frame.centerY);
    }
    // Интерфейс — своя камера с зумом: в портрете кнопки и текст крупнее, раскладка та же.
    const uiScale = uiScaleFor(width, height);
    session.uiCamera.setSize(width, height).setZoom(uiScale);
    session.uiCamera.centerOn(width / (2 * uiScale), height / (2 * uiScale));
    session.hud.layout(width / uiScale, height / uiScale);
  };

  // ---- Ввод ----

  private readonly handleGrab = (): void => {
    this.session?.hud.hideHint();
    getTelegram().haptic('selection');
  };

  private readonly handleStretch = (ratio: number): void => {
    this.session?.sfx.play('stretch', ratio);
  };

  private readonly handleRelease = (from: Vec2, velocity: Vec2): boolean => {
    const session = this.session;
    if (session?.rules.launch() !== true) return false;
    session.world.launchSnowball(from, velocity);
    session.sling.setReady(false, session.rules.shotsLeft);
    const maxSpeed = SLING.aim.maxPull * SLING.aim.power;
    session.sfx.play('launch', Math.hypot(velocity.x, velocity.y) / maxSpeed);
    getTelegram().haptic('medium');
    return true;
  };

  private readonly handleCollisions = (
    event: Phaser.Physics.Matter.Events.CollisionStartEvent,
  ): void => {
    this.session?.world.handleCollisions(event.pairs);
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) return;
    if (event.code === 'KeyR') this.restart();
    else if (event.code === 'Escape') this.leave('toMenu');
  };

  private restart(): void {
    if (this.isLeaving) return;
    this.isLeaving = true;
    getTelegram().haptic('light');
    this.scene.restart();
  }

  private leave(event: FlowEvent): void {
    const next = nextScene(SCENES.battle, event);
    if (next === null || this.isLeaving) return;
    this.isLeaving = true;
    this.scene.start(next);
  }

  private readonly handleShutdown = (): void => {
    // Слушатель столкновений не снимаем: плагин Matter к этому моменту уже уничтожил
    // мир вместе с его подписками (this.matter.world здесь null), а при перезапуске создаёт новый.
    this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize);
    this.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown);
    const session = this.session;
    if (session !== null) {
      session.sling.destroy();
      session.hud.destroy();
      this.cameras.remove(session.uiCamera);
    }
    this.session = null;
  };
}
