import { describe, expect, it, vi } from 'vitest';
import type { Browser, Deps } from '@drmfix/core';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn() }));
vi.mock('@drmfix/core', async (orig) => {
  const actual = await orig<typeof import('@drmfix/core')>();
  return {
    ...actual,
    discover: async () => [{ id: 'chrome', name: 'Chrome', exePath: 'C:\\chrome.exe' }],
  };
});

import { runEmeTest, shouldRetryEme } from './emeTest';

const deps = {} as Deps;

describe('runEmeTest retry', () => {
  it('retries once on Unsupported keySystem and reports attempts', async () => {
    const once = vi
      .fn<(d: Deps, t: Browser) => Promise<{ ok: boolean; error?: string }>>()
      .mockResolvedValueOnce({ ok: false, error: 'Unsupported keySystem or supportedConfigurations.' })
      .mockResolvedValueOnce({ ok: true });
    const res = await runEmeTest(deps, 'chrome', { once, retryDelayMs: 1 });
    expect(once).toHaveBeenCalledTimes(2);
    expect(res).toEqual({ ok: true, attempts: 2 });
  });

  it('does not retry on success or on other errors', async () => {
    const ok = vi.fn().mockResolvedValue({ ok: true });
    expect(await runEmeTest(deps, 'chrome', { once: ok, retryDelayMs: 1 })).toEqual({
      ok: true,
      attempts: 1,
    });
    const timeout = vi.fn().mockResolvedValue({ ok: false, error: 'timeout' });
    const res = await runEmeTest(deps, 'chrome', { once: timeout, retryDelayMs: 1 });
    expect(timeout).toHaveBeenCalledTimes(1);
    expect(res.attempts).toBe(1);
  });

  it('shouldRetryEme only matches unsupported errors', () => {
    expect(shouldRetryEme({ ok: false, error: 'Unsupported keySystem' })).toBe(true);
    expect(shouldRetryEme({ ok: false, error: 'timeout' })).toBe(false);
    expect(shouldRetryEme({ ok: true })).toBe(false);
  });
});
