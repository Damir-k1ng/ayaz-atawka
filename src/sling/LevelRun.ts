import type { BlockMaterial, MouseKind } from './level';

export type LevelPhase = 'aiming' | 'flying' | 'won' | 'lost';

const TIME_EPSILON = 1e-9;

export interface ScoringRules {
  readonly mouse: Readonly<Record<MouseKind, number>>;
  readonly block: Readonly<Record<BlockMaterial, number>>;
  /** Бонус за каждый неистраченный снежок. Только за победу. */
  readonly perSpareShot: number;
  /** Очки для 1, 2 и 3 звёзд. Звёзды даются только за победу, минимум одна. */
  readonly starThresholds: readonly [number, number, number];
}

export interface TimingRules {
  /** Сколько секунд мир должен стоять спокойно, чтобы выстрел закончился. */
  readonly settleSec: number;
  /** Дольше этого выстрел не длится, даже если что-то ещё катится. */
  readonly maxFlightSec: number;
}

export interface LevelRunConfig {
  readonly shots: number;
  readonly mice: readonly { readonly id: string; readonly kind: MouseKind }[];
  readonly scoring: ScoringRules;
  readonly timing: TimingRules;
}

export interface LevelScore {
  readonly mice: number;
  readonly blocks: number;
  readonly snowballs: number;
  readonly total: number;
}

export interface LevelResult {
  readonly outcome: 'won' | 'lost';
  readonly score: LevelScore;
  readonly stars: number;
  readonly miceDefeated: number;
  readonly miceTotal: number;
}

/**
 * Правила одного прохождения уровня, без физики и графики. Сцена сообщает,
 * что произошло в мире (выстрел, мышь побеждена, блок сломан, мир успокоился),
 * а LevelRun решает, чей ход, сколько очков и чем всё закончилось.
 */
export class LevelRun {
  private readonly config: LevelRunConfig;
  private readonly aliveMice: Map<string, MouseKind>;
  private currentPhase: LevelPhase = 'aiming';
  private shots: number;
  private miceScore = 0;
  private blockScore = 0;
  private calmSec = 0;
  private flightSec = 0;

  constructor(config: LevelRunConfig) {
    if (!Number.isInteger(config.shots) || config.shots <= 0) {
      throw new RangeError('shots must be a positive integer');
    }
    if (config.mice.length === 0) throw new RangeError('level needs at least one mouse');
    this.config = config;
    this.shots = config.shots;
    this.aliveMice = new Map(config.mice.map((mouse) => [mouse.id, mouse.kind]));
  }

  get phase(): LevelPhase {
    return this.currentPhase;
  }

  get shotsLeft(): number {
    return this.shots;
  }

  get miceLeft(): number {
    return this.aliveMice.size;
  }

  get score(): number {
    return this.miceScore + this.blockScore;
  }

  get isOver(): boolean {
    return this.currentPhase === 'won' || this.currentPhase === 'lost';
  }

  /** Игрок отпустил рогатку. false — стрелять сейчас нельзя. */
  launch(): boolean {
    if (this.currentPhase !== 'aiming' || this.shots <= 0) return false;
    this.shots -= 1;
    this.currentPhase = 'flying';
    this.calmSec = 0;
    this.flightSec = 0;
    return true;
  }

  /** Мышь побеждена. Возвращает начисленные очки (0 — уже побеждена или неизвестна). */
  defeatMouse(id: string): number {
    if (this.isOver) return 0;
    const kind = this.aliveMice.get(id);
    if (kind === undefined) return 0;
    this.aliveMice.delete(id);
    const points = this.config.scoring.mouse[kind];
    this.miceScore += points;
    return points;
  }

  /** Блок разрушен. Возвращает начисленные очки. */
  breakBlock(material: BlockMaterial): number {
    if (this.isOver) return 0;
    const points = this.config.scoring.block[material];
    this.blockScore += points;
    return points;
  }

  /** Шаг времени. isWorldCalm — все тела почти остановились. */
  update(deltaSec: number, isWorldCalm: boolean): void {
    if (this.isOver || !(deltaSec > 0)) return;
    if (this.currentPhase === 'aiming') {
      if (this.aliveMice.size === 0) this.currentPhase = 'won';
      return;
    }
    this.flightSec += deltaSec;
    this.calmSec = isWorldCalm ? this.calmSec + deltaSec : 0;
    const { settleSec, maxFlightSec } = this.config.timing;
    // Допуск гасит ошибку сложения дробей: 50 × 0.1 даёт 4.9999…, а не 5.
    if (this.calmSec >= settleSec - TIME_EPSILON || this.flightSec >= maxFlightSec - TIME_EPSILON) {
      this.endFlight();
    }
  }

  /** Итог законченного уровня. Пока уровень идёт — null. */
  result(): LevelResult | null {
    if (!this.isOver) return null;
    const isVictory = this.currentPhase === 'won';
    const snowballs = isVictory ? this.shots * this.config.scoring.perSpareShot : 0;
    const total = this.miceScore + this.blockScore + snowballs;
    return {
      outcome: isVictory ? 'won' : 'lost',
      score: { mice: this.miceScore, blocks: this.blockScore, snowballs, total },
      stars: isVictory ? starsFor(total, this.config.scoring.starThresholds) : 0,
      miceDefeated: this.config.mice.length - this.aliveMice.size,
      miceTotal: this.config.mice.length,
    };
  }

  private endFlight(): void {
    if (this.aliveMice.size === 0) this.currentPhase = 'won';
    else if (this.shots === 0) this.currentPhase = 'lost';
    else this.currentPhase = 'aiming';
  }
}

/** Звёзды за победу: столько, сколько порогов пройдено, но не меньше одной. */
export function starsFor(total: number, thresholds: readonly number[]): number {
  const reached = thresholds.filter((threshold) => total >= threshold).length;
  return Math.max(1, reached);
}
