/** Размеры картинки-файла в пикселях. */
export interface ImageSize {
  readonly width: number;
  readonly height: number;
}

/** Мир уровня: достаточно ширины и линии земли. */
export interface PhotoWorld {
  readonly width: number;
  readonly groundY: number;
}

export interface PhotoSpec {
  /** Высота картинки в мировых пикселях. */
  readonly displayHeight: number;
  /** Где на картинке (доля высоты) лежит линия снега, на которой стоят персонажи. */
  readonly groundAt: number;
}

/** Картинка, поставленная в мир: равномерный масштаб, без искажения. */
export interface PhotoPlacement {
  readonly scale: number;
  readonly displayWidth: number;
  readonly displayHeight: number;
  readonly left: number;
  readonly top: number;
  readonly bottom: number;
}

/** Точка в долях ширины и высоты картинки. */
export interface PhotoPart {
  readonly x: number;
  readonly y: number;
}

/** Достаточно для перевода долей картинки в координаты. */
export type PhotoBox = Pick<PhotoPlacement, 'left' | 'top' | 'displayWidth' | 'displayHeight'>;

export interface ScreenCover extends PhotoBox {
  readonly scale: number;
  readonly centerX: number;
  /** Низ картинки (снег) прижат к низу экрана. */
  readonly bottom: number;
}

/** Ставит картинку по центру уровня так, чтобы её снежное поле совпало с землёй физики. */
export function placeInWorld(image: ImageSize, world: PhotoWorld, spec: PhotoSpec): PhotoPlacement {
  const scale = spec.displayHeight / image.height;
  const displayWidth = image.width * scale;
  const top = world.groundY - spec.groundAt * spec.displayHeight;
  return {
    scale,
    displayWidth,
    displayHeight: spec.displayHeight,
    left: world.width / 2 - displayWidth / 2,
    top,
    bottom: top + spec.displayHeight,
  };
}

/** Мировые координаты точки, заданной в долях картинки (окно юрты, луна). */
export function photoPoint(placed: PhotoBox, part: PhotoPart): { x: number; y: number } {
  return {
    x: placed.left + part.x * placed.displayWidth,
    y: placed.top + part.y * placed.displayHeight,
  };
}

/**
 * Картинка на весь экран без искажения: заполняет и ширину, и высоту, лишнее
 * обрезается по бокам поровну или сверху (снег внизу виден всегда).
 */
export function coverScreen(image: ImageSize, width: number, height: number): ScreenCover {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const scale = Math.max(safeWidth / image.width, safeHeight / image.height);
  const displayWidth = image.width * scale;
  const displayHeight = image.height * scale;
  return {
    scale,
    displayWidth,
    displayHeight,
    centerX: safeWidth / 2,
    bottom: safeHeight,
    left: safeWidth / 2 - displayWidth / 2,
    top: safeHeight - displayHeight,
  };
}
