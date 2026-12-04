/**
 * Фиксированный шаг симуляции. Сцена отдаёт сюда время кадра, а ядро боя всегда получает
 * одинаковый шаг, поэтому игра идёт одинаково на 30 и на 144 FPS.
 */
export class FixedStep {
  private readonly stepSec: number;
  private readonly maxFrameSec: number;
  private accumulatorSec = 0;

  constructor(stepSec: number, maxFrameSec: number) {
    if (!(stepSec > 0) || !Number.isFinite(stepSec)) {
      throw new RangeError('stepSec must be a positive finite number');
    }
    if (!(maxFrameSec >= stepSec) || !Number.isFinite(maxFrameSec)) {
      throw new RangeError('maxFrameSec must be finite and not smaller than stepSec');
    }
    this.stepSec = stepSec;
    this.maxFrameSec = maxFrameSec;
  }

  /**
   * Продвигает время на кадр и вызывает `step` нужное число раз. Возвращает число шагов.
   * Слишком длинный кадр (вкладка была в фоне) обрезается до maxFrameSec: игра не «догоняет» рывком.
   */
  advance(frameDeltaSec: number, step: (stepSec: number) => void): number {
    if (!Number.isFinite(frameDeltaSec) || frameDeltaSec <= 0) return 0;
    this.accumulatorSec += Math.min(frameDeltaSec, this.maxFrameSec);
    let steps = 0;
    // Маленький допуск гасит накопленную ошибку сложения дробей.
    while (this.accumulatorSec >= this.stepSec - 1e-9) {
      step(this.stepSec);
      this.accumulatorSec -= this.stepSec;
      steps += 1;
    }
    if (this.accumulatorSec < 0) this.accumulatorSec = 0;
    return steps;
  }

  /** Сбрасывает остаток времени, например после паузы. */
  reset(): void {
    this.accumulatorSec = 0;
  }
}
