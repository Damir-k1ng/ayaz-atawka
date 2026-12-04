import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadScript, type ScriptElementLike, type ScriptHost } from './loadScript';

type EventName = 'load' | 'error';

const SRC = 'https://example.test/sdk.js';
const TIMEOUT_MS = 1500;

class FakeScript implements ScriptElementLike {
  src = '';
  async = false;
  private readonly listeners = new Map<EventName, () => void>();

  addEventListener(type: EventName, listener: () => void): void {
    this.listeners.set(type, listener);
  }

  emit(type: EventName): void {
    this.listeners.get(type)?.();
  }
}

function createHost(attachError?: Error) {
  const attached: FakeScript[] = [];
  const host: ScriptHost<FakeScript> = {
    create: () => new FakeScript(),
    attach: (element) => {
      if (attachError) throw attachError;
      attached.push(element);
    },
  };
  return { host, attached };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('loadScript', () => {
  it('resolves true when the script loads and configures the element', async () => {
    const { host, attached } = createHost();

    const result = loadScript(host, { src: SRC, timeoutMs: TIMEOUT_MS });
    attached[0]?.emit('load');

    await expect(result).resolves.toBe(true);
    expect(attached).toHaveLength(1);
    expect(attached[0]?.src).toBe(SRC);
    expect(attached[0]?.async).toBe(true);
  });

  it('resolves false on a network error', async () => {
    const { host, attached } = createHost();

    const result = loadScript(host, { src: SRC, timeoutMs: TIMEOUT_MS });
    attached[0]?.emit('error');

    await expect(result).resolves.toBe(false);
  });

  it('resolves false on timeout and reports a late load once', async () => {
    const { host, attached } = createHost();
    const onLateLoad = vi.fn();

    const result = loadScript(host, { src: SRC, timeoutMs: TIMEOUT_MS, onLateLoad });
    vi.advanceTimersByTime(TIMEOUT_MS);

    await expect(result).resolves.toBe(false);
    expect(onLateLoad).not.toHaveBeenCalled();

    attached[0]?.emit('load');

    expect(onLateLoad).toHaveBeenCalledOnce();
  });

  it('does not report a late load when the script arrives in time', async () => {
    const { host, attached } = createHost();
    const onLateLoad = vi.fn();

    const result = loadScript(host, { src: SRC, timeoutMs: TIMEOUT_MS, onLateLoad });
    attached[0]?.emit('load');
    vi.advanceTimersByTime(TIMEOUT_MS * 2);

    await expect(result).resolves.toBe(true);
    expect(onLateLoad).not.toHaveBeenCalled();
  });

  it('resolves false instead of rejecting when the script cannot be attached', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { host } = createHost(new Error('no head'));

    await expect(loadScript(host, { src: SRC, timeoutMs: TIMEOUT_MS })).resolves.toBe(false);
    expect(warn).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
});
