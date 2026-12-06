import type { Deps } from './deps';
import { randomSuffix } from './install/common';
import { join } from './paths';

export const LOCK_TTL_MS = 10 * 60 * 1000; // 10 minutes

export interface LockRecord {
  pid?: number;
  at: string;
  token?: string;
}

export interface LockHandle {
  lockPath: string;
  release(): Promise<void>;
}

function isLockStale(raw: string, nowMs: number): boolean {
  try {
    const parsed = JSON.parse(raw) as Partial<LockRecord>;
    if (typeof parsed.at !== 'string') return true;
    const atMs = Date.parse(parsed.at);
    if (!Number.isFinite(atMs)) return true;
    return nowMs - atMs >= LOCK_TTL_MS;
  } catch {
    return true;
  }
}

export async function acquireLock(deps: Deps, name: string): Promise<LockHandle> {
  const lockDir = join(deps.env.appDataDir, 'DRMfixer');
  const lockPath = join(lockDir, `${name}.lock`);
  const nowMs = deps.now().getTime();

  if (await deps.fs.exists(lockPath)) {
    let stale: boolean;
    try {
      const existing = await deps.fs.readText(lockPath);
      stale = isLockStale(existing, nowMs);
    } catch {
      stale = true;
    }

    if (!stale) {
      throw new Error(`Lock "${name}" is already held`);
    }
    await deps.fs.remove(lockPath);
  }

  await deps.fs.mkdir(lockDir);

  const token = randomSuffix();
  const payload: LockRecord = {
    at: new Date(nowMs).toISOString(),
    token,
  };
  const tmpPath = `${lockPath}.tmp-${token}`;

  try {
    await deps.fs.writeFile(tmpPath, JSON.stringify(payload));

    if (await deps.fs.exists(lockPath)) {
      throw new Error(`Lock "${name}" is already held`);
    }

    await deps.fs.rename(tmpPath, lockPath);

    // Re-verify after rename to detect concurrent writers
    const written = JSON.parse(await deps.fs.readText(lockPath)) as Partial<LockRecord>;
    if (written.token !== token) {
      throw new Error(`Lock "${name}" was acquired by another process`);
    }
  } finally {
    try {
      await deps.fs.remove(tmpPath);
    } catch {
      // ignore tmp cleanup failure
    }
  }

  return {
    lockPath,
    async release(): Promise<void> {
      if (!(await deps.fs.exists(lockPath))) return;
      try {
        const current = JSON.parse(await deps.fs.readText(lockPath)) as Partial<LockRecord>;
        if (current.token === token) {
          await deps.fs.remove(lockPath);
        }
      } catch {
        // if unreadable, leave or remove safely
      }
    },
  };
}
