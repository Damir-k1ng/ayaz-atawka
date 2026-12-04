/** Минимум от <script>, который нужен загрузчику. HTMLScriptElement ему соответствует. */
export interface ScriptElementLike {
  src: string;
  async: boolean;
  addEventListener(type: 'load' | 'error', listener: () => void, options?: { once: boolean }): void;
}

/** Место, куда вставляется скрипт. Отделено от DOM, чтобы логику таймаута можно было тестировать. */
export interface ScriptHost<T extends ScriptElementLike> {
  create(): T;
  attach(element: T): void;
}

export interface LoadScriptOptions {
  readonly src: string;
  readonly timeoutMs: number;
  /** Вызывается, если скрипт всё же загрузился уже после таймаута. */
  readonly onLateLoad?: (() => void) | undefined;
}

export function domScriptHost(doc: Document): ScriptHost<HTMLScriptElement> {
  return {
    create: () => doc.createElement('script'),
    attach: (element) => {
      doc.head.appendChild(element);
    },
  };
}

/**
 * Подключает внешний скрипт и сообщает, загрузился ли он.
 * Никогда не отклоняет промис: ошибка сети, таймаут и сбой вставки дают `false`,
 * чтобы игра стартовала без необязательного скрипта.
 */
export function loadScript<T extends ScriptElementLike>(
  host: ScriptHost<T>,
  options: LoadScriptOptions,
): Promise<boolean> {
  return new Promise((resolve) => {
    let isSettled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (isLoaded: boolean): void => {
      if (isSettled) return;
      isSettled = true;
      clearTimeout(timer);
      resolve(isLoaded);
    };

    try {
      const script = host.create();
      script.addEventListener(
        'load',
        () => {
          if (isSettled) {
            // Таймаут уже сработал, но скрипт дошёл: даём вызывающему коду шанс его использовать.
            options.onLateLoad?.();
            return;
          }
          finish(true);
        },
        { once: true },
      );
      script.addEventListener(
        'error',
        () => {
          finish(false);
        },
        { once: true },
      );
      script.async = true;
      script.src = options.src;
      host.attach(script);
      timer = setTimeout(() => {
        finish(false);
      }, options.timeoutMs);
    } catch (error: unknown) {
      console.warn('[loadScript] failed to attach script', error);
      finish(false);
    }
  });
}
