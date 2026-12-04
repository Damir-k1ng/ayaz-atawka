import type * as Phaser from 'phaser';

export interface Identified {
  readonly id: number;
}

type View = Phaser.GameObjects.Image;

/**
 * Связывает сущности ядра боя (мыши, постройки, снежки) с картинками на сцене.
 * Картинки переиспользуются через пул: при 40 мышах и постоянных выстрелах
 * создание и уничтожение объектов каждый кадр нагружало бы сборщик мусора.
 */
export class EntityLayer<TModel extends Identified> {
  private readonly createView: () => View;
  private readonly applyModel: (view: View, model: TModel, isNew: boolean) => void;
  private readonly active = new Map<number, View>();
  private readonly pool: View[] = [];
  private readonly seen = new Set<number>();

  constructor(
    createView: () => View,
    applyModel: (view: View, model: TModel, isNew: boolean) => void,
  ) {
    this.createView = createView;
    this.applyModel = applyModel;
  }

  /** Приводит картинки в соответствие со списком сущностей: новые берёт из пула, лишние прячет. */
  sync(models: readonly TModel[]): void {
    this.seen.clear();
    for (const model of models) {
      this.seen.add(model.id);
      const existing = this.active.get(model.id);
      const view = existing ?? this.pool.pop() ?? this.createView();
      if (existing === undefined) {
        view.setActive(true).setVisible(true);
        this.active.set(model.id, view);
      }
      this.applyModel(view, model, existing === undefined);
    }
    for (const [id, view] of this.active) {
      if (this.seen.has(id)) continue;
      view.setActive(false).setVisible(false);
      this.pool.push(view);
      this.active.delete(id);
    }
  }

  destroy(): void {
    for (const view of this.active.values()) view.destroy();
    for (const view of this.pool) view.destroy();
    this.active.clear();
    this.pool.length = 0;
    this.seen.clear();
  }
}
