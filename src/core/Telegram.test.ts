import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  compareVersions,
  createFallbackTelegramEnv,
  createTelegramEnv,
  isLikelyTelegramLaunch,
  sanitizeDisplayName,
} from './Telegram';

type Handler = () => void;

interface FakeOptions {
  readonly version?: string;
  readonly platform?: string;
  readonly initData?: string;
  readonly extra?: Readonly<Record<string, unknown>>;
}

function createFakeTelegram(options: FakeOptions = {}) {
  const calls: string[] = [];
  const handlers = new Map<string, Handler>();
  const track =
    (name: string) =>
    (...args: unknown[]): void => {
      const texts = args.filter((arg): arg is string => typeof arg === 'string');
      calls.push([name, ...texts].join(':'));
    };

  const webApp = {
    version: options.version ?? '8.0',
    platform: options.platform ?? 'ios',
    initData: options.initData ?? 'query_id=test',
    initDataUnsafe: { user: { first_name: 'Айгерім', language_code: 'kk' } },
    ready: track('ready'),
    expand: track('expand'),
    disableVerticalSwipes: track('disableVerticalSwipes'),
    HapticFeedback: {
      impactOccurred: track('impact'),
      notificationOccurred: track('notify'),
      selectionChanged: track('selection'),
    },
    safeAreaInset: { top: 20, bottom: 10, left: 0, right: 0 },
    contentSafeAreaInset: { top: 30, bottom: 0, left: 4, right: 4 },
    onEvent: (name: unknown, handler: unknown): void => {
      if (typeof name !== 'string' || typeof handler !== 'function') return;
      handlers.set(name, () => {
        Reflect.apply(handler, undefined, []);
      });
    },
    offEvent: (name: unknown): void => {
      if (typeof name === 'string') handlers.delete(name);
    },
    ...options.extra,
  };

  return { source: { WebApp: webApp }, calls, handlers };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('compareVersions', () => {
  it('compares numerically, not as text', () => {
    expect(compareVersions('7.7', '7.10')).toBe(-1);
    expect(compareVersions('10.1', '8.0')).toBe(1);
    expect(compareVersions('6.1', '6.0')).toBe(1);
  });

  it('treats missing parts as zero', () => {
    expect(compareVersions('8', '8.0')).toBe(0);
    expect(compareVersions('8.0.1', '8.0')).toBe(1);
  });

  it('treats garbage as zero instead of throwing', () => {
    expect(compareVersions('abc', '0')).toBe(0);
    expect(compareVersions('', '6.0')).toBe(-1);
    expect(compareVersions('-3', '0')).toBe(0);
  });
});

describe('isLikelyTelegramLaunch', () => {
  it('recognises Telegram launch parameters in the hash', () => {
    expect(isLikelyTelegramLaunch('#tgWebAppData=query_id%3D1&tgWebAppVersion=8.0')).toBe(true);
    expect(isLikelyTelegramLaunch('#tgWebAppPlatform=ios')).toBe(true);
  });

  it('returns false for an empty or unrelated hash', () => {
    expect(isLikelyTelegramLaunch('')).toBe(false);
    expect(isLikelyTelegramLaunch('#level=2')).toBe(false);
  });
});

describe('sanitizeDisplayName', () => {
  it('returns null for missing and blank names', () => {
    expect(sanitizeDisplayName(null)).toBeNull();
    expect(sanitizeDisplayName('   ')).toBeNull();
    expect(sanitizeDisplayName('​\u0000')).toBeNull();
  });

  it('trims and removes invisible characters', () => {
    expect(sanitizeDisplayName('  Дамир\u0000​ ')).toBe('Дамир');
  });

  it('removes line separators and private-use characters', () => {
    expect(sanitizeDisplayName('Аяз ата ')).toBe('Аязата');
  });

  it('keeps at most two combining marks in a row', () => {
    expect(sanitizeDisplayName('á̂̃̄b')).toBe('á̂b');
    expect(sanitizeDisplayName('й')).toBe('й');
  });

  it('cuts long names by characters without breaking emoji', () => {
    const long = `${'я'.repeat(23)}🎄🎄🎄`;

    expect(sanitizeDisplayName(long)).toBe(`${'я'.repeat(23)}🎄`);
  });
});

describe('createTelegramEnv outside Telegram', () => {
  it.each([undefined, null, 42, {}, { WebApp: 'nope' }])('falls back for source %j', (source) => {
    const env = createTelegramEnv(source);

    expect(env.isInsideTelegram).toBe(false);
    expect(env.languageCode).toBeNull();
    expect(env.userName).toBeNull();
    expect(env.disableVerticalSwipes()).toBe(false);
    expect(env.haptic('success')).toBe(false);
    expect(env.safeInsets()).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
    expect(() => {
      env.ready();
      env.expand();
      env.onActiveChange(() => undefined)();
    }).not.toThrow();
  });

  it('treats the SDK loaded in a regular browser as not Telegram', () => {
    const fake = createFakeTelegram({ platform: 'unknown', initData: '' });

    const env = createTelegramEnv(fake.source);
    env.ready();

    expect(env.isInsideTelegram).toBe(false);
    expect(fake.calls).toEqual([]);
  });

  it('exposes the same shape from the explicit fallback', () => {
    expect(createFallbackTelegramEnv().platform).toBe('browser');
  });
});

describe('createTelegramEnv on a modern client (8.0)', () => {
  it('reads user data and calls ready and expand', () => {
    const fake = createFakeTelegram();

    const env = createTelegramEnv(fake.source);
    env.ready();
    env.expand();

    expect(env.isInsideTelegram).toBe(true);
    expect(env.version).toBe('8.0');
    expect(env.languageCode).toBe('kk');
    expect(env.userName).toBe('Айгерім');
    expect(fake.calls).toEqual(['ready', 'expand']);
  });

  it('disables vertical swipes', () => {
    const fake = createFakeTelegram();

    expect(createTelegramEnv(fake.source).disableVerticalSwipes()).toBe(true);
    expect(fake.calls).toEqual(['disableVerticalSwipes']);
  });

  it('maps haptic kinds to the right Telegram methods', () => {
    const fake = createFakeTelegram();
    const env = createTelegramEnv(fake.source);

    expect(env.haptic('light')).toBe(true);
    expect(env.haptic('error')).toBe(true);
    expect(env.haptic('selection')).toBe(true);
    expect(fake.calls).toEqual(['impact:light', 'notify:error', 'selection']);
  });

  it('adds the device and content safe areas together', () => {
    const fake = createFakeTelegram();

    expect(createTelegramEnv(fake.source).safeInsets()).toEqual({
      top: 50,
      bottom: 10,
      left: 4,
      right: 4,
    });
  });

  it('ignores malformed inset values', () => {
    const fake = createFakeTelegram({
      extra: {
        safeAreaInset: { top: '20', bottom: -5, left: Number.NaN, right: 3 },
        contentSafeAreaInset: null,
      },
    });

    expect(createTelegramEnv(fake.source).safeInsets()).toEqual({
      top: 0,
      bottom: 0,
      left: 0,
      right: 3,
    });
  });

  it('reports activity changes until unsubscribed', () => {
    const fake = createFakeTelegram();
    const seen: boolean[] = [];

    const unsubscribe = createTelegramEnv(fake.source).onActiveChange((isActive) => {
      seen.push(isActive);
    });
    fake.handlers.get('deactivated')?.();
    fake.handlers.get('activated')?.();
    unsubscribe();

    expect(seen).toEqual([false, true]);
    expect(fake.handlers.size).toBe(0);
  });
});

describe('createTelegramEnv on older clients', () => {
  it('skips everything newer than 6.0', () => {
    const fake = createFakeTelegram({ version: '6.0' });
    const env = createTelegramEnv(fake.source);

    expect(env.haptic('light')).toBe(false);
    expect(env.disableVerticalSwipes()).toBe(false);
    expect(env.safeInsets()).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
    env.onActiveChange(() => undefined)();
    expect(fake.calls).toEqual([]);
    expect(fake.handlers.size).toBe(0);
  });

  it('allows haptics on 6.1 but not swipe control', () => {
    const fake = createFakeTelegram({ version: '6.1' });
    const env = createTelegramEnv(fake.source);

    expect(env.haptic('medium')).toBe(true);
    expect(env.disableVerticalSwipes()).toBe(false);
  });

  it('allows swipe control on 7.7 but not safe areas', () => {
    const fake = createFakeTelegram({ version: '7.7' });
    const env = createTelegramEnv(fake.source);

    expect(env.disableVerticalSwipes()).toBe(true);
    expect(env.safeInsets()).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
  });
});

describe('createTelegramEnv with a broken client', () => {
  it('survives a method that throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fake = createFakeTelegram({
      extra: {
        expand: (): void => {
          throw new Error('boom');
        },
      },
    });

    expect(() => {
      createTelegramEnv(fake.source).expand();
    }).not.toThrow();
    expect(warn).toHaveBeenCalledOnce();
  });

  it('returns false when a supported version lacks the method', () => {
    const fake = createFakeTelegram({
      extra: { HapticFeedback: undefined, disableVerticalSwipes: undefined },
    });
    const env = createTelegramEnv(fake.source);

    expect(env.haptic('light')).toBe(false);
    expect(env.disableVerticalSwipes()).toBe(false);
  });

  it('handles missing user data and version', () => {
    const fake = createFakeTelegram({
      extra: { initDataUnsafe: {}, version: undefined, platform: 'android' },
    });
    const env = createTelegramEnv(fake.source);

    expect(env.isInsideTelegram).toBe(true);
    expect(env.version).toBe('6.0');
    expect(env.languageCode).toBeNull();
    expect(env.userName).toBeNull();
  });
});
