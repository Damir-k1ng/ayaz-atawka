export interface ImpactRules {
  /** Удар медленнее этого (пикселей за шаг) не ранит. */
  readonly minSpeed: number;
  /** Масса, при которой множитель массы равен 1 (масса снежка). */
  readonly referenceMass: number;
  readonly minMassRatio: number;
  readonly maxMassRatio: number;
}

/**
 * Урон от удара: превышение скорости над порогом, умноженное на относительную массу
 * второго тела. Неподвижное тело (земля) имеет бесконечную массу и бьёт сильнее всех.
 */
export function impactDamage(relativeSpeed: number, otherMass: number, rules: ImpactRules): number {
  if (!Number.isFinite(relativeSpeed) || Number.isNaN(otherMass)) return 0;
  const excess = relativeSpeed - rules.minSpeed;
  if (excess <= 0) return 0;
  const ratio = Math.min(
    rules.maxMassRatio,
    Math.max(rules.minMassRatio, otherMass / rules.referenceMass),
  );
  return excess * ratio;
}
