import { loadConfig } from './config';
import type { Deps } from './deps';
import { discover } from './discover/index';
import { collectBestCandidate, findInstalledPackage, health } from './health';
import { install, isOwnedByStore } from './install/index';
import { acquireLock } from './lock';
import type { Binding, Browser, CdmPackage, Health, Strategy } from './model';
import { join } from './paths';
import { isRunning } from './process';
import { importPackage, listStored } from './store';
import { compareVersions } from './version';

export type RepairAction =
  | { kind: 'import-to-store'; from: string; version: string }
  | { kind: 'install'; strategy: Strategy; version: string; destDir: string }
  | { kind: 'prune'; strategy: Strategy; keep: number }
  | { kind: 'nothing'; reason: string };

export interface RepairPlan {
  before: Health;
  actions: RepairAction[];
  needsElevation: boolean;
  targetRunning: boolean;
}

export interface RepairOptions {
  dryRun?: boolean;
  onProgress?: (progress: number, step: string) => void;
}

export interface RepairResult {
  before: Health;
  after: Health;
  changed: boolean;
  error?: string;
  binding: Binding;
}

function resolveDestDir(target: Browser, strategy: Strategy, version: string): string {
  if (strategy === 'gecko-gmp') {
    return target.userDataDir ? join(target.userDataDir, '<profile>', 'gmp-widevinecdm', version) : '';
  }
  if (strategy === 'component') {
    return target.userDataDir ? join(target.userDataDir, 'WidevineCdm', version) : '';
  }
  if (strategy === 'bundled') {
    return target.versionDir ? join(target.versionDir, 'WidevineCdm') : '';
  }
  return join(target.installDir, 'WidevineCdm');
}

function mightNeedElevation(deps: Deps, target: Browser, strategy: Strategy): boolean {
  if (strategy === 'component' || strategy === 'gecko-gmp') return false;
  if (deps.env.platform === 'windows') {
    const lower = target.installDir.toLowerCase();
    return lower.includes('\\program files\\') || lower.includes('\\program files (x86)\\');
  }
  return target.installDir.startsWith('/opt/') || target.installDir.startsWith('/usr/');
}

export async function plan(deps: Deps, binding: Binding): Promise<RepairPlan> {
  const browsers = await discover(deps);
  const target = browsers.find((b) => b.id === binding.targetId);

  if (!target) {
    return {
      before: { kind: 'target-gone' },
      actions: [{ kind: 'nothing', reason: 'target-gone' }],
      needsElevation: false,
      targetRunning: false,
    };
  }

  const cfg = await loadConfig(deps);
  const blocked = cfg.blockedCdmVersions ?? [];
  const targetRunning = await isRunning(deps, target);
  const best = await collectBestCandidate(deps, browsers, binding, target, blocked);
  const before = await health(deps, binding, {
    browsers,
    bestAvailable: best,
    blockedVersions: blocked,
  });

  if (before.kind === 'ok') {
    return {
      before,
      actions: [{ kind: 'nothing', reason: 'already-ok' }],
      needsElevation: false,
      targetRunning,
    };
  }

  if (!best) {
    return {
      before,
      actions: [{ kind: 'nothing', reason: 'no-donor-or-store' }],
      needsElevation: false,
      targetRunning,
    };
  }

  const actions: RepairAction[] = [];
  if (best.source.kind !== 'store') {
    actions.push({ kind: 'import-to-store', from: best.root, version: best.version });
  }
  actions.push({
    kind: 'install',
    strategy: binding.strategy,
    version: best.version,
    destDir: resolveDestDir(target, binding.strategy, best.version),
  });
  if (binding.strategy === 'component') {
    actions.push({ kind: 'prune', strategy: 'component', keep: 2 });
  }

  return {
    before,
    actions,
    needsElevation: mightNeedElevation(deps, target, binding.strategy),
    targetRunning,
  };
}

export async function repair(
  deps: Deps,
  binding: Binding,
  opts: RepairOptions = {},
): Promise<RepairResult> {
  if (opts.dryRun) {
    const p = await plan(deps, binding);
    return {
      before: p.before,
      after: p.before,
      changed: false,
      binding: { ...binding },
    };
  }

  const lock = await acquireLock(deps, 'repair');
  try {
    const nextBinding: Binding = { ...binding };

    opts.onProgress?.(10, 'discover');
    const browsers = await discover(deps);
    const target = browsers.find((b) => b.id === nextBinding.targetId);

    if (!target) {
      const gone: Health = { kind: 'target-gone' };
      nextBinding.lastCheck = deps.now().toISOString();
      nextBinding.lastResult = gone;
      return { before: gone, after: gone, changed: false, binding: nextBinding };
    }

    const cfg = await loadConfig(deps);
    const blocked = cfg.blockedCdmVersions ?? [];

    opts.onProgress?.(25, 'collect');
    const best = await collectBestCandidate(deps, browsers, nextBinding, target, blocked);

    opts.onProgress?.(40, 'health');
    const before = await health(deps, nextBinding, {
      browsers,
      bestAvailable: best,
      blockedVersions: blocked,
    });
    const targetRunning = await isRunning(deps, target);

    if (before.kind === 'ok') {
      // Adopt manual copy into cdm-store if not yet owned by store
      const installed = await findInstalledPackage(deps, target, nextBinding.strategy);
      if (
        installed.ok &&
        nextBinding.strategy !== 'gecko-gmp' &&
        !(await isOwnedByStore(deps, installed.dir, target.arch))
      ) {
        await importPackage(deps, installed.pkg, target.arch);
      }

      if (nextBinding.pendingRestart && !targetRunning) {
        nextBinding.pendingRestart = false;
      }
      const effectiveAfter: Health =
        nextBinding.pendingRestart && targetRunning ? { kind: 'needs-restart' } : before;
      nextBinding.installedCdmVersion = before.cdmVersion;
      nextBinding.lastCheck = deps.now().toISOString();
      nextBinding.lastResult = effectiveAfter;
      opts.onProgress?.(100, 'done');
      return { before, after: effectiveAfter, changed: false, binding: nextBinding };
    }

    if (!best) {
      nextBinding.lastCheck = deps.now().toISOString();
      nextBinding.lastResult = before;
      return {
        before,
        after: before,
        changed: false,
        error: 'No valid CDM package available in donors or store',
        binding: nextBinding,
      };
    }

    if (targetRunning && nextBinding.strategy !== 'component') {
      nextBinding.lastCheck = deps.now().toISOString();
      nextBinding.lastResult = before;
      return {
        before,
        after: before,
        changed: false,
        error: 'Target browser is running; repair deferred',
        binding: nextBinding,
      };
    }

    opts.onProgress?.(55, 'import');
    const storedBefore = (await listStored(deps, target.arch)).filter(
      (s) => !blocked.includes(s.version),
    );
    const previousStored: CdmPackage | undefined = storedBefore
      .filter((s) => s.version !== best.version)
      .sort((a, b) => compareVersions(b.version, a.version))[0];

    const storedPkg =
      best.source.kind === 'store' ? best : await importPackage(deps, best, target.arch);

    opts.onProgress?.(75, 'install');
    await install(deps, target, storedPkg, nextBinding.strategy);

    if (nextBinding.strategy === 'component' && target.userDataDir && blocked.length > 0) {
      for (const blockedVer of blocked) {
        if (blockedVer === storedPkg.version) continue;
        await deps.fs.remove(join(target.userDataDir, 'WidevineCdm', blockedVer));
      }
    }

    opts.onProgress?.(90, 'verify');
    const verified = await health(
      deps,
      { ...nextBinding, installedCdmVersion: storedPkg.version },
      { browsers, bestAvailable: storedPkg, blockedVersions: blocked },
    );

    if (verified.kind !== 'ok') {
      if (previousStored) {
        try {
          await install(deps, target, previousStored, nextBinding.strategy);
        } catch {
          // best effort rollback
        }
      }
      const afterRollback = await health(deps, nextBinding, {
        browsers,
        bestAvailable: previousStored ?? storedPkg,
        blockedVersions: blocked,
      });
      nextBinding.lastCheck = deps.now().toISOString();
      nextBinding.lastResult = afterRollback;
      return {
        before,
        after: afterRollback,
        changed: false,
        error: 'Verification failed; rolled back to previous version',
        binding: nextBinding,
      };
    }

    let after: Health = verified;
    if (targetRunning && nextBinding.strategy === 'component') {
      after = { kind: 'needs-restart' };
      nextBinding.pendingRestart = true;
    } else {
      nextBinding.pendingRestart = false;
    }

    nextBinding.installedCdmVersion = storedPkg.version;
    nextBinding.lastCheck = deps.now().toISOString();
    nextBinding.lastResult = after;
    opts.onProgress?.(100, 'done');

    return {
      before,
      after,
      changed: true,
      binding: nextBinding,
    };
  } finally {
    await lock.release();
  }
}
