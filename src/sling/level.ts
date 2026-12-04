export type BlockMaterial = 'wood' | 'ice';
export type MouseKind = 'soldier' | 'helmet' | 'king';

export const BLOCK_MATERIALS: readonly BlockMaterial[] = ['wood', 'ice'];
export const MOUSE_KINDS: readonly MouseKind[] = ['soldier', 'helmet', 'king'];

/** Блок постройки. x, y — центр; angle — в радианах. */
export interface BlockDef {
  readonly material: BlockMaterial;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly angle: number;
}

/** Мышь. x, y — центр. */
export interface MouseDef {
  readonly id: string;
  readonly kind: MouseKind;
  readonly x: number;
  readonly y: number;
}

export interface LevelDef {
  readonly id: string;
  /** Размер мира и верх земли, в пикселях мира. */
  readonly world: { readonly width: number; readonly height: number; readonly groundY: number };
  /** Центр кожанки рогатки в покое. */
  readonly sling: { readonly x: number; readonly y: number };
  readonly shots: number;
  readonly blocks: readonly BlockDef[];
  readonly mice: readonly MouseDef[];
}

function isInside(level: LevelDef, x: number, y: number): boolean {
  return x >= 0 && x <= level.world.width && y >= 0 && y <= level.world.groundY;
}

/** Ошибки в данных уровня. Пустой список — уровень можно загружать. */
export function validateLevel(level: LevelDef): string[] {
  const problems: string[] = [];
  if (!Number.isInteger(level.shots) || level.shots <= 0) {
    problems.push('shots must be a positive integer');
  }
  if (level.sling.y >= level.world.groundY) problems.push('slingshot must stand above the ground');
  if (level.mice.length === 0) problems.push('level needs at least one mouse');

  level.blocks.forEach((block, index) => {
    if (!(block.width > 0 && block.height > 0)) problems.push(`block ${index} has a bad size`);
    if (!isInside(level, block.x, block.y)) problems.push(`block ${index} is outside the world`);
  });

  const seenIds = new Set<string>();
  for (const mouse of level.mice) {
    if (seenIds.has(mouse.id)) problems.push(`duplicate mouse id "${mouse.id}"`);
    seenIds.add(mouse.id);
    if (!isInside(level, mouse.x, mouse.y))
      problems.push(`mouse "${mouse.id}" is outside the world`);
  }
  return problems;
}
