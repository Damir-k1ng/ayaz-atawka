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

/** Как вести себя картинке на высоком портретном кадре. */
export interface PortraitRules {
  /** Какая доля кадра сверху остаётся ночным небом (под кнопками и счётом). */
  readonly skyShare: number;
  /** Предел роста: дальше картинка слишком размыта. */
  readonly maxHeight: number;
  /** Какая часть картинки по ширине (доля) встаёт в центр уровня. */
  readonly focusPart: number;
}

/** Видимая часть мира по высоте. isFollow — портретный кадр, который ведёт действие. */
export interface PhotoView {
  readonly isFollow: boolean;
  readonly top: number;
  readonly height: number;
}

/**
 * Картинка под кадр камеры. В альбоме — как placeInWorld. В портрете кадр очень высокий:
 * картинка растёт (равномерно), пока её верх не дойдёт до полосы неба skyShare, снежное
 * поле остаётся на земле, а в центр уровня встаёт focusPart — юрты и луна.
 */
export function fitToView(
  image: ImageSize,
  world: PhotoWorld,
  spec: PhotoSpec,
  rules: PortraitRules,
  view: PhotoView,
): PhotoPlacement {
  const base = placeInWorld(image, world, spec);
  if (!view.isFollow) return base;
  const wantedTop = view.top + rules.skyShare * view.height;
  const wantedHeight = (world.groundY - wantedTop) / spec.groundAt;
  const displayHeight = Math.min(rules.maxHeight, Math.max(spec.displayHeight, wantedHeight));
  const placed = placeInWorld(image, world, { ...spec, displayHeight });
  return { ...placed, left: world.width / 2 - rules.focusPart * placed.displayWidth };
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
