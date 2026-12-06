import {
  config,
  discover,
  discoverGeckoSources,
  listTargets,
  repair,
  type Deps,
  type RepairResult,
} from '@drmfix/core';
import { emit, listen } from '@tauri-apps/api/event';
import { watch, type UnwatchFn, type WatchEvent } from '@tauri-apps/plugin-fs';
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';

export const DEFAULT_WATCH_DEBOUNCE_MS = 30_000;

export interface WatcherOptions {
  debounceMs?: number;
  watchFn?: (
    paths: string | string[],
    cb: (event: WatchEvent) => void,
    options?: { recursive?: boolean; delayMs?: number },
  ) => Promise<UnwatchFn>;
  onChange?: () => void;
}

export interface BackgroundWatcher {
  refresh(): Promise<void>;
  stop(): Promise<void>;
  triggerNow(): Promise<RepairResult[]>;
}

export async function syncTrayStatus(deps: Deps): Promise<void> {
  try {
    const cfg = await config.load(deps);
    const listed = await listTargets(deps);
    const active = listed.targets.filter((t) => t.enabled);

    let status: 'ok' | 'warn' | 'error' | 'idle' = 'idle';
    let tooltip = 'DRMfixer';

    if (active.some((t) => t.health.kind === 'corrupt' || t.health.kind === 'missing')) {
      status = 'error';
      tooltip = 'DRMfixer — требуется исправление';
    } else if (active.some((t) => t.pendingRestart || t.health.kind === 'needs-restart')) {
      status = 'warn';
      tooltip = 'DRMfixer — перезапустите браузер';
    } else if (active.length > 0 && active.every((t) => t.health.kind === 'ok' || t.health.kind === 'outdated')) {
      status = 'ok';
      tooltip = 'DRMfixer — защита видео работает';
    }

    await emit('tray-status', {
      status,
      tooltip,
      autoRepair: cfg.settings.autoRepair,
    });
  } catch {
    // ignore outside Tauri
  }
}

async function notifyIfChanged(title: string, body: string): Promise<void> {
  try {
    let granted = await isPermissionGranted();
    if (!granted) {
      granted = (await requestPermission()) === 'granted';
    }
    if (granted) {
      sendNotification({ title, body });
    }
  } catch {
    // ignore outside Tauri
  }
}

export function createBackgroundWatcher(
  deps: Deps,
  opts: WatcherOptions = {},
): BackgroundWatcher {
  const debounceMs = opts.debounceMs ?? DEFAULT_WATCH_DEBOUNCE_MS;
  const watchImpl = opts.watchFn ?? watch;

  let unwatchFns: UnwatchFn[] = [];
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let unlistenTrayCheck: (() => void) | null = null;
  let running = false;

  const stop = async (): Promise<void> => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    const fns = unwatchFns;
    unwatchFns = [];
    for (const unwatch of fns) {
      try {
        unwatch();
      } catch {
        // ignore unwatch failure
      }
    }
    if (unlistenTrayCheck) {
      unlistenTrayCheck();
      unlistenTrayCheck = null;
    }
  };

  const triggerNow = async (): Promise<RepairResult[]> => {
    if (running) return [];
    running = true;
    try {
      const cfg = await config.load(deps);
      const results: RepairResult[] = [];
      let anyChanged = false;

      for (let i = 0; i < cfg.bindings.length; i += 1) {
        const b = cfg.bindings[i];
        if (!b.autoRepair) continue;
        const res = await repair(deps, b);
        cfg.bindings[i] = res.binding;
        results.push(res);

        if (res.changed) {
          anyChanged = true;
          if (res.before.kind !== res.after.kind) {
            const msg =
              res.after.kind === 'needs-restart'
                ? `DRM обновлён в ${b.targetId} — перезапустите браузер`
                : `Починили DRM в ${b.targetId}`;
            await notifyIfChanged('DRMfixer', msg);
          }
        }
      }

      if (results.length > 0) {
        await config.save(deps, cfg);
      }

      await syncTrayStatus(deps);
      if (anyChanged) {
        opts.onChange?.();
        try {
          await emit('core:changed', {});
        } catch {
          // ignore outside Tauri
        }
      }
      return results;
    } finally {
      running = false;
    }
  };

  const scheduleDebouncedRepair = (): void => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void triggerNow();
    }, debounceMs);
  };

  const refresh = async (): Promise<void> => {
    await stop();
    await syncTrayStatus(deps);

    const cfg = await config.load(deps);
    if (!cfg.settings.autoRepair || cfg.bindings.length === 0) {
      return;
    }

    const browsers = await discover(deps);
    const geckoSources = await discoverGeckoSources(deps, cfg.blockedCdmVersions ?? []);
    const pathsToWatch = new Set<string>();

    for (const b of cfg.bindings) {
      const target = browsers.find((br) => br.id === b.targetId);
      if (target?.installDir) {
        pathsToWatch.add(target.installDir);
      }
      if (b.donorId) {
        const donor =
          browsers.find((br) => br.id === b.donorId) ??
          geckoSources.find((g) => g.browser.id === b.donorId)?.browser;
        if (donor?.installDir) {
          pathsToWatch.add(donor.installDir);
        }
      } else {
        for (const br of browsers) {
          if (br.id !== b.targetId && br.installDir) {
            pathsToWatch.add(br.installDir);
          }
        }
      }
    }

    for (const dir of pathsToWatch) {
      try {
        if (!(await deps.fs.exists(dir))) continue;
        const unwatch = await watchImpl(
          dir,
          () => {
            scheduleDebouncedRepair();
          },
          { recursive: false },
        );
        unwatchFns.push(unwatch);
      } catch {
        // ignore individual directory watch failures
      }
    }

    try {
      unlistenTrayCheck = await listen('tray:check-now', () => {
        void triggerNow();
      });
    } catch {
      // ignore outside Tauri
    }
  };

  return { refresh, stop, triggerNow };
}
