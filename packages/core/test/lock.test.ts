import { describe, expect, it } from 'vitest';
import { LOCK_TTL_MS, acquireLock } from '../src';
import { createMemDeps } from './helpers/memDeps';

describe('lock.acquireLock', () => {
  it('acquires, blocks concurrent acquire, and releases cleanly', async () => {
    const deps = createMemDeps();

    const handle = await acquireLock(deps, 'repair');
    expect(await deps.fs.exists(handle.lockPath)).toBe(true);

    const parsed = JSON.parse(await deps.fs.readText(handle.lockPath)) as { at: string };
    expect(typeof parsed.at).toBe('string');

    await expect(acquireLock(deps, 'repair')).rejects.toThrow('already held');

    await handle.release();
    expect(await deps.fs.exists(handle.lockPath)).toBe(false);

    // Can acquire again after release
    const handle2 = await acquireLock(deps, 'repair');
    await handle2.release();
  });

  it('replaces a stale lock older than 10 minutes', async () => {
    let currentTime = new Date('2026-12-05T12:00:00.000Z');
    const deps = createMemDeps({
      now: () => currentTime,
    });

    const first = await acquireLock(deps, 'repair');
    expect(await deps.fs.exists(first.lockPath)).toBe(true);

    // Advance 10 minutes + 1 second
    currentTime = new Date(currentTime.getTime() + LOCK_TTL_MS + 1000);

    const second = await acquireLock(deps, 'repair');
    expect(await deps.fs.exists(second.lockPath)).toBe(true);
    await second.release();
    expect(await deps.fs.exists(second.lockPath)).toBe(false);
  });
});
