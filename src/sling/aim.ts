/** Точка или вектор на плоскости уровня, в пикселях мира. */
export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export interface AimRules {
  /** Дальше этого резинка не тянется. */
  readonly maxPull: number;
  /** Натяжение короче этого — отмена выстрела. */
  readonly minPull: number;
  /** Скорость снежка (пикселей за шаг) на пиксель натяжения. */
  readonly power: number;
}

/** Параметры полёта в единицах Matter: скорость — пиксели за шаг. */
export interface FlightRules {
  readonly gravityPerStep: number;
  readonly airFriction: number;
}

const ZERO: Vec2 = { x: 0, y: 0 };

/** Смещение указателя от центра рогатки, укороченное до maxPull. */
export function clampPull(anchor: Vec2, pointer: Vec2, maxPull: number): Vec2 {
  const dx = pointer.x - anchor.x;
  const dy = pointer.y - anchor.y;
  const length = Math.hypot(dx, dy);
  if (length === 0 || !Number.isFinite(length)) return ZERO;
  if (length <= maxPull) return { x: dx, y: dy };
  const ratio = maxPull / length;
  return { x: dx * ratio, y: dy * ratio };
}

/** Скорость вылета: против натяжения. Слишком слабое натяжение — null, выстрела нет. */
export function launchVelocity(pull: Vec2, rules: AimRules): Vec2 | null {
  const length = Math.hypot(pull.x, pull.y);
  if (!Number.isFinite(length) || length < rules.minPull) return null;
  return { x: -pull.x * rules.power, y: -pull.y * rules.power };
}

/** Прибавка скорости от тяжести за один шаг Matter: g × scale × шаг². */
export function gravityPerStep(gravityY: number, gravityScale: number, stepMs: number): number {
  return gravityY * gravityScale * stepMs * stepMs;
}

/**
 * Точки будущего полёта. Интегрирует так же, как Matter.Body.update:
 * сначала скорость (трение воздуха и тяжесть), затем положение.
 * stride оставляет каждую n-ю точку — для пунктира.
 */
export function predictPath(
  start: Vec2,
  velocity: Vec2,
  flight: FlightRules,
  steps: number,
  stride = 1,
): Vec2[] {
  const keepEvery = Math.max(1, Math.floor(stride));
  const damping = 1 - flight.airFriction;
  const points: Vec2[] = [];
  let x = start.x;
  let y = start.y;
  let vx = velocity.x;
  let vy = velocity.y;
  for (let step = 1; step <= steps; step += 1) {
    vx *= damping;
    vy = vy * damping + flight.gravityPerStep;
    x += vx;
    y += vy;
    if (step % keepEvery === 0) points.push({ x, y });
  }
  return points;
}
