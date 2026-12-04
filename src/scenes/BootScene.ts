import * as Phaser from 'phaser';
import { ART_FILES } from '../art/assetManifest';
import { paintCharacters } from '../art/characters';
import { paintEnvironment } from '../art/environment';
import { paintProps } from '../art/props';
import { nextScene, SCENES } from '../core/SceneFlow';

/**
 * Грузит картинки-файлы (спрайты Higgsfield из ART_FILES), а всё, для чего файла нет
 * или он не загрузился, дорисовывает кодом. Затем передаёт управление дальше.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENES.boot });
  }

  preload(): void {
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      // Битый файл не роняет игру: ключ останется пустым и будет нарисован кодом.
      console.warn(`[boot] asset failed to load: ${file.key}`);
    });
    for (const [key, path] of Object.entries(ART_FILES)) this.load.image(key, path);
  }

  create(): void {
    paintEnvironment(this);
    paintCharacters(this);
    paintProps(this);
    const next = nextScene(SCENES.boot, 'booted');
    if (next !== null) this.scene.start(next);
  }
}
