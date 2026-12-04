import * as Phaser from 'phaser';

/** Пауза после последнего resize: анимация разворота Telegram шлёт десятки событий подряд. */
const RELAYOUT_DELAY_MS = 180;

function sizeKey(scene: Phaser.Scene): string {
  return `${Math.round(scene.scale.width)}x${Math.round(scene.scale.height)}`;
}

/**
 * Перезапускает сцену (раскладка заново), когда размер экрана устоялся и правда изменился.
 * isBusy — сцена уже уходит: перезапуск не нужен. Подписка снимается при выходе со сцены.
 */
export function relayoutOnResize(scene: Phaser.Scene, isBusy: () => boolean): void {
  const laidOutFor = sizeKey(scene);
  let timer: Phaser.Time.TimerEvent | null = null;
  const handleResize = (): void => {
    timer?.remove();
    timer = scene.time.delayedCall(RELAYOUT_DELAY_MS, () => {
      if (!isBusy() && sizeKey(scene) !== laidOutFor) scene.scene.restart();
    });
  };
  scene.scale.on(Phaser.Scale.Events.RESIZE, handleResize);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, handleResize);
  });
}
