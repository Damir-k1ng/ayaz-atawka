import * as Phaser from 'phaser';
import { ART, SCENE_PHOTO } from './assetManifest';
import { photoPoint, type PhotoBox } from './photoLayout';

/** Ореол окна шире самого окна: свет растекается по снегу и стенам юрты. */
const GLOW_SPREAD = 2.6;

/**
 * Тёплые окна юрт на CGI-пейзаже: ореолы поверх окон, каждое мерцает в своём ритме,
 * как огонь в очаге. box — где стоит картинка; isMirrored — копия отражена по горизонтали.
 */
export function addWindowLights(
  scene: Phaser.Scene,
  box: PhotoBox,
  depth: number,
  isMirrored = false,
): Phaser.GameObjects.Image[] {
  return SCENE_PHOTO.windows.map((window) => {
    const at = photoPoint(box, { x: isMirrored ? 1 - window.x : window.x, y: window.y });
    const size = window.size * box.displayWidth * GLOW_SPREAD;
    const glow = scene.add
      .image(at.x, at.y, ART.fx.windowGlow)
      .setDisplaySize(size, size)
      .setAlpha(0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(depth);
    scene.tweens.add({
      targets: glow,
      alpha: { from: 0.35, to: 0.75 },
      duration: Phaser.Math.Between(700, 1600),
      delay: Phaser.Math.Between(0, 1200),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    return glow;
  });
}
