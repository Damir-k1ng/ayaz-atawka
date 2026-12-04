import { gravityPerStep, type AimRules, type FlightRules } from '../sling/aim';
import type { ImpactRules } from '../sling/damage';
import type { BlockMaterial, MouseKind } from '../sling/level';
import type { ScoringRules, TimingRules } from '../sling/LevelRun';

/** Логический экран (16:9). Scale.EXPAND дорисовывает небо или края под любой экран. */
export const SCREEN_WIDTH = 1280;
export const SCREEN_HEIGHT = 720;

/** Шаг физики: Matter двигается ровно на него, сцена копит время в FixedStep. */
export const PHYSICS_STEP_MS = 1000 / 60;
const GRAVITY_Y = 1;
const GRAVITY_SCALE = 0.001;

export interface MaterialRules {
  readonly hp: number;
  readonly density: number;
  readonly friction: number;
  readonly restitution: number;
}

/**
 * Мышь — стоящая фигурка: тело-прямоугольник со скруглёнными углами по силуэту спрайта,
 * чтобы снежок попадал и в голову, а мышь могла опрокинуться. Масса прежняя, как у
 * круглых тел первой версии, поэтому баланс ударов не сдвинулся.
 */
export interface MouseRules {
  readonly width: number;
  readonly height: number;
  readonly hp: number;
  readonly mass: number;
}

export interface SnowballRules {
  readonly radius: number;
  readonly density: number;
  readonly friction: number;
  readonly restitution: number;
  readonly airFriction: number;
}

const SNOWBALL: SnowballRules = {
  radius: 24,
  density: 0.004,
  friction: 0.6,
  restitution: 0.25,
  airFriction: 0.003,
};

/** Масса снежка у Matter: плотность × площадь круга. Ею мерится сила остальных ударов. */
const SNOWBALL_MASS = SNOWBALL.density * Math.PI * SNOWBALL.radius * SNOWBALL.radius;

export const SLING = {
  gravity: { x: 0, y: GRAVITY_Y, scale: GRAVITY_SCALE },
  aim: { maxPull: 130, minPull: 24, power: 0.15 } satisfies AimRules,
  flight: {
    gravityPerStep: gravityPerStep(GRAVITY_Y, GRAVITY_SCALE, PHYSICS_STEP_MS),
    airFriction: SNOWBALL.airFriction,
  } satisfies FlightRules,
  /** Сколько шагов вперёд и с каким шагом рисовать пунктир траектории. */
  trajectory: { steps: 46, stride: 3 },
  /** Радиус вокруг кожанки, в котором палец «хватает» снежок. */
  grabRadius: 110,
  snowball: SNOWBALL,
  materials: {
    wood: { hp: 12, density: 0.0012, friction: 0.8, restitution: 0.05 },
    ice: { hp: 5, density: 0.001, friction: 0.15, restitution: 0.1 },
  } satisfies Readonly<Record<BlockMaterial, MaterialRules>>,
  mice: {
    soldier: { width: 42, height: 92, hp: 3.5, mass: 3.7 },
    helmet: { width: 52, height: 88, hp: 8, mass: 5.1 },
    king: { width: 80, height: 114, hp: 10, mass: 6.8 },
  } satisfies Readonly<Record<MouseKind, MouseRules>>,
  impact: {
    minSpeed: 1,
    // Половина массы снежка: падающая доска (около 0.6 снежка) бьёт с множителем больше 1.
    referenceMass: SNOWBALL_MASS / 2,
    minMassRatio: 0.5,
    maxMassRatio: 2,
  } satisfies ImpactRules,
  /** Первые секунды постройка оседает: удары не ранят. */
  damageGraceSec: 1.2,
  /** Тело медленнее этого (пикселей за шаг) считается остановившимся. */
  calmSpeed: 0.25,
  scoring: {
    mouse: { soldier: 5000, helmet: 6000, king: 10000 },
    block: { wood: 500, ice: 300 },
    perSpareShot: 10000,
    starThresholds: [21000, 33000, 43000],
  } satisfies ScoringRules,
  timing: { settleSec: 1.1, maxFlightSec: 9 } satisfies TimingRules,
} as const;
