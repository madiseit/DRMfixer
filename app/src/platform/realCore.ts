import {
  addCustom as coreAddCustom,
  config as coreConfig,
  disable as coreDisable,
  enable as coreEnable,
  listTargets as coreListTargets,
  restartBrowser as coreRestartBrowser,
  schedule as coreSchedule,
  selfInstall as coreSelfInstall,
  joinFor,
  type Deps,
  type Health,
  type Settings,
  type TargetStatus as CoreTargetStatus,
} from '@drmfix/core';
import { invoke } from '@tauri-apps/api/core';
import {
  disable as disableAutostart,
  enable as enableAutostart,
} from '@tauri-apps/plugin-autostart';
import { runEmeTest } from './emeTest';
import { createBackgroundWatcher, syncTrayStatus } from './watcher';
import {
  CoreActionError,
  isNeedsElevationError,
  isTauriEnv,
  mapRawErrorCode,
  translateCoreError,
  type CoreApi,
  type CoreErrorCode,
  type CoreLoadResult,
  type CoreSettings,
  type TargetStatus,
  type TargetView,
} from './coreApi';
import { resolveLanguagePreference, type Lang } from '@/i18n/useT';

interface TauriDepsModule {
  createTauriDeps?: () => Promise<Deps> | Deps;
  getTauriDeps?: () => Promise<Deps> | Deps;
  tauriDeps?: Deps;
  default?: Deps | (() => Promise<Deps> | Deps);
}

const tauriDepsGlob = import.meta.glob<TauriDepsModule>('./tauriDeps.ts');
let cachedDepsPromise: Promise<Deps | null> | null = null;
let cachedRealCorePromise: Promise<CoreApi | null> | null = null;

export function resolveTauriDeps(): Promise<Deps | null> {
  if (!isTauriEnv()) return Promise.resolve(null);
  if (cachedDepsPromise) return cachedDepsPromise;

  const loader = tauriDepsGlob['./tauriDeps.ts'];
  if (!loader) return Promise.resolve(null);

  cachedDepsPromise = (async () => {
    try {
      const mod = await loader();
      if (typeof mod.createTauriDeps === 'function') return await mod.createTauriDeps();
      if (typeof mod.getTauriDeps === 'function') return await mod.getTauriDeps();
      if (mod.tauriDeps) return mod.tauriDeps;
      if (typeof mod.default === 'function') return await mod.default();
      if (mod.default) return mod.default;
      return null;
    } catch {
      return null;
    }
  })();

  return cachedDepsPromise;
}

export function getRealCore(): Promise<CoreApi | null> {
  if (!isTauriEnv()) return Promise.resolve(null);
  if (!cachedRealCorePromise) {
    cachedRealCorePromise = resolveTauriDeps().then((deps) => (deps ? createRealCore(deps) : null));
  }
  return cachedRealCorePromise;
}

function mapHealthToErrorCode(health: Health): CoreErrorCode | undefined {
  switch (health.kind) {
    case 'corrupt':
      return 'corrupt';
    case 'missing':
      return 'missing';
    case 'target-gone':
      return 'target-gone';
    case 'donor-gone':
      return 'donor-gone';
    default:
      return undefined;
  }
}

function resolveFilePath(
  item: CoreTargetStatus,
  platform: Deps['env']['platform'],
): string | undefined {
  if (item.browser.userDataDir && item.cdmVersion) {
    return joinFor(platform, item.browser.userDataDir, 'WidevineCdm', item.cdmVersion);
  }
  if (item.browser.versionDir) {
    return joinFor(platform, item.browser.versionDir, 'WidevineCdm');
  }
  return item.browser.installDir;
}

function mapTargetStatus(
  item: CoreTargetStatus,
  lang: Settings['lang'],
  platform: Deps['env']['platform'],
  lastErrorByTarget: Map<string, CoreErrorCode>,
): TargetView {
  const adopted = Boolean(item.adopted);

  const recordedError = lastErrorByTarget.get(item.browser.id);
  let status: TargetStatus;
  let errorCode: CoreErrorCode | undefined;

  if (!item.enabled) {
    status = 'off';
    if (recordedError) {
      status = 'failed';
      errorCode = recordedError;
    }
  } else if (item.pendingRestart || item.health.kind === 'needs-restart') {
    status = 'needs-restart';
  } else if (item.health.kind === 'ok' || item.health.kind === 'outdated') {
    status = 'ok';
  } else {
    status = 'failed';
    errorCode = recordedError ?? mapHealthToErrorCode(item.health) ?? 'unknown';
  }

  return {
    id: item.browser.id,
    name: item.browser.name,
    exePath: item.browser.exePath,
    iconHint: item.browser.id,
    enabled: item.enabled,
    adopted,
    ...(item.nativeDrm ? { nativeDrm: true } : {}),
    status,
    sourceName: item.sourceName,
    cdmVersion: item.cdmVersion,
    filePath: resolveFilePath(item, platform),
    errorCode,
    error: errorCode ? translateCoreError(errorCode, lang) : undefined,
  };
}

export function createRealCore(deps: Deps): CoreApi {
  const listeners = new Set<() => void>();
  const lastErrorByTarget = new Map<string, CoreErrorCode>();
  let currentLang: Lang = resolveLanguagePreference('system');

  const notify = (): void => {
    for (const cb of listeners) {
      cb();
    }
  };

  const watcher = createBackgroundWatcher(deps, {
    onChange: notify,
  });
  let initialWatcherStarted = false;

  let loadInFlight: Promise<CoreLoadResult> | null = null;

  const doLoad = async (): Promise<CoreLoadResult> => {
      const startedAt = Date.now();
      const cfg = await coreConfig.load(deps);
      currentLang = resolveLanguagePreference(cfg.settings.lang);

      const result = await coreListTargets(deps);
      const targets = result.targets.map((item) =>
        mapTargetStatus(item, currentLang, deps.env.platform, lastErrorByTarget),
      );
      const donors = result.donors.map((d) => ({
        id: d.browser.id,
        name: d.browser.name,
        cdmVersion: d.cdmVersion,
      }));

      const noSource = result.noSource;
      // Браузеры с DRM из коробки, которых нет в списке выше. Системный WebView2 не браузер.
      const targetIds = new Set(result.targets.map((item) => item.browser.id));
      const builtIn = [...result.donors, ...result.withDrm]
        .filter((d) => d.browser.id !== 'webview2' && !targetIds.has(d.browser.id))
        .map((d) => d.browser.name);
      deps.log.info('realCore.load done', {
        elapsedMs: Date.now() - startedAt,
        targets: targets.length,
        donors: donors.length,
      });

      if (!initialWatcherStarted) {
        initialWatcherStarted = true;
        void watcher.refresh();
      }
      void syncTrayStatus(deps);

      return { targets, donors, noSource, builtIn };
  };

  return {
    load(): Promise<CoreLoadResult> {
      // Одновременные загрузки делят один проход по диску.
      if (!loadInFlight) {
        loadInFlight = doLoad().finally(() => {
          loadInFlight = null;
        });
      }
      return loadInFlight;
    },

    async enable(id: string, opts?: { elevate?: boolean }): Promise<void> {
      lastErrorByTarget.delete(id);
      try {
        // TODO(T7): Route opts?.elevate through elevated helper runner once Agent B adds it.
        if (opts?.elevate) {
          deps.log.info('Retrying enable with elevated flag', { targetId: id });
        }
        const repairRes = await coreEnable(deps, id);
        if (repairRes.error) {
          const code = mapRawErrorCode(repairRes.error);
          lastErrorByTarget.set(id, code);
          throw new CoreActionError(code, translateCoreError(code, currentLang));
        }
        notify();
        void watcher.refresh();
      } catch (err) {
        if (isNeedsElevationError(err)) {
          throw new CoreActionError(
            'needs-elevation',
            translateCoreError('needs-elevation', currentLang),
            { cause: err },
          );
        }
        const code = mapRawErrorCode(err);
        lastErrorByTarget.set(id, code);
        throw err instanceof CoreActionError
          ? err
          : new CoreActionError(code, translateCoreError(code, currentLang), { cause: err });
      }
    },

    async disable(id: string, opts?: { closeBrowser?: boolean }): Promise<void> {
      lastErrorByTarget.delete(id);
      try {
        await coreDisable(deps, id, { closeBrowser: opts?.closeBrowser });
        notify();
        void watcher.refresh();
      } catch (err) {
        if (isNeedsElevationError(err)) {
          throw new CoreActionError(
            'needs-elevation',
            translateCoreError('needs-elevation', currentLang),
            { cause: err },
          );
        }
        const code = mapRawErrorCode(err);
        throw new CoreActionError(code, translateCoreError(code, currentLang), { cause: err });
      }
    },

    async check(id: string): Promise<{ ok: boolean; error?: string }> {
      return runEmeTest(deps, id);
    },

    async restart(id: string): Promise<void> {
      const res = await coreRestartBrowser(deps, id);
      if (!res.ok) {
        throw new CoreActionError(
          'unknown',
          res.error ?? translateCoreError('unknown', currentLang),
        );
      }
      notify();
      void syncTrayStatus(deps);
    },

    async addCustom(exePath: string): Promise<void> {
      try {
        await coreAddCustom(deps, exePath);
        notify();
        void watcher.refresh();
      } catch (err) {
        const code = mapRawErrorCode(err);
        throw new CoreActionError(code, translateCoreError(code, currentLang), { cause: err });
      }
    },

    async getSettings(): Promise<CoreSettings> {
      const cfg = await coreConfig.load(deps);
      currentLang = resolveLanguagePreference(cfg.settings.lang);
      return {
        watchInBackground: cfg.settings.autoRepair,
        theme: cfg.settings.theme,
        lang: cfg.settings.lang,
      };
    },

    async setSettings(patch: Partial<CoreSettings>): Promise<void> {
      const cfg = await coreConfig.load(deps);
      const next = {
        ...cfg,
        settings: {
          ...cfg.settings,
          autoRepair: patch.watchInBackground ?? cfg.settings.autoRepair,
          theme: patch.theme ?? cfg.settings.theme,
          lang: patch.lang ?? cfg.settings.lang,
        },
      };
      currentLang = resolveLanguagePreference(next.settings.lang);
      await coreConfig.save(deps, next);

      if (patch.watchInBackground !== undefined && isTauriEnv()) {
        try {
          if (patch.watchInBackground) {
            const currentExe = await invoke<string>('get_current_exe');
            const installed = await coreSelfInstall(deps, currentExe);
            await enableAutostart();
            await coreSchedule.install(deps, {
              exePath: installed.exePath,
              intervalHours: next.settings.intervalHours,
            });
            await watcher.refresh();
          } else {
            await disableAutostart();
            await coreSchedule.remove(deps);
            await watcher.stop();
          }
        } catch (err) {
          deps.log.warn('Failed to toggle background schedule/autostart', {
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }

      void syncTrayStatus(deps);
      notify();
    },

    subscribe(cb: () => void): () => void {
      listeners.add(cb);
      let unlistenTauri: (() => void) | undefined;
      let cancelled = false;

      if (isTauriEnv()) {
        void import('@tauri-apps/api/event')
          .then(({ listen }) => listen('core:changed', () => cb()))
          .then((unlisten) => {
            if (cancelled) {
              unlisten();
            } else {
              unlistenTauri = unlisten;
            }
          })
          .catch(() => {
            // Event listener optional before T8 background watcher
          });
      }

      return () => {
        cancelled = true;
        listeners.delete(cb);
        unlistenTauri?.();
      };
    },
  };
}
