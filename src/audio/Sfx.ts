import * as Phaser from 'phaser';

/**
 * Звуки синтезируются на лету через WebAudio: ни файлов, ни лицензий.
 * Если WebAudio нет (старый WebView, звук выключен), все методы молча ничего не делают.
 */
export type SfxName =
  | 'stretch'
  | 'launch'
  | 'thud'
  | 'woodBreak'
  | 'iceBreak'
  | 'squeak'
  | 'mousePop'
  | 'win'
  | 'lose'
  | 'click';

const MASTER_VOLUME = 0.5;
/** Один и тот же звук не чаще этого: при обрушении крепости ударов десятки за кадр. */
const MIN_REPEAT_SEC = 0.06;

/** Общая на всю игру громкость и шум: сцены перезапускаются, а узлы WebAudio не плодятся. */
interface AudioBus {
  readonly master: GainNode;
  readonly noise: AudioBuffer;
  readonly lastPlayedSec: Map<SfxName, number>;
}

const buses = new WeakMap<AudioContext, AudioBus>();

function busFor(context: AudioContext): AudioBus {
  const existing = buses.get(context);
  if (existing !== undefined) return existing;
  const master = context.createGain();
  master.gain.value = MASTER_VOLUME;
  master.connect(context.destination);
  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const bus: AudioBus = { master, noise, lastPlayedSec: new Map() };
  buses.set(context, bus);
  return bus;
}

export class Sfx {
  private readonly context: AudioContext | null;
  private readonly bus: AudioBus | null;

  constructor(scene: Phaser.Scene) {
    const manager = scene.sound;
    this.context = manager instanceof Phaser.Sound.WebAudioSoundManager ? manager.context : null;
    this.bus = this.context === null ? null : busFor(this.context);
  }

  play(name: SfxName, intensity = 1): void {
    const context = this.context;
    const bus = this.bus;
    if (context?.state !== 'running' || bus === null) return;
    const last = bus.lastPlayedSec.get(name) ?? Number.NEGATIVE_INFINITY;
    if (context.currentTime - last < MIN_REPEAT_SEC) return;
    bus.lastPlayedSec.set(name, context.currentTime);
    const level = Math.min(1, Math.max(0.15, intensity));
    switch (name) {
      case 'stretch':
        this.tone(220 + level * 260, 0.09, 'triangle', 0.12, 1.15);
        break;
      case 'launch':
        this.noise(0.35, 2400, 500, 0.45 * level, 'bandpass');
        this.tone(420, 0.25, 'sine', 0.18, 0.45);
        break;
      case 'thud':
        this.tone(110, 0.16, 'sine', 0.45 * level, 0.5);
        this.noise(0.08, 900, 300, 0.25 * level, 'lowpass');
        break;
      case 'woodBreak':
        this.noise(0.22, 1600, 400, 0.5, 'bandpass');
        this.tone(150, 0.18, 'square', 0.12, 0.6);
        break;
      case 'iceBreak':
        this.noise(0.3, 6000, 3000, 0.35, 'highpass');
        for (const [frequency, delay] of [
          [2400, 0],
          [3100, 0.04],
          [1900, 0.08],
        ] as const) {
          this.tone(frequency, 0.25, 'sine', 0.12, 1, delay);
        }
        break;
      case 'squeak':
        this.tone(1300, 0.12, 'sine', 0.2, 1.6);
        break;
      case 'mousePop':
        this.tone(900, 0.08, 'sine', 0.25, 2);
        this.noise(0.25, 3000, 800, 0.3, 'bandpass', 0.05);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((frequency, index) => {
          this.tone(frequency, 0.35, 'triangle', 0.22, 1, index * 0.12);
        });
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((frequency, index) => {
          this.tone(frequency, 0.4, 'sawtooth', 0.1, 0.97, index * 0.16);
        });
        break;
      case 'click':
        this.tone(880, 0.05, 'triangle', 0.15, 1.2);
        break;
    }
  }

  private tone(
    frequency: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    glide: number,
    delaySec = 0,
  ): void {
    const context = this.context;
    const master = this.bus?.master ?? null;
    if (context === null || master === null) return;
    const start = context.currentTime + delaySec;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * glide, start + durationSec);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + durationSec + 0.02);
  }

  private noise(
    durationSec: number,
    fromHz: number,
    toHz: number,
    volume: number,
    filterType: BiquadFilterType,
    delaySec = 0,
  ): void {
    const context = this.context;
    const master = this.bus?.master ?? null;
    if (context === null || master === null) return;
    const start = context.currentTime + delaySec;
    const source = context.createBufferSource();
    source.buffer = this.bus?.noise ?? null;
    const filter = context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(fromHz, start);
    filter.frequency.exponentialRampToValueAtTime(toHz, start + durationSec);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
    source.stop(start + durationSec + 0.02);
  }
}
