import * as Phaser from 'phaser';
import { generateTextures } from '../art/textures';
import { nextScene, SCENES } from '../core/SceneFlow';

/** Готовит то, что нужно всем сценам (текстуры), и передаёт управление дальше. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENES.boot });
  }

  create(): void {
    generateTextures(this);
    const next = nextScene(SCENES.boot, 'booted');
    if (next !== null) this.scene.start(next);
  }
}
