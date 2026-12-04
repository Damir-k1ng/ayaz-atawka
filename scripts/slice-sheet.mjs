// Нарезает лист спрайтов с прозрачным фоном (например, из Higgsfield) на отдельные PNG.
// Запуск: node scripts/slice-sheet.mjs <лист.png> <папка> <имя1,имя2,...>
// Имена идут по порядку: сверху вниз по рядам, в ряду слева направо.
// Каждый спрайт сохраняется по маске своей области: соседние фигуры, заходящие в его рамку,
// и полупрозрачная дымка фона обнуляются. Зависимостей нет: PNG читается и пишется через zlib.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';

const ALPHA_THRESHOLD = 24;
/** Шаг сетки при поиске областей: быстрее и склеивает тонкие разрывы (усы, посох). */
const CELL = 4;
/** Области меньше этой доли листа — пылинки и блики, их отбрасываем. */
const MIN_AREA_SHARE = 0.002;
const PADDING = 4;
const BYTES_PER_PIXEL = 4;
const PNG_SIGNATURE = '89504e470d0a1a0a';
const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
];

/** Значение пикселя после снятия PNG-фильтра строки. */
function unfilter(filter, value, left, up, upLeft) {
  if (filter === 1) return value + left;
  if (filter === 2) return value + up;
  if (filter === 3) return value + Math.floor((left + up) / 2);
  if (filter === 4) {
    const p = left + up - upLeft;
    const pa = Math.abs(p - left);
    const pb = Math.abs(p - up);
    const pc = Math.abs(p - upLeft);
    return value + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft);
  }
  return value;
}

/** @param {Buffer} file */
function decodePng(file) {
  if (file.subarray(0, 8).toString('hex') !== PNG_SIGNATURE) throw new Error('Не PNG');
  let offset = 8;
  let width = 0;
  let height = 0;
  const idat = [];
  while (offset < file.length) {
    const length = file.readUInt32BE(offset);
    const type = file.toString('ascii', offset + 4, offset + 8);
    const data = file.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[12] !== 0)
        throw new Error('Нужен 8-битный PNG без чересстрочности');
      if (data[9] !== 6) throw new Error('Нужен PNG с прозрачностью (RGBA)');
    } else if (type === 'IDAT') idat.push(data);
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * BYTES_PER_PIXEL;
  const pixels = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x += 1) {
      const left = x >= BYTES_PER_PIXEL ? pixels[y * stride + x - BYTES_PER_PIXEL] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const upLeft =
        y > 0 && x >= BYTES_PER_PIXEL ? pixels[(y - 1) * stride + x - BYTES_PER_PIXEL] : 0;
      const value = raw[y * (stride + 1) + 1 + x];
      pixels[y * stride + x] = unfilter(filter, value, left, up, upLeft) & 0xff;
    }
  }
  return { width, height, pixels, alphaAt: (x, y) => pixels[y * stride + x * BYTES_PER_PIXEL + 3] };
}

/** Клетки сетки, в которых есть непрозрачные пиксели. */
function solidCells(image, cols, rows) {
  const solid = new Uint8Array(cols * rows);
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      if (image.alphaAt(x, y) > ALPHA_THRESHOLD) {
        solid[Math.floor(y / CELL) * cols + Math.floor(x / CELL)] = 1;
      }
    }
  }
  return solid;
}

/** Обход одной связной области от клетки start. Возвращает её рамку в клетках. */
function floodBox(solid, labels, label, start, cols, rows) {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, cells: 0 };
  const stack = [start];
  labels[start] = label;
  while (stack.length > 0) {
    const index = stack.pop();
    const cx = index % cols;
    const cy = Math.floor(index / cols);
    box.x0 = Math.min(box.x0, cx);
    box.y0 = Math.min(box.y0, cy);
    box.x1 = Math.max(box.x1, cx);
    box.y1 = Math.max(box.y1, cy);
    box.cells += 1;
    for (const [dx, dy] of NEIGHBOURS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const next = ny * cols + nx;
      if (solid[next] && labels[next] === 0) {
        labels[next] = label;
        stack.push(next);
      }
    }
  }
  return box;
}

/** Связные области непрозрачных клеток, в пикселях, с небольшим запасом по краям. */
function findRegions(image) {
  const cols = Math.ceil(image.width / CELL);
  const rows = Math.ceil(image.height / CELL);
  const solid = solidCells(image, cols, rows);
  const labels = new Int32Array(cols * rows);
  const boxes = [];
  for (let start = 0; start < solid.length; start += 1) {
    if (solid[start] && labels[start] === 0) {
      const label = boxes.length + 1;
      boxes.push({ ...floodBox(solid, labels, label, start, cols, rows), label });
    }
  }
  const minCells = cols * rows * MIN_AREA_SHARE;
  return boxes
    .filter((box) => box.cells >= minCells)
    .map((box) => {
      const x = Math.max(0, box.x0 * CELL - PADDING);
      const y = Math.max(0, box.y0 * CELL - PADDING);
      const x1 = Math.min(image.width, (box.x1 + 1) * CELL + PADDING);
      const y1 = Math.min(image.height, (box.y1 + 1) * CELL + PADDING);
      return { x, y, w: x1 - x, h: y1 - y, label: box.label };
    })
    .map((region) => ({
      ...region,
      owns: (px, py) =>
        labels[Math.floor(py / CELL) * cols + Math.floor(px / CELL)] === region.label,
    }));
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** RGBA-пиксели → PNG (без фильтров, сжатие zlib). */
function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const stride = width * BYTES_PER_PIXEL;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y += 1)
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([
    Buffer.from(PNG_SIGNATURE, 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Вырезает область, обнуляя пиксели, которые принадлежат другим фигурам или фону. */
function cutRegion(image, region) {
  const out = Buffer.alloc(region.w * region.h * BYTES_PER_PIXEL);
  const stride = image.width * BYTES_PER_PIXEL;
  for (let y = 0; y < region.h; y += 1) {
    for (let x = 0; x < region.w; x += 1) {
      const sx = region.x + x;
      const sy = region.y + y;
      if (!region.owns(sx, sy)) continue;
      image.pixels.copy(
        out,
        (y * region.w + x) * BYTES_PER_PIXEL,
        sy * stride + sx * BYTES_PER_PIXEL,
        sy * stride + (sx + 1) * BYTES_PER_PIXEL,
      );
    }
  }
  return encodePng(region.w, region.h, out);
}

/** Раскладывает области по рядам (по вертикальным центрам), в ряду — слева направо. */
function orderRegions(regions) {
  const sorted = [...regions].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2));
  const rows = [];
  for (const region of sorted) {
    const center = region.y + region.h / 2;
    const row = rows.find((r) => Math.abs(r.center - center) < Math.max(r.height, region.h) / 2);
    if (row) row.items.push(region);
    else rows.push({ center, height: region.h, items: [region] });
  }
  return rows.flatMap((row) => row.items.sort((a, b) => a.x - b.x));
}

const [input, outDir, namesArg] = process.argv.slice(2);
if (!input || !outDir || !namesArg) {
  console.error('Использование: node scripts/slice-sheet.mjs <лист.png> <папка> <имя1,имя2,...>');
  process.exit(1);
}
const names = namesArg.split(',');
const image = decodePng(readFileSync(input));
const regions = orderRegions(findRegions(image));
if (regions.length !== names.length) {
  console.error(`Найдено областей: ${regions.length}, имён: ${names.length}.`);
  for (const r of regions) console.error(`  ${r.x},${r.y} ${r.w}×${r.h}`);
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
regions.forEach((region, index) => {
  const file = join(outDir, `${names[index]}.png`);
  writeFileSync(file, cutRegion(image, region));
  console.warn(`${file}: ${region.w}×${region.h}`);
});
