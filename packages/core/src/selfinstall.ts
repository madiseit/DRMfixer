import { loadConfig } from './config';
import type { Deps } from './deps';
import { discover } from './discover/index';
import { randomSuffix } from './install/common';
import { uninstall } from './install/index';
import { acquireLock } from './lock';
import { dirname, join, normalize } from './paths';
import { schedule } from './schedule/index';

export function selfInstallPath(deps: Deps): string {
  const binName = deps.env.platform === 'windows' ? 'DRMfixer.exe' : 'DRMfixer';
  return join(deps.env.appDataDir, 'DRMfixer', binName);
}

function sameExePath(a: string, b: string, platform: Deps['env']['platform']): boolean {
  const na = normalize(a, platform);
  const nb = normalize(b, platform);
  return platform === 'windows' ? na.toLowerCase() === nb.toLowerCase() : na === nb;
}

async function isExeRunningAtPath(deps: Deps, exePath: string): Promise<boolean> {
  if (deps.env.platform === 'windows') {
    const cmd = `Get-CimInstance Win32_Process -Filter "Name='DRMfixer.exe'" | Select-Object -ExpandProperty ExecutablePath`;
    const res = await deps.exec('powershell', ['-NoProfile', '-Command', cmd]);
    if (res.code !== 0) return false;
    return res.stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .some((p) => sameExePath(p, exePath, 'windows'));
  }

  const res = await deps.exec('ps', ['-axo', 'comm=']);
  if (res.code !== 0) return false;
  return res.stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .some((p) => sameExePath(p, exePath, deps.env.platform));
}

export interface SelfInstallResult {
  exePath: string;
  copied: boolean;
}

export async function selfInstall(
  deps: Deps,
  currentExePath: string,
): Promise<SelfInstallResult> {
  // На macOS программа живёт в пакете .app, один исполняемый файл из него не вынести:
  // фоновая задача указывает прямо на установленное приложение.
  if (deps.env.platform === 'macos') {
    return { exePath: currentExePath, copied: false };
  }

  const destPath = selfInstallPath(deps);
  const normCurrent = normalize(currentExePath, deps.env.platform);

  if (sameExePath(normCurrent, destPath, deps.env.platform)) {
    return { exePath: destPath, copied: false };
  }

  if (await isExeRunningAtPath(deps, destPath)) {
    throw new Error(`DRMfixer is already running from ${destPath}`);
  }

  const dir = dirname(destPath, deps.env.platform);
  await deps.fs.mkdir(dir);
  const tmpPath = `${destPath}.tmp-${randomSuffix()}`;

  try {
    await deps.fs.copyFile(normCurrent, tmpPath);
    if (await deps.fs.exists(destPath)) {
      await deps.fs.remove(destPath);
    }
    await deps.fs.rename(tmpPath, destPath);
    return { exePath: destPath, copied: true };
  } finally {
    try {
      await deps.fs.remove(tmpPath);
    } catch {
      // ignore tmp cleanup
    }
  }
}

export interface SelfUninstallOptions {
  purgeDrm?: boolean;
  removeLogs?: boolean;
}

export async function selfUninstall(
  deps: Deps,
  opts: SelfUninstallOptions = {},
): Promise<void> {
  try {
    await schedule.remove(deps);
  } catch {
    // ignore schedule removal error
  }

  if (opts.purgeDrm) {
    const lock = await acquireLock(deps, 'repair');
    try {
      const cfg = await loadConfig(deps);
      const browsers = await discover(deps);
      for (const binding of cfg.bindings) {
        const target = browsers.find((b) => b.id === binding.targetId);
        if (target) {
          await uninstall(deps, target, binding.strategy);
        }
      }
    } finally {
      await lock.release();
    }
  }

  const dataDir = join(deps.env.appDataDir, 'DRMfixer');
  const toRemove = [
    selfInstallPath(deps),
    join(dataDir, 'config.json'),
    join(dataDir, 'cdm-store'),
    join(dataDir, 'signatures.json'),
    join(dataDir, 'last-run.json'),
    join(dataDir, 'repair.lock'),
  ];
  if (opts.removeLogs) {
    toRemove.push(join(dataDir, 'logs'));
  }

  for (const p of toRemove) {
    try {
      await deps.fs.remove(p);
    } catch {
      // ignore individual removal error
    }
  }

  if (await deps.fs.exists(dataDir)) {
    try {
      const remaining = await deps.fs.readDir(dataDir);
      if (remaining.length === 0) {
        await deps.fs.remove(dataDir);
      }
    } catch {
      // ignore
    }
  }
}
