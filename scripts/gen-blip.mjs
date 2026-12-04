// Генерирует public/audio/blip.wav — короткий затухающий тон для проверки звука.
// Свой ассет: синтезируется этим скриптом, сторонних записей нет.
// Запуск: node scripts/gen-blip.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const SAMPLE_RATE = 22050;
const DURATION_SEC = 0.18;
const FREQUENCY_HZ = 880;
const PEAK = 0.6;
const BYTES_PER_SAMPLE = 2;
const HEADER_BYTES = 44;

const sampleCount = Math.floor(SAMPLE_RATE * DURATION_SEC);
const dataBytes = sampleCount * BYTES_PER_SAMPLE;
const buffer = Buffer.alloc(HEADER_BYTES + dataBytes);

buffer.write('RIFF', 0, 'ascii');
buffer.writeUInt32LE(36 + dataBytes, 4);
buffer.write('WAVE', 8, 'ascii');
buffer.write('fmt ', 12, 'ascii');
buffer.writeUInt32LE(16, 16); // размер блока fmt
buffer.writeUInt16LE(1, 20); // PCM
buffer.writeUInt16LE(1, 22); // моно
buffer.writeUInt32LE(SAMPLE_RATE, 24);
buffer.writeUInt32LE(SAMPLE_RATE * BYTES_PER_SAMPLE, 28); // байт в секунду
buffer.writeUInt16LE(BYTES_PER_SAMPLE, 32); // выравнивание блока
buffer.writeUInt16LE(16, 34); // бит на сэмпл
buffer.write('data', 36, 'ascii');
buffer.writeUInt32LE(dataBytes, 40);

for (let i = 0; i < sampleCount; i += 1) {
  const t = i / SAMPLE_RATE;
  const envelope = Math.exp(-t * 22);
  const value = Math.sin(2 * Math.PI * FREQUENCY_HZ * t) * envelope * PEAK;
  buffer.writeInt16LE(Math.round(value * 32767), HEADER_BYTES + i * BYTES_PER_SAMPLE);
}

const outDir = new URL('../public/audio/', import.meta.url);
mkdirSync(outDir, { recursive: true });
writeFileSync(new URL('blip.wav', outDir), buffer);
console.log(`blip.wav: ${buffer.length} bytes`);
